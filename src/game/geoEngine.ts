import * as THREE from 'three';
import type {
  BuiltTrackData,
  CityMeta,
  CourseDef,
  GeoBuilding,
  GeoCrossRoad,
  GeoLandmarkFootprint,
  GeoLoadProgress,
  GeoParkArea,
  GeoPoint,
  GeoWaterArea,
  LatLon,
} from './types';
import { getCity, getCourse } from './worlds';

const TRACK_CACHE = new Map<string, BuiltTrackData>();
const API_TIMEOUT_MS = 8000; // 8-second resilient timeout before clean procedural fallback
const ROAD_HALF_WIDTH = 5.5; // Total road width = 11.0m (1m = 1.0 unit)
const BUILDING_CLEARANCE_M = ROAD_HALF_WIDTH + 4.8; // Prevent buildings overlapping road + curb

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Local equirectangular projection (1 meter = 1.0 Three.js unit) */
export function projectLatLon(
  lat: number,
  lon: number,
  originLat: number,
  originLon: number
): { x: number; z: number } {
  const mPerDegLat = 111132.92;
  const mPerDegLon = 111412.84 * Math.cos((originLat * Math.PI) / 180);
  return {
    x: (lon - originLon) * mPerDegLon,
    z: -(lat - originLat) * mPerDegLat,
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = API_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/**
 * 1. Fetch driving road geometry from OSRM public API (closed loop).
 */
async function fetchOsrmRoad(waypoints: LatLon[]): Promise<LatLon[] | null> {
  if (waypoints.length < 3) return null;
  const closed = [...waypoints, waypoints[0]];
  const coords = closed
    .map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`)
    .join(';');
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    steps: 'true',
  });
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?${params.toString()}`;
  try {
    const data = await fetchJsonWithTimeout<{
      code?: string;
      routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }>;
    }>(url, { headers: { Accept: 'application/json' } }, API_TIMEOUT_MS);
    const raw = data.routes?.[0]?.geometry?.coordinates;
    if (data.code !== 'Ok' || !Array.isArray(raw) || raw.length < 16) {
      return null;
    }
    return raw.map(([lon, lat]) => ({ lat, lon }));
  } catch {
    return null;
  }
}

/**
 * 2. Fetch real elevation meters along sampled track points from Open-Meteo Elevation API.
 */
async function fetchOpenMeteoElevation(samples: LatLon[]): Promise<number[] | null> {
  const maxSamples = 60;
  const step = Math.max(1, Math.floor(samples.length / maxSamples));
  const picked: LatLon[] = [];
  for (let i = 0; i < samples.length && picked.length < maxSamples; i += step) {
    picked.push(samples[i]);
  }
  const lats = picked.map((p) => p.lat.toFixed(5)).join(',');
  const lons = picked.map((p) => p.lon.toFixed(5)).join(',');
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;
  try {
    const data = await fetchJsonWithTimeout<{ elevation?: number[] }>(url);
    if (!Array.isArray(data.elevation) || data.elevation.length !== picked.length) {
      return null;
    }
    return data.elevation.map((v) => (Number.isFinite(v) ? v : 0));
  } catch {
    return null;
  }
}

interface OverpassRelationMember {
  type: string;
  role?: string;
  geometry?: Array<{ lat: number; lon: number }>;
}

interface OverpassElement {
  type: 'way' | 'node' | 'relation';
  id: number;
  tags?: Record<string, string>;
  geometry?: Array<{ lat: number; lon: number }>;
  members?: OverpassRelationMember[];
}

function extractOuterRing(el: OverpassElement): Array<{ lat: number; lon: number }> | null {
  if (el.type === 'way' && el.geometry && el.geometry.length >= 2) {
    return el.geometry;
  }
  if (el.type === 'relation' && Array.isArray(el.members)) {
    const outer = el.members.find((m) => m.role === 'outer' && Array.isArray(m.geometry) && m.geometry.length >= 3);
    if (outer?.geometry) return outer.geometry;
    const anyGeom = el.members.find((m) => Array.isArray(m.geometry) && m.geometry.length >= 3);
    if (anyGeom?.geometry) return anyGeom.geometry;
  }
  return null;
}

/**
 * 3. Fetch real buildings, crossing highways, water, parks & landmark footprints
 *    (supporting both `way` and `relation` elements) from Overpass API.
 */
async function fetchOverpassMapObjects(
  bounds: { minLat: number; maxLat: number; minLon: number; maxLon: number },
  originLat: number,
  originLon: number
): Promise<{
  buildings: GeoBuilding[];
  crossRoads: GeoCrossRoad[];
  waterAreas: GeoWaterArea[];
  parks: GeoParkArea[];
  landmarks: GeoLandmarkFootprint[];
} | null> {
  const padLat = 0.002; // ~220m margin to capture adjacent stations & palaces
  const padLon = 0.0026;
  const s = (bounds.minLat - padLat).toFixed(5);
  const w = (bounds.minLon - padLon).toFixed(5);
  const n = (bounds.maxLat + padLat).toFixed(5);
  const e = (bounds.maxLon + padLon).toFixed(5);

  const query = `[out:json][timeout:7];(way["building"](${s},${w},${n},${e});relation["building"](${s},${w},${n},${e});way["historic"~"castle|monument|memorial"](${s},${w},${n},${e});relation["historic"~"castle|monument|memorial"](${s},${w},${n},${e});way["railway"="station"](${s},${w},${n},${e});relation["railway"="station"](${s},${w},${n},${e});way["highway"~"primary|secondary|tertiary|residential"](${s},${w},${n},${e});way["natural"="water"](${s},${w},${n},${e});relation["natural"="water"](${s},${w},${n},${e});way["waterway"](${s},${w},${n},${e});way["leisure"="park"](${s},${w},${n},${e}););out geom 280;`;

  try {
    const data = await fetchJsonWithTimeout<{ elements?: OverpassElement[] }>(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json',
        },
        body: new URLSearchParams({ data: query }).toString(),
      },
      API_TIMEOUT_MS
    );

    if (!Array.isArray(data.elements) || data.elements.length === 0) {
      return null;
    }

    const buildings: GeoBuilding[] = [];
    const crossRoads: GeoCrossRoad[] = [];
    const waterAreas: GeoWaterArea[] = [];
    const parks: GeoParkArea[] = [];
    const landmarks: GeoLandmarkFootprint[] = [];

    for (const el of data.elements) {
      if (!el.tags) continue;
      const ring = extractOuterRing(el);
      if (!ring || ring.length < 2) continue;
      const pts = ring.map((g) => projectLatLon(g.lat, g.lon, originLat, originLon));

      const isLandmarkTag =
        el.tags.historic === 'castle' ||
        el.tags.historic === 'monument' ||
        el.tags.historic === 'memorial' ||
        el.tags.railway === 'station';

      if (isLandmarkTag && pts.length >= 3 && landmarks.length < 18) {
        const poly = pts.slice(0, pts.length > 3 ? -1 : pts.length);
        let cx = 0;
        let cz = 0;
        for (const p of poly) {
          cx += p.x;
          cz += p.z;
        }
        cx /= poly.length;
        cz /= poly.length;
        landmarks.push({
          id: `lm_${el.id}`,
          name: el.tags.name || el.tags['name:en'] || undefined,
          kind:
            el.tags.railway === 'station'
              ? 'station'
              : el.tags.historic === 'castle'
                ? 'castle'
                : 'monument',
          polygon: poly,
          center: { x: cx, z: cz },
        });
      }

      if (el.tags.building && pts.length >= 4 && buildings.length < 180) {
        const poly = pts.slice(0, -1);
        const levels = Number(el.tags['building:levels']);
        const rawH = Number(el.tags.height?.replace(/[^0-9.]/g, ''));
        const height =
          Number.isFinite(rawH) && rawH > 3
            ? Math.min(rawH, 115)
            : Number.isFinite(levels) && levels > 0
              ? Math.min(levels * 3.6, 105)
              : 10 + (el.id % 5) * 5.5;
        const kind: GeoBuilding['kind'] =
          height >= 34
            ? 'skyscraper'
            : height >= 16 || /commercial|retail|office|hotel/i.test(el.tags.building)
              ? 'commercial'
              : 'residential';
        buildings.push({
          id: `osm_${el.id}`,
          polygon: poly,
          height,
          baseY: 0,
          kind,
          tintIndex: el.id % 6,
          hasHelipad: kind === 'skyscraper' && el.id % 5 === 0,
          hasNeonSign: kind === 'commercial' && el.id % 3 === 0,
        });
      } else if (el.tags.highway && crossRoads.length < 42) {
        const wMeters = /primary|secondary/.test(el.tags.highway) ? 9.5 : 6.0;
        crossRoads.push({ points: pts, width: wMeters });
      } else if (
        (el.tags.natural === 'water' || el.tags.waterway) &&
        waterAreas.length < 22
      ) {
        const isLine = Boolean(el.tags.waterway) && el.tags.natural !== 'water';
        waterAreas.push({
          polygon: isLine ? pts : pts.slice(0, -1),
          isLine,
          width: isLine ? 18 : undefined,
        });
      } else if (el.tags.leisure === 'park' && pts.length >= 4 && parks.length < 24) {
        parks.push({ polygon: pts.slice(0, -1) });
      }
    }

    if (buildings.length < 5 && landmarks.length === 0) return null;
    return { buildings, crossRoads, waterAreas, parks, landmarks };
  } catch {
    return null;
  }
}

/**
 * Compute real-world & safe scenic anchors for major landmark architecture models.
 * For Tokyo courses, anchors Tokyo Station (Marunouchi) & Imperial Palace (Edo Castle / Nijubashi)
 * cleanly in relation to the track loop with guaranteed road clearance!
 */
function buildLandmarkAnchors(
  city: CityMeta,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  trackPts: GeoPoint[]
): NonNullable<BuiltTrackData['landmarkAnchors']> {
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;
  const spanX = Math.max(80, bounds.maxX - bounds.minX);
  const spanZ = Math.max(80, bounds.maxZ - bounds.minZ);

  const ensureClear = (tx: number, tz: number, safeRadius: number) => {
    let bestX = tx;
    let bestZ = tz;
    for (let iter = 0; iter < 3; iter++) {
      let minD = Infinity;
      let px = cx;
      let pz = cz;
      for (let i = 0; i < trackPts.length; i += 4) {
        const d = Math.hypot(bestX - trackPts[i].x, bestZ - trackPts[i].z);
        if (d < minD) {
          minD = d;
          px = trackPts[i].x;
          pz = trackPts[i].z;
        }
      }
      if (minD >= safeRadius) break;
      const dx = bestX - px;
      const dz = bestZ - pz;
      const len = Math.hypot(dx, dz) || 1;
      const push = safeRadius - minD + 8;
      bestX += (dx / len) * push;
      bestZ += (dz / len) * push;
    }
    return { x: bestX, z: bestZ };
  };

  if (city.id === 'tokyo') {
    const palacePos = ensureClear(cx - spanX * 0.24, cz - spanZ * 0.08, 42);
    const stationPos = ensureClear(cx + spanX * 0.24, cz + spanZ * 0.06, 36);
    const towerPos = ensureClear(cx, cz - spanZ * 0.45, 38);
    return [
      { kind: 'imperial_palace', x: palacePos.x, z: palacePos.z, y: -1.8, rotationY: 0.12, scale: 1.0 },
      { kind: 'tokyo_station', x: stationPos.x, z: stationPos.z, y: -1.8, rotationY: Math.PI * 0.5, scale: 1.0 },
      { kind: 'city_main', x: towerPos.x, z: towerPos.z, y: -2.0, rotationY: 0, scale: 1.0 },
    ];
  }

  return [{ kind: 'city_main', x: cx, z: cz, y: -2.0, rotationY: 0, scale: 1.0 }];
}

/**
 * Push buildings away from track centerline so none ever protrude onto the 11m road + curbs.
 */
function clearBuildingsFromTrack(
  buildings: GeoBuilding[],
  trackPts: GeoPoint[]
): GeoBuilding[] {
  const safe: GeoBuilding[] = [];
  const stride = Math.max(1, Math.floor(trackPts.length / 180));

  for (const b of buildings) {
    let cx = 0;
    let cz = 0;
    for (const p of b.polygon) {
      cx += p.x;
      cz += p.z;
    }
    cx /= b.polygon.length;
    cz /= b.polygon.length;

    let radius = 0;
    for (const p of b.polygon) {
      const d = Math.hypot(p.x - cx, p.z - cz);
      if (d > radius) radius = d;
    }
    if (radius > 75 || radius < 2.5) continue;

    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < trackPts.length; i += stride) {
      const dx = cx - trackPts[i].x;
      const dz = cz - trackPts[i].z;
      const d = Math.hypot(dx, dz);
      if (d < nearestDist) {
        nearestDist = d;
        nearestIdx = i;
      }
    }

    const minDist = radius + BUILDING_CLEARANCE_M;
    const basePt = trackPts[nearestIdx];

    if (nearestDist < minDist) {
      // Shift away along vector from track point to building center
      let nx = cx - basePt.x;
      let nz = cz - basePt.z;
      const len = Math.hypot(nx, nz) || 1;
      nx /= len;
      nz /= len;
      const shift = minDist - nearestDist + 3.0;
      const shiftedPoly = b.polygon.map((p) => ({ x: p.x + nx * shift, z: p.z + nz * shift }));

      // Confirm shifted center still stays clear of neighboring road segments
      const scx = cx + nx * shift;
      const scz = cz + nz * shift;
      let stillColliding = false;
      for (let i = 0; i < trackPts.length; i += stride) {
        if (Math.hypot(scx - trackPts[i].x, scz - trackPts[i].z) < radius + ROAD_HALF_WIDTH + 2.2) {
          stillColliding = true;
          break;
        }
      }
      if (stillColliding) continue;

      safe.push({ ...b, polygon: shiftedPoly, baseY: basePt.y * 0.65 });
    } else {
      safe.push({ ...b, baseY: basePt.y * 0.45 });
    }
  }
  return safe;
}

/**
 * Rich procedural fallback city generator: builds distinct skyscrapers,
 * commercial blocks, residential houses, parks, water canals & cross-roads
 * tightly composed along the track corridor for immediate scenic variety.
 */
function buildProceduralCityObjects(
  city: CityMeta,
  course: CourseDef,
  pts: GeoPoint[],
  normals: Array<{ x: number; z: number }>,
  seed: number
): {
  buildings: GeoBuilding[];
  crossRoads: GeoCrossRoad[];
  waterAreas: GeoWaterArea[];
  parks: GeoParkArea[];
} {
  const rng = seededRandom(seed);
  const buildings: GeoBuilding[] = [];
  const crossRoads: GeoCrossRoad[] = [];
  const waterAreas: GeoWaterArea[] = [];
  const parks: GeoParkArea[] = [];

  const tallCity =
    city.archStyle === 'neon_glass' ||
    city.archStyle === 'manhattan_grid' ||
    city.archStyle === 'dubai_tower' ||
    city.archStyle === 'asia_led' ||
    city.archStyle === 'taipei_neon' ||
    city.archStyle === 'futuristic_palm' ||
    city.archStyle === 'pacific_glass';

  const historicLow =
    city.archStyle === 'kyoto_machiya' ||
    city.archStyle === 'canal_gable' ||
    city.archStyle === 'roman_terracotta' ||
    city.archStyle === 'sandstone_pyramid';

  const n = pts.length;
  const bStride = Math.max(4, Math.floor(n / 68));

  for (let i = 0; i < n; i += bStride) {
    // Keep start/finish straight clear of giant clutter right at the arch
    if (i < 5 || i > n - 5) continue;
    const p = pts[i];
    const norm = normals[i];

    for (const side of [-1, 1]) {
      const isWaterfront = course.variant === 'waterfront' && side === 1;
      if (isWaterfront && rng() > 0.25) continue;
      if (rng() < 0.12) continue;

      const w = 11 + rng() * 14;
      const d = 10 + rng() * 12;
      const distOut = ROAD_HALF_WIDTH + 9.5 + d * 0.5 + rng() * 10;
      const cx = p.x + norm.x * side * distOut;
      const cz = p.z + norm.z * side * distOut;

      // Avoid placing right across another part of the track loop
      let tooClose = false;
      for (let j = 0; j < n; j += 8) {
        if (Math.hypot(cx - pts[j].x, cz - pts[j].z) < ROAD_HALF_WIDTH + Math.max(w, d) * 0.55 + 2.5) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      // Align polygon tangent to road
      const angle = Math.atan2(norm.x, norm.z);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const hw = w * 0.5;
      const hd = d * 0.5;
      const corners = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ].map(([lx, lz]) => ({
        x: cx + lx * cos - lz * sin,
        z: cz + lx * sin + lz * cos,
      }));

      let height: number;
      let kind: GeoBuilding['kind'];
      const roll = rng();
      if (tallCity) {
        if (roll < 0.52) {
          kind = 'skyscraper';
          height = 38 + rng() * 68;
        } else {
          kind = 'commercial';
          height = 16 + rng() * 20;
        }
      } else if (historicLow) {
        kind = roll < 0.35 ? 'commercial' : 'residential';
        height = 8 + rng() * 13;
      } else {
        if (roll < 0.24) {
          kind = 'skyscraper';
          height = 32 + rng() * 44;
        } else if (roll < 0.64) {
          kind = 'commercial';
          height = 14 + rng() * 16;
        } else {
          kind = 'residential';
          height = 9 + rng() * 10;
        }
      }

      buildings.push({
        id: `proc_${i}_${side}`,
        polygon: corners,
        height,
        baseY: p.y - 2.0,
        kind,
        tintIndex: Math.floor(rng() * 6),
        hasHelipad: kind === 'skyscraper' && rng() < 0.35,
        hasNeonSign: kind === 'commercial' && rng() < 0.55,
      });

      // Add a second skyline ring behind skyscrapers
      if (tallCity && rng() < 0.45) {
        const d2 = distOut + 26 + rng() * 18;
        const c2x = p.x + norm.x * side * d2;
        const c2z = p.z + norm.z * side * d2;
        let blocked = false;
        for (let j = 0; j < n; j += 10) {
          if (Math.hypot(c2x - pts[j].x, c2z - pts[j].z) < ROAD_HALF_WIDTH + 16) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          const bw = 15 + rng() * 18;
          const bd = 14 + rng() * 16;
          buildings.push({
            id: `proc2_${i}_${side}`,
            polygon: [
              { x: c2x - bw * 0.5, z: c2z - bd * 0.5 },
              { x: c2x + bw * 0.5, z: c2z - bd * 0.5 },
              { x: c2x + bw * 0.5, z: c2z + bd * 0.5 },
              { x: c2x - bw * 0.5, z: c2z + bd * 0.5 },
            ],
            height: 45 + rng() * 82,
            baseY: p.y - 3.0,
            kind: 'skyscraper',
            tintIndex: Math.floor(rng() * 6),
            hasHelipad: rng() < 0.3,
          });
        }
      }
    }
  }

  // Water strip for waterfront / coastal / canal cities
  if (
    course.variant === 'waterfront' ||
    city.id === 'amsterdam' ||
    city.id === 'singapore' ||
    city.id === 'sydney' ||
    city.id === 'rio' ||
    city.id === 'miami'
  ) {
    const waterLine: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < n; i += 6) {
      waterLine.push({
        x: pts[i].x + normals[i].x * 48,
        z: pts[i].z + normals[i].z * 48,
      });
    }
    waterAreas.push({ polygon: waterLine, isLine: true, width: 64 });
  }

  // Decorative park plazas inside track centroid
  let cx = 0;
  let cz = 0;
  for (const p of pts) {
    cx += p.x;
    cz += p.z;
  }
  cx /= n;
  cz /= n;
  parks.push({
    polygon: [
      { x: cx - 55, z: cz - 55 },
      { x: cx + 55, z: cz - 55 },
      { x: cx + 55, z: cz + 55 },
      { x: cx - 55, z: cz + 55 },
    ],
  });

  // Occasional cross-roads
  for (let i = Math.floor(n / 6); i < n; i += Math.floor(n / 4)) {
    const p = pts[i];
    const norm = normals[i];
    crossRoads.push({
      width: 9,
      points: [
        { x: p.x - norm.x * 45, z: p.z - norm.z * 45 },
        { x: p.x + norm.x * 45, z: p.z + norm.z * 45 },
      ],
    });
  }

  return { buildings, crossRoads, waterAreas, parks };
}

/**
 * Compute smooth closed track geometry from either OSRM LatLon array or course waypoints.
 */
function buildSplineTrack(
  course: CourseDef,
  city: CityMeta,
  rawLatLons: LatLon[],
  elevationSamples: number[] | null,
  roadSource: 'osrm' | 'fallback',
  elevationSource: 'open-meteo' | 'fallback'
): {
  points: GeoPoint[];
  tangents: Array<{ x: number; z: number }>;
  normals: Array<{ x: number; z: number }>;
  curvatures: number[];
  totalLength: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
} {
  // Compute origin centroid
  let originLat = 0;
  let originLon = 0;
  for (const p of rawLatLons) {
    originLat += p.lat;
    originLon += p.lon;
  }
  originLat /= rawLatLons.length;
  originLon /= rawLatLons.length;

  // Deduplicate closely spaced raw points
  const projected: Array<{ x: number; z: number }> = [];
  for (const ll of rawLatLons) {
    const p = projectLatLon(ll.lat, ll.lon, originLat, originLon);
    const prev = projected[projected.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) > 10) {
      projected.push(p);
    }
  }
  // Remove closing duplicate if near start
  if (projected.length > 3) {
    const first = projected[0];
    const last = projected[projected.length - 1];
    if (Math.hypot(first.x - last.x, first.z - last.z) < 16) {
      projected.pop();
    }
  }

  // Build baseline curve & scale down huge real loops slightly if > 1400m so laps feel brisk (~35-55s)
  const baseVectors = projected.map((p) => new THREE.Vector3(p.x, 0, p.z));
  let curve = new THREE.CatmullRomCurve3(baseVectors, true, 'catmullrom', 0.45);
  let len = curve.getLength();
  const targetMin = 820;
  const targetMax = 1350;
  let scale = 1.0;
  if (len > targetMax) scale = targetMax / len;
  else if (len < targetMin) scale = targetMin / len;

  if (Math.abs(scale - 1.0) > 0.02) {
    curve = new THREE.CatmullRomCurve3(
      baseVectors.map((v) => v.multiplyScalar(scale)),
      true,
      'catmullrom',
      0.45
    );
    len = curve.getLength();
  }

  const numPts = 220;
  const pts2d = curve.getSpacedPoints(numPts).slice(0, numPts);

  // Elevation profile: real Open-Meteo relative heights OR city-themed hills (e.g. San Francisco!)
  const elevProfile: number[] = [];
  const baseElev = elevationSamples ? Math.min(...elevationSamples) : 0;
  const elevAmpScale = city.id === 'sanfrancisco' ? 1.4 : 1.0;

  for (let i = 0; i < numPts; i++) {
    const t = i / numPts;
    let y = 0;
    if (elevationSamples && elevationSamples.length >= 4 && elevationSource === 'open-meteo') {
      const fIdx = t * elevationSamples.length;
      const i0 = Math.floor(fIdx) % elevationSamples.length;
      const i1 = (i0 + 1) % elevationSamples.length;
      const frac = fIdx - Math.floor(fIdx);
      const rawH = (elevationSamples[i0] * (1 - frac) + elevationSamples[i1] * frac - baseElev) * scale;
      y = Math.max(0, Math.min(24, rawH * elevAmpScale));
    } else {
      // Smooth scenic hills matching each city
      const hillAmp =
        city.id === 'sanfrancisco'
          ? 14.5
          : city.id === 'rio' || city.id === 'kyoto' || city.id === 'zurich'
            ? 6.5
            : course.variant === 'waterfront'
              ? 4.2
              : 2.8;
      y =
        Math.sin(t * Math.PI * 2) * hillAmp * 0.5 +
        Math.sin(t * Math.PI * 4 + 0.8) * hillAmp * 0.35 +
        hillAmp * 0.55;
      // Keep start/finish straight relatively flat
      const distFromStart = Math.min(t, 1 - t);
      const flatten = Math.min(1, distFromStart / 0.1);
      y *= flatten;
    }
    elevProfile.push(y);
  }

  // Multi-pass smoothing so roads never kink
  for (let pass = 0; pass < 3; pass++) {
    const copy = elevProfile.slice();
    for (let i = 0; i < numPts; i++) {
      const prev = copy[(i - 1 + numPts) % numPts];
      const curr = copy[i];
      const next = copy[(i + 1) % numPts];
      elevProfile[i] = prev * 0.25 + curr * 0.5 + next * 0.25;
    }
  }

  const points: GeoPoint[] = pts2d.map((v, i) => ({
    x: v.x,
    y: elevProfile[i],
    z: v.z,
  }));

  const tangents: Array<{ x: number; z: number }> = [];
  const normals: Array<{ x: number; z: number }> = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < numPts; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;

    const prev = points[(i - 1 + numPts) % numPts];
    const next = points[(i + 1) % numPts];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const d = Math.hypot(dx, dz) || 1;
    const tx = dx / d;
    const tz = dz / d;
    tangents.push({ x: tx, z: tz });
    // Right-hand normal in XZ plane
    normals.push({ x: -tz, z: tx });
  }

  // Signed curvature for hologram curve chevron signs & CPU braking
  const curvatures: number[] = [];
  const segLen = len / numPts;
  for (let i = 0; i < numPts; i++) {
    const tPrev = tangents[(i - 3 + numPts) % numPts];
    const tNext = tangents[(i + 3) % numPts];
    const cross = tPrev.x * tNext.z - tPrev.z * tNext.x;
    const dot = tPrev.x * tNext.x + tPrev.z * tNext.z;
    curvatures.push(Math.atan2(cross, dot) / Math.max(1, segLen * 6));
  }

  return {
    points,
    tangents,
    normals,
    curvatures,
    totalLength: len,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

/**
 * Synchronous deterministic track builder for instant tests & preview without network.
 */
export function buildFallbackTrackSync(courseId: BuiltTrackData['courseId']): BuiltTrackData {
  const course = getCourse(courseId);
  const city = getCity(course.cityId);
  const spline = buildSplineTrack(course, city, course.waypoints, null, 'fallback', 'fallback');
  const seed = hashString(course.id);
  const mapObjs = buildProceduralCityObjects(city, course, spline.points, spline.normals, seed);
  const n = spline.points.length;

  return {
    courseId: course.id,
    cityId: city.id,
    roadHalfWidth: ROAD_HALF_WIDTH,
    ...spline,
    rampIndices: [Math.floor(n * 0.28), Math.floor(n * 0.68)],
    itemBoxRows: [Math.floor(n * 0.14), Math.floor(n * 0.42), Math.floor(n * 0.64), Math.floor(n * 0.84)],
    coinArcs: [Math.floor(n * 0.08), Math.floor(n * 0.34), Math.floor(n * 0.54), Math.floor(n * 0.76)],
    ...mapObjs,
    landmarks: [],
    landmarkAnchors: buildLandmarkAnchors(city, spline.bounds, spline.points),
    source: { road: 'fallback', elevation: 'fallback', mapObjects: 'fallback' },
  };
}

/**
 * Full async Geo Engine: fetches OSRM road + Open-Meteo elevation + Overpass buildings/water/parks/landmarks.
 * Cached in memory so 2nd load of the same course is instant.
 */
export async function loadCourseGeoData(
  courseId: BuiltTrackData['courseId'],
  onProgress?: (p: GeoLoadProgress) => void,
  skipNetwork = false
): Promise<BuiltTrackData> {
  const cached = TRACK_CACHE.get(courseId);
  if (cached) {
    onProgress?.({
      stage: 'done',
      label: 'キャッシュから即時ロード完了',
      pct: 100,
      detail: `${cached.buildings.length}棟の3D建物を展開`,
    });
    return cached;
  }

  const course = getCourse(courseId);
  const city = getCity(course.cityId);

  if (skipNetwork) {
    const built = buildFallbackTrackSync(courseId);
    TRACK_CACHE.set(courseId, built);
    return built;
  }

  // Stage 1: OSRM Road Route
  onProgress?.({
    stage: 'road',
    label: 'Fetching Real Map Data...（道路データを取得中）',
    pct: 20,
    detail: `OSRM API: ${city.nameJa} / ${course.nameJa}`,
  });
  const osrmPts = await fetchOsrmRoad(course.waypoints);
  const rawLatLons = osrmPts ?? course.waypoints;
  const roadSource: 'osrm' | 'fallback' = osrmPts ? 'osrm' : 'fallback';

  // Stage 2: Open-Meteo Elevation
  onProgress?.({
    stage: 'elevation',
    label: 'Fetching Real Map Data...（標高データを解析中）',
    pct: 48,
    detail: roadSource === 'osrm' ? `道路ノード ${rawLatLons.length}点取得済` : '高精細フォールバック地形を適用',
  });
  const elevSamples = await fetchOpenMeteoElevation(rawLatLons);
  const elevSource: 'open-meteo' | 'fallback' = elevSamples ? 'open-meteo' : 'fallback';

  const spline = buildSplineTrack(course, city, rawLatLons, elevSamples, roadSource, elevSource);

  // Stage 3: Overpass Buildings / Water / Parks / Crossing Streets / Landmark relations
  onProgress?.({
    stage: 'buildings',
    label: 'Fetching Real Map Data...（建物・ランドマーク取得中）',
    pct: 74,
    detail: 'Overpass API: 建物・お堀・駅・史跡ポリゴンを抽出中',
  });

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  let originLat = 0;
  let originLon = 0;
  for (const p of rawLatLons) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
    originLat += p.lat;
    originLon += p.lon;
  }
  originLat /= rawLatLons.length;
  originLon /= rawLatLons.length;

  const osmObjects = await fetchOverpassMapObjects(
    { minLat, maxLat, minLon, maxLon },
    originLat,
    originLon
  );

  let mapObjs: {
    buildings: GeoBuilding[];
    crossRoads: GeoCrossRoad[];
    waterAreas: GeoWaterArea[];
    parks: GeoParkArea[];
    landmarks: GeoLandmarkFootprint[];
  };
  let mapSource: 'overpass' | 'fallback';

  if (osmObjects && (osmObjects.buildings.length >= 8 || osmObjects.landmarks.length > 0)) {
    mapObjs = {
      buildings: clearBuildingsFromTrack(osmObjects.buildings, spline.points),
      crossRoads: osmObjects.crossRoads,
      waterAreas: osmObjects.waterAreas,
      parks: osmObjects.parks,
      landmarks: osmObjects.landmarks,
    };
    mapSource = 'overpass';
  } else {
    mapObjs = {
      ...buildProceduralCityObjects(
        city,
        course,
        spline.points,
        spline.normals,
        hashString(course.id)
      ),
      landmarks: [],
    };
    mapSource = 'fallback';
  }

  onProgress?.({
    stage: 'mesh',
    label: '3Dワールド・ランドマークを生成中...',
    pct: 94,
    detail: `${mapObjs.buildings.length}棟・全長約${Math.round(spline.totalLength)}m`,
  });

  const n = spline.points.length;
  const built: BuiltTrackData = {
    courseId: course.id,
    cityId: city.id,
    roadHalfWidth: ROAD_HALF_WIDTH,
    ...spline,
    rampIndices: [Math.floor(n * 0.28), Math.floor(n * 0.68)],
    itemBoxRows: [Math.floor(n * 0.14), Math.floor(n * 0.42), Math.floor(n * 0.64), Math.floor(n * 0.84)],
    coinArcs: [Math.floor(n * 0.08), Math.floor(n * 0.34), Math.floor(n * 0.54), Math.floor(n * 0.76)],
    ...mapObjs,
    landmarkAnchors: buildLandmarkAnchors(city, spline.bounds, spline.points),
    source: {
      road: roadSource,
      elevation: elevSource,
      mapObjects: mapSource,
    },
  };

  TRACK_CACHE.set(courseId, built);

  onProgress?.({
    stage: 'done',
    label: 'コース構築完了！',
    pct: 100,
    detail: `${city.flag} ${city.nameJa} — ${course.nameJa}`,
  });

  return built;
}

/** Query track surface Y height & nearest spline index from XZ coordinates. */
export function sampleNearestTrackPoint(
  track: BuiltTrackData,
  x: number,
  z: number,
  hintIdx?: number
): { index: number; dist: number; signedOffset: number; point: GeoPoint; tangent: { x: number; z: number } } {
  const pts = track.points;
  const n = pts.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIdx !== undefined && hintIdx >= 0 && hintIdx < n) {
    // Fast local window search first
    const win = 16;
    for (let d = -win; d <= win; d++) {
      const i = (hintIdx + d + n) % n;
      const dx = x - pts[i].x;
      const dz = z - pts[i].z;
      const ds = dx * dx + dz * dz;
      if (ds < bestDistSq) {
        bestDistSq = ds;
        bestIdx = i;
      }
    }
    if (bestDistSq > 45 * 45) {
      // Fallback to full scan if far away
      for (let i = 0; i < n; i++) {
        const dx = x - pts[i].x;
        const dz = z - pts[i].z;
        const ds = dx * dx + dz * dz;
        if (ds < bestDistSq) {
          bestDistSq = ds;
          bestIdx = i;
        }
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const dx = x - pts[i].x;
      const dz = z - pts[i].z;
      const ds = dx * dx + dz * dz;
      if (ds < bestDistSq) {
        bestDistSq = ds;
        bestIdx = i;
      }
    }
  }

  const pt = pts[bestIdx];
  const norm = track.normals[bestIdx];
  const signedOffset = (x - pt.x) * norm.x + (z - pt.z) * norm.z;

  return {
    index: bestIdx,
    dist: Math.sqrt(bestDistSq),
    signedOffset,
    point: pt,
    tangent: track.tangents[bestIdx],
  };
}
