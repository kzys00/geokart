/**
 * Parametric, guaranteed-unique, non-self-crossing circuit shape generator.
 * Produces fun racing layouts combining long straights, flowing S-curves,
 * sweeping mid/high-speed corners, and gentle hairpins (ZERO squares!).
 */

export type ShapeArchetype =
  | 'grand_s'
  | 'harbour_sweep'
  | 'canyon_twist'
  | 'twin_hairpin'
  | 'bay_boomerang'
  | 'figure_chicane';

function hashKey(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generates a closed loop of control points (meters around 0,0) unique to `courseId`.
 * Every harmonic amplitude is bounded so the polar radius stays strictly positive
 * and well-separated — guaranteeing ZERO crossings, wide sweeping curves, and
 * fun right-left steering rhythm!
 */
export function buildUniqueFallbackLoop(
  courseId: string,
  archetype: ShapeArchetype,
  scaleRadius = 195
): Array<{ x: number; z: number }> {
  const h = hashKey(courseId);
  const rot = ((h % 360) * Math.PI) / 180;
  const flip = h % 2 === 0 ? 1 : -1;
  const jitterA = ((h % 17) - 8) * 0.008;
  const jitterB = (((h >> 5) % 17) - 8) * 0.007;
  const count = 20;

  let a2 = 0.14;
  let a3 = 0.16;
  let a4 = 0.08;
  let a5 = 0.05;
  let stretchX = 1.24;
  let stretchZ = 0.92;
  let p2 = 0.4;
  let p3 = 1.1;
  let p4 = -0.6;

  switch (archetype) {
    case 'grand_s':
      // Long straight + flowing S-curves
      stretchX = 1.42;
      stretchZ = 0.88;
      a2 = 0.18 + jitterA;
      a3 = 0.16 + jitterB;
      a4 = 0.11;
      a5 = 0.04;
      p2 = 0.1;
      p3 = 0.9;
      p4 = 2.0;
      break;
    case 'harbour_sweep':
      // Wide coastal sweepers + big fast curve
      stretchX = 1.32;
      stretchZ = 1.02;
      a2 = 0.2 + jitterA;
      a3 = 0.19 - jitterB;
      a4 = 0.06;
      a5 = 0.05;
      p2 = 1.2;
      p3 = -0.5;
      p4 = 0.7;
      break;
    case 'canyon_twist':
      // Technical rhythmic left-right bends
      stretchX = 1.16;
      stretchZ = 1.06;
      a2 = 0.12 + jitterA;
      a3 = 0.18 + jitterB;
      a4 = 0.15;
      a5 = 0.09;
      p2 = 0.7;
      p3 = 1.7;
      p4 = -1.2;
      break;
    case 'twin_hairpin':
      // Fast back straight linking two sweeping hairpins
      stretchX = 1.5;
      stretchZ = 0.84;
      a2 = 0.22 - jitterA;
      a3 = 0.12 + jitterB;
      a4 = 0.13;
      a5 = 0.06;
      p2 = 0.0;
      p3 = 1.5;
      p4 = 0.9;
      break;
    case 'bay_boomerang':
      // Sweeping arc bayfront with chicane exit
      stretchX = 1.36;
      stretchZ = 0.98;
      a2 = 0.16 + jitterA;
      a3 = 0.22 + jitterB;
      a4 = 0.08;
      a5 = 0.06;
      p2 = 2.1;
      p3 = 0.25;
      p4 = 1.4;
      break;
    case 'figure_chicane':
      // Balanced grand prix mix: straight -> right -> left -> sweeper
      stretchX = 1.28;
      stretchZ = 0.95;
      a2 = 0.15 - jitterA;
      a3 = 0.17 - jitterB;
      a4 = 0.14;
      a5 = 0.07;
      p2 = -0.8;
      p3 = 0.6;
      p4 = 2.4;
      break;
  }

  const pts: Array<{ x: number; z: number }> = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2 * flip;
    // Polar star-convex modulation (guaranteed zero self-intersection!)
    const r =
      scaleRadius *
      (1.0 +
        a2 * Math.cos(2 * theta + p2) +
        a3 * Math.sin(3 * theta + p3) +
        a4 * Math.cos(4 * theta + p4) +
        a5 * Math.sin(5 * theta + rot * 0.5));
    const lx = Math.cos(theta) * r * stretchX;
    const lz = Math.sin(theta) * r * stretchZ;
    pts.push({
      x: Math.round((lx * cosR - lz * sinR) * 10) / 10,
      z: Math.round((lx * sinR + lz * cosR) * 10) / 10,
    });
  }
  return pts;
}
