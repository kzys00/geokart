/**
 * Lightweight in-memory race highlight replay recorder & interpolator.
 * Stores compact snapshots at ~18Hz (capped at 90s) so post-race video export
 * runs smoothly from ANY player focus & ANY camera angle without crashing.
 */

import type { KartState } from './types';

export interface ReplayKartSample {
  id: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  steerAngle: number;
  driftTier: 0 | 1 | 2 | 3;
  boostActive: boolean;
  starActive: boolean;
  spinActive: boolean;
  gliding: boolean;
  slipstreamActive: boolean;
  coins: number;
  lap: number;
  rank: number;
}

export interface ReplayFrame {
  tSec: number;
  karts: ReplayKartSample[];
}

export interface ReplayRecording {
  courseId: string;
  durationSec: number;
  frames: ReplayFrame[];
}

const SAMPLE_INTERVAL_SEC = 1 / 18; // compact ~18Hz keyframes
const MAX_DURATION_SEC = 95;
const MAX_FRAMES = Math.ceil(MAX_DURATION_SEC / SAMPLE_INTERVAL_SEC);

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class RaceReplayBuffer {
  private frames: ReplayFrame[] = [];
  private lastSampleSec = -1;
  private courseId: string;

  constructor(courseId: string) {
    this.courseId = courseId;
  }

  reset(courseId: string) {
    this.courseId = courseId;
    this.frames = [];
    this.lastSampleSec = -1;
  }

  record(tSec: number, karts: KartState[]) {
    if (this.lastSampleSec >= 0 && tSec - this.lastSampleSec < SAMPLE_INTERVAL_SEC) return;
    this.lastSampleSec = tSec;

    const frame: ReplayFrame = {
      tSec,
      karts: karts.map((k) => ({
        id: k.id,
        x: Math.round(k.x * 100) / 100,
        y: Math.round(k.y * 100) / 100,
        z: Math.round(k.z * 100) / 100,
        heading: Math.round(k.heading * 1000) / 1000,
        speed: Math.round(k.speed * 10) / 10,
        steerAngle: Math.round(k.steerAngle * 100) / 100,
        driftTier: k.driftTier,
        boostActive: k.boostTimer > 0,
        starActive: k.starTimer > 0,
        spinActive: k.spinTimer > 0,
        gliding: k.gliding,
        slipstreamActive: Boolean(k.slipstreamActive),
        coins: k.coins,
        lap: k.lap,
        rank: k.rank,
      })),
    };

    this.frames.push(frame);
    if (this.frames.length > MAX_FRAMES) {
      this.frames.shift();
    }
  }

  exportRecording(): ReplayRecording {
    const firstT = this.frames[0]?.tSec ?? 0;
    const normalized = this.frames.map((f) => ({
      tSec: Math.max(0, f.tSec - firstT),
      karts: f.karts,
    }));
    const durationSec = normalized.length > 0 ? normalized[normalized.length - 1].tSec : 0;
    return {
      courseId: this.courseId,
      durationSec,
      frames: normalized,
    };
  }
}

/** Smoothly interpolate every kart's pose at arbitrary replay timestamp `tSec`. */
export function sampleReplayFrame(
  recording: ReplayRecording,
  tSec: number
): ReplayKartSample[] {
  const frames = recording.frames;
  if (frames.length === 0) return [];
  if (tSec <= frames[0].tSec) return frames[0].karts;
  const last = frames[frames.length - 1];
  if (tSec >= last.tSec) return last.karts;

  // Binary search enclosing frames
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].tSec <= tSec) lo = mid;
    else hi = mid;
  }

  const a = frames[lo];
  const b = frames[hi];
  const span = Math.max(1e-5, b.tSec - a.tSec);
  const alpha = Math.max(0, Math.min(1, (tSec - a.tSec) / span));

  const mapB = new Map<string, ReplayKartSample>();
  for (const kb of b.karts) mapB.set(kb.id, kb);

  return a.karts.map((ka) => {
    const kb = mapB.get(ka.id);
    if (!kb) return ka;
    return {
      id: ka.id,
      x: lerp(ka.x, kb.x, alpha),
      y: lerp(ka.y, kb.y, alpha),
      z: lerp(ka.z, kb.z, alpha),
      heading: lerpAngle(ka.heading, kb.heading, alpha),
      speed: lerp(ka.speed, kb.speed, alpha),
      steerAngle: lerp(ka.steerAngle, kb.steerAngle, alpha),
      driftTier: alpha < 0.5 ? ka.driftTier : kb.driftTier,
      boostActive: alpha < 0.5 ? ka.boostActive : kb.boostActive,
      starActive: alpha < 0.5 ? ka.starActive : kb.starActive,
      spinActive: alpha < 0.5 ? ka.spinActive : kb.spinActive,
      gliding: alpha < 0.5 ? ka.gliding : kb.gliding,
      slipstreamActive: alpha < 0.5 ? ka.slipstreamActive : kb.slipstreamActive,
      coins: kb.coins,
      lap: kb.lap,
      rank: kb.rank,
    };
  });
}
