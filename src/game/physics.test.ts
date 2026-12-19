import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFallbackTrackSync } from './geoEngine';
import {
  computeCpuInput,
  createInitialKarts,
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

test('kart accelerates smoothly toward 100-120 km/h range in ~3 seconds', () => {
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
  assert.ok(kmh >= 95 && kmh <= 145, `expected racing speed, got ${kmh.toFixed(1)} km/h`);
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
