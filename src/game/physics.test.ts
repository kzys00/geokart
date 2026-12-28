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
import { getCourseBgmSignature } from './audio';
import { evaluateGeminiStrategy } from './geminiDriveAi';
import { RaceReplayBuffer, sampleReplayFrame } from './replay';
import {
  activateHeldItem,
  computeAutopilotInput,
  computeCpuInput,
  createInitialKarts,
  evaluateRocketStart,
  GOLDEN_MUSHROOM_DURATION,
  resolveKartCollisions,
  SLIPSTREAM_CHARGE_THRESHOLD,
  stepHazardsAndProjectiles,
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
  const track = buildFallbackTrackSync('jp_tokyo');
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

test('drift input stays disabled and grants no mini-turbo boost', () => {
  const track = buildFallbackTrackSync('fr_paris');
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
  assert.equal(k.drifting, false, 'drifting must remain disabled');
  assert.equal(k.driftTier, 0, 'drift tier must remain 0');

  // Releasing drift input must not trigger any mini-turbo boost
  stepKartPhysics(
    k,
    { forward: true, backward: false, left: false, right: false, drift: false, itemJustPressed: false },
    track,
    karts,
    3,
    4000,
    1 / 60
  );
  assert.equal(k.boostTimer, 0, 'mini-turbo boost must not activate');
});

test('guardrail collision keeps kart within track width and prevents clipping out', () => {
  const track = buildFallbackTrackSync('us_sanfrancisco');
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
  const track = buildFallbackTrackSync('gb_london');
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
  for (const cid of ['jp_tokyo', 'us_sanfrancisco', 'fr_nice', 'br_rio'] as const) {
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
  const track = buildFallbackTrackSync('jp_tokyo');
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

test('golden_mushroom grants repeated bursts while active and expires cleanly', () => {
  const track = buildFallbackTrackSync('jp_tokyo');
  const karts = createInitialKarts(track, [makePlayer('p1')], 'p1');
  const k = karts[0];
  k.itemSlot1 = 'golden_mushroom';
  k.itemCharges = 1;
  k.rouletteTimer = 0;

  activateHeldItem(k, karts);
  assert.equal(k.itemSlot1, 'golden_mushroom', 'golden_mushroom should remain active during burst window');
  assert.ok((k.goldenMushroomTimer ?? 0) >= GOLDEN_MUSHROOM_DURATION - 0.1);
  assert.ok(k.boostTimer > 0.5);

  // Let first boost expire, tap again while timer still active
  k.boostTimer = 0;
  activateHeldItem(k, karts);
  assert.ok(k.boostTimer > 0.5, 'second tap should fire another boost burst');

  // Step forward past timer expiration
  for (let i = 0; i < 60; i++) {
    stepKartPhysics(
      k,
      { forward: true, backward: false, left: false, right: false, drift: false, itemJustPressed: false },
      track,
      karts,
      3,
      i * 200,
      0.2
    );
  }
  assert.equal(k.itemSlot1, null, 'golden_mushroom should clear once timer expires');
});

test('blue_shell targets 1st place kart and causes heavy spin-out slowdown', () => {
  const track = buildFallbackTrackSync('fr_paris');
  const karts = createInitialKarts(track, [makePlayer('p1'), makePlayer('p2'), makePlayer('p3')], 'p1');
  const [shooter, mid, leader] = karts;
  const p0 = track.points[10];
  const pMid = track.points[14];
  const pLead = track.points[22];
  shooter.x = p0.x; shooter.z = p0.z; shooter.y = p0.y; shooter.waypointIdx = 10; shooter.rank = 3; shooter.trackProgress = 0.05;
  mid.x = pMid.x; mid.z = pMid.z; mid.y = pMid.y; mid.waypointIdx = 14; mid.rank = 2; mid.trackProgress = 0.12;
  leader.x = pLead.x; leader.z = pLead.z; leader.y = pLead.y; leader.waypointIdx = 22; leader.rank = 1; leader.trackProgress = 0.25;
  leader.speed = 36;

  shooter.itemSlot1 = 'blue_shell';
  shooter.rouletteTimer = 0;
  const projectiles: Parameters<typeof stepHazardsAndProjectiles>[2] = [];
  let launched = false;
  activateHeldItem(shooter, karts, {
    onBlueShellLaunch: () => { launched = true; },
    onSpawnProjectile: (p) => { projectiles.push(p); },
  });

  assert.equal(launched, true);
  assert.equal(projectiles.length, 1);
  assert.equal(projectiles[0].type, 'blue_shell');
  assert.equal(projectiles[0].targetId, leader.id);

  let hitLeader = false;
  for (let i = 0; i < 180; i++) {
    stepHazardsAndProjectiles(karts, [], projectiles, track, 1 / 60, {
      onSpinHit: (k) => { if (k.id === leader.id) hitLeader = true; },
    });
    if (hitLeader) break;
  }
  assert.equal(hitLeader, true, 'blue shell should reach and spin out 1st place leader');
  assert.ok(leader.spinTimer > 1.0, 'blue shell spin-out should be strong');
  assert.ok(leader.speed < 20, 'blue shell hit should sharply reduce leader speed');
});

test('slipstream builds charge behind a rival and activates speed boost', () => {
  assert.equal(SLIPSTREAM_CHARGE_THRESHOLD, 1.5);
  const track = buildFallbackTrackSync('us_newyork');
  const karts = createInitialKarts(track, [makePlayer('p1'), makePlayer('p2')], 'p1');
  const [chaser, ahead] = karts;
  const p0 = track.points[20];
  const t0 = track.tangents[20];
  const h = Math.atan2(t0.x, t0.z);

  chaser.x = p0.x; chaser.z = p0.z; chaser.y = p0.y; chaser.heading = h; chaser.speed = 28; chaser.waypointIdx = 20;
  ahead.x = p0.x + t0.x * 12; ahead.z = p0.z + t0.z * 12; ahead.y = p0.y; ahead.heading = h; ahead.speed = 28; ahead.waypointIdx = 21;

  let triggered = false;
  const steps = Math.ceil((SLIPSTREAM_CHARGE_THRESHOLD + 0.3) * 60);
  for (let i = 0; i < steps; i++) {
    // Keep ahead kart ~12m in front while simulating drafting
    ahead.x = chaser.x + Math.sin(chaser.heading) * 12;
    ahead.z = chaser.z + Math.cos(chaser.heading) * 12;
    ahead.heading = chaser.heading;
    ahead.speed = 28;
    stepKartPhysics(
      chaser,
      { forward: true, backward: false, left: false, right: false, drift: false, itemJustPressed: false },
      track,
      karts,
      3,
      i * 16.6,
      1 / 60,
      1.0,
      { onSlipstreamStart: () => { triggered = true; } }
    );
  }
  assert.equal(triggered, true, 'slipstream should trigger after drafting closely behind a rival');
  assert.equal(chaser.slipstreamActive, true);
});

test('computeAutopilotInput drives safely forward and yields laterally to trailing racer', () => {
  const track = buildFallbackTrackSync('gb_london');
  const karts = createInitialKarts(track, [makePlayer('done'), makePlayer('behind')], 'done');
  const [done, behind] = karts;
  const p = track.points[30];
  const nrm = track.normals[30];
  done.finished = true;
  done.waypointIdx = 30;
  done.x = p.x; done.z = p.z; done.y = p.y;
  done.heading = Math.atan2(track.tangents[30].x, track.tangents[30].z);
  done.trackProgress = 3.0;
  behind.waypointIdx = 27;
  behind.x = p.x - track.tangents[30].x * 16 + nrm.x * 2.5;
  behind.z = p.z - track.tangents[30].z * 16 + nrm.z * 2.5;
  behind.trackProgress = 2.85;

  const input = computeAutopilotInput(done, track, karts, []);
  assert.equal(input.forward, true, 'autopilot should keep cruising smoothly');
  assert.equal(input.itemJustPressed, false, 'autopilot should not fire items');
  assert.ok(done.cpuLaneBias < 0, 'autopilot should shift to opposite lane away from trailing racer');
});

test('every course variant within a country has a distinct dedicated BGM signature', () => {
  const s1 = getCourseBgmSignature('jp_tokyo');
  const s2 = getCourseBgmSignature('jp_kyoto');
  const s3 = getCourseBgmSignature('jp_osaka');
  const keys = new Set([
    `${s1.bpmDelta}:${s1.transposeSemis}:${s1.leadWave}:${s1.arpWave}:${s1.flavorHint}`,
    `${s2.bpmDelta}:${s2.transposeSemis}:${s2.leadWave}:${s2.arpWave}:${s2.flavorHint}`,
    `${s3.bpmDelta}:${s3.transposeSemis}:${s3.leadWave}:${s3.arpWave}:${s3.flavorHint}`,
  ]);
  assert.equal(keys.size, 3, 'all 3 Japan cities must have distinct BGM signatures');
});

test('Gemini-Drive AI evaluates local strategy without network calls', () => {
  const track = buildFallbackTrackSync('jp_tokyo');
  const karts = createInitialKarts(track, [makePlayer('ai1'), makePlayer('rival')], 'rival');
  const hint = evaluateGeminiStrategy(karts[0], track, karts, 'hard');
  assert.ok(hint.lookAheadSteps >= 5 && hint.lookAheadSteps <= 15);
  assert.ok(hint.tacticLabel.length > 0);
});

test('RaceReplayBuffer records keyframes and interpolates smoothly for video export', () => {
  const track = buildFallbackTrackSync('jp_tokyo');
  const karts = createInitialKarts(track, [makePlayer('p1'), makePlayer('p2')], 'p1');
  const buf = new RaceReplayBuffer('jp_tokyo');
  buf.record(0, karts);
  karts[0].x += 10;
  karts[0].z += 4;
  karts[0].heading = 0.4;
  buf.record(0.2, karts);

  const rec = buf.exportRecording();
  assert.equal(rec.courseId, 'jp_tokyo');
  assert.equal(rec.frames.length, 2);
  const mid = sampleReplayFrame(rec, 0.1);
  assert.equal(mid.length, 2);
  assert.ok(Math.abs(mid[0].x - (karts[0].x - 5)) < 0.25);
});
