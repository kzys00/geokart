import { computeKartPhysics, ITEM_META, rollWeightedItem } from './catalog';
import {
  RAMP_HEIGHT,
  RAMP_LENGTH,
  RAMP_SLOPE_RAD,
  RAMP_WIDTH_FACTOR,
  sampleNearestTrackPoint,
} from './geoEngine';
import type {
  BuiltTrackData,
  CoinState,
  CpuDifficulty,
  HazardEntity,
  InputState,
  ItemBoxState,
  KartState,
  PlayerLobbyInfo,
  ProjectileEntity,
} from './types';

const GRAVITY = 28.0;
const KART_RADIUS = 1.15;
const GUARDRAIL_LIMIT_PAD = 0.05; // Kart wheels kiss the curb right up to the visual rail at hw + 0.92

/**
 * Pure countdown Rocket Start evaluator:
 * - Held continuously from early countdown (e.g. from "3" onward) -> false start 'stall'
 * - Holding at GO! after pressing shortly before "1" -> turbo 'boost'
 * - Otherwise -> 'none' (normal instant launch)
 */
export function evaluateRocketStart(
  heldFromEarly: boolean,
  windowHoldSec: number,
  holdingAtGo: boolean
): 'boost' | 'stall' | 'none' {
  if (!holdingAtGo) return 'none';
  if (heldFromEarly) return 'stall';
  if (windowHoldSec >= 0.28) return 'boost';
  return 'none';
}

export function normalizeAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

export function createInitialKarts(
  track: BuiltTrackData,
  players: PlayerLobbyInfo[],
  localPlayerId: string
): KartState[] {
  const n = track.points.length;
  return players.map((p, idx) => {
    const row = Math.floor(idx / 4);
    const col = idx % 4;
    const splineIdx = (n - 3 - row * 2 - (col % 2 === 1 ? 1 : 0) + n * 4) % n;
    const pt = track.points[splineIdx];
    const tan = track.tangents[splineIdx];
    const norm = track.normals[splineIdx];
    const latOffset = (col - 1.5) * 4.2;
    const heading = Math.atan2(tan.x, tan.z);

    return {
      id: p.id,
      name: p.name,
      color: p.color,
      chassisId: p.chassisId,
      tireId: p.tireId,
      gliderId: p.gliderId,
      isCpu: p.isCpu,
      isLocal: p.id === localPlayerId,

      x: pt.x + norm.x * latOffset,
      y: pt.y,
      z: pt.z + norm.z * latOffset,
      vx: 0,
      vy: 0,
      vz: 0,
      heading,
      speed: 0,
      steerAngle: 0,
      grounded: true,
      gliding: false,
      rampJumpPending: false,

      drifting: false,
      driftDir: 0,
      driftCharge: 0,
      driftTier: 0,
      hopTimer: 0,

      rocketCharge: 0,
      rocketTriggered: false,
      rocketState: 'none',
      rocketFxTimer: 0,

      boostTimer: 0,
      boostStrength: 1.0,
      slowTimer: 0,
      spinTimer: 0,
      invulnTimer: 0,
      starTimer: 0,
      wrongWay: false,
      offTrack: false,

      itemSlot1: null,
      itemSlot2: null,
      itemCharges: 0,
      goldenMushroomTimer: 0,
      rouletteTimer: 0,
      rouletteDisplay: null,
      coins: 0,

      slipstreamCharge: 0,
      slipstreamActive: false,

      lap: 1,
      waypointIdx: splineIdx,
      sectorMask: 0,
      trackProgress: -0.02 - row * 0.012,
      maxProgressReached: -0.02 - row * 0.012,
      finished: false,
      finishTimeMs: null,
      rank: idx + 1,

      cpuLaneBias: ((idx % 5) - 2) * 3.1,
      cpuDecisionTimer: 0,
      cpuStuckTimer: 0,
    };
  });
}

export function createTrackItemBoxes(track: BuiltTrackData): ItemBoxState[] {
  const boxes: ItemBoxState[] = [];
  for (const rowIdx of track.itemBoxRows) {
    const p = track.points[rowIdx];
    const norm = track.normals[rowIdx];
    for (const off of [-6.8, -3.4, 0, 3.4, 6.8]) {
      boxes.push({
        id: `box_${rowIdx}_${off}`,
        x: p.x + norm.x * off,
        y: p.y + 1.05,
        z: p.z + norm.z * off,
        respawnTimer: 0,
      });
    }
  }
  return boxes;
}

export function createTrackCoins(track: BuiltTrackData): CoinState[] {
  const coins: CoinState[] = [];
  const n = track.points.length;
  for (const startIdx of track.coinArcs) {
    for (let k = 0; k < 4; k++) {
      const idx = (startIdx + k * 2) % n;
      const p = track.points[idx];
      const norm = track.normals[idx];
      const side = startIdx % 2 === 0 ? -4.8 : 4.8;
      coins.push({
        id: `coin_${startIdx}_${k}`,
        x: p.x + norm.x * side,
        y: p.y + 0.8,
        z: p.z + norm.z * side,
        respawnTimer: 0,
      });
    }
  }
  return coins;
}

export const GOLDEN_MUSHROOM_DURATION = 7.5;
export const SLIPSTREAM_CHARGE_THRESHOLD = 1.05;
export const SLIPSTREAM_SPEED_MULT = 1.18;

export interface PhysicsCallbacks {
  onCoin?: (kart: KartState) => void;
  onItemPickup?: (kart: KartState, item: NonNullable<KartState['itemSlot1']>) => void;
  onDriftBoost?: (kart: KartState, tier: 1 | 2 | 3) => void;
  onRampLaunch?: (kart: KartState) => void;
  onLandingBoost?: (kart: KartState) => void;
  onSpinHit?: (kart: KartState) => void;
  onSlipstreamStart?: (kart: KartState) => void;
  onBlueShellLaunch?: (kart: KartState) => void;
  onLapAdvance?: (kart: KartState, newLap: number) => void;
  onFinish?: (kart: KartState) => void;
  onSpawnHazard?: (hazard: HazardEntity) => void;
  onSpawnProjectile?: (projectile: ProjectileEntity) => void;
}

/** Smooth, safe post-finish Autopilot that keeps the outer line clear for trailing racers */
export function computeAutopilotInput(
  kart: KartState,
  track: BuiltTrackData,
  allKarts: KartState[],
  hazards: HazardEntity[] = []
): InputState {
  const n = track.points.length;
  const maxLane = Math.max(4.0, track.roadHalfWidth - 2.6);
  const lookAhead = kart.aiStrategy?.lookAheadSteps ?? 10;
  const targetIdx = (kart.waypointIdx + lookAhead) % n;
  const pt = track.points[targetIdx];
  const norm = track.normals[targetIdx];

  // Check if any non-finished rival is close behind and move laterally out of their way
  let safeLane = kart.aiStrategy?.laneBias ?? maxLane * 0.72;
  const nearestSelf = sampleNearestTrackPoint(track, kart.x, kart.z, kart.waypointIdx);
  for (const other of allKarts) {
    if (other.id === kart.id || other.finished) continue;
    const dist = Math.hypot(other.x - kart.x, other.z - kart.z);
    if (dist < 42 && other.trackProgress < kart.trackProgress) {
      const nearestOther = sampleNearestTrackPoint(track, other.x, other.z, other.waypointIdx);
      safeLane = nearestOther.signedOffset >= 0 ? -maxLane * 0.78 : maxLane * 0.78;
      break;
    }
  }

  // Dodge nearby hazards smoothly
  for (const h of hazards) {
    const dist = Math.hypot(h.x - kart.x, h.z - kart.z);
    if (dist < 22) {
      const nh = sampleNearestTrackPoint(track, h.x, h.z, kart.waypointIdx);
      if (Math.abs(nh.signedOffset - safeLane) < 4.5) {
        safeLane = nh.signedOffset >= 0 ? -maxLane * 0.82 : maxLane * 0.82;
      }
    }
  }

  const clampedLane = Math.max(-maxLane, Math.min(maxLane, safeLane));
  kart.cpuLaneBias += (clampedLane - kart.cpuLaneBias) * 0.08;

  const tx = pt.x + norm.x * kart.cpuLaneBias;
  const tz = pt.z + norm.z * kart.cpuLaneBias;
  const desiredHeading = Math.atan2(tx - kart.x, tz - kart.z);
  const diff = normalizeAngle(desiredHeading - kart.heading);

  return {
    forward: true,
    backward: false,
    left: diff > 0.07,
    right: diff < -0.07,
    drift: Math.abs(diff) > 0.5 && Math.abs(nearestSelf.signedOffset) < maxLane * 0.9 && kart.speed > 20,
    itemJustPressed: false,
  };
}

export function computeCpuInput(
  kart: KartState,
  track: BuiltTrackData,
  difficulty: CpuDifficulty,
  allKarts: KartState[],
  dt: number,
  hazards: HazardEntity[] = []
): InputState {
  if (kart.finished) {
    return computeAutopilotInput(kart, track, allKarts, hazards);
  }

  const n = track.points.length;
  const defaultLook = difficulty === 'hard' ? 7 : difficulty === 'normal' ? 9 : 12;
  const lookAhead = Math.round(kart.aiStrategy?.lookAheadSteps ?? defaultLook);
  const targetIdx = (kart.waypointIdx + lookAhead) % n;
  const pt = track.points[targetIdx];
  const norm = track.normals[targetIdx];
  const maxLane = Math.max(3.6, track.roadHalfWidth - 3.0);

  kart.cpuDecisionTimer -= dt;
  if (kart.cpuDecisionTimer <= 0) {
    kart.cpuDecisionTimer = difficulty === 'hard' ? 0.65 + Math.random() * 0.55 : 1.15 + Math.random() * 1.1;
    let baseLane =
      kart.aiStrategy?.laneBias ??
      (difficulty === 'hard'
        ? Math.sign(track.curvatures[targetIdx]) * Math.min(maxLane, 5.6)
        : (Math.random() - 0.5) * maxLane * 1.6);

    // Opportunistic slipstream seek on straights for normal/hard CPUs
    if (difficulty !== 'easy' && Math.abs(track.curvatures[targetIdx]) < 0.015) {
      const aheadDraft = allKarts.find((other) => {
        if (other.id === kart.id || other.finished) return false;
        const d = Math.hypot(other.x - kart.x, other.z - kart.z);
        return d >= 6 && d <= 24 && other.trackProgress > kart.trackProgress;
      });
      if (aheadDraft) {
        const na = sampleNearestTrackPoint(track, aheadDraft.x, aheadDraft.z, aheadDraft.waypointIdx);
        baseLane = na.signedOffset;
      }
    }

    kart.cpuLaneBias = Math.max(-maxLane, Math.min(maxLane, baseLane));
  }

  // Reactive banana / hazard dodge override
  for (const h of hazards) {
    const dx = h.x - kart.x;
    const dz = h.z - kart.z;
    const d = Math.hypot(dx, dz);
    if (d < 20) {
      const fwdDot = dx * Math.sin(kart.heading) + dz * Math.cos(kart.heading);
      if (fwdDot > 1.5) {
        const nh = sampleNearestTrackPoint(track, h.x, h.z, kart.waypointIdx);
        const dodgeLane = nh.signedOffset >= 0 ? -maxLane * 0.72 : maxLane * 0.72;
        kart.cpuLaneBias += (dodgeLane - kart.cpuLaneBias) * Math.min(1, dt * 8);
        break;
      }
    }
  }

  const tx = pt.x + norm.x * kart.cpuLaneBias;
  const tz = pt.z + norm.z * kart.cpuLaneBias;
  const desiredHeading = Math.atan2(tx - kart.x, tz - kart.z);
  const diff = normalizeAngle(desiredHeading - kart.heading);

  const sharpTurn = Math.abs(diff) > 0.34;
  const shouldDrift = difficulty !== 'easy' && sharpTurn && kart.speed > 18 && kart.grounded;

  // Smart item decision guided by Gemini itemAggression
  const agg = kart.aiStrategy?.itemAggression ?? (difficulty === 'hard' ? 0.92 : difficulty === 'normal' ? 0.68 : 0.35);
  let itemJustPressed = false;
  if (kart.itemSlot1 && kart.rouletteTimer <= 0) {
    if (kart.itemSlot1 === 'golden_mushroom') {
      // Rapid-tap golden mushroom on straights!
      const isStraight = Math.abs(diff) < 0.25;
      if ((kart.goldenMushroomTimer ?? 0) <= 0 || (isStraight && kart.boostTimer < 0.38)) {
        itemJustPressed = true;
      }
    } else if (kart.itemSlot1 === 'blue_shell') {
      // Hold blue shell while in 1st place; fire strategically when trailing!
      if (kart.rank > 1 && Math.random() < 0.045 * agg + 0.015) {
        itemJustPressed = true;
      }
    } else if (
      kart.itemSlot1 === 'mushroom' ||
      kart.itemSlot1 === 'triple_mushroom' ||
      kart.itemSlot1 === 'star'
    ) {
      if (Math.random() < 0.06 * agg + 0.012 || (kart.offTrack && kart.itemSlot1 !== 'star')) {
        itemJustPressed = true;
      }
    } else {
      const hasAhead = allKarts.some(
        (other) =>
          other.id !== kart.id &&
          !other.finished &&
          other.trackProgress > kart.trackProgress &&
          Math.hypot(other.x - kart.x, other.z - kart.z) < 38
      );
      if (hasAhead && (kart.itemSlot1 === 'red_shell' || kart.itemSlot1 === 'green_shell')) {
        itemJustPressed = Math.random() < 0.28 * agg + 0.05;
      } else if (kart.itemSlot1 === 'banana' && Math.random() < 0.025 * agg) {
        itemJustPressed = true;
      }
    }
  }

  return {
    forward: true,
    backward: false,
    left: diff > 0.075,
    right: diff < -0.075,
    drift: shouldDrift,
    itemJustPressed,
  };
}

/**
 * Consume the active item slot 1 and promote slot 2 (double-item system!).
 */
export function activateHeldItem(
  kart: KartState,
  allKarts: KartState[],
  cb?: PhysicsCallbacks
): void {
  const item = kart.itemSlot1;
  if (!item || kart.rouletteTimer > 0) return;

  if (item === 'mushroom' || item === 'triple_mushroom') {
    kart.boostTimer = Math.max(kart.boostTimer, 1.35);
    kart.boostStrength = Math.max(kart.boostStrength, 1.34);
    cb?.onDriftBoost?.(kart, 2);
    if (item === 'triple_mushroom' && kart.itemCharges > 1) {
      kart.itemCharges -= 1;
      return;
    }
  } else if (item === 'golden_mushroom') {
    // First tap starts the timed burst window; subsequent taps fire repeated mini-turbos!
    if ((kart.goldenMushroomTimer ?? 0) <= 0) {
      kart.goldenMushroomTimer = GOLDEN_MUSHROOM_DURATION;
    }
    kart.boostTimer = Math.max(kart.boostTimer, 0.78);
    kart.boostStrength = Math.max(kart.boostStrength, 1.38);
    cb?.onDriftBoost?.(kart, 3);
    // Keep slot active while timer remains!
    if ((kart.goldenMushroomTimer ?? 0) > 0) {
      return;
    }
  } else if (item === 'star') {
    kart.starTimer = 6.5;
    kart.spinTimer = 0;
    kart.slowTimer = 0;
    cb?.onDriftBoost?.(kart, 3);
  } else if (item === 'banana') {
    const bx = kart.x - Math.sin(kart.heading) * 2.1;
    const bz = kart.z - Math.cos(kart.heading) * 2.1;
    cb?.onSpawnHazard?.({
      id: `ban_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'banana',
      ownerId: kart.id,
      x: bx,
      y: kart.y + 0.1,
      z: bz,
      vx: 0,
      vy: 0,
      vz: 0,
      rotationY: kart.heading,
      settled: true,
      ttl: 45,
    });
  } else if (item === 'green_shell' || item === 'red_shell' || item === 'blue_shell') {
    const speed = item === 'blue_shell' ? 68.0 : 62.0;
    let targetId: string | null = null;
    if (item === 'red_shell') {
      let bestGap = Infinity;
      for (const other of allKarts) {
        if (other.id === kart.id || other.finished) continue;
        const gap = other.trackProgress - kart.trackProgress;
        if (gap > 0 && gap < bestGap) {
          bestGap = gap;
          targetId = other.id;
        }
      }
    } else if (item === 'blue_shell') {
      // Lock onto current 1st place active racer (or closest leader if user is 1st)
      const leader =
        [...allKarts]
          .filter((k) => !k.finished && k.id !== kart.id)
          .sort((a, b) => a.rank - b.rank)[0] ??
        allKarts.find((k) => k.id === kart.id) ??
        null;
      targetId = leader ? leader.id : null;
      cb?.onBlueShellLaunch?.(kart);
    }
    cb?.onSpawnProjectile?.({
      id: `shl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: item,
      ownerId: kart.id,
      targetId,
      x: kart.x + Math.sin(kart.heading) * 2.2,
      y: kart.y + (item === 'blue_shell' ? 1.05 : 0.2),
      z: kart.z + Math.cos(kart.heading) * 2.2,
      vx: Math.sin(kart.heading) * speed,
      vz: Math.cos(kart.heading) * speed,
      rotationY: kart.heading,
      bouncesLeft: item === 'green_shell' ? 4 : item === 'blue_shell' ? 99 : 1,
      ttl: item === 'blue_shell' ? 18.0 : 8.5,
    });
  }

  // Promote secondary item slot to primary
  kart.itemSlot1 = kart.itemSlot2;
  kart.itemSlot2 = null;
  kart.itemCharges = kart.itemSlot1 ? ITEM_META[kart.itemSlot1].charges : 0;
  kart.goldenMushroomTimer = 0;
}

/**
 * Step a single kart with heavy, grippy Mario-Kart-style handling,
 * 3-tier drift mini-turbo, rocket start, coin bonus, glider flight,
 * strict guardrail sliding, and anti-lap-skip checks.
 */
export function stepKartPhysics(
  kart: KartState,
  input: InputState,
  track: BuiltTrackData,
  allKarts: KartState[],
  totalLaps: number,
  elapsedMs: number,
  dt: number,
  steerSensitivity = 1.0,
  cb?: PhysicsCallbacks
): void {
  const stats = computeKartPhysics(kart.chassisId, kart.tireId, kart.gliderId);
  const n = track.points.length;

  // Timers
  if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  if (kart.boostTimer <= 0) kart.boostStrength = 1.0;
  if (kart.slowTimer > 0) kart.slowTimer = Math.max(0, kart.slowTimer - dt);
  if (kart.spinTimer > 0) kart.spinTimer = Math.max(0, kart.spinTimer - dt);
  if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
  if (kart.starTimer > 0) kart.starTimer = Math.max(0, kart.starTimer - dt);
  if (kart.hopTimer > 0) kart.hopTimer = Math.max(0, kart.hopTimer - dt);
  if (kart.rocketFxTimer > 0) {
    kart.rocketFxTimer = Math.max(0, kart.rocketFxTimer - dt);
    if (kart.rocketFxTimer <= 0) kart.rocketState = 'none';
  }

  // Golden mushroom timed expiry -> automatically promote slot 2
  if (kart.itemSlot1 === 'golden_mushroom' && (kart.goldenMushroomTimer ?? 0) > 0) {
    kart.goldenMushroomTimer = Math.max(0, (kart.goldenMushroomTimer ?? 0) - dt);
    if ((kart.goldenMushroomTimer ?? 0) <= 0) {
      kart.itemSlot1 = kart.itemSlot2;
      kart.itemSlot2 = null;
      kart.itemCharges = kart.itemSlot1 ? ITEM_META[kart.itemSlot1].charges : 0;
    }
  }

  if (kart.rouletteTimer > 0) {
    kart.rouletteTimer = Math.max(0, kart.rouletteTimer - dt);
    if (Math.random() < 0.32) {
      const items = Object.keys(ITEM_META) as Array<keyof typeof ITEM_META>;
      kart.rouletteDisplay = items[Math.floor(Math.random() * items.length)];
    }
    if (kart.rouletteTimer <= 0) {
      kart.rouletteDisplay = null;
    }
  }

  // Trigger held item
  if (input.itemJustPressed && kart.spinTimer <= 0) {
    activateHeldItem(kart, allKarts, cb);
  }

  // Slipstream drafting detection (rear cone behind any rival kart)
  if (!kart.finished && kart.speed > 14 && kart.grounded) {
    const fX = Math.sin(kart.heading);
    const fZ = Math.cos(kart.heading);
    let drafting = false;
    for (const other of allKarts) {
      if (other.id === kart.id || other.finished || other.speed < 12) continue;
      const dx = other.x - kart.x;
      const dz = other.z - kart.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 3.5 || dist > 25.0) continue;
      const dirDot = (dx * fX + dz * fZ) / dist;
      const alignHeading = Math.sin(other.heading) * fX + Math.cos(other.heading) * fZ;
      if (dirDot > 0.92 && alignHeading > 0.85) {
        drafting = true;
        break;
      }
    }
    const prevActive = Boolean(kart.slipstreamActive);
    if (drafting) {
      kart.slipstreamCharge = Math.min(2.4, (kart.slipstreamCharge ?? 0) + dt);
      kart.slipstreamActive = kart.slipstreamCharge >= SLIPSTREAM_CHARGE_THRESHOLD;
      if (!prevActive && kart.slipstreamActive) {
        cb?.onSlipstreamStart?.(kart);
      }
    } else {
      kart.slipstreamCharge = Math.max(0, (kart.slipstreamCharge ?? 0) - dt * 1.3);
      kart.slipstreamActive = kart.slipstreamCharge >= SLIPSTREAM_CHARGE_THRESHOLD;
    }
  } else {
    kart.slipstreamCharge = 0;
    kart.slipstreamActive = false;
  }

  // Steering input (snappy response & higher max lock for tight cornering!)
  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const smoothSteerTarget = steerInput * 0.68;
  kart.steerAngle += (smoothSteerTarget - kart.steerAngle) * Math.min(1, dt * 18);

  // If spinning out, decelerate & spin visually without steering control
  if (kart.spinTimer > 0) {
    kart.speed *= Math.max(0, 1 - dt * 3.8);
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.driftTier = 0;
    kart.slipstreamActive = false;
    return;
  }

  // Compute max speed with coin bonus (+1% per coin, max +10%), boost, star & slipstream
  const coinBonus = 1 + Math.min(10, kart.coins) * 0.01;
  const starMult = kart.starTimer > 0 ? 1.24 : 1.0;
  const boostMult = kart.boostTimer > 0 ? kart.boostStrength : 1.0;
  const slipMult = kart.slipstreamActive ? SLIPSTREAM_SPEED_MULT : 1.0;
  const finishCruiseCap = kart.finished ? 0.8 : 1.0;
  const offroadMult = kart.offTrack && kart.boostTimer <= 0 && kart.starTimer <= 0 ? stats.grip : 1.0;
  const slowMult = kart.slowTimer > 0 ? 0.65 : 1.0;
  const maxSpd =
    stats.maxSpeed *
    finishCruiseCap *
    coinBonus *
    Math.max(starMult, boostMult, slipMult) *
    offroadMult *
    slowMult;

  // Longitudinal acceleration (snappy low-to-mid surge; also drives autopilot smoothly after finish!)
  if (input.forward) {
    const lowMidBoost = kart.speed < maxSpd * 0.65 ? 1.28 : 1.04;
    const accelRate = kart.boostTimer > 0 ? stats.accel * 2.35 : stats.accel * lowMidBoost;
    kart.speed += accelRate * dt;
  } else if (input.backward) {
    kart.speed -= stats.accel * 1.25 * dt;
  } else {
    // Natural rolling resistance
    const drag = kart.grounded ? 6.5 : 1.2;
    if (kart.speed > 0) kart.speed = Math.max(0, kart.speed - drag * dt);
    else kart.speed = Math.min(0, kart.speed + drag * dt);
  }

  if (kart.boostTimer > 0 && kart.speed < maxSpd * 0.92) {
    kart.speed += stats.accel * 1.8 * dt;
  }

  kart.speed = Math.max(-10, Math.min(maxSpd, kart.speed));

  // Drift & 3-tier Mini-Turbo (Blue -> Orange -> Purple)
  if (input.drift && kart.grounded && kart.speed > 13.5) {
    if (!kart.drifting && steerInput !== 0) {
      kart.drifting = true;
      kart.driftDir = steerInput > 0 ? 1 : -1;
      kart.driftCharge = 0;
      kart.driftTier = 0;
      kart.hopTimer = 0.16;
    }
    if (kart.drifting) {
      const chargeRate = steerInput === kart.driftDir ? 1.35 : 0.72;
      kart.driftCharge += dt * chargeRate;
      if (kart.driftCharge >= 2.55) kart.driftTier = 3;
      else if (kart.driftCharge >= 1.45) kart.driftTier = 2;
      else if (kart.driftCharge >= 0.65) kart.driftTier = 1;
    }
  } else if (kart.drifting) {
    // Released drift: trigger Mini-Turbo!
    if (kart.driftTier > 0) {
      const releasedTier = kart.driftTier as 1 | 2 | 3;
      const tierDur = releasedTier === 3 ? 1.65 : releasedTier === 2 ? 1.1 : 0.65;
      const tierStr = releasedTier === 3 ? 1.34 : releasedTier === 2 ? 1.24 : 1.15;
      kart.boostTimer = Math.max(kart.boostTimer, tierDur);
      kart.boostStrength = Math.max(kart.boostStrength, tierStr);
      cb?.onDriftBoost?.(kart, releasedTier);
    }
    kart.drifting = false;
    kart.driftDir = 0;
    kart.driftCharge = 0;
    kart.driftTier = 0;
  }

  // Speed-sensitive ultra-grippy steering & crisp drift carving
  const speedRatio = Math.min(1, Math.abs(kart.speed) / stats.maxSpeed);
  const reverseSign = kart.speed >= -0.2 ? 1 : -1;
  const speedDamp = 0.72 + 0.28 * (1 - speedRatio * 0.28);
  let turnRate = 0;

  if (kart.drifting) {
    const baseTurn = kart.driftDir * 0.8 + steerInput * 0.62;
    turnRate = baseTurn * stats.handling * 1.32 * steerSensitivity;
  } else {
    turnRate = steerInput * stats.handling * speedDamp * steerSensitivity * reverseSign;
  }
  const activeTurnScale = Math.abs(kart.speed) < 0.6 ? 0 : Math.min(1, Math.abs(kart.speed) / 4.2);
  kart.heading = normalizeAngle(kart.heading + turnRate * activeTurnScale * dt * (kart.gliding ? stats.airControl : 1));

  // Integrate XZ velocity with high apex-hugging lateral grip
  const forwardX = Math.sin(kart.heading);
  const forwardZ = Math.cos(kart.heading);
  const targetVx = forwardX * kart.speed;
  const targetVz = forwardZ * kart.speed;
  const lateralGrip = kart.drifting ? 8.2 : 14.5;
  const lerp = Math.min(1, dt * lateralGrip);
  kart.vx += (targetVx - kart.vx) * lerp;
  kart.vz += (targetVz - kart.vz) * lerp;

  kart.x += kart.vx * dt;
  kart.z += kart.vz * dt;

  // Query nearest track centerline for elevation, guardrail sliding, wrong-way & lap progression
  const prevIdx = kart.waypointIdx;
  const nearest = sampleNearestTrackPoint(track, kart.x, kart.z, prevIdx);
  kart.waypointIdx = nearest.index;

  const limit = track.roadHalfWidth + GUARDRAIL_LIMIT_PAD;
  const absOff = Math.abs(nearest.signedOffset);
  kart.offTrack = absOff > track.roadHalfWidth - 0.35;

  // Strict guardrail collision with smooth slide using continuous segment normal
  if (absOff > limit) {
    const norm = nearest.normal;
    const sign = Math.sign(nearest.signedOffset);
    const pushBack = absOff - limit;
    kart.x -= norm.x * sign * pushBack;
    kart.z -= norm.z * sign * pushBack;

    // Remove outward normal velocity component and apply gentle friction
    const vn = kart.vx * (norm.x * sign) + kart.vz * (norm.z * sign);
    if (vn > 0) {
      kart.vx -= norm.x * sign * vn * 1.12;
      kart.vz -= norm.z * sign * vn * 1.12;
      kart.speed *= 0.96;
    }
  }

  // Exact sloped wedge jump ramp physics (17° ascent -> normal ballistic jump -> landing boost, NO parachute!)
  const rampHalfLen = RAMP_LENGTH * 0.5;
  const rampHalfW = track.roadHalfWidth * RAMP_WIDTH_FACTOR * 0.5;
  let rampSurfaceY = nearest.point.y;
  let onRampDeck = false;
  let nearCrest = false;

  for (const ri of track.rampIndices) {
    const rp = track.points[ri];
    const rt = track.tangents[ri];
    const rn = track.normals[ri];
    const dx = kart.x - rp.x;
    const dz = kart.z - rp.z;
    const localZ = dx * rt.x + dz * rt.z; // -halfLen = entry lip (y=0), +halfLen = crest lip (y=RAMP_HEIGHT)
    const localX = dx * rn.x + dz * rn.z;
    if (localZ >= -rampHalfLen - 0.8 && localZ <= rampHalfLen + 0.8 && Math.abs(localX) <= rampHalfW + 0.6) {
      const frac = Math.max(0, Math.min(1, (localZ + rampHalfLen) / RAMP_LENGTH));
      rampSurfaceY = Math.max(rampSurfaceY, rp.y + frac * RAMP_HEIGHT);
      onRampDeck = true;
      if (localZ >= rampHalfLen - 1.6) {
        nearCrest = true;
      }
      break;
    }
  }

  // Launch off the top crest of the ramp into a crisp normal ballistic jump
  if (onRampDeck && nearCrest && kart.grounded && kart.speed > 9) {
    kart.grounded = false;
    kart.gliding = false;
    kart.rampJumpPending = true;
    kart.y = Math.max(kart.y, rampSurfaceY);
    kart.vy = Math.max(10.0, Math.min(18.5, kart.speed * Math.sin(RAMP_SLOPE_RAD) * 1.18 + 3.2));
    cb?.onRampLaunch?.(kart);
  }

  // Vertical motion (always full normal gravity — zero parachute slow-fall!)
  const groundY = onRampDeck ? rampSurfaceY : nearest.point.y;
  if (!kart.grounded) {
    kart.gliding = false;
    kart.vy -= GRAVITY * dt;
    kart.y += kart.vy * dt;
    if (kart.y <= groundY) {
      kart.y = groundY;
      kart.vy = 0;
      kart.grounded = true;
      kart.gliding = false;
      if (kart.rampJumpPending) {
        kart.rampJumpPending = false;
        kart.boostTimer = Math.max(kart.boostTimer, 1.2);
        kart.boostStrength = Math.max(kart.boostStrength, 1.34);
        cb?.onLandingBoost?.(kart);
      }
    }
  } else {
    // Follow sloped wedge incline smoothly upward with no teleporting
    kart.y += (groundY - kart.y) * Math.min(1, dt * (onRampDeck ? 28 : 22));
  }

  // Wrong-way check
  const alignDot = forwardX * nearest.tangent.x + forwardZ * nearest.tangent.z;
  kart.wrongWay = kart.speed > 4 && alignDot < -0.45;

  // Sector bitmask validation for anti-lap-skip & accurate lap counting
  const normT = nearest.index / n;
  const sector = Math.min(3, Math.floor(normT * 4));
  kart.sectorMask |= 1 << sector;

  const prevT = prevIdx / n;
  if (prevT > 0.85 && normT < 0.15) {
    // Crossed start/finish line forward: only count lap if at least 3 of 4 sectors visited!
    const visitedCount =
      (kart.sectorMask & 1) +
      ((kart.sectorMask >> 1) & 1) +
      ((kart.sectorMask >> 2) & 1) +
      ((kart.sectorMask >> 3) & 1);
    if (visitedCount >= 3) {
      kart.sectorMask = 1;
      if (kart.lap >= totalLaps && !kart.finished) {
        kart.finished = true;
        kart.finishTimeMs = elapsedMs;
        cb?.onFinish?.(kart);
      } else if (!kart.finished) {
        kart.lap += 1;
        cb?.onLapAdvance?.(kart, kart.lap);
      }
    }
  }

  const continuousT = kart.sectorMask === 0 && normT > 0.7 ? normT - 1 : normT;
  kart.trackProgress = (kart.lap - 1) + continuousT;
  if (kart.trackProgress > kart.maxProgressReached) {
    kart.maxProgressReached = kart.trackProgress;
  }
}

/** Pairwise kart-to-kart collisions weighted by chassis/tire/glider mass */
export function resolveKartCollisions(karts: KartState[], cb?: PhysicsCallbacks): void {
  const minDist = KART_RADIUS * 2.05;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d <= 0.001 || d >= minDist || Math.abs(a.y - b.y) > 2.2) continue;

      const nx = dx / d;
      const nz = dz / d;
      const overlap = minDist - d;

      const wa = computeKartPhysics(a.chassisId, a.tireId, a.gliderId).weight;
      const wb = computeKartPhysics(b.chassisId, b.tireId, b.gliderId).weight;
      const ratioA = wb / (wa + wb);
      const ratioB = wa / (wa + wb);

      a.x -= nx * overlap * ratioA;
      a.z -= nz * overlap * ratioA;
      b.x += nx * overlap * ratioB;
      b.z += nz * overlap * ratioB;

      // Star power knocks rival into spin-out!
      if (a.starTimer > 0 && b.starTimer <= 0 && b.invulnTimer <= 0) {
        b.spinTimer = 1.05;
        b.invulnTimer = 2.0;
        cb?.onSpinHit?.(b);
      } else if (b.starTimer > 0 && a.starTimer <= 0 && a.invulnTimer <= 0) {
        a.spinTimer = 1.05;
        a.invulnTimer = 2.0;
        cb?.onSpinHit?.(a);
      }
    }
  }
}

export function stepItemBoxesAndCoins(
  karts: KartState[],
  boxes: ItemBoxState[],
  coins: CoinState[],
  itemsEnabled: boolean,
  dt: number,
  onBoxTaken?: (boxId: string, kart: KartState, item: NonNullable<KartState['itemSlot1']>) => void,
  onCoinTaken?: (coinId: string, kart: KartState) => void
): void {
  for (const box of boxes) {
    if (box.respawnTimer > 0) {
      box.respawnTimer = Math.max(0, box.respawnTimer - dt);
      continue;
    }
    if (!itemsEnabled) continue;
    for (const k of karts) {
      if (Math.hypot(k.x - box.x, k.z - box.z) < 2.25 && Math.abs(k.y - box.y) < 2.8) {
        box.respawnTimer = 4.2;
        if (!k.itemSlot1 || !k.itemSlot2) {
          const rolled = rollWeightedItem(k.rank, karts.length);
          if (!k.itemSlot1) {
            k.itemSlot1 = rolled;
            k.itemCharges = ITEM_META[rolled].charges;
            k.rouletteTimer = k.isLocal ? 1.0 : 0.4;
          } else if (!k.itemSlot2) {
            k.itemSlot2 = rolled;
          }
          onBoxTaken?.(box.id, k, rolled);
        }
        break;
      }
    }
  }

  for (const c of coins) {
    if (c.respawnTimer > 0) {
      c.respawnTimer = Math.max(0, c.respawnTimer - dt);
      continue;
    }
    for (const k of karts) {
      if (Math.hypot(k.x - c.x, k.z - c.z) < 2.15 && Math.abs(k.y - c.y) < 2.6) {
        c.respawnTimer = 8.0;
        k.coins = Math.min(10, k.coins + 1);
        k.speed = Math.min(k.speed + 1.2, 42);
        onCoinTaken?.(c.id, k);
        break;
      }
    }
  }
}

export function stepHazardsAndProjectiles(
  karts: KartState[],
  hazards: HazardEntity[],
  projectiles: ProjectileEntity[],
  track: BuiltTrackData,
  dt: number,
  cb?: PhysicsCallbacks,
  onHazardRemoved?: (id: string) => void,
  onProjectileRemoved?: (id: string) => void
): void {
  // Bananas
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.ttl -= dt;
    if (h.ttl <= 0) {
      hazards.splice(i, 1);
      onHazardRemoved?.(h.id);
      continue;
    }
    for (const k of karts) {
      if (k.id === h.ownerId && h.ttl > 44.1) continue;
      if (Math.hypot(k.x - h.x, k.z - h.z) < 1.85 && Math.abs(k.y - h.y) < 2.2) {
        if (k.starTimer <= 0 && k.invulnTimer <= 0) {
          k.spinTimer = 1.05;
          k.invulnTimer = 2.1;
          cb?.onSpinHit?.(k);
        }
        hazards.splice(i, 1);
        onHazardRemoved?.(h.id);
        break;
      }
    }
  }

  // Green, Red & Blue Shells
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.ttl -= dt;
    if (p.ttl <= 0) {
      projectiles.splice(i, 1);
      onProjectileRemoved?.(p.id);
      continue;
    }

    if (p.type === 'blue_shell') {
      // Continuously re-lock onto current 1st-place active racer so blue shell always finds the leader
      const leader =
        [...karts]
          .filter((k) => !k.finished && k.id !== p.ownerId)
          .sort((a, b) => a.rank - b.rank)[0] ??
        karts.find((k) => k.id === p.targetId);
      if (leader) {
        p.targetId = leader.id;
        const dx = leader.x - p.x;
        const dz = leader.z - p.z;
        const dist = Math.hypot(dx, dz) || 1;
        const spd = 60.0;
        p.vx += ((dx / dist) * spd - p.vx) * Math.min(1, dt * 8.5);
        p.vz += ((dz / dist) * spd - p.vz) * Math.min(1, dt * 8.5);
      }
    } else if (p.type === 'red_shell' && p.targetId) {
      const target = karts.find((k) => k.id === p.targetId);
      if (target) {
        const dx = target.x - p.x;
        const dz = target.z - p.z;
        const dist = Math.hypot(dx, dz) || 1;
        const spd = 46;
        p.vx += ((dx / dist) * spd - p.vx) * Math.min(1, dt * 6.5);
        p.vz += ((dz / dist) * spd - p.vz) * Math.min(1, dt * 6.5);
      }
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.rotationY += dt * (p.type === 'blue_shell' ? 20 : 14);

    const nearest = sampleNearestTrackPoint(track, p.x, p.z);
    p.y = nearest.point.y + (p.type === 'blue_shell' ? 1.15 : 0.35);

    // Wall bounce (blue shell hovers cleanly across corners without shattering!)
    if (p.type !== 'blue_shell' && Math.abs(nearest.signedOffset) > track.roadHalfWidth) {
      if (p.bouncesLeft <= 0) {
        projectiles.splice(i, 1);
        onProjectileRemoved?.(p.id);
        continue;
      }
      const norm = track.normals[nearest.index];
      const s = Math.sign(nearest.signedOffset);
      const vn = p.vx * norm.x * s + p.vz * norm.z * s;
      if (vn > 0) {
        p.vx -= 2 * vn * norm.x * s;
        p.vz -= 2 * vn * norm.z * s;
        p.bouncesLeft -= 1;
      }
    }

    // Hit check (blue shell only explodes on its locked 1st-place target!)
    let hit = false;
    for (const k of karts) {
      if (p.type === 'blue_shell') {
        if (k.id !== p.targetId) continue;
        if (k.id === p.ownerId && p.ttl > 17.2) continue;
        if (Math.hypot(k.x - p.x, k.z - p.z) < 2.8) {
          if (k.starTimer <= 0 && k.invulnTimer <= 0) {
            k.spinTimer = 1.55;
            k.speed *= 0.35;
            k.invulnTimer = 2.6;
            cb?.onSpinHit?.(k);
          }
          hit = true;
          break;
        }
      } else {
        if (k.id === p.ownerId && p.ttl > 8.0) continue;
        if (Math.hypot(k.x - p.x, k.z - p.z) < 2.0 && Math.abs(k.y - p.y) < 2.4) {
          if (k.starTimer <= 0 && k.invulnTimer <= 0) {
            k.spinTimer = 1.25;
            k.invulnTimer = 2.2;
            cb?.onSpinHit?.(k);
          }
          hit = true;
          break;
        }
      }
    }
    if (hit) {
      projectiles.splice(i, 1);
      onProjectileRemoved?.(p.id);
    }
  }
}

export function updateRaceRankings(karts: KartState[]): void {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.trackProgress - a.trackProgress;
  });
  sorted.forEach((k, idx) => {
    k.rank = idx + 1;
  });
}
