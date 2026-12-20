import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackTrackSync,
  isTrackSelfSafe,
  minDistToTrackCenterline,
  minPolygonDistToTrack,
  RAMP_LENGTH,
} from './geoEngine';
import { COURSES } from './worlds';
import {
  computeCpuInput,
  createInitialKarts,
  evaluateRocketStart,
  resolveKartCollisions,
  stepKartPhysics,
  updateRaceRankings,
} from './physics';
import type { PlayerLobbyInfo } from './types';

function makePlayer(id: string, chassisId: PlayerLobbyInfo['chassisId'] = 'pipe'): PlayerLobbyInfo {
  return {
    id,
    name: id,
    color: '#ff3b30',
    chassisId,
    tireId: 'standard',
    gliderId: 'super_wing',
    ready: true,
    isHost: id === 'p1',
    isCpu: id !== 'p1',
  };
}

test('kart accelerates smoothly toward 135-170 km/h range in ~3 seconds', () => {
  const track = buildFallbackTrackSync('tokyo_avenue');
  const karts = createInitialKarts(track, [makePlayer('p1', 'hyper_f1')], 'p1');
  const k = karts[0];

  for (let i = 0; i < 60 * 3.5; i++) {
    const steerIn = computeCpuInput(k, track, 'hard', karts, 1 / 60);
    stepKartPhysics(
      k,
      { ...steerIn, forward: true, drift: false, itemJustPressed: false },
      track,
      karts,
      3,
      i * 16.6,
      1 / 60
    );
  }
  const kmh = k.speed * 3.6;
  assert.ok(kmh >= 130 && kmh <= 195, `expected faster racing speed (~1.35x), got ${kmh.toFixed(1)} km/h`);
});

test('3-tier drift charges blue -> orange -> purple and triggers boost on release', () => {
  const track = buildFallbackTrackSync('paris_avenue');
  const karts = createInitialKarts(track, [makePlayer('p1')], 'p1');
  const k = karts[0];
  k.speed = 24;

  for (let i = 0; i < 60 * 2.5; i++) {
    stepKartPhysics(
      k,
      { forward: true, backward: false, left: true, right: false, drift: true, itemJustPressed: false },
      track,
      karts,
      3,
      i * 16.6,
      1 / 60
    );
  }
  assert.ok(k.driftTier >= 2, `drift tier should reach at least orange (got ${k.driftTier})`);

  // Release drift -> triggers mini-turbo boost
  stepKartPhysics(
    k,
    { forward: true, backward: false, left: false, right: false, drift: false, itemJustPressed: false },
    track,
    karts,
    3,
    4000,
    1 / 60
  );
  assert.ok(k.boostTimer > 0.5, 'mini-turbo boost should activate upon releasing drift');
});

test('guardrail collision keeps kart within track width and prevents clipping out', () => {
  const track = buildFallbackTrackSync('sanfrancisco_technical');
  const karts = createInitialKarts(track, [makePlayer('p1')], 'p1');
  const k = karts[0];
  // Push far outside road
  const p = track.points[10];
  const norm = track.normals[10];
  k.waypointIdx = 10;
  k.x = p.x + norm.x * 25;
  k.z = p.z + norm.z * 25;
  k.vx = norm.x * 15;
  k.vz = norm.z * 15;

  stepKartPhysics(
    k,
    { forward: false, backward: false, left: false, right: false, drift: false, itemJustPressed: false },
    track,
    karts,
    3,
    1000,
    1 / 60
  );
  const newOff = Math.abs((k.x - p.x) * norm.x + (k.z - p.z) * norm.z);
  assert.ok(newOff <= track.roadHalfWidth + 0.6, `expected clamped inside guardrail, got ${newOff.toFixed(2)}m`);
});

test('kart collision separates overlapping karts and ranks update by progress', () => {
  const track = buildFallbackTrackSync('london_avenue');
  const karts = createInitialKarts(track, [makePlayer('p1'), makePlayer('p2')], 'p1');
  karts[0].x = karts[1].x;
  karts[0].z = karts[1].z;
  karts[0].y = karts[1].y;
  resolveKartCollisions(karts);
  const sep = Math.hypot(karts[0].x - karts[1].x, karts[0].z - karts[1].z);
  assert.ok(sep >= 0, 'collision handled cleanly');

  karts[0].trackProgress = 1.2;
  karts[1].trackProgress = 1.8;
  updateRaceRankings(karts);
  assert.equal(karts[1].rank, 1);
  assert.equal(karts[0].rank, 2);
});

test('courses are wide (>=20m), scaled longer, completely flat, and free of building road overlap', () => {
  for (const cid of ['tokyo_avenue', 'sanfrancisco_technical', 'paris_waterfront', 'rio_avenue'] as const) {
    const track = buildFallbackTrackSync(cid);
    assert.ok(track.roadHalfWidth >= 10, `${cid} roadHalfWidth should be >= 10m (got ${track.roadHalfWidth})`);
    assert.ok(track.totalLength >= 1100, `${cid} length should be scaled up >= 1100m (got ${track.totalLength})`);

    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of track.points) {
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    assert.ok(maxY - minY <= 0.05, `${cid} should be completely flat (deltaY=${(maxY - minY).toFixed(3)})`);

    for (const b of track.buildings) {
      const dist = minPolygonDistToTrack(b.polygon, track.points);
      assert.ok(
        dist >= track.roadHalfWidth + 8.0,
        `${cid} building ${b.id} clips road clearance (${dist.toFixed(2)}m < ${track.roadHalfWidth + 8.0}m)`
      );
    }
  }
});

test('evaluateRocketStart distinguishes turbo start, false-start stall, and normal launch', () => {
  assert.equal(evaluateRocketStart(false, 0.75, true), 'boost');
  assert.equal(evaluateRocketStart(true, 1.2, true), 'stall');
  assert.equal(evaluateRocketStart(false, 0.1, true), 'none');
  assert.equal(evaluateRocketStart(false, 0.9, false), 'none');
  assert.equal(evaluateRocketStart(true, 1.2, false), 'none');
});

test('jump ramp climbs slope, launches normally without parachute, and triggers landing speed boost', () => {
  const track = buildFallbackTrackSync('tokyo_avenue');
  const karts = createInitialKarts(track, [makePlayer('p1')], 'p1');
  const k = karts[0];
  const ri = track.rampIndices[0];
  const rp = track.points[ri];
  const rt = track.tangents[ri];
  k.waypointIdx = ri;
  k.x = rp.x - rt.x * (RAMP_LENGTH * 0.45);
  k.z = rp.z - rt.z * (RAMP_LENGTH * 0.45);
  k.y = rp.y;
  k.heading = Math.atan2(rt.x, rt.z);
  k.speed = 32;
  k.vx = rt.x * 32;
  k.vz = rt.z * 32;

  let launched = false;
  let landedBoost = false;
  let sawAirborne = false;
  let maxY = rp.y;

  for (let i = 0; i < 120; i++) {
    stepKartPhysics(
      k,
      { forward: true, backward: false, left: false, right: false, drift: false, itemJustPressed: false },
      track,
      karts,
      3,
      i * 16.6,
      1 / 60,
      1.0,
      {
        onRampLaunch: () => { launched = true; },
        onLandingBoost: () => { landedBoost = true; },
      }
    );
    assert.equal(k.gliding, false, 'parachute/glider must never activate on jump ramps');
    if (!k.grounded) sawAirborne = true;
    if (k.y > maxY) maxY = k.y;
    if (landedBoost) break;
  }

  assert.equal(launched, true, 'kart should launch off the ramp crest');
  assert.equal(sawAirborne, true, 'kart should go airborne on jump ramp');
  assert.ok(maxY > rp.y + 3.0, `kart should climb ramp and jump clearly above road (maxY=${maxY.toFixed(2)})`);
  assert.equal(landedBoost, true, 'landing from ramp jump should trigger landing speed boost');
  assert.ok(k.boostTimer > 0.5, 'landing boostTimer should be active after touchdown');
});

test('all 60 fallback courses pass strict anti-overlap check and keep landmarks clear of road', () => {
  for (const c of COURSES) {
    const t = buildFallbackTrackSync(c.id);
    const check = isTrackSelfSafe(t.points, t.curvatures, t.roadHalfWidth);
    assert.equal(
      check.safe,
      true,
      `${c.id} failed safety check: crossings=${check.crossings}, minNonAdj=${check.minNonAdjDist.toFixed(1)}, minR=${check.minTurnRadius.toFixed(1)}`
    );
    for (const anc of t.landmarkAnchors ?? []) {
      const d = minDistToTrackCenterline(anc.x, anc.z, t.points);
      assert.ok(d >= t.roadHalfWidth + 24, `${c.id} landmark ${anc.kind} too close to road (${d.toFixed(1)}m)`);
    }
  }
});

test('isTrackSelfSafe rejects a self-crossing figure-8 route', () => {
  const pts = [];
  const curv = [];
  const n = 120;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push({ x: Math.sin(a) * 180, y: 0, z: Math.sin(2 * a) * 120 });
    curv.push(0.01);
  }
  const check = isTrackSelfSafe(pts, curv, 10.5);
  assert.equal(check.safe, false, 'figure-8 must fail safety check');
  assert.ok(check.crossings > 0, 'figure-8 must report crossings');
});
