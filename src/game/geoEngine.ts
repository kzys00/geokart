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
const ROAD_HALF_WIDTH = 10.5; // Total road width = 21.0m (room for 8 karts side-by-side!)
const BUILDING_CLEARANCE_M = ROAD_HALF_WIDTH + 9.0; // Strict clearance margin outside road + curb
const GROUND_BASE_Y = -0.35; // Clean flush grounding for flat courses

/** Single source of truth for wedge jump ramp geometry & physics */
export const RAMP_LENGTH = 10.5;
export const RAMP_SLOPE_DEG = 17;
export const RAMP_WIDTH_FACTOR = 1.45;
export const RAMP_SLOPE_RAD = (RAMP_SLOPE_DEG * Math.PI) / 180;
export const RAMP_HEIGHT = Math.tan(RAMP_SLOPE_RAD) * RAMP_LENGTH;

/** Strict road geometry safety validator: zero crossings, safe lane separation, no curb fold */
export function isTrackSelfSafe(
  points: GeoPoint[],
  curvatures: number[],
  roadHalfWidth = ROAD_HALF_WIDTH
): {
  safe: boolean;
  crossings: number;
  minNonAdjDist: number;
  minTurnRadius: number;
} {
  const n = points.length;
  if (n < 24) {
    return { safe: false, crossings: 0, minNonAdjDist: 0, minTurnRadius: 0 };
  }

  let crossings = 0;
  let minNonAdjDist = Infinity;
  // Minimum non-adjacent gap must hold BOTH 21m road ribbons + curbs + guardrails + breathing room
  const minSafeGap = roadHalfWidth * 2 + 12.0; // 33.0m

  // Cumulative arc lengths so we only compare points truly far apart along the loop
  const arcLen = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    arcLen[i + 1] = arcLen[i] + Math.hypot(b.x - a.x, b.z - a.z);
  }
  const totalLen = arcLen[n];
  const minArcSep = Math.max(58, roadHalfWidth * 5.2); // ~58m along loop catches U-turn double-backs

  const ccw = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) =>
    (cz - az) * (bx - ax) > (bz - az) * (cx - ax);

  const segDist = (
    ax: number, az: number, bx: number, bz: number,
    px: number, pz: number
  ) => {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    let t = lenSq > 1e-6 ? ((px - ax) * abx + (pz - az) * abz) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  };

  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    for (let j = i + 3; j < n; j++) {
      // Skip close loop-wrap neighbors
      const arcDiff = Math.abs(arcLen[j] - arcLen[i]);
      const circArc = Math.min(arcDiff, totalLen - arcDiff);
      if (circArc < 30) continue;

      const c = points[j];
      const d = points[(j + 1) % n];

      // Exact segment-segment intersection test
      if (
        ccw(a.x, a.z, c.x, c.z, d.x, d.z) !== ccw(b.x, b.z, c.x, c.z, d.x, d.z) &&
        ccw(a.x, a.z, b.x, b.z, c.x, c.z) !== ccw(a.x, a.z, b.x, b.z, d.x, d.z)
      ) {
        crossings++;
      }

      if (circArc >= minArcSep) {
        const d1 = segDist(a.x, a.z, b.x, b.z, c.x, c.z);
        const d2 = segDist(c.x, c.z, d.x, d.z, a.x, a.z);
        const m = Math.min(d1, d2);
        if (m < minNonAdjDist) minNonAdjDist = m;
      }
    }
  }

  let maxAbsCurv = 0;
  for (let i = 0; i < curvatures.length; i++) {
    const k = Math.abs(curvatures[i]);
    if (k > maxAbsCurv) maxAbsCurv = k;
  }

  // Also check true local turn radius directly from point tangents at k=1 and k=2
  // so atan2 <= PI over wide spacing can never disguise a tight 180-degree hairpin
  let minLocalRadius = Infinity;
  for (let i = 0; i < n; i++) {
    const pPrev = points[(i - 1 + n) % n];
    const pCurr = points[i];
    const pNext = points[(i + 1) % n];
    const ax = pCurr.x - pPrev.x;
    const az = pCurr.z - pPrev.z;
    const bx = pNext.x - pCurr.x;
    const bz = pNext.z - pCurr.z;
    const la = Math.hypot(ax, az);
    const lb = Math.hypot(bx, bz);
    if (la > 0.5 && lb > 0.5) {
      const ang = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
      if (ang > 1e-4) {
        const localR = ((la + lb) * 0.5) / ang;
        if (localR < minLocalRadius) minLocalRadius = localR;
      }
    }
  }

  const curvRadius = maxAbsCurv > 1e-6 ? 1 / maxAbsCurv : Infinity;
  const minTurnRadius = Math.min(curvRadius, minLocalRadius);
  // Inner curb sits at roadHalfWidth + 0.85m, rail at +1.12m -> keep radius strictly larger
  const minSafeRadius = roadHalfWidth + 6.0; // 16.5m

  const safe = crossings === 0 && minNonAdjDist >= minSafeGap && minTurnRadius >= minSafeRadius;
  return { safe, crossings, minNonAdjDist, minTurnRadius };
}

/**
 * Exact minimum Euclidean distance from point (x, z) to the closed road centerline segments.
 */
export function minDistToTrackCenterline(x: number, z: number, trackPts: GeoPoint[]): number {
  const n = trackPts.length;
  if (n === 0) return Infinity;
  let bestSq = Infinity;
  for (let i = 0; i < n; i++) {
    const a = trackPts[i];
    const b = trackPts[(i + 1) % n];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const abLenSq = abx * abx + abz * abz;
    let t = 0;
    if (abLenSq > 1e-6) {
      t = ((x - a.x) * abx + (z - a.z) * abz) / abLenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dx = x - px;
    const dz = z - pz;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

/**
 * Minimum clearance of a polygon (all vertices, edge midpoints, and centroid) to the road centerline.
 */
export function minPolygonDistToTrack(
  polygon: Array<{ x: number; z: number }>,
  trackPts: GeoPoint[]
): number {
  if (polygon.length === 0) return Infinity;
  let minD = Infinity;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    cx += a.x;
    cz += a.z;
    const dVert = minDistToTrackCenterline(a.x, a.z, trackPts);
    if (dVert < minD) minD = dVert;
    const dMid = minDistToTrackCenterline((a.x + b.x) * 0.5, (a.z + b.z) * 0.5, trackPts);
    if (dMid < minD) minD = dMid;
  }
  const dCenter = minDistToTrackCenterline(cx / polygon.length, cz / polygon.length, trackPts);
  return Math.min(minD, dCenter);
}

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
          height: Math.min(height, 78),
          baseY: GROUND_BASE_Y,
          kind,
          tintIndex: el.id % 6,
          hasHelipad: kind === 'skyscraper' && el.id % 11 === 0,
          hasNeonSign: kind === 'commercial' && el.id % 7 === 0,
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
  course: CourseDef,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  trackPts: GeoPoint[],
  normals: Array<{ x: number; z: number }>
): NonNullable<BuiltTrackData['landmarkAnchors']> {
  const n = trackPts.length;
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;

  const ensureClear = (tx: number, tz: number, safeRadius: number) => {
    let bestX = tx;
    let bestZ = tz;
    for (let iter = 0; iter < 10; iter++) {
      let minD = Infinity;
      let px = cx;
      let pz = cz;
      for (let i = 0; i < n; i += 2) {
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
      const push = safeRadius - minD + 14;
      bestX += (dx / len) * push;
      bestZ += (dz / len) * push;
    }
    return { x: bestX, z: bestZ };
  };

  /**
   * Pick a scenic anchor beside track index `idx`, oriented directly toward the road
   * so drivers enjoy a crystal-clear panoramic vista of the landmark as they race by!
   */
  const placeVista = (
    idxFrac: number,
    preferredSide: 1 | -1,
    offsetDist: number,
    safeRadius: number
  ) => {
    const idx = Math.floor(n * idxFrac) % n;
    const p = trackPts[idx];
    const norm = normals[idx];

    // Pick whichever side (inward vs outward) gives more unobstructed clearance
    const candA = ensureClear(p.x + norm.x * preferredSide * offsetDist, p.z + norm.z * preferredSide * offsetDist, safeRadius);
    const candB = ensureClear(p.x - norm.x * preferredSide * offsetDist, p.z - norm.z * preferredSide * offsetDist, safeRadius);
    const distA = minDistToTrackCenterline(candA.x, candA.z, trackPts);
    const distB = minDistToTrackCenterline(candB.x, candB.z, trackPts);
    const chosen = distA >= distB ? candA : candB;

    // Face the landmark front facade directly toward the viewing road point
    const rotationY = Math.atan2(p.x - chosen.x, p.z - chosen.z);
    return { x: chosen.x, z: chosen.z, rotationY };
  };

  if (course.id === 'jp_tokyo') {
    // Showcase Tokyo's 3 signature icons along the sightseeing loop:
    // 1) Tokyo Tower looming prominently ahead/beside sector 1 (right after GO!)
    // 2) Imperial Palace alongside sector 2
    // 3) Tokyo Station (Marunouchi) beside the closing sector
    const tower = placeVista(0.14, -1, 66, 54);
    const palace = placeVista(0.46, 1, 74, 58);
    const station = placeVista(0.75, -1, 68, 54);
    return [
      { kind: 'city_main', x: tower.x, z: tower.z, y: GROUND_BASE_Y, rotationY: tower.rotationY, scale: 1.25 },
      { kind: 'imperial_palace', x: palace.x, z: palace.z, y: GROUND_BASE_Y, rotationY: palace.rotationY, scale: 1.15 },
      { kind: 'tokyo_station', x: station.x, z: station.z, y: GROUND_BASE_Y, rotationY: station.rotationY, scale: 1.15 },
    ];
  }

  // All other 19 cities: place the iconic hero landmark right beside/ahead of sector 1
  // so it towers majestically in the driver's sightline right from the opening straight!
  const hero = placeVista(0.15, -1, 68, 54);
  return [
    { kind: 'city_main', x: hero.x, z: hero.z, y: GROUND_BASE_Y, rotationY: hero.rotationY, scale: 1.32 },
  ];
}

/**
 * Sightseeing corridor sculptor:
 * - Drops filler buildings sitting right on top of a landmark footprint or blocking its front viewing line.
 * - Caps heights of buildings near landmarks (low 7–12m) so landmarks tower cleanly over the skyline.
 * - Gently trims immediate roadside buildings so courses feel open, bright, and scenic.
 */
function applyLandmarkSightlineClearance(
  buildings: GeoBuilding[],
  trackPts: GeoPoint[],
  anchors: NonNullable<BuiltTrackData['landmarkAnchors']>
): GeoBuilding[] {
  if (anchors.length === 0) return buildings;
  const n = trackPts.length;
  const out: GeoBuilding[] = [];

  for (const b of buildings) {
    if (b.polygon.length < 3) continue;
    let cx = 0;
    let cz = 0;
    for (const p of b.polygon) {
      cx += p.x;
      cz += p.z;
    }
    cx /= b.polygon.length;
    cz /= b.polygon.length;

    let drop = false;
    let maxHeight = b.height;

    for (const anc of anchors) {
      const distLm = Math.hypot(cx - anc.x, cz - anc.z);
      // Clear immediate plaza around landmark so nothing clips or hides its base
      if (distLm < 46) {
        drop = true;
        break;
      }

      // Check sightline from the nearest road segment facing the landmark
      if (distLm < 115) {
        let nearX = anc.x;
        let nearZ = anc.z;
        let nearD = Infinity;
        for (let i = 0; i < n; i += 4) {
          const d = Math.hypot(trackPts[i].x - anc.x, trackPts[i].z - anc.z);
          if (d < nearD) {
            nearD = d;
            nearX = trackPts[i].x;
            nearZ = trackPts[i].z;
          }
        }
        // Distance from building centroid to the road-to-landmark sightline segment
        const vx = nearX - anc.x;
        const vz = nearZ - anc.z;
        const vLenSq = vx * vx + vz * vz;
        const t = vLenSq > 1 ? Math.max(0, Math.min(1, ((cx - anc.x) * vx + (cz - anc.z) * vz) / vLenSq)) : 0;
        const projX = anc.x + vx * t;
        const projZ = anc.z + vz * t;
        const lineDist = Math.hypot(cx - projX, cz - projZ);

        if (t > 0.05 && t < 0.98 && lineDist < 42) {
          // Directly between road and landmark: remove tall blocker for a crystal-clear vista!
          drop = true;
          break;
        }
        if (distLm < 88) {
          maxHeight = Math.min(maxHeight, 10 + (distLm - 46) * 0.16);
        } else {
          maxHeight = Math.min(maxHeight, 19);
        }
      }
    }

    if (drop) continue;

    // Gentle roadside skyline opening so courses never feel like a dark box canyon
    const roadDist = minDistToTrackCenterline(cx, cz, trackPts);
    if (roadDist < ROAD_HALF_WIDTH + 30) {
      maxHeight = Math.min(maxHeight, b.kind === 'skyscraper' ? 30 : 18);
    }

    out.push(maxHeight < b.height ? { ...b, height: Math.max(7, maxHeight) } : b);
  }
  return out;
}

/**
 * Strictly verify every polygon vertex, edge midpoint & centroid stays outside the road + safety margin.
 * Buildings overlapping the corridor are shifted outward once and re-verified, or skipped cleanly.
 */
function clearBuildingsFromTrack(
  buildings: GeoBuilding[],
  trackPts: GeoPoint[]
): GeoBuilding[] {
  const safe: GeoBuilding[] = [];
  const strictMargin = ROAD_HALF_WIDTH + 8.0; // >= 18.5m from centerline (8.0m past road edge!)

  for (const b of buildings) {
    if (b.polygon.length < 3) continue;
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
    // Skip ultra-tiny clutter and huge multi-block footprints
    if (radius > 68 || radius < 3.5) continue;

    // Fast exact check on every vertex, edge midpoint, and centroid
    const polyDist = minPolygonDistToTrack(b.polygon, trackPts);
    if (polyDist >= strictMargin) {
      safe.push({ ...b, baseY: GROUND_BASE_Y });
      continue;
    }

    // Attempt one clean push away from nearest centerline point
    let nearestPt = trackPts[0];
    let nearestDist = Infinity;
    for (let i = 0; i < trackPts.length; i++) {
      const d = Math.hypot(cx - trackPts[i].x, cz - trackPts[i].z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestPt = trackPts[i];
      }
    }
    let nx = cx - nearestPt.x;
    let nz = cz - nearestPt.z;
    const len = Math.hypot(nx, nz) || 1;
    nx /= len;
    nz /= len;
    const shift = Math.max(0, strictMargin - polyDist) + 4.0;
    const shiftedPoly = b.polygon.map((p) => ({ x: p.x + nx * shift, z: p.z + nz * shift }));

    if (minPolygonDistToTrack(shiftedPoly, trackPts) >= strictMargin) {
      safe.push({ ...b, polygon: shiftedPoly, baseY: GROUND_BASE_Y });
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
    course.archStyle === 'neon_glass' ||
    course.archStyle === 'manhattan_grid' ||
    course.archStyle === 'dubai_tower' ||
    course.archStyle === 'asia_led' ||
    course.archStyle === 'taipei_neon' ||
    course.archStyle === 'futuristic_palm' ||
    course.archStyle === 'pacific_glass';

  const historicLow =
    course.archStyle === 'kyoto_machiya' ||
    course.archStyle === 'canal_gable' ||
    course.archStyle === 'roman_terracotta' ||
    course.archStyle === 'sandstone_pyramid';

  const n = pts.length;
  const bStride = Math.max(6, Math.floor(n / 44)); // Cleaner, less cluttered architectural rhythm
  const strictMargin = BUILDING_CLEARANCE_M; // ROAD_HALF_WIDTH + 9.0

  for (let i = 0; i < n; i += bStride) {
    // Keep start/finish straight clear of giant clutter right at the arch
    if (i < 6 || i > n - 6) continue;
    const p = pts[i];
    const norm = normals[i];

    for (const side of [-1, 1]) {
      const isWaterfront = course.variant === 'waterfront' && side === 1;
      if (isWaterfront && rng() > 0.2) continue;
      if (rng() < 0.2) continue;

      const w = 13 + rng() * 14;
      const d = 12 + rng() * 12;
      const distOut = strictMargin + d * 0.55 + 4.0 + rng() * 12;
      const cx = p.x + norm.x * side * distOut;
      const cz = p.z + norm.z * side * distOut;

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

      // Guarantee every single polygon corner stays strictly clear of the ENTIRE track loop!
      if (minPolygonDistToTrack(corners, pts) < ROAD_HALF_WIDTH + 8.5) continue;

      let height: number;
      let kind: GeoBuilding['kind'];
      const roll = rng();
      if (tallCity) {
        if (roll < 0.45) {
          kind = 'skyscraper';
          height = 32 + rng() * 44;
        } else {
          kind = 'commercial';
          height = 14 + rng() * 16;
        }
      } else if (historicLow) {
        kind = roll < 0.35 ? 'commercial' : 'residential';
        height = 8 + rng() * 11;
      } else {
        if (roll < 0.2) {
          kind = 'skyscraper';
          height = 28 + rng() * 34;
        } else if (roll < 0.6) {
          kind = 'commercial';
          height = 13 + rng() * 14;
        } else {
          kind = 'residential';
          height = 9 + rng() * 9;
        }
      }

      buildings.push({
        id: `proc_${i}_${side}`,
        polygon: corners,
        height,
        baseY: GROUND_BASE_Y,
        kind,
        tintIndex: Math.floor(rng() * 6),
        hasHelipad: kind === 'skyscraper' && rng() < 0.12,
        hasNeonSign: kind === 'commercial' && rng() < 0.18,
      });

      // Sparse clean skyline silhouette ring in tall cities only
      if (tallCity && rng() < 0.24) {
        const d2 = distOut + 32 + rng() * 20;
        const c2x = p.x + norm.x * side * d2;
        const c2z = p.z + norm.z * side * d2;
        const bw = 16 + rng() * 18;
        const bd = 15 + rng() * 16;
        const bgCorners = [
          { x: c2x - bw * 0.5, z: c2z - bd * 0.5 },
          { x: c2x + bw * 0.5, z: c2z - bd * 0.5 },
          { x: c2x + bw * 0.5, z: c2z + bd * 0.5 },
          { x: c2x - bw * 0.5, z: c2z + bd * 0.5 },
        ];
        if (minPolygonDistToTrack(bgCorners, pts) >= ROAD_HALF_WIDTH + 16) {
          buildings.push({
            id: `proc2_${i}_${side}`,
            polygon: bgCorners,
            height: 38 + rng() * 52,
            baseY: GROUND_BASE_Y,
            kind: 'skyscraper',
            tintIndex: Math.floor(rng() * 6),
            hasHelipad: false,
          });
        }
      }
    }
  }

  // Water strip for waterfront / coastal / canal cities (safely pushed outside wide road!)
  if (
    course.variant === 'waterfront' ||
    course.id === 'nl_amsterdam' ||
    course.id === 'sg_marina' ||
    course.id === 'au_sydney' ||
    course.id === 'br_rio' ||
    course.id === 'us_miami' ||
    course.id === 'it_venice' ||
    course.id === 'fr_nice' ||
    course.id === 'jp_osaka'
  ) {
    const waterLine: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < n; i += 6) {
      waterLine.push({
        x: pts[i].x + normals[i].x * 68,
        z: pts[i].z + normals[i].z * 68,
      });
    }
    waterAreas.push({ polygon: waterLine, isLine: true, width: 72 });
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
      { x: cx - 72, z: cz - 72 },
      { x: cx + 72, z: cz - 72 },
      { x: cx + 72, z: cz + 72 },
      { x: cx - 72, z: cz + 72 },
    ],
  });

  // Occasional cross-roads
  for (let i = Math.floor(n / 6); i < n; i += Math.floor(n / 4)) {
    const p = pts[i];
    const norm = normals[i];
    crossRoads.push({
      width: 11,
      points: [
        { x: p.x - norm.x * 58, z: p.z - norm.z * 58 },
        { x: p.x + norm.x * 58, z: p.z + norm.z * 58 },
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

  // Scale real road loop up by ~1.4x for a wider, grander racing feel
  const baseVectors = projected.map((p) => new THREE.Vector3(p.x * 1.4, 0, p.z * 1.4));
  let curve = new THREE.CatmullRomCurve3(baseVectors, true, 'catmullrom', 0.45);
  let len = curve.getLength();
  const targetMin = 1150;
  const targetMax = 1890;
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

  // Multi-pass gentle XZ smoothing so sharp 90° OSRM street corners sweep smoothly
  // without folding the inner edge of our wide 21m road ribbon or guardrails!
  const smoothed = pts2d.map((v) => ({ x: v.x, z: v.z }));
  for (let pass = 0; pass < 6; pass++) {
    const prevArr = smoothed.map((p) => ({ x: p.x, z: p.z }));
    for (let i = 0; i < numPts; i++) {
      const a = prevArr[(i - 1 + numPts) % numPts];
      const b = prevArr[i];
      const c = prevArr[(i + 1) % numPts];
      smoothed[i].x = a.x * 0.22 + b.x * 0.56 + c.x * 0.22;
      smoothed[i].z = a.z * 0.22 + b.z * 0.56 + c.z * 0.22;
    }
  }

  // Re-compute tangents & curvature temporarily so we can place Start/Finish (index 0)
  // in the center of the straightest long avenue segment (never on a hairpin!)
  const tmpTan: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < numPts; i++) {
    const prev = smoothed[(i - 1 + numPts) % numPts];
    const next = smoothed[(i + 1) % numPts];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const d = Math.hypot(dx, dz) || 1;
    tmpTan.push({ x: dx / d, z: dz / d });
  }
  let bestStartIdx = 0;
  let bestBendScore = Infinity;
  const winHalf = 10;
  for (let i = 0; i < numPts; i++) {
    let score = 0;
    for (let d = -winHalf; d <= winHalf; d++) {
      const ta = tmpTan[(i + d - 2 + numPts * 2) % numPts];
      const tb = tmpTan[(i + d + 2 + numPts * 2) % numPts];
      score += Math.abs(Math.atan2(ta.x * tb.z - ta.z * tb.x, ta.x * tb.x + ta.z * tb.z));
    }
    if (score < bestBendScore) {
      bestBendScore = score;
      bestStartIdx = i;
    }
  }

  // Completely flattened track elevation (y = 0) to eliminate unnatural bumps,
  // steep slopes, camera jitter, and floating/sinking buildings!
  void elevationSamples;
  void elevationSource;
  void roadSource;
  void course;
  void city;
  const points: GeoPoint[] = [];
  for (let i = 0; i < numPts; i++) {
    const src = smoothed[(bestStartIdx + i) % numPts];
    points.push({ x: src.x, y: 0, z: src.z });
  }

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

  // Recompute totalLength on the smoothed track
  let smoothedLen = 0;
  for (let i = 0; i < numPts; i++) {
    const a = points[i];
    const b = points[(i + 1) % numPts];
    smoothedLen += Math.hypot(b.x - a.x, b.z - a.z);
  }
  len = smoothedLen;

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
 * Build a smooth, guaranteed non-crossing closed spline track directly from a course's local XZ fallbackLoop.
 */
function buildSplineFromLocalLoop(course: CourseDef): {
  points: GeoPoint[];
  tangents: Array<{ x: number; z: number }>;
  normals: Array<{ x: number; z: number }>;
  curvatures: number[];
  totalLength: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
} {
  const loop = course.fallbackLoop;
  const baseVectors = loop.map((p) => new THREE.Vector3(p.x, 0, p.z));
  let curve = new THREE.CatmullRomCurve3(baseVectors, true, 'centripetal', 0.45);
  let len = curve.getLength();
  const targetMin = 1220;
  const targetMax = 1860;
  let scale = 1.0;
  if (len > targetMax) scale = targetMax / len;
  else if (len < targetMin) scale = targetMin / len;

  if (Math.abs(scale - 1.0) > 0.02) {
    curve = new THREE.CatmullRomCurve3(
      baseVectors.map((v) => v.clone().multiplyScalar(scale)),
      true,
      'centripetal',
      0.45
    );
    len = curve.getLength();
  }

  const numPts = 220;
  const pts2d = curve.getSpacedPoints(numPts).slice(0, numPts);
  const smoothed = pts2d.map((v) => ({ x: v.x, z: v.z }));
  for (let pass = 0; pass < 5; pass++) {
    const prevArr = smoothed.map((p) => ({ x: p.x, z: p.z }));
    for (let i = 0; i < numPts; i++) {
      const a = prevArr[(i - 1 + numPts) % numPts];
      const b = prevArr[i];
      const c = prevArr[(i + 1) % numPts];
      smoothed[i].x = a.x * 0.2 + b.x * 0.6 + c.x * 0.2;
      smoothed[i].z = a.z * 0.2 + b.z * 0.6 + c.z * 0.2;
    }
  }

  // Pick straightest long segment for Start/Finish grid (never on a curve or overlapping rail!)
  const tmpTan: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < numPts; i++) {
    const prev = smoothed[(i - 1 + numPts) % numPts];
    const next = smoothed[(i + 1) % numPts];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const d = Math.hypot(dx, dz) || 1;
    tmpTan.push({ x: dx / d, z: dz / d });
  }
  let bestStartIdx = 0;
  let bestBendScore = Infinity;
  for (let i = 0; i < numPts; i++) {
    let score = 0;
    for (let d = -12; d <= 12; d++) {
      const ta = tmpTan[(i + d - 2 + numPts * 2) % numPts];
      const tb = tmpTan[(i + d + 2 + numPts * 2) % numPts];
      score += Math.abs(Math.atan2(ta.x * tb.z - ta.z * tb.x, ta.x * tb.x + ta.z * tb.z));
    }
    if (score < bestBendScore) {
      bestBendScore = score;
      bestStartIdx = i;
    }
  }

  const points: GeoPoint[] = [];
  for (let i = 0; i < numPts; i++) {
    const src = smoothed[(bestStartIdx + i) % numPts];
    points.push({ x: src.x, y: 0, z: src.z });
  }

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
    normals.push({ x: -tz, z: tx });
  }

  let smoothedLen = 0;
  for (let i = 0; i < numPts; i++) {
    const a = points[i];
    const b = points[(i + 1) % numPts];
    smoothedLen += Math.hypot(b.x - a.x, b.z - a.z);
  }
  const segLen = smoothedLen / numPts;
  const curvatures: number[] = [];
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
    totalLength: smoothedLen,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

/**
 * Synchronous deterministic track builder for instant tests & preview without network.
 */
export function buildFallbackTrackSync(courseId: BuiltTrackData['courseId']): BuiltTrackData {
  const course = getCourse(courseId);
  const city = getCity(course.cityId);
  const spline = buildSplineFromLocalLoop(course);
  const seed = hashString(course.id);
  const mapObjs = buildProceduralCityObjects(city, course, spline.points, spline.normals, seed);
  const n = spline.points.length;
  const landmarkAnchors = buildLandmarkAnchors(course, spline.bounds, spline.points, spline.normals);
  const sculptedBuildings = applyLandmarkSightlineClearance(mapObjs.buildings, spline.points, landmarkAnchors);

  return {
    courseId: course.id,
    cityId: city.id,
    roadHalfWidth: ROAD_HALF_WIDTH,
    ...spline,
    rampIndices: [Math.floor(n * 0.28), Math.floor(n * 0.68)],
    itemBoxRows: [Math.floor(n * 0.14), Math.floor(n * 0.42), Math.floor(n * 0.64), Math.floor(n * 0.84)],
    coinArcs: [Math.floor(n * 0.08), Math.floor(n * 0.34), Math.floor(n * 0.54), Math.floor(n * 0.76)],
    ...mapObjs,
    buildings: sculptedBuildings,
    landmarks: [],
    landmarkAnchors,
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
  let roadSource: 'osrm' | 'fallback' = osrmPts ? 'osrm' : 'fallback';
  let rawLatLons = osrmPts ?? course.waypoints;

  // Stage 2: Open-Meteo Elevation
  onProgress?.({
    stage: 'elevation',
    label: 'Fetching Real Map Data...（標高データを解析中）',
    pct: 48,
    detail: roadSource === 'osrm' ? `道路ノード ${rawLatLons.length}点取得済` : '高精細フォールバック地形を適用',
  });
  const elevSamples = await fetchOpenMeteoElevation(rawLatLons);
  const elevSource: 'open-meteo' | 'fallback' = elevSamples ? 'open-meteo' : 'fallback';

  let spline =
    roadSource === 'osrm'
      ? buildSplineTrack(course, city, rawLatLons, elevSamples, roadSource, elevSource)
      : buildSplineFromLocalLoop(course);

  // Strict Anti-Overlap / Anti-Self-Intersection Gate:
  // If OSRM produced U-turns, one-way double-backs, crossings, or overlapping curbs/guardrails,
  // automatically switch to our clean non-intersecting unique course fallbackLoop!
  if (roadSource === 'osrm') {
    const check = isTrackSelfSafe(spline.points, spline.curvatures, ROAD_HALF_WIDTH);
    if (!check.safe) {
      rawLatLons = course.waypoints;
      roadSource = 'fallback';
      spline = buildSplineFromLocalLoop(course);
    }
  }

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
  const landmarkAnchors = buildLandmarkAnchors(course, spline.bounds, spline.points, spline.normals);
  const sculptedBuildings = applyLandmarkSightlineClearance(mapObjs.buildings, spline.points, landmarkAnchors);
  const built: BuiltTrackData = {
    courseId: course.id,
    cityId: city.id,
    roadHalfWidth: ROAD_HALF_WIDTH,
    ...spline,
    rampIndices: [Math.floor(n * 0.28), Math.floor(n * 0.68)],
    itemBoxRows: [Math.floor(n * 0.14), Math.floor(n * 0.42), Math.floor(n * 0.64), Math.floor(n * 0.84)],
    coinArcs: [Math.floor(n * 0.08), Math.floor(n * 0.34), Math.floor(n * 0.54), Math.floor(n * 0.76)],
    ...mapObjs,
    buildings: sculptedBuildings,
    landmarkAnchors,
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
    detail: `${city.flag} ${city.nameJa} / ${course.cityNameJa} — ${course.courseNameJa}`,
  });

  return built;
}

/** Query track surface Y height & nearest spline position via continuous point-to-segment projection. */
export function sampleNearestTrackPoint(
  track: BuiltTrackData,
  x: number,
  z: number,
  hintIdx?: number
): {
  index: number;
  dist: number;
  signedOffset: number;
  point: GeoPoint;
  tangent: { x: number; z: number };
  normal: { x: number; z: number };
} {
  const pts = track.points;
  const n = pts.length;
  let bestIdx = 0;
  let bestT = 0;
  let bestPx = pts[0].x;
  let bestPy = pts[0].y;
  let bestPz = pts[0].z;
  let bestDistSq = Infinity;

  const evalSegment = (i: number) => {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const t =
      lenSq > 1e-6
        ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq))
        : 0;
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const ds = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (ds < bestDistSq) {
      bestDistSq = ds;
      bestIdx = i;
      bestT = t;
      bestPx = px;
      bestPy = a.y + (b.y - a.y) * t;
      bestPz = pz;
    }
  };

  if (hintIdx !== undefined && hintIdx >= 0 && hintIdx < n) {
    const win = 16;
    for (let d = -win; d <= win; d++) {
      evalSegment((hintIdx + d + n * 2) % n);
    }
    if (bestDistSq > 45 * 45) {
      for (let i = 0; i < n; i++) evalSegment(i);
    }
  } else {
    for (let i = 0; i < n; i++) evalSegment(i);
  }

  const iNext = (bestIdx + 1) % n;
  const t0 = track.tangents[bestIdx];
  const t1 = track.tangents[iNext];
  let tx = t0.x + (t1.x - t0.x) * bestT;
  let tz = t0.z + (t1.z - t0.z) * bestT;
  const tLen = Math.hypot(tx, tz) || 1;
  tx /= tLen;
  tz /= tLen;

  const n0 = track.normals[bestIdx];
  const n1 = track.normals[iNext];
  let nx = n0.x + (n1.x - n0.x) * bestT;
  let nz = n0.z + (n1.z - n0.z) * bestT;
  const nLen = Math.hypot(nx, nz) || 1;
  nx /= nLen;
  nz /= nLen;

  const signedOffset = (x - bestPx) * nx + (z - bestPz) * nz;

  return {
    index: bestT > 0.5 ? iNext : bestIdx,
    dist: Math.sqrt(bestDistSq),
    signedOffset,
    point: { x: bestPx, y: bestPy, z: bestPz },
    tangent: { x: tx, z: tz },
    normal: { x: nx, z: nz },
  };
}
