/**
 * Pure local "Gemini-Drive AI" tactical driving engine (ZERO external API keys / ZERO fetch calls).
 *
 * Capabilities:
 * - Multi-point spline lookahead & curvature anticipation (apex hugging + smooth corner exits)
 * - Dynamic kart collision avoidance & banana/hazard dodging
 * - Opportunistic slipstream drafting behind nearby rivals on straights/gentle bends
 * - Context-aware item usage (shells aligned with targets, blue shell when chasing 1st,
 *   mushrooms on straights/off-road, rapid golden mushroom bursts, defensive banana drops)
 * - Safe, courteous post-finish autopilot that yields the racing line to racers still finishing
 */

import type {
  AiStrategyHint,
  BuiltTrackData,
  CpuDifficulty,
  HazardEntity,
  InputState,
  KartState,
} from './types';

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function findNearestIndexLocal(track: BuiltTrackData, x: number, z: number, hintIdx: number): {
  idx: number;
  signedOffset: number;
  distSq: number;
} {
  const n = track.points.length;
  let bestIdx = ((hintIdx % n) + n) % n;
  let bestDistSq = Infinity;
  const searchRadius = 24;

  for (let delta = -searchRadius; delta <= searchRadius; delta++) {
    const i = ((hintIdx + delta) % n + n) % n;
    const p = track.points[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
    }
  }

  const bp = track.points[bestIdx];
  const bn = track.normals[bestIdx];
  const signedOffset = (x - bp.x) * bn.x + (z - bp.z) * bn.z;
  return { idx: bestIdx, signedOffset, distSq: bestDistSq };
}

/** Sample average & peak signed curvature over an upcoming lookahead window. */
function analyzeUpcomingCorner(
  track: BuiltTrackData,
  startIdx: number,
  windowSteps: number
): { avgCurv: number; peakCurv: number; absPeak: number } {
  const n = track.curvatures.length;
  let sum = 0;
  let peak = 0;
  let absPeak = 0;
  for (let i = 1; i <= windowSteps; i++) {
    const c = track.curvatures[(startIdx + i) % n] ?? 0;
    sum += c;
    const ac = Math.abs(c);
    if (ac > absPeak) {
      absPeak = ac;
      peak = c;
    }
  }
  return { avgCurv: sum / Math.max(1, windowSteps), peakCurv: peak, absPeak };
}

/**
 * Compute live Gemini-Drive AI strategy hint purely from track geometry & racer telemetry.
 */
export function evaluateGeminiStrategy(
  kart: KartState,
  track: BuiltTrackData,
  allKarts: KartState[],
  difficulty: CpuDifficulty
): AiStrategyHint {
  const corner = analyzeUpcomingCorner(track, kart.waypointIdx, 18);
  const maxLane = Math.max(3.6, track.roadHalfWidth - 2.8);

  // Finished autopilot yields smoothly to any trailing unfinished racer
  if (kart.finished) {
    const trailing = allKarts.find(
      (other) =>
        other.id !== kart.id &&
        !other.finished &&
        other.trackProgress < kart.trackProgress &&
        Math.hypot(other.x - kart.x, other.z - kart.z) < 46
    );
    if (trailing) {
      const nt = findNearestIndexLocal(track, trailing.x, trailing.z, trailing.waypointIdx);
      const yieldSide = nt.signedOffset >= 0 ? -maxLane * 0.82 : maxLane * 0.82;
      return {
        lookAheadSteps: 11,
        laneBias: yieldSide,
        itemAggression: 0,
        gapJumpConfidence: 0.5,
        tacticLabel: '譲り巡航',
      };
    }
    const apexBias = corner.absPeak > 0.012 ? Math.sign(corner.peakCurv) * maxLane * 0.45 : maxLane * 0.65;
    return {
      lookAheadSteps: 10,
      laneBias: apexBias,
      itemAggression: 0,
      gapJumpConfidence: 0.5,
      tacticLabel: corner.absPeak > 0.012 ? '滑らか観戦' : '外周クルーズ',
    };
  }

  // Racing AI: apex hugging on corners, slipstream hunting on straights
  const isHard = difficulty === 'hard';
  const isEasy = difficulty === 'easy';
  const baseLook = isHard ? 7 : isEasy ? 12 : 9;

  if (!isEasy && corner.absPeak < 0.014) {
    const draftTarget = allKarts.find((other) => {
      if (other.id === kart.id || other.finished) return false;
      const d = Math.hypot(other.x - kart.x, other.z - kart.z);
      if (d < 5 || d > 28) return false;
      const fwdDot =
        (other.x - kart.x) * Math.sin(kart.heading) + (other.z - kart.z) * Math.cos(kart.heading);
      return fwdDot > 4;
    });
    if (draftTarget) {
      const nd = findNearestIndexLocal(track, draftTarget.x, draftTarget.z, draftTarget.waypointIdx);
      return {
        lookAheadSteps: baseLook,
        laneBias: Math.max(-maxLane, Math.min(maxLane, nd.signedOffset)),
        itemAggression: isHard ? 0.92 : 0.72,
        gapJumpConfidence: 0.85,
        tacticLabel: 'スリップ狙い',
      };
    }
  }

  if (corner.absPeak > 0.014) {
    const apexStrength = isHard ? 0.76 : isEasy ? 0.25 : 0.56;
    const apexLane = Math.sign(corner.peakCurv) * maxLane * apexStrength;
    return {
      lookAheadSteps: Math.max(6, baseLook - 1),
      laneBias: apexLane,
      itemAggression: isHard ? 0.88 : isEasy ? 0.35 : 0.65,
      gapJumpConfidence: 0.8,
      tacticLabel: 'イン側攻め',
    };
  }

  // Straight-line pacing with slight spread so packs look natural
  const spread = ((kart.id.charCodeAt(kart.id.length - 1) || 0) % 5 - 2) * (maxLane * 0.22);
  return {
    lookAheadSteps: baseLook + 1,
    laneBias: Math.max(-maxLane, Math.min(maxLane, spread)),
    itemAggression: isHard ? 0.95 : isEasy ? 0.35 : 0.7,
    gapJumpConfidence: 0.9,
    tacticLabel: '全開ストレート',
  };
}

/**
 * Compute smooth, safe post-finish Autopilot steering/drift inputs.
 */
export function computeGeminiAutopilotInput(
  kart: KartState,
  track: BuiltTrackData,
  allKarts: KartState[],
  hazards: HazardEntity[] = []
): InputState {
  const strategy = evaluateGeminiStrategy(kart, track, allKarts, 'normal');
  kart.aiStrategy = strategy;

  const n = track.points.length;
  const maxLane = Math.max(4.0, track.roadHalfWidth - 2.6);
  const targetIdx = (kart.waypointIdx + Math.round(strategy.lookAheadSteps)) % n;
  const pt = track.points[targetIdx];
  const norm = track.normals[targetIdx];

  let safeLane = strategy.laneBias;

  // Dodge nearby hazards smoothly
  for (const h of hazards) {
    const dist = Math.hypot(h.x - kart.x, h.z - kart.z);
    if (dist < 24) {
      const nh = findNearestIndexLocal(track, h.x, h.z, kart.waypointIdx);
      if (Math.abs(nh.signedOffset - safeLane) < 4.8) {
        safeLane = nh.signedOffset >= 0 ? -maxLane * 0.82 : maxLane * 0.82;
        kart.aiStrategy = { ...strategy, tacticLabel: '安全回避' };
      }
    }
  }

  // Keep lateral buffer from nearby active racers so autopilot never blocks them
  const nearestSelf = findNearestIndexLocal(track, kart.x, kart.z, kart.waypointIdx);
  for (const other of allKarts) {
    if (other.id === kart.id || other.finished) continue;
    const dist = Math.hypot(other.x - kart.x, other.z - kart.z);
    if (dist < 18) {
      const no = findNearestIndexLocal(track, other.x, other.z, other.waypointIdx);
      if (Math.abs(no.signedOffset - safeLane) < 5.0) {
        safeLane = no.signedOffset >= 0 ? -maxLane * 0.85 : maxLane * 0.85;
        kart.aiStrategy = { ...strategy, tacticLabel: '譲り巡航' };
      }
    }
  }

  const clampedLane = Math.max(-maxLane, Math.min(maxLane, safeLane));
  kart.cpuLaneBias += (clampedLane - kart.cpuLaneBias) * 0.085;

  const tx = pt.x + norm.x * kart.cpuLaneBias;
  const tz = pt.z + norm.z * kart.cpuLaneBias;
  const desiredHeading = Math.atan2(tx - kart.x, tz - kart.z);
  const diff = normalizeAngle(desiredHeading - kart.heading);

  return {
    forward: true,
    backward: false,
    left: diff > 0.065,
    right: diff < -0.065,
    drift: Math.abs(diff) > 0.48 && Math.abs(nearestSelf.signedOffset) < maxLane * 0.88 && kart.speed > 21,
    itemJustPressed: false,
  };
}

/**
 * Full Gemini-Drive AI controller for CPU racers.
 */
export function computeGeminiCpuInput(
  kart: KartState,
  track: BuiltTrackData,
  difficulty: CpuDifficulty,
  allKarts: KartState[],
  dt: number,
  hazards: HazardEntity[] = []
): InputState {
  if (kart.finished) {
    return computeGeminiAutopilotInput(kart, track, allKarts, hazards);
  }

  const n = track.points.length;
  const maxLane = Math.max(3.6, track.roadHalfWidth - 3.0);

  kart.cpuDecisionTimer -= dt;
  if (kart.cpuDecisionTimer <= 0 || !kart.aiStrategy) {
    kart.cpuDecisionTimer =
      difficulty === 'hard' ? 0.35 + Math.random() * 0.25 : 0.65 + Math.random() * 0.45;
    kart.aiStrategy = evaluateGeminiStrategy(kart, track, allKarts, difficulty);
  }

  const strategy = kart.aiStrategy;
  const lookAhead = Math.round(strategy.lookAheadSteps);
  const targetIdx = (kart.waypointIdx + lookAhead) % n;
  const pt = track.points[targetIdx];
  const norm = track.normals[targetIdx];
  const upcoming = analyzeUpcomingCorner(track, kart.waypointIdx, 14);

  let desiredLane = strategy.laneBias;

  // Smooth lateral avoidance for closely clustered karts ahead (unless slipstream drafting!)
  if (strategy.tacticLabel !== 'スリップ狙い') {
    for (const other of allKarts) {
      if (other.id === kart.id || other.finished) continue;
      const dx = other.x - kart.x;
      const dz = other.z - kart.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 10) {
        const fwdDot = dx * Math.sin(kart.heading) + dz * Math.cos(kart.heading);
        if (fwdDot > 0.5 && fwdDot < 8.5) {
          const no = findNearestIndexLocal(track, other.x, other.z, other.waypointIdx);
          if (Math.abs(no.signedOffset - desiredLane) < 3.6) {
            desiredLane = no.signedOffset >= 0 ? Math.max(-maxLane, no.signedOffset - 5.2) : Math.min(maxLane, no.signedOffset + 5.2);
          }
        }
      }
    }
  }

  // Reactive banana / hazard dodge override
  for (const h of hazards) {
    const dx = h.x - kart.x;
    const dz = h.z - kart.z;
    const d = Math.hypot(dx, dz);
    if (d < 22) {
      const fwdDot = dx * Math.sin(kart.heading) + dz * Math.cos(kart.heading);
      if (fwdDot > 1.2) {
        const nh = findNearestIndexLocal(track, h.x, h.z, kart.waypointIdx);
        desiredLane = nh.signedOffset >= 0 ? -maxLane * 0.78 : maxLane * 0.78;
        break;
      }
    }
  }

  // Smooth lane interpolation avoids robotic jitter
  kart.cpuLaneBias += (Math.max(-maxLane, Math.min(maxLane, desiredLane)) - kart.cpuLaneBias) * Math.min(1, dt * 5.2);

  const tx = pt.x + norm.x * kart.cpuLaneBias;
  const tz = pt.z + norm.z * kart.cpuLaneBias;
  const desiredHeading = Math.atan2(tx - kart.x, tz - kart.z);
  const diff = normalizeAngle(desiredHeading - kart.heading);

  const sharpTurn = Math.abs(diff) > 0.3 || upcoming.absPeak > 0.022;
  const shouldDrift = difficulty !== 'easy' && sharpTurn && kart.speed > 18 && kart.grounded && Math.abs(diff) > 0.19;

  // Smart context-aware item usage
  const agg = strategy.itemAggression;
  let itemJustPressed = false;
  if (kart.itemSlot1 && kart.rouletteTimer <= 0) {
    const isStraight = upcoming.absPeak < 0.014 && Math.abs(diff) < 0.22;
    if (kart.itemSlot1 === 'golden_mushroom') {
      if ((kart.goldenMushroomTimer ?? 0) <= 0 || (isStraight && kart.boostTimer < 0.35)) {
        itemJustPressed = true;
      }
    } else if (kart.itemSlot1 === 'blue_shell') {
      // Hold blue shell while in 1st; unleash when trailing a rival in 1st!
      if (kart.rank > 1) {
        const leader = allKarts.find((k) => !k.finished && k.rank === 1);
        const leaderDist = leader ? Math.hypot(leader.x - kart.x, leader.z - kart.z) : 999;
        if (leaderDist < 190 || Math.random() < 0.045 * agg + 0.012) {
          itemJustPressed = true;
        }
      }
    } else if (kart.itemSlot1 === 'mushroom' || kart.itemSlot1 === 'triple_mushroom') {
      if (kart.offTrack || (isStraight && Math.random() < 0.12 * agg + 0.025)) {
        itemJustPressed = true;
      }
    } else if (kart.itemSlot1 === 'star') {
      const crowded = allKarts.filter(
        (other) => other.id !== kart.id && !other.finished && Math.hypot(other.x - kart.x, other.z - kart.z) < 18
      ).length;
      if (crowded >= 1 || kart.offTrack || Math.random() < 0.04 * agg) {
        itemJustPressed = true;
      }
    } else if (kart.itemSlot1 === 'green_shell' || kart.itemSlot1 === 'red_shell') {
      const hasAhead = allKarts.some((other) => {
        if (other.id === kart.id || other.finished) return false;
        const dx = other.x - kart.x;
        const dz = other.z - kart.z;
        const d = Math.hypot(dx, dz);
        if (d > (kart.itemSlot1 === 'red_shell' ? 58 : 34)) return false;
        const fwdDot = dx * Math.sin(kart.heading) + dz * Math.cos(kart.heading);
        if (fwdDot <= 2) return false;
        const ang = Math.abs(normalizeAngle(Math.atan2(dx, dz) - kart.heading));
        return kart.itemSlot1 === 'red_shell' ? ang < 0.65 : ang < 0.18;
      });
      if (hasAhead && Math.random() < 0.45 * agg + 0.12) {
        itemJustPressed = true;
      }
    } else if (kart.itemSlot1 === 'banana') {
      const chasedClosely = allKarts.some((other) => {
        if (other.id === kart.id || other.finished) return false;
        const dx = other.x - kart.x;
        const dz = other.z - kart.z;
        const d = Math.hypot(dx, dz);
        if (d > 22) return false;
        const fwdDot = dx * Math.sin(kart.heading) + dz * Math.cos(kart.heading);
        return fwdDot < -1.5;
      });
      if (chasedClosely || (kart.rank === 1 && Math.random() < 0.05 * agg)) {
        itemJustPressed = true;
      }
    }
  }

  return {
    forward: true,
    backward: false,
    left: diff > 0.068,
    right: diff < -0.068,
    drift: shouldDrift,
    itemJustPressed,
  };
}
