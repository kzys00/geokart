import type { CityMeta, CourseDef, LandmarkKind, TimeOfDay } from './types';

interface Palette {
  isNight: boolean;
  isSunset: boolean;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  sunColor: string;
  waterTop: string;
  waterBot: string;
  ground: string;
  groundDark: string;
  wall: string;
  roof: string;
  accent: string;
  winGlow: string;
  silhouette: string;
}

function getPreviewPalette(city: CityMeta, course: CourseDef, timeOfDay: TimeOfDay): Palette {
  const theme = course.theme;
  if (timeOfDay === 'night') {
    return {
      isNight: true,
      isSunset: false,
      skyTop: '#050b1d',
      skyMid: theme.skyNight || '#0f1e3d',
      skyBot: '#1d3a68',
      sunColor: '#f8fafc',
      waterTop: '#0b1e38',
      waterBot: '#040a16',
      ground: '#162033',
      groundDark: '#0b1220',
      wall: '#334155',
      roof: theme.roofNightColor || '#1e293b',
      accent: theme.accentColor || city.accentColor,
      winGlow: theme.lampGlowColor || '#fde68a',
      silhouette: '#0f172a',
    };
  }
  if (timeOfDay === 'sunset') {
    return {
      isNight: false,
      isSunset: true,
      skyTop: '#7c2d12',
      skyMid: theme.skySunset || '#f97316',
      skyBot: '#fde68a',
      sunColor: '#fef9c3',
      waterTop: '#ea580c',
      waterBot: '#312e81',
      ground: '#4a3a2b',
      groundDark: '#2e2318',
      wall: '#e6c8a8',
      roof: theme.roofColor || '#7c2d12',
      accent: theme.accentColor || city.accentColor,
      winGlow: '#fef08a',
      silhouette: '#3b2420',
    };
  }
  return {
    isNight: false,
    isSunset: false,
    skyTop: theme.skyDay || city.skyDay,
    skyMid: '#93c5fd',
    skyBot: '#e0f2fe',
    sunColor: '#fef08a',
    waterTop: theme.waterColor || city.waterColor,
    waterBot: '#0c4a6e',
    ground: theme.parkColor || '#5ca96c',
    groundDark: theme.groundColor || '#475569',
    wall: theme.wallPalette?.[0] || '#f1f5f9',
    roof: theme.roofColor || '#64748b',
    accent: theme.accentColor || city.accentColor,
    winGlow: 'rgba(255,255,255,0.72)',
    silhouette: '#64748b',
  };
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, p: Palette, t: number, seed: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(0.55, p.skyMid);
  g.addColorStop(1, p.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const sunX = 0.22 + ((seed % 55) / 100);
  const sunY = 0.2 + ((seed % 18) / 100);

  if (p.isNight) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 73 + seed * 11) % (w - 16)) + 8;
      const sy = ((i * 41 + seed * 7) % (h * 0.45)) + 6;
      const r = i % 5 === 0 ? 1.6 : 0.9;
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 2.1 + i * 1.4));
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(w * sunX, h * sunY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.skyTop;
    ctx.beginPath();
    ctx.arc(w * sunX + 4, h * sunY - 2.5, 11.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sg = ctx.createRadialGradient(w * sunX, h * sunY, 3, w * sunX, h * sunY, 44);
    sg.addColorStop(0, p.sunColor);
    sg.addColorStop(0.45, p.isSunset ? 'rgba(253,186,116,0.52)' : 'rgba(254,249,195,0.42)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(w * sunX, h * sunY, 44, 0, Math.PI * 2);
    ctx.fill();

    // Soft drifting clouds
    ctx.fillStyle = p.isSunset ? 'rgba(254,215,170,0.45)' : 'rgba(255,255,255,0.68)';
    for (let i = 0; i < 3; i++) {
      const cx = ((w * (0.2 + i * 0.34) + t * (5 + i * 2) + seed * 3) % (w + 64)) - 32;
      const cy = h * (0.18 + (i % 2) * 0.14);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 24, 7.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 12, cy - 4, 15, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSkyline(ctx: CanvasRenderingContext2D, w: number, h: number, p: Palette, course: CourseDef, seed: number) {
  const base = h * 0.66;
  const cols = course.theme.wallPalette ?? [p.wall, p.silhouette];
  const isTall =
    course.archStyle === 'neon_glass' ||
    course.archStyle === 'manhattan_grid' ||
    course.archStyle === 'dubai_tower' ||
    course.archStyle === 'asia_led' ||
    course.archStyle === 'taipei_neon' ||
    course.archStyle === 'pacific_glass' ||
    course.archStyle === 'futuristic_palm';

  for (let i = 0; i < 12; i++) {
    const bw = w * (0.065 + ((i * 7 + seed) % 5) * 0.012);
    const bx = i * (w / 11) - 6;
    const bh = (isTall ? 32 : 18) + (((i * 19 + seed * 3) % 7) * (isTall ? 9 : 4.5));
    ctx.fillStyle = p.isNight ? '#1e293b' : cols[i % cols.length];
    ctx.fillRect(bx, base - bh, bw, bh + 6);
    ctx.fillStyle = p.roof;
    ctx.fillRect(bx - 1, base - bh - 3, bw + 2, 4);

    // Subtle lit window dots
    ctx.fillStyle = p.winGlow;
    for (let wy = base - bh + 5; wy < base - 4; wy += 7) {
      for (let wx = bx + 4; wx < bx + bw - 5; wx += 7) {
        if ((Math.floor(wx + wy + seed) % 3) === 0) {
          ctx.fillRect(wx, wy, 3, 3.5);
        }
      }
    }
  }
}

function drawLandmarkSilhouette(
  ctx: CanvasRenderingContext2D,
  kind: LandmarkKind,
  cx: number,
  base: number,
  p: Palette,
  t: number
) {
  ctx.save();
  ctx.translate(cx, base);
  const dark = p.isNight ? '#0f172a' : '#334155';
  const white = p.isNight ? '#cbd5e1' : '#f8fafc';
  const gold = '#f59e0b';

  switch (kind) {
    case 'tokyo_tower':
    case 'eiffel_arc': {
      ctx.fillStyle = kind === 'tokyo_tower' ? '#ef4444' : '#8b6f4e';
      ctx.beginPath();
      ctx.moveTo(0, -82);
      ctx.lineTo(10, -28);
      ctx.lineTo(28, 0);
      ctx.lineTo(16, 0);
      ctx.quadraticCurveTo(0, -22, -16, 0);
      ctx.lineTo(-28, 0);
      ctx.lineTo(-10, -28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = white;
      ctx.fillRect(-16, -34, 32, 6);
      ctx.fillRect(-10, -56, 20, 4.5);
      break;
    }
    case 'torii_pagoda':
    case 'osaka_castle': {
      if (kind === 'torii_pagoda') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-20, -48, 7, 48);
        ctx.fillRect(13, -48, 7, 48);
        ctx.fillRect(-30, -54, 60, 8);
        ctx.fillRect(-25, -38, 50, 5.5);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-26, -18, 52, 18);
        for (let i = 0; i < 4; i++) {
          const rw = 44 - i * 8;
          ctx.fillStyle = white;
          ctx.fillRect(-rw * 0.42, -30 - i * 14, rw * 0.84, 11);
          ctx.fillStyle = '#0f766e';
          ctx.beginPath();
          ctx.moveTo(-rw * 0.56, -29 - i * 14);
          ctx.lineTo(0, -39 - i * 14);
          ctx.lineTo(rw * 0.56, -29 - i * 14);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }
    case 'golden_gate':
    case 'harbour_bridge':
    case 'venice_bridge': {
      const col = kind === 'golden_gate' ? '#c2410c' : kind === 'harbour_bridge' ? '#38bdf8' : '#e2e8f0';
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, -4, 42, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(-52, -22, 104, 6);
      if (kind === 'golden_gate') {
        ctx.fillRect(-30, -68, 7, 68);
        ctx.fillRect(23, -68, 7, 68);
      }
      break;
    }
    case 'ferris_wheel': {
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -42, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = white;
      for (let i = 0; i < 8; i++) {
        const a = t * 0.45 + (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.lineTo(Math.cos(a) * 30, -42 + Math.sin(a) * 30);
        ctx.stroke();
        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 30, -42 + Math.sin(a) * 30, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = dark;
      ctx.fillRect(-16, -2, 32, 4);
      break;
    }
    case 'opera_house':
    case 'vancouver_sails': {
      ctx.fillStyle = white;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-36 + i * 16, 0);
        ctx.quadraticCurveTo(-30 + i * 16, -54 + i * 6, -4 + i * 16, 0);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'pyramids':
    case 'aztec_pyramid': {
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(-48, 0);
      ctx.lineTo(-10, -56);
      ctx.lineTo(28, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(26, -38);
      ctx.lineTo(52, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'colosseum': {
      ctx.fillStyle = '#d6c3a1';
      ctx.fillRect(-44, -40, 88, 40);
      ctx.fillStyle = dark;
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.roundRect(-38 + i * 12, -34 + row * 17, 7, 12, [4, 4, 0, 0]);
          ctx.fill();
        }
      }
      break;
    }
    case 'big_ben':
    case 'castle_keep': {
      ctx.fillStyle = '#d6c3a1';
      ctx.fillRect(-13, -72, 26, 72);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-16, -72);
      ctx.lineTo(0, -96);
      ctx.lineTo(16, -72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, -58, 7.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mosque_dome':
    case 'cathedral_dome':
    case 'riviera_promenade': {
      ctx.fillStyle = white;
      ctx.fillRect(-34, -28, 68, 28);
      ctx.fillStyle = kind === 'cathedral_dome' ? '#c25b38' : kind === 'riviera_promenade' ? '#0f766e' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -28, 20, Math.PI, 0);
      ctx.fill();
      if (kind === 'mosque_dome') {
        ctx.fillStyle = white;
        ctx.fillRect(-42, -62, 5, 62);
        ctx.fillRect(37, -62, 5, 62);
      }
      break;
    }
    case 'christ_ridge':
    case 'alpine_peaks':
    case 'table_mountain': {
      ctx.fillStyle = kind === 'christ_ridge' ? '#3f6a49' : '#64748b';
      if (kind === 'table_mountain') {
        ctx.beginPath();
        ctx.moveTo(-58, 0);
        ctx.lineTo(-42, -48);
        ctx.lineTo(42, -48);
        ctx.lineTo(58, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-56, 0);
        ctx.lineTo(0, -68);
        ctx.lineTo(56, 0);
        ctx.closePath();
        ctx.fill();
        if (kind === 'alpine_peaks') {
          ctx.fillStyle = white;
          ctx.beginPath();
          ctx.moveTo(-18, -46);
          ctx.lineTo(0, -68);
          ctx.lineTo(18, -46);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = white;
          ctx.fillRect(-3, -86, 6, 20);
          ctx.fillRect(-13, -81, 26, 4);
        }
      }
      break;
    }
    case 'marina_ship': {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-34, -56, 14, 56);
      ctx.fillRect(-7, -56, 14, 56);
      ctx.fillRect(20, -56, 14, 56);
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.ellipse(0, -59, 44, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'windmill_gable': {
      ctx.fillStyle = '#9c4a32';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-8, -56);
      ctx.lineTo(8, -56);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.translate(0, -48);
      ctx.rotate(t * 0.9);
      ctx.fillStyle = white;
      ctx.fillRect(-3, -30, 6, 60);
      ctx.fillRect(-30, -3, 60, 6);
      ctx.restore();
      break;
    }
    default: {
      // Sleek tapered landmark tower (CN Tower / Taipei 101 / Burj / Namsan / Empire / Sagrada / Temple / Miami)
      ctx.fillStyle = p.accent;
      ctx.fillRect(-10, -52, 20, 52);
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.ellipse(0, -56, 18, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-2.5, -90, 5, 34);
      break;
    }
  }
  ctx.restore();
}

function drawLoopMiniOverlay(
  ctx: CanvasRenderingContext2D,
  course: CourseDef,
  w: number,
  h: number,
  accent: string
) {
  const loop = course.fallbackLoop;
  if (!loop || loop.length < 3) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const pt of loop) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.z < minZ) minZ = pt.z;
    if (pt.z > maxZ) maxZ = pt.z;
  }
  const boxSize = Math.min(54, Math.floor(h * 0.42));
  const pad = 7;
  const bx = w - boxSize - 8;
  const by = Math.max(30, h - boxSize - 10);
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = (boxSize - pad * 2) / Math.max(spanX, spanZ);
  const ox = bx + boxSize * 0.5 - ((minX + maxX) * 0.5) * scale;
  const oz = by + boxSize * 0.5 - ((minZ + maxZ) * 0.5) * scale;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxSize, boxSize, 10);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  loop.forEach((pt, idx) => {
    const px = ox + pt.x * scale;
    const py = oz + pt.z * scale;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

export function drawCourseLandmarkPreview(
  canvas: HTMLCanvasElement,
  city: CityMeta,
  course: CourseDef,
  timeOfDay: TimeOfDay,
  elapsedSec: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const seed = course.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const pal = getPreviewPalette(city, course, timeOfDay);

  ctx.clearRect(0, 0, w, h);
  drawSky(ctx, w, h, pal, elapsedSec, seed);
  drawSkyline(ctx, w, h, pal, course, seed);

  // Foreground water or meadow
  const horizon = h * 0.66;
  const isWater =
    course.variant === 'waterfront' ||
    course.landmarkKind === 'opera_house' ||
    course.landmarkKind === 'golden_gate' ||
    course.landmarkKind === 'harbour_bridge' ||
    course.landmarkKind === 'venice_bridge' ||
    course.landmarkKind === 'riviera_promenade';
  const fg = ctx.createLinearGradient(0, horizon, 0, h);
  if (isWater) {
    fg.addColorStop(0, pal.waterTop);
    fg.addColorStop(1, pal.waterBot);
  } else {
    fg.addColorStop(0, pal.ground);
    fg.addColorStop(1, pal.groundDark);
  }
  ctx.fillStyle = fg;
  ctx.fillRect(0, horizon, w, h - horizon);

  if (isWater) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const wy = horizon + 8 + i * ((h - horizon) / 6.5);
      const wx = ((elapsedSec * (12 + i * 2) + i * 44) % (w + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 24, wy);
      ctx.stroke();
    }
  }

  // Hero iconic landmark slightly off-center for dramatic postcard framing
  drawLandmarkSilhouette(ctx, course.landmarkKind, w * 0.42, horizon + 4, pal, elapsedSec);

  // Subtle checkered racing stripe along bottom frame
  const sq = 8;
  for (let x = 0; x < w; x += sq) {
    ctx.fillStyle = (Math.floor(x / sq) % 2 === 0) ? 'rgba(255,255,255,0.9)' : pal.accent;
    ctx.fillRect(x, h - 5, sq, 5);
  }

  // Exact unique course route shape mini-map overlay in top-right!
  drawLoopMiniOverlay(ctx, course, w, h, pal.accent);
}
