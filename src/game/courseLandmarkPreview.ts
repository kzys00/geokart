import type { CityMeta, CourseDef, TimeOfDay } from './types';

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
  silhouette: string;
  stone: string;
  stoneDark: string;
  winGlow: string;
  haze: string;
}

function getPalette(city: CityMeta, timeOfDay: TimeOfDay): Palette {
  if (timeOfDay === 'night') {
    return {
      isNight: true,
      isSunset: false,
      skyTop: '#060c1f',
      skyMid: '#0f1f3d',
      skyBot: '#1d3a68',
      sunColor: '#f8fafc',
      waterTop: '#0a1930',
      waterBot: '#050d1a',
      ground: '#162033',
      groundDark: '#0b1220',
      silhouette: '#0b1325',
      stone: '#94a3b8',
      stoneDark: '#475569',
      winGlow: city.accentColor,
      haze: 'rgba(30,58,138,0.28)',
    };
  }
  if (timeOfDay === 'sunset') {
    return {
      isNight: false,
      isSunset: true,
      skyTop: '#7c2d12',
      skyMid: '#ea580c',
      skyBot: '#fde047',
      sunColor: '#fef9c3',
      waterTop: '#c2410c',
      waterBot: '#312e81',
      ground: '#4a3525',
      groundDark: '#2c1f16',
      silhouette: '#3b2420',
      stone: '#fed7aa',
      stoneDark: '#c27a48',
      winGlow: '#fef08a',
      haze: 'rgba(253,186,116,0.28)',
    };
  }
  return {
    isNight: false,
    isSunset: false,
    skyTop: city.skyDay,
    skyMid: '#8ed0ff',
    skyBot: '#e0f2fe',
    sunColor: '#fef08a',
    waterTop: city.waterColor,
    waterBot: '#0b4a6e',
    ground: '#5ca96c',
    groundDark: '#3c7849',
    silhouette: '#64748b',
    stone: '#f1f5f9',
    stoneDark: '#cbd5e1',
    winGlow: 'rgba(255,255,255,0.65)',
    haze: 'rgba(224,242,254,0.32)',
  };
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, p: Palette, t: number, sunX = 0.78, sunY = 0.25) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.74);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(0.55, p.skyMid);
  g.addColorStop(1, p.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (p.isNight) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 83) % (w - 16)) + 8;
      const sy = ((i * 47) % (h * 0.48)) + 6;
      const r = i % 5 === 0 ? 1.8 : 1.0;
      const tw = 0.45 + 0.55 * Math.sin(t * 2.5 + i * 1.7);
      ctx.globalAlpha = tw * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Moon
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(w * sunX, h * sunY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.skyTop;
    ctx.beginPath();
    ctx.arc(w * sunX + 5, h * sunY - 3, 13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sg = ctx.createRadialGradient(w * sunX, h * sunY, 4, w * sunX, h * sunY, 48);
    sg.addColorStop(0, p.sunColor);
    sg.addColorStop(0.4, p.isSunset ? 'rgba(253,186,116,0.55)' : 'rgba(254,249,195,0.45)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(w * sunX, h * sunY, 48, 0, Math.PI * 2);
    ctx.fill();

    // Soft clouds
    ctx.fillStyle = p.isSunset ? 'rgba(254,215,170,0.45)' : 'rgba(255,255,255,0.72)';
    for (let i = 0; i < 3; i++) {
      const cx = (((i * 170 + t * 8) % (w + 140)) - 70);
      const cy = 26 + i * 22;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 34, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 18, cy - 7, 22, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 18, cy - 4, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWater(ctx: CanvasRenderingContext2D, w: number, h: number, y: number, p: Palette, t: number, reflectColor?: string) {
  const wg = ctx.createLinearGradient(0, y, 0, h);
  wg.addColorStop(0, p.waterTop);
  wg.addColorStop(1, p.waterBot);
  ctx.fillStyle = wg;
  ctx.fillRect(0, y, w, h - y);

  // Ripples
  ctx.fillStyle = reflectColor ?? (p.isNight ? 'rgba(125,211,252,0.22)' : 'rgba(255,255,255,0.28)');
  for (let i = 0; i < 16; i++) {
    const ry = y + 6 + ((i * 7) % Math.max(10, h - y - 10));
    const rw = 18 + (i % 4) * 14;
    const rx = ((i * 73 + Math.sin(t * 1.4 + i) * 10) % (w + 20)) - 10;
    ctx.fillRect(rx, ry, rw, 2.2);
  }
}

function drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, dark = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = dark ? '#3b2416' : '#78350f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -22, 1, -40);
  ctx.stroke();

  ctx.strokeStyle = dark ? '#0f3d26' : '#16a34a';
  ctx.lineWidth = 3.2;
  const fronds = [
    [-22, -28], [-20, -48], [-4, -56], [16, -50], [24, -32], [12, -24],
  ];
  for (const [fx, fy] of fronds) {
    ctx.beginPath();
    ctx.moveTo(1, -40);
    ctx.quadraticCurveTo(fx * 0.5, -48, fx, fy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawConifer(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color = '#14532d') {
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const ty = y - i * 11 * s;
    const tw = (16 - i * 3.5) * s;
    ctx.beginPath();
    ctx.moveTo(x - tw, ty);
    ctx.lineTo(x, ty - 22 * s);
    ctx.lineTo(x + tw, ty);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSakura(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = '#4a2e20';
  ctx.fillRect(x - 3 * s, y - 16 * s, 6 * s, 18 * s);
  ctx.fillStyle = '#f9a8d4';
  ctx.beginPath();
  ctx.arc(x, y - 24 * s, 16 * s, 0, Math.PI * 2);
  ctx.arc(x - 11 * s, y - 19 * s, 11 * s, 0, Math.PI * 2);
  ctx.arc(x + 12 * s, y - 18 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbcfe8';
  ctx.beginPath();
  ctx.arc(x - 4 * s, y - 28 * s, 9 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawFerrisWheel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, t: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + t * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, r + 14);
  ctx.lineTo(0, 0);
  ctx.lineTo(r * 0.45, r + 14);
  ctx.stroke();
  ctx.restore();
}

function drawWindows(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  color: string
) {
  ctx.fillStyle = color;
  const cw = w / (cols + 1);
  const ch = h / (rows + 1);
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      ctx.fillRect(x + c * cw - 2, y + r * ch - 2, 4, Math.max(3, ch * 0.48));
    }
  }
}

function drawTowerBridgeStyleSpan(ctx: CanvasRenderingContext2D, x1: number, x2: number, deckY: number, towerH: number, towerColor: string, cableColor: string) {
  const tx1 = x1 + (x2 - x1) * 0.28;
  const tx2 = x1 + (x2 - x1) * 0.72;
  ctx.strokeStyle = cableColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x1, deckY);
  ctx.quadraticCurveTo((x1 + tx1) / 2, deckY - 8, tx1, deckY - towerH + 14);
  ctx.quadraticCurveTo((tx1 + tx2) / 2, deckY + 6, tx2, deckY - towerH + 14);
  ctx.quadraticCurveTo((tx2 + x2) / 2, deckY - 8, x2, deckY);
  ctx.stroke();

  // Vertical suspenders
  ctx.lineWidth = 1.2;
  for (let x = x1 + 16; x < x2 - 12; x += 14) {
    let cy = deckY;
    if (x < tx1) {
      const u = (x - x1) / (tx1 - x1);
      cy = deckY - u * u * (towerH - 14);
    } else if (x <= tx2) {
      const u = (x - (tx1 + tx2) / 2) / ((tx2 - tx1) / 2);
      cy = deckY - u * u * (towerH - 14) + (1 - u * u) * 2;
    } else {
      const u = (x2 - x) / (x2 - tx2);
      cy = deckY - u * u * (towerH - 14);
    }
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(x, deckY);
    ctx.stroke();
  }

  // Towers
  ctx.fillStyle = towerColor;
  for (const tx of [tx1, tx2]) {
    ctx.fillRect(tx - 10, deckY - towerH, 6, towerH + 30);
    ctx.fillRect(tx + 4, deckY - towerH, 6, towerH + 30);
    ctx.fillRect(tx - 10, deckY - towerH + 12, 20, 6);
    ctx.fillRect(tx - 10, deckY - towerH * 0.52, 20, 6);
  }
  // Road deck
  ctx.fillStyle = towerColor;
  ctx.fillRect(x1, deckY, x2 - x1, 6);
}

/**
 * Draws a rich, distinct miniature landmark postcard for EVERY ONE of the 60 courses.
 * Canvas coordinate space is 440 x 224 (sharp 2x DPR inside speech bubbles).
 */
export function drawCourseLandmarkPreview(
  ctx: CanvasRenderingContext2D,
  city: CityMeta,
  course: CourseDef,
  timeOfDay: TimeOfDay,
  t: number
): void {
  const w = 440;
  const h = 224;
  const p = getPalette(city, timeOfDay);
  ctx.clearRect(0, 0, w, h);

  switch (course.id) {
    // ══════════════════ 1. TOKYO ══════════════════
    case 'tokyo_avenue': {
      // Imperial Palace moat + white Edo watchtower + red-brick Tokyo Station + sakura
      drawSky(ctx, w, h, p, t, 0.82, 0.24);
      // Distant modern Marunouchi backdrop
      ctx.fillStyle = p.isNight ? '#1e293b' : '#94a3b8';
      ctx.fillRect(28, 62, 54, 108);
      ctx.fillRect(350, 48, 66, 122);
      ctx.fillRect(298, 76, 48, 94);
      drawWindows(ctx, 32, 68, 46, 86, 4, 7, p.winGlow);
      drawWindows(ctx, 356, 54, 54, 96, 5, 8, p.winGlow);
      // Tokyo Station red brick facade + domes
      ctx.fillStyle = '#b44133';
      ctx.fillRect(88, 106, 224, 54);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(88, 114, 224, 4);
      ctx.fillRect(88, 134, 224, 4);
      for (const dx of [118, 282]) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(dx, 106, 22, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(dx - 3, 76, 6, 10);
      }
      ctx.fillStyle = '#475569';
      ctx.fillRect(156, 94, 88, 12);
      // Imperial Palace moat water
      drawWater(ctx, w, h, 166, p, t);
      // Stone wall + Edo turret on left
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(0, 174);
      ctx.lineTo(92, 166);
      ctx.lineTo(84, 134);
      ctx.lineTo(0, 134);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(18, 110, 44, 26);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(8, 112);
      ctx.lineTo(40, 92);
      ctx.lineTo(72, 112);
      ctx.closePath();
      ctx.fill();
      // Sakura blossoms framing corner
      drawSakura(ctx, 405, 168, 1.35);
      drawSakura(ctx, 355, 176, 0.95);
      break;
    }
    case 'tokyo_waterfront': {
      // Odaiba Rainbow Bridge + Fuji TV Sphere + Ferris Wheel
      drawSky(ctx, w, h, p, t, 0.22, 0.28);
      drawFerrisWheel(ctx, 386, 112, 34, p.isNight ? '#f472b6' : '#e2e8f0', t);
      // Fuji TV silver grid building
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(292, 70, 58, 92);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(292, 92, 58, 5);
      ctx.fillRect(292, 118, 58, 5);
      const sg = ctx.createRadialGradient(315, 86, 3, 321, 92, 18);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(1, '#64748b');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(321, 92, 18, 0, Math.PI * 2);
      ctx.fill();
      // Bay water
      drawWater(ctx, w, h, 148, p, t, p.isNight ? 'rgba(56,189,248,0.35)' : undefined);
      // Rainbow Bridge!
      drawTowerBridgeStyleSpan(ctx, 0, 310, 128, 72, '#f8fafc', p.isNight ? '#38bdf8' : '#e2e8f0');
      // Colorful reflection streaks
      if (p.isNight) {
        const cols = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#c084fc'];
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = cols[i % cols.length];
          ctx.globalAlpha = 0.35;
          ctx.fillRect(25 + i * 26, 160 + (i % 3) * 14, 18, 4);
        }
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 'tokyo_technical': {
      // Shinjuku Metropolitan Govt Twin Towers + Cocoon Tower + glowing neon canyon
      drawSky(ctx, w, h, p, t, 0.5, 0.18);
      // Side skyscrapers
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 36, 78, 188);
      ctx.fillRect(362, 26, 78, 198);
      drawWindows(ctx, 8, 46, 62, 160, 5, 11, '#38bdf8');
      drawWindows(ctx, 370, 36, 62, 170, 5, 12, '#f472b6');
      // Mode Gakuen Cocoon Tower (white diagrid oval)
      ctx.fillStyle = p.isNight ? '#1e3a5f' : '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(314, 126, 26, 86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.isNight ? '#38bdf8' : '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(314, 126, 26, 86, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(290, 126 + i * 22);
        ctx.lineTo(338, 126 + i * 22 - 18);
        ctx.stroke();
      }
      // Tokyo Metropolitan Government Building (iconic Gothic twin tower!)
      ctx.fillStyle = '#64748b';
      ctx.fillRect(142, 76, 118, 148);
      ctx.fillStyle = '#475569';
      ctx.fillRect(148, 22, 42, 62);
      ctx.fillRect(212, 22, 42, 62);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(156, 14, 26, 10);
      ctx.fillRect(220, 14, 26, 10);
      drawWindows(ctx, 150, 30, 38, 48, 3, 5, p.winGlow);
      drawWindows(ctx, 214, 30, 38, 48, 3, 5, p.winGlow);
      drawWindows(ctx, 152, 86, 98, 120, 8, 9, p.winGlow);
      // Glowing vertical Shinjuku neon signs
      const neonCols = ['#ff3b7f', '#00d8ff', '#fde047', '#a855f7'];
      neonCols.forEach((nc, i) => {
        ctx.fillStyle = nc;
        ctx.fillRect(88 + i * 16 + (i > 1 ? 180 : 0), 124 + (i % 2) * 14, 10, 56);
      });
      // Street glow foreground
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 198, w, 26);
      break;
    }

    // ══════════════════ 2. KYOTO ══════════════════
    case 'kyoto_avenue': {
      // Kyoto Tower candle spire + modern Kyoto Station glass grid + Kamogawa
      drawSky(ctx, w, h, p, t, 0.76, 0.22);
      // Kyoto Station monumental glass & steel grid
      ctx.fillStyle = '#334155';
      ctx.fillRect(28, 96, 384, 72);
      ctx.fillStyle = p.isNight ? '#38bdf8' : '#bae6fd';
      ctx.fillRect(36, 102, 368, 56);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      for (let gx = 36; gx <= 404; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 102);
        ctx.lineTo(gx, 158);
        ctx.stroke();
      }
      for (let gy = 116; gy <= 148; gy += 16) {
        ctx.beginPath();
        ctx.moveTo(36, gy);
        ctx.lineTo(404, gy);
        ctx.stroke();
      }
      // Iconic white Kyoto Tower rising above!
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(204, 128);
      ctx.quadraticCurveTo(212, 86, 212, 48);
      ctx.lineTo(228, 48);
      ctx.quadraticCurveTo(228, 86, 236, 128);
      ctx.closePath();
      ctx.fill();
      // Red/white observation collar
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(206, 48, 28, 7);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(220, 42, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(208, 39, 24, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(218, 12, 4, 22);
      // Kamogawa River foreground with stepping stones
      drawWater(ctx, w, h, 168, p, t);
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(90 + i * 50, 198, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'kyoto_waterfront': {
      // Arashiyama mountain + bamboo grove + wooden Togetsukyo Bridge
      drawSky(ctx, w, h, p, t, 0.25, 0.22);
      // Layered Arashiyama mountain
      ctx.fillStyle = p.isSunset ? '#9a3412' : '#166534';
      ctx.beginPath();
      ctx.moveTo(0, 130);
      ctx.quadraticCurveTo(110, 48, 240, 108);
      ctx.quadraticCurveTo(340, 38, 440, 96);
      ctx.lineTo(440, 150);
      ctx.lineTo(0, 150);
      ctx.closePath();
      ctx.fill();
      // Bamboo stalks on left edge
      ctx.fillStyle = '#22c55e';
      for (let i = 0; i < 11; i++) {
        const bx = 8 + i * 10;
        ctx.fillRect(bx, 20 + (i % 3) * 14, 5, 136);
        ctx.fillStyle = '#86efac';
        for (let ny = 40; ny < 150; ny += 22) ctx.fillRect(bx - 1, ny, 7, 2);
        ctx.fillStyle = '#15803d';
      }
      drawWater(ctx, w, h, 148, p, t);
      // Iconic wooden Togetsukyo Bridge!
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(20, 150);
      ctx.quadraticCurveTo(220, 126, 420, 150);
      ctx.lineTo(420, 160);
      ctx.quadraticCurveTo(220, 136, 20, 160);
      ctx.closePath();
      ctx.fill();
      // Bridge piers
      ctx.fillStyle = '#78350f';
      for (let px = 70; px <= 370; px += 48) {
        ctx.fillRect(px, 144, 7, 36);
      }
      // Wooden railings
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(20, 141);
      ctx.quadraticCurveTo(220, 117, 420, 141);
      ctx.stroke();
      drawSakura(ctx, 396, 144, 1.15);
      break;
    }
    case 'kyoto_technical': {
      // Five-story Yasaka Pagoda + vermilion Torii gate + glowing machiya lanterns
      drawSky(ctx, w, h, p, t, 0.2, 0.22);
      // Distant Higashiyama hill
      ctx.fillStyle = p.isNight ? '#0f172a' : '#14532d';
      ctx.beginPath();
      ctx.moveTo(0, 180);
      ctx.quadraticCurveTo(220, 96, 440, 170);
      ctx.lineTo(440, 224);
      ctx.lineTo(0, 224);
      ctx.closePath();
      ctx.fill();
      // Five-story Wooden Pagoda (五重塔)
      const cx = 248;
      ctx.fillStyle = '#451a03';
      ctx.fillRect(cx - 42, 148, 84, 52);
      for (let i = 0; i < 5; i++) {
        const y = 148 - i * 24;
        const rw = 62 - i * 8;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(cx - rw * 0.65, y - 16, rw * 1.3, 18);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(cx - rw - 6, y);
        ctx.quadraticCurveTo(cx - rw * 0.5, y - 10, cx, y - 14);
        ctx.quadraticCurveTo(cx + rw * 0.5, y - 10, cx + rw + 6, y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - 2.5, 16, 5, 28);
      // Vermilion Torii Gate on left foreground
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(72, 114, 10, 92);
      ctx.fillRect(142, 114, 10, 92);
      ctx.fillRect(58, 128, 108, 9);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(52, 106, 120, 8);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(56, 112, 112, 7);
      // Machiya warm lanterns
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 198, w, 26);
      for (let lx = 30; lx < w; lx += 82) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.ellipse(lx, 178, 7, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // ══════════════════ 3. SEOUL ══════════════════
    case 'seoul_avenue': {
      // Lotte World Tower soaring tapered split spire
      drawSky(ctx, w, h, p, t, 0.8, 0.2);
      // Surrounding glass buildings
      ctx.fillStyle = p.isNight ? '#1e293b' : '#64748b';
      ctx.fillRect(28, 98, 72, 100);
      ctx.fillRect(114, 118, 60, 80);
      ctx.fillRect(284, 92, 68, 106);
      ctx.fillRect(366, 114, 56, 84);
      drawWindows(ctx, 34, 106, 60, 84, 5, 7, p.winGlow);
      drawWindows(ctx, 290, 100, 56, 88, 4, 7, p.winGlow);
      // Lotte World Tower!
      const tg = ctx.createLinearGradient(196, 14, 248, 200);
      tg.addColorStop(0, '#e0f2fe');
      tg.addColorStop(0.5, '#38bdf8');
      tg.addColorStop(1, '#0284c7');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(192, 198);
      ctx.lineTo(212, 16);
      ctx.lineTo(232, 16);
      ctx.lineTo(252, 198);
      ctx.closePath();
      ctx.fill();
      // Split glowing vertical seam
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(220, 16, 4, 28);
      ctx.fillStyle = '#f8fafc';
      for (let ry = 42; ry < 190; ry += 18) ctx.fillRect(202, ry, 40, 1.5);
      // Gangnam boulevard ground
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 196, w, 28);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, 206, w, 3);
      break;
    }
    case 'seoul_waterfront': {
      // Banpo Rainbow Fountain Bridge over wide Han River
      drawSky(ctx, w, h, p, t, 0.5, 0.24);
      ctx.fillStyle = p.isNight ? '#0f172a' : '#64748b';
      for (let i = 0; i < 12; i++) {
        const bh = 36 + ((i * 29) % 52);
        ctx.fillRect(i * 38, 128 - bh, 32, bh);
      }
      drawWater(ctx, w, h, 142, p, t);
      // Rainbow fountain jets pouring from bridge!
      const rCols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
      for (let i = 0; i < 20; i++) {
        const jx = 18 + i * 21;
        ctx.strokeStyle = rCols[i % rCols.length];
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(jx, 126);
        ctx.quadraticCurveTo(jx, 146 + Math.sin(t * 4 + i) * 4, jx - 6, 168);
        ctx.stroke();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 118, w, 12);
      ctx.fillStyle = '#475569';
      for (let px = 44; px < w; px += 88) ctx.fillRect(px, 130, 10, 24);
      break;
    }
    case 'seoul_technical': {
      // N Seoul Tower atop wooded Namsan hill + neon shopping glow
      drawSky(ctx, w, h, p, t, 0.78, 0.2);
      // Wooded Namsan mountain
      ctx.fillStyle = p.isNight ? '#0f2922' : '#15803d';
      ctx.beginPath();
      ctx.moveTo(0, 224);
      ctx.quadraticCurveTo(220, 74, 440, 224);
      ctx.closePath();
      ctx.fill();
      // N Seoul Tower!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(213, 62, 14, 72);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(220, 58, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.isNight ? '#a855f7' : '#38bdf8';
      ctx.fillRect(202, 54, 36, 7);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(218, 12, 4, 38);
      // Glowing beacon tip
      ctx.fillStyle = '#ff4757';
      ctx.beginPath();
      ctx.arc(220, 12, 4 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Traditional pagoda roof at base + stone wall
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(184, 126, 72, 14);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(174, 126);
      ctx.lineTo(220, 114);
      ctx.lineTo(266, 126);
      ctx.closePath();
      ctx.fill();
      // Foreground fortress rampart
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 186, w, 38);
      for (let x = 10; x < w; x += 36) ctx.fillRect(x, 178, 20, 8);
      break;
    }

    // ══════════════════ 4. TAIPEI ══════════════════
    case 'taipei_avenue': {
      // Iconic bamboo-segmented Taipei 101!
      drawSky(ctx, w, h, p, t, 0.24, 0.22);
      ctx.fillStyle = p.isNight ? '#1e293b' : '#64748b';
      ctx.fillRect(40, 134, 68, 72);
      ctx.fillRect(320, 126, 78, 80);
      drawWindows(ctx, 48, 142, 52, 56, 4, 5, p.winGlow);
      drawWindows(ctx, 328, 134, 62, 62, 5, 5, p.winGlow);
      // 8 stacked flared emerald-glass segments
      const cx = 220;
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(cx - 26, 178, 52, 34);
      for (let i = 0; i < 8; i++) {
        const y = 176 - i * 18;
        ctx.fillStyle = i % 2 === 0 ? '#0d9488' : '#14b8a6';
        ctx.beginPath();
        ctx.moveTo(cx - 22, y);
        ctx.lineTo(cx - 28, y - 16);
        ctx.lineTo(cx + 28, y - 16);
        ctx.lineTo(cx + 22, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.isNight ? '#fde047' : '#99f6e4';
        ctx.fillRect(cx - 6, y - 12, 12, 5);
      }
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(cx - 12, 22, 24, 14);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx - 2.5, 4, 5, 20);
      // Palm boulevard
      ctx.fillStyle = p.groundDark;
      ctx.fillRect(0, 200, w, 24);
      drawPalm(ctx, 136, 206, 0.9, p.isNight);
      drawPalm(ctx, 304, 206, 0.9, p.isNight);
      break;
    }
    case 'taipei_waterfront': {
      // White cable-stayed Tamsui Lover's Bridge
      drawSky(ctx, w, h, p, t, 0.68, 0.34);
      ctx.fillStyle = p.isSunset ? '#7c2d12' : '#334155';
      ctx.beginPath();
      ctx.moveTo(0, 150);
      ctx.quadraticCurveTo(140, 88, 280, 138);
      ctx.quadraticCurveTo(370, 96, 440, 130);
      ctx.lineTo(440, 154);
      ctx.lineTo(0, 154);
      ctx.closePath();
      ctx.fill();
      drawWater(ctx, w, h, 150, p, t);
      // Curved leaning white mast & fan cables
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(156, 36);
        ctx.lineTo(205 + i * 26, 138);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(182, 150);
      ctx.lineTo(148, 32);
      ctx.lineTo(160, 32);
      ctx.lineTo(198, 150);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(30, 138, 380, 9);
      break;
    }
    case 'taipei_technical': {
      // Red House (西門紅樓) + neon hanging night market signs
      drawSky(ctx, w, h, p, t, 0.8, 0.2);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(142, 86, 156, 114);
      // White decorative horizontal stripes
      ctx.fillStyle = '#fef2f2';
      for (let ry = 104; ry < 194; ry += 22) ctx.fillRect(142, ry, 156, 5);
      // Octagonal dome roof
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(126, 88);
      ctx.lineTo(220, 44);
      ctx.lineTo(314, 88);
      ctx.closePath();
      ctx.fill();
      // Main arched entrance
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(220, 174, 24, Math.PI, 0);
      ctx.fillRect(196, 174, 48, 28);
      ctx.fill();
      // Vibrant Ximending vertical neon signs
      const signCols = ['#facc15', '#ec4899', '#22d3ee', '#fb923c', '#a3e635'];
      signCols.forEach((sc, i) => {
        const sx = i < 3 ? 16 + i * 36 : 326 + (i - 3) * 44;
        ctx.fillStyle = sc;
        ctx.fillRect(sx, 36 + (i % 2) * 20, 22, 92);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(sx + 5, 48 + (i % 2) * 20, 12, 12);
        ctx.fillRect(sx + 5, 72 + (i % 2) * 20, 12, 12);
      });
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 198, w, 26);
      break;
    }

    // ══════════════════ 5. SINGAPORE ══════════════════
    case 'singapore_avenue': {
      // Marina Bay Sands (3 sloping towers + SkyPark ship!) + ArtScience lotus
      drawSky(ctx, w, h, p, t, 0.2, 0.2);
      // 3 sloping towers
      ctx.fillStyle = p.isNight ? '#334155' : '#94a3b8';
      for (let i = 0; i < 3; i++) {
        const bx = 94 + i * 74;
        ctx.beginPath();
        ctx.moveTo(bx, 162);
        ctx.lineTo(bx + 18, 62);
        ctx.lineTo(bx + 54, 62);
        ctx.lineTo(bx + 36, 162);
        ctx.closePath();
        ctx.fill();
        drawWindows(ctx, bx + 18, 70, 26, 80, 2, 7, p.isNight ? '#38bdf8' : '#e0f2fe');
      }
      // Iconic curved SkyPark boat atop!
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(64, 58);
      ctx.quadraticCurveTo(220, 74, 344, 54);
      ctx.lineTo(352, 46);
      ctx.quadraticCurveTo(220, 58, 66, 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.fillRect(86, 49, 210, 4);
      // Lotus ArtScience Museum on right
      ctx.fillStyle = '#f1f5f9';
      for (let a = -2; a <= 2; a++) {
        ctx.beginPath();
        ctx.moveTo(372, 162);
        ctx.quadraticCurveTo(372 + a * 18, 128, 372 + a * 28, 114 + Math.abs(a) * 6);
        ctx.lineTo(372 + a * 14, 162);
        ctx.closePath();
        ctx.fill();
      }
      drawWater(ctx, w, h, 160, p, t, 'rgba(16,185,129,0.28)');
      break;
    }
    case 'singapore_waterfront': {
      // Supertree Grove futuristic glowing canopies + tropical resort beach
      drawSky(ctx, w, h, p, t, 0.78, 0.24);
      drawWater(ctx, w, h, 164, p, t);
      ctx.fillStyle = '#166534';
      ctx.fillRect(0, 152, w, 24);
      // Supertrees!
      const trees = [
        [104, 162, 62],
        [220, 162, 92],
        [336, 162, 68],
      ];
      for (const [tx, ty, th] of trees) {
        ctx.fillStyle = '#0f766e';
        ctx.beginPath();
        ctx.moveTo(tx - 16, ty);
        ctx.quadraticCurveTo(tx - 8, ty - th * 0.6, tx - 38, ty - th);
        ctx.lineTo(tx + 38, ty - th);
        ctx.quadraticCurveTo(tx + 8, ty - th * 0.6, tx + 16, ty);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.isNight ? '#e879f9' : '#4ade80';
        ctx.fillRect(tx - 40, ty - th - 6, 80, 9);
      }
      // Glowing skyway bridge between supertrees
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(104, 118);
      ctx.quadraticCurveTo(162, 134, 220, 108);
      ctx.quadraticCurveTo(278, 130, 336, 118);
      ctx.stroke();
      drawPalm(ctx, 40, 174, 0.9, p.isNight);
      drawPalm(ctx, 402, 174, 0.9, p.isNight);
      break;
    }
    case 'singapore_technical': {
      // Futuristic ION Orchard glass dome + glowing skywalk mall boulevard
      drawSky(ctx, w, h, p, t, 0.25, 0.22);
      ctx.fillStyle = p.isNight ? '#1e293b' : '#cbd5e1';
      ctx.fillRect(28, 72, 108, 128);
      ctx.fillRect(306, 60, 106, 140);
      drawWindows(ctx, 36, 80, 92, 104, 5, 6, p.winGlow);
      drawWindows(ctx, 314, 68, 90, 114, 5, 6, p.winGlow);
      // Curved futuristic glass dome
      const dg = ctx.createLinearGradient(110, 88, 330, 200);
      dg.addColorStop(0, '#0ea5e9');
      dg.addColorStop(0.5, '#34d399');
      dg.addColorStop(1, '#2563eb');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(104, 200);
      ctx.quadraticCurveTo(132, 74, 232, 82);
      ctx.quadraticCurveTo(318, 90, 338, 200);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(116 + i * 34, 198);
        ctx.quadraticCurveTo(134 + i * 30, 110, 224, 82);
        ctx.stroke();
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 196, w, 28);
      drawPalm(ctx, 84, 200, 0.9, p.isNight);
      drawPalm(ctx, 358, 200, 0.9, p.isNight);
      break;
    }

    // ══════════════════ 6. DUBAI ══════════════════
    case 'dubai_avenue': {
      // Burj Khalifa stepped ultra-needle + fountain lake
      drawSky(ctx, w, h, p, t, 0.72, 0.3);
      ctx.fillStyle = p.isSunset ? '#9a3412' : p.isNight ? '#1e293b' : '#cbd5e1';
      ctx.fillRect(36, 116, 62, 72);
      ctx.fillRect(334, 108, 70, 80);
      // Iconic stepped Y-wing spire Burj Khalifa!
      const cx = 220;
      const tiers = [
        [86, 174, 16],
        [72, 158, 18],
        [58, 140, 20],
        [46, 120, 22],
        [34, 98, 22],
        [24, 76, 22],
        [14, 54, 22],
        [8, 34, 20],
      ];
      for (const [tw, ty, th] of tiers) {
        const bg = ctx.createLinearGradient(cx - tw / 2, ty, cx + tw / 2, ty);
        bg.addColorStop(0, '#94a3b8');
        bg.addColorStop(0.45, '#f8fafc');
        bg.addColorStop(1, '#38bdf8');
        ctx.fillStyle = bg;
        ctx.fillRect(cx - tw / 2, ty, tw, th);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 2, 6, 4, 30);
      // Fountain pool & shimmering jets
      drawWater(ctx, w, h, 182, p, t, 'rgba(253,224,71,0.35)');
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      for (let i = -3; i <= 3; i++) {
        const jh = 18 + (3 - Math.abs(i)) * 8 + Math.sin(t * 5 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(cx + i * 24, 188);
        ctx.lineTo(cx + i * 24, 188 - jh);
        ctx.stroke();
      }
      break;
    }
    case 'dubai_waterfront': {
      // Sail-shaped Burj Al Arab over turquoise ocean + beach palms
      drawSky(ctx, w, h, p, t, 0.25, 0.26);
      drawWater(ctx, w, h, 146, p, t);
      // Artificial island base
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(234, 168, 88, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      // Burj Al Arab billowing sail!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(212, 166);
      ctx.lineTo(212, 34);
      ctx.quadraticCurveTo(304, 74, 286, 166);
      ctx.closePath();
      ctx.fill();
      // Blue atrium glass face
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(218, 166);
      ctx.lineTo(218, 48);
      ctx.quadraticCurveTo(278, 82, 266, 166);
      ctx.closePath();
      ctx.fill();
      // White exoskeleton truss ribs
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(212, 68 + i * 26);
        ctx.lineTo(278, 118 + i * 14);
        ctx.stroke();
      }
      // Helipad disc near top
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(268, 56, 22, 6);
      // Spire
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(211, 14, 4, 22);
      drawPalm(ctx, 56, 198, 1.15, p.isNight);
      drawPalm(ctx, 384, 198, 1.05, p.isNight);
      break;
    }
    case 'dubai_technical': {
      // Twisting Cayan Tower + gold-glass Marina canal
      drawSky(ctx, w, h, p, t, 0.5, 0.22);
      // Twisting Cayan Tower (center)
      const cx = 220;
      for (let i = 0; i < 16; i++) {
        const y = 26 + i * 10;
        const twist = Math.sin((i / 16) * Math.PI) * 14;
        ctx.fillStyle = i % 2 === 0 ? '#f59e0b' : '#38bdf8';
        ctx.fillRect(cx - 24 + twist * 0.4, y, 48 - Math.abs(twist * 0.5), 11);
      }
      ctx.fillStyle = p.isNight ? '#1e293b' : '#475569';
      ctx.fillRect(68, 56, 56, 128);
      ctx.fillRect(310, 48, 62, 136);
      ctx.fillRect(14, 96, 46, 88);
      ctx.fillRect(382, 82, 46, 102);
      drawWindows(ctx, 76, 66, 40, 104, 3, 8, '#fde047');
      drawWindows(ctx, 318, 56, 46, 114, 4, 9, '#38bdf8');
      drawWater(ctx, w, h, 174, p, t, 'rgba(251,191,36,0.3)');
      // Tiny white luxury yacht
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(118, 198);
      ctx.lineTo(164, 198);
      ctx.lineTo(156, 206);
      ctx.lineTo(124, 206);
      ctx.closePath();
      ctx.fill();
      break;
    }

    // ══════════════════ 7. PARIS ══════════════════
    case 'paris_avenue': {
      // Iconic Arc de Triomphe + Champs-Élysées avenue + tricolor flag!
      drawSky(ctx, w, h, p, t, 0.24, 0.22);
      // Perspective boulevard
      ctx.fillStyle = p.isNight ? '#1e293b' : '#94a3b8';
      ctx.fillRect(0, 162, w, 62);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(160, 162);
      ctx.lineTo(280, 162);
      ctx.lineTo(410, 224);
      ctx.lineTo(30, 224);
      ctx.closePath();
      ctx.fill();
      // Haussmann trees flanking avenue
      for (const tx of [48, 96, 344, 392]) {
        ctx.fillStyle = p.isNight ? '#14532d' : '#22c55e';
        ctx.beginPath();
        ctx.arc(tx, 152, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      // Grand Arc de Triomphe!
      ctx.fillStyle = p.isSunset ? '#fde68a' : '#f1f0ea';
      ctx.fillRect(130, 56, 180, 118);
      // Cornice frieze & dark relief shadow
      ctx.fillStyle = '#d6d3c4';
      ctx.fillRect(122, 46, 196, 14);
      ctx.fillRect(126, 78, 188, 9);
      ctx.fillRect(124, 122, 44, 8);
      ctx.fillRect(272, 122, 44, 8);
      // Central grand vault arch
      ctx.fillStyle = p.skyBot;
      ctx.beginPath();
      ctx.arc(220, 134, 36, Math.PI, 0);
      ctx.fillRect(184, 134, 72, 44);
      ctx.fill();
      // Subtle French tricolor banner inside top vault
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(212, 99, 5, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(217, 99, 6, 22);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(223, 99, 5, 22);
      break;
    }
    case 'paris_waterfront': {
      // Detailed lattice Eiffel Tower + Seine bridge!
      drawSky(ctx, w, h, p, t, 0.78, 0.25);
      // Seine banks & trees
      ctx.fillStyle = p.isNight ? '#1e293b' : '#4d7c0f';
      ctx.fillRect(0, 148, w, 24);
      // Eiffel Tower (center-left)
      const cx = 220;
      const towerCol = p.isNight ? '#d97706' : '#78350f';
      ctx.fillStyle = towerCol;
      // Legs sweeping inward
      ctx.beginPath();
      ctx.moveTo(cx - 64, 166);
      ctx.quadraticCurveTo(cx - 22, 110, cx - 11, 28);
      ctx.lineTo(cx + 11, 28);
      ctx.quadraticCurveTo(cx + 22, 110, cx + 64, 166);
      ctx.lineTo(cx + 38, 166);
      ctx.quadraticCurveTo(cx, 122, cx - 38, 166);
      ctx.closePath();
      ctx.fill();
      // Inner cutouts for iconic airy look
      ctx.fillStyle = p.skyBot;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 120);
      ctx.lineTo(cx - 7, 86);
      ctx.lineTo(cx + 7, 86);
      ctx.lineTo(cx + 18, 120);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = towerCol;
      // 1st & 2nd viewing decks
      ctx.fillRect(cx - 44, 120, 88, 7);
      ctx.fillRect(cx - 24, 80, 48, 6);
      ctx.fillRect(cx - 3, 10, 6, 20);
      // Sparkling golden tip at night
      if (p.isNight) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, 12, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      drawWater(ctx, w, h, 166, p, t, 'rgba(253,224,71,0.3)');
      // Arched Seine stone bridge
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(0, 162, w, 12);
      ctx.fillStyle = p.waterTop;
      for (const ax of [80, 220, 360]) {
        ctx.beginPath();
        ctx.arc(ax, 178, 38, Math.PI, 0);
        ctx.fill();
      }
      break;
    }
    case 'paris_technical': {
      // Glowing glass Louvre Pyramid + sandstone palace wings + reflecting pool
      drawSky(ctx, w, h, p, t, 0.2, 0.22);
      // Classic Louvre U-wing palace behind
      ctx.fillStyle = '#e5dac3';
      ctx.fillRect(16, 78, 408, 92);
      ctx.fillStyle = '#334155';
      ctx.fillRect(16, 62, 408, 18);
      drawWindows(ctx, 28, 90, 384, 62, 16, 3, p.isNight ? '#fde047' : '#475569');
      // Plaza ground + mirror pool
      ctx.fillStyle = p.isNight ? '#1e293b' : '#cbd5e1';
      ctx.fillRect(0, 168, w, 56);
      drawWater(ctx, w, h, 182, p, t, 'rgba(254,240,138,0.35)');
      // Iconic glass Louvre Pyramid!
      const pg = ctx.createLinearGradient(142, 74, 298, 182);
      pg.addColorStop(0, p.isNight ? '#fbbf24' : '#bae6fd');
      pg.addColorStop(0.55, p.isNight ? '#f59e0b' : '#e0f2fe');
      pg.addColorStop(1, p.isNight ? '#92400e' : '#38bdf8');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(220, 68);
      ctx.lineTo(132, 182);
      ctx.lineTo(308, 182);
      ctx.closePath();
      ctx.fill();
      // Diamond steel lattice grid
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      for (let i = 1; i < 6; i++) {
        const y = 68 + i * 19;
        const hw = (i / 6) * 88;
        ctx.beginPath();
        ctx.moveTo(220 - hw, y);
        ctx.lineTo(220 + hw, y);
        ctx.stroke();
      }
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(220, 68);
        ctx.lineTo(220 + i * 26, 182);
        ctx.stroke();
      }
      break;
    }

    // ══════════════════ 8. LONDON ══════════════════
    case 'london_avenue': {
      // Big Ben (Elizabeth Tower) + Palace of Westminster + Red Double-Decker Bus!
      drawSky(ctx, w, h, p, t, 0.78, 0.22);
      // Westminster Palace low Gothic facade
      ctx.fillStyle = '#c8a97e';
      ctx.fillRect(0, 124, 300, 56);
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 114, 300, 12);
      drawWindows(ctx, 18, 134, 260, 32, 14, 2, p.winGlow);
      // Big Ben Clock Tower!
      ctx.fillStyle = '#d6b685';
      ctx.fillRect(284, 58, 48, 126);
      // Glowing Clock Face
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(308, 86, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(308, 86);
      ctx.lineTo(308, 76);
      ctx.moveTo(308, 86);
      ctx.lineTo(316, 86);
      ctx.stroke();
      // Pointed Gothic roof spire
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(280, 58);
      ctx.lineTo(308, 14);
      ctx.lineTo(336, 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(306.5, 4, 3, 14);
      // Westminster Bridge + iconic Red Bus!
      drawWater(ctx, w, h, 184, p, t);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 168, w, 18);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(104, 144, 62, 26);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(110, 148, 48, 7);
      ctx.fillRect(110, 159, 48, 6);
      break;
    }
    case 'london_waterfront': {
      // Buckingham Palace + Victoria Memorial gold statue + red Mall avenue
      drawSky(ctx, w, h, p, t, 0.25, 0.24);
      // Neoclassical Palace facade
      ctx.fillStyle = '#f3efe6';
      ctx.fillRect(32, 86, 376, 88);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(28, 80, 384, 10);
      // Center pediment portico
      ctx.fillStyle = '#e7e2d5';
      ctx.fillRect(168, 76, 104, 98);
      ctx.beginPath();
      ctx.moveTo(164, 78);
      ctx.lineTo(220, 56);
      ctx.lineTo(276, 78);
      ctx.closePath();
      ctx.fill();
      drawWindows(ctx, 44, 104, 114, 56, 6, 3, p.isNight ? '#fde047' : '#334155');
      drawWindows(ctx, 282, 104, 114, 56, 6, 3, p.isNight ? '#fde047' : '#334155');
      // Black iron gate & royal red Mall
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 174, w, 50);
      // Golden Victoria Memorial monument in center
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(204, 150, 32, 34);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(216, 128, 8, 22);
      ctx.beginPath();
      ctx.arc(220, 124, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'london_technical': {
      // Iconic twin-towered Gothic Tower Bridge spanning Thames
      drawSky(ctx, w, h, p, t, 0.72, 0.24);
      drawWater(ctx, w, h, 166, p, t);
      // Steel blue upper walkways & bascules
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(126, 66, 188, 10);
      ctx.fillRect(0, 152, 440, 12);
      // Twin Gothic stone towers!
      for (const tx of [126, 274]) {
        ctx.fillStyle = '#d6d3d1';
        ctx.fillRect(tx, 52, 40, 122);
        // Pointed turret roof
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(tx - 4, 52);
        ctx.lineTo(tx + 20, 20);
        ctx.lineTo(tx + 44, 52);
        ctx.closePath();
        ctx.fill();
        drawWindows(ctx, tx + 6, 68, 28, 72, 2, 4, '#38bdf8');
      }
      // Suspension chains to banks
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 148);
      ctx.quadraticCurveTo(60, 134, 126, 72);
      ctx.moveTo(440, 148);
      ctx.quadraticCurveTo(380, 134, 314, 72);
      ctx.stroke();
      break;
    }

    // ══════════════════ 9. ROME ══════════════════
    case 'rome_avenue': {
      // Iconic Colosseum amphitheater with tiered arches!
      drawSky(ctx, w, h, p, t, 0.8, 0.22);
      ctx.fillStyle = p.isNight ? '#1f2937' : '#a3a375';
      ctx.fillRect(0, 174, w, 50);
      // Main curved sandstone ruin body
      ctx.fillStyle = p.isSunset ? '#f59e0b' : '#d6c3a1';
      ctx.beginPath();
      ctx.moveTo(44, 178);
      ctx.lineTo(44, 78);
      ctx.quadraticCurveTo(148, 56, 260, 62);
      ctx.lineTo(318, 96);
      ctx.lineTo(396, 118);
      ctx.lineTo(396, 178);
      ctx.closePath();
      ctx.fill();
      // 3 rows of iconic stone arches
      ctx.fillStyle = p.isNight ? '#0f172a' : '#574836';
      for (let r = 0; r < 3; r++) {
        const y = 84 + r * 30;
        const maxC = r === 0 ? 7 : 10;
        for (let c = 0; c < maxC; c++) {
          const ax = 66 + c * 31;
          if (ax > 368) continue;
          ctx.beginPath();
          ctx.arc(ax, y + 10, 9, Math.PI, 0);
          ctx.fillRect(ax - 9, y + 10, 18, 13);
          ctx.fill();
        }
      }
      break;
    }
    case 'rome_waterfront': {
      // Castel Sant'Angelo cylinder + Ponte Sant'Angelo arched bridge over Tiber
      drawSky(ctx, w, h, p, t, 0.22, 0.26);
      // Cylindrical castle drum
      ctx.fillStyle = '#c9a67d';
      ctx.fillRect(142, 62, 156, 94);
      ctx.fillStyle = '#a47e54';
      ctx.fillRect(136, 56, 168, 12);
      // Upper terrace & angel statue spire
      ctx.fillStyle = '#e7d5be';
      ctx.fillRect(186, 36, 68, 22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(218, 14, 4, 22);
      ctx.beginPath();
      ctx.arc(220, 12, 5, 0, Math.PI * 2);
      ctx.fill();
      drawWater(ctx, w, h, 156, p, t);
      // Stone triple-arched bridge
      ctx.fillStyle = '#e7e0d2';
      ctx.fillRect(0, 148, w, 28);
      ctx.fillStyle = p.waterTop;
      for (const ax of [88, 220, 352]) {
        ctx.beginPath();
        ctx.arc(ax, 178, 38, Math.PI, 0);
        ctx.fill();
      }
      break;
    }
    case 'rome_technical': {
      // Spanish Steps leading to twin-towered Trinità dei Monti + cypress pines
      drawSky(ctx, w, h, p, t, 0.78, 0.22);
      // Twin-towered church atop!
      ctx.fillStyle = '#f7e5cc';
      ctx.fillRect(166, 48, 108, 60);
      ctx.fillRect(162, 24, 26, 32);
      ctx.fillRect(252, 24, 26, 32);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(164, 18, 22, 7);
      ctx.fillRect(254, 18, 22, 7);
      // Iconic sweeping broad stone steps
      for (let i = 0; i < 8; i++) {
        const sw = 128 + i * 28;
        const sy = 108 + i * 12;
        ctx.fillStyle = i % 2 === 0 ? '#f5f0e6' : '#d6ccb8';
        ctx.fillRect(220 - sw / 2, sy, sw, 12);
      }
      // Tall Italian cypress trees framing sides
      for (const [tx, th] of [[70, 96], [372, 102], [116, 74], [326, 72]]) {
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.ellipse(tx, 194 - th / 2, 12, th / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // ══════════════════ 10. BARCELONA ══════════════════
    case 'barcelona_avenue': {
      // Sagrada Família iconic tapered ornate spires & rose window!
      drawSky(ctx, w, h, p, t, 0.22, 0.22);
      const cx = 220;
      ctx.fillStyle = '#d6b48c';
      ctx.fillRect(114, 126, 212, 82);
      // Ornate cluster of 6 tapered towers!
      const spires = [
        [134, 62, 24],
        [164, 34, 28],
        [220, 14, 44],
        [276, 34, 28],
        [306, 62, 24],
      ];
      for (const [sx, topY, sw] of spires) {
        ctx.fillStyle = sx === 220 ? '#e3c39b' : '#c99f72';
        ctx.beginPath();
        ctx.moveTo(sx - sw / 2, 134);
        ctx.quadraticCurveTo(sx - sw * 0.25, topY + 26, sx, topY);
        ctx.quadraticCurveTo(sx + sw * 0.25, topY + 26, sx + sw / 2, 134);
        ctx.closePath();
        ctx.fill();
        // Golden star pinnacle!
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(sx, topY, sx === 220 ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Colorful stained-glass rose window
      const rg = ctx.createRadialGradient(cx, 152, 2, cx, 152, 18);
      rg.addColorStop(0, '#facc15');
      rg.addColorStop(0.5, '#f97316');
      rg.addColorStop(1, '#3b82f6');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, 152, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 204, w, 20);
      break;
    }
    case 'barcelona_waterfront': {
      // Sail-shaped W Barcelona Hotel on golden Mediterranean beach
      drawSky(ctx, w, h, p, t, 0.72, 0.26);
      drawWater(ctx, w, h, 148, p, t);
      // Curved golden beach sand
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(0, 178);
      ctx.quadraticCurveTo(220, 158, 440, 198);
      ctx.lineTo(440, 224);
      ctx.lineTo(0, 224);
      ctx.closePath();
      ctx.fill();
      // Iconic glass W Hotel sail!
      const wg = ctx.createLinearGradient(258, 46, 338, 166);
      wg.addColorStop(0, '#e0f2fe');
      wg.addColorStop(0.5, '#38bdf8');
      wg.addColorStop(1, '#0369a1');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(278, 166);
      ctx.lineTo(278, 38);
      ctx.quadraticCurveTo(354, 72, 344, 166);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(276, 160, 74, 10);
      drawPalm(ctx, 64, 204, 1.2, p.isNight);
      drawPalm(ctx, 132, 198, 0.9, p.isNight);
      break;
    }
    case 'barcelona_technical': {
      // Gaudí Casa Batlló colorful mosaic undulating facade + trencadís dragon roof
      drawSky(ctx, w, h, p, t, 0.2, 0.22);
      ctx.fillStyle = p.isNight ? '#1e293b' : '#e2e8f0';
      ctx.fillRect(0, 44, 108, 180);
      ctx.fillRect(332, 44, 108, 180);
      // Colorful Gaudí facade!
      const fg = ctx.createLinearGradient(110, 40, 330, 210);
      fg.addColorStop(0, '#0ea5e9');
      fg.addColorStop(0.5, '#facc15');
      fg.addColorStop(1, '#f97316');
      ctx.fillStyle = fg;
      ctx.fillRect(108, 56, 224, 152);
      // Scalloped dragon-back mosaic roof
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(106, 56);
      ctx.quadraticCurveTo(220, 14, 334, 56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(312, 38, 9, 0, Math.PI * 2);
      ctx.fill();
      // Undulating pale bone-like balconies
      ctx.fillStyle = '#f8fafc';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const bx = 148 + c * 72;
          const by = 92 + r * 38;
          ctx.beginPath();
          ctx.ellipse(bx, by, 22, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(bx - 10, by - 14, 20, 14);
          ctx.fillStyle = '#f8fafc';
        }
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 206, w, 18);
      break;
    }

    // ══════════════════ 11. BERLIN ══════════════════
    case 'berlin_avenue': {
      // Grand Brandenburg Gate with 6 Doric columns & golden Quadriga!
      drawSky(ctx, w, h, p, t, 0.78, 0.22);
      ctx.fillStyle = p.isNight ? '#1e293b' : '#cbd5e1';
      ctx.fillRect(0, 184, w, 40);
      // Left & right gatehouse wings
      ctx.fillStyle = '#e7dcc2';
      ctx.fillRect(36, 118, 62, 68);
      ctx.fillRect(342, 118, 62, 68);
      // Entablature roof
      ctx.fillStyle = '#d6c6a5';
      ctx.fillRect(88, 68, 264, 28);
      // 6 stately Doric columns
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f4ebd4' : '#e7dcc2';
        ctx.fillRect(102 + i * 44, 96, 18, 90);
      }
      // Golden Quadriga chariot statue atop!
      ctx.fillStyle = '#eab308';
      ctx.fillRect(184, 52, 72, 16);
      ctx.fillRect(208, 36, 24, 18);
      ctx.beginPath();
      ctx.arc(220, 32, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'berlin_waterfront': {
      // Golden Victory Column (Siegessäule) soaring above lush Tiergarten canopy
      drawSky(ctx, w, h, p, t, 0.25, 0.24);
      // Lush park forest canopy
      ctx.fillStyle = p.isNight ? '#0f2e1e' : '#15803d';
      for (let x = 0; x <= w; x += 48) {
        ctx.beginPath();
        ctx.arc(x, 188, 38, 0, Math.PI * 2);
        ctx.fill();
      }
      // Siegessäule stone base + fluted sandstone shaft
      const cx = 220;
      ctx.fillStyle = '#c8bca6';
      ctx.fillRect(cx - 38, 152, 76, 48);
      ctx.fillStyle = '#d6ccb8';
      ctx.fillRect(cx - 14, 56, 28, 96);
      // Golden cannon rings
      ctx.fillStyle = '#facc15';
      for (const ry of [76, 98, 120]) ctx.fillRect(cx - 16, ry, 32, 5);
      // Gleaming golden Victoria statue!
      ctx.beginPath();
      ctx.ellipse(cx, 38, 10, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, 36);
      ctx.lineTo(cx - 20, 22);
      ctx.moveTo(cx, 36);
      ctx.lineTo(cx + 20, 22);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.stroke();
      break;
    }
    case 'berlin_technical': {
      // Berlin TV Tower (Fernsehturm) gleaming sphere + plaza!
      drawSky(ctx, w, h, p, t, 0.22, 0.2);
      ctx.fillStyle = p.isNight ? '#1e293b' : '#64748b';
      ctx.fillRect(28, 134, 90, 72);
      ctx.fillRect(320, 122, 92, 84);
      drawWindows(ctx, 36, 142, 74, 54, 6, 4, p.winGlow);
      drawWindows(ctx, 328, 130, 76, 64, 6, 5, p.winGlow);
      const cx = 220;
      // Tapered concrete shaft
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(cx - 18, 206);
      ctx.lineTo(cx - 7, 82);
      ctx.lineTo(cx + 7, 82);
      ctx.lineTo(cx + 18, 206);
      ctx.closePath();
      ctx.fill();
      // Gleaming disco-tiled silver sphere
      const sg = ctx.createRadialGradient(cx - 8, 66, 4, cx, 74, 28);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.55, '#94a3b8');
      sg.addColorStop(1, '#334155');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, 74, 28, 0, Math.PI * 2);
      ctx.fill();
      // Red/white antenna needle
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 2.5, 6, 5, 42);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 2.5, 18, 5, 10);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 200, w, 24);
      break;
    }

    // ══════════════════ 12. AMSTERDAM ══════════════════
    case 'amsterdam_avenue': {
      // Amsterdam Centraal Station red-brick twin clock towers + canal bridge
      drawSky(ctx, w, h, p, t, 0.78, 0.22);
      // Long ornate brick facade
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(28, 96, 384, 72);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(28, 114, 384, 4);
      ctx.fillRect(28, 140, 384, 4);
      // Slate roof + twin ornate clock towers
      ctx.fillStyle = '#334155';
      ctx.fillRect(28, 84, 384, 14);
      for (const tx of [126, 282]) {
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(tx, 52, 34, 114);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(tx + 17, 74, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(tx - 4, 52);
        ctx.lineTo(tx + 17, 22);
        ctx.lineTo(tx + 38, 52);
        ctx.closePath();
        ctx.fill();
      }
      drawWater(ctx, w, h, 166, p, t);
      break;
    }
    case 'amsterdam_waterfront': {
      // Rijksmuseum facade + green Museumplein lawn & reflection pond
      drawSky(ctx, w, h, p, t, 0.26, 0.24);
      ctx.fillStyle = '#a64d38';
      ctx.fillRect(42, 82, 356, 86);
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(184, 78, 72, 90);
      // Arch tunnel opening
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(220, 146, 20, Math.PI, 0);
      ctx.fillRect(200, 146, 40, 22);
      ctx.fill();
      // Twin Neo-Gothic spires
      for (const tx of [82, 326]) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(tx, 82);
        ctx.lineTo(tx + 16, 28);
        ctx.lineTo(tx + 32, 82);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, 166, w, 58);
      drawWater(ctx, w, h, 184, p, t);
      break;
    }
    case 'amsterdam_technical': {
      // Classic Dutch spinning windmill + colorful gabled canal houses!
      drawSky(ctx, w, h, p, t, 0.78, 0.24);
      // Row of stepped-gable canal houses on left
      const hCols = ['#e11d48', '#f59e0b', '#0284c7', '#10b981'];
      hCols.forEach((hc, i) => {
        const hx = 16 + i * 48;
        ctx.fillStyle = hc;
        ctx.fillRect(hx, 88 + (i % 2) * 14, 42, 88);
        ctx.fillRect(hx + 8, 72 + (i % 2) * 14, 26, 16);
        drawWindows(ctx, hx + 6, 98 + (i % 2) * 14, 30, 56, 2, 3, '#fef9c3');
      });
      // Iconic spinning Dutch Windmill on right!
      const mx = 326;
      const my = 96;
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(mx - 28, 174);
      ctx.lineTo(mx - 14, 72);
      ctx.lineTo(mx + 14, 72);
      ctx.lineTo(mx + 28, 174);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(mx, 74, 16, Math.PI, 0);
      ctx.fill();
      // Animated sails!
      ctx.save();
      ctx.translate(mx, my - 10);
      ctx.rotate(t * 0.65);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-3, 0, 6, 56);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(3, 12, 12, 42);
      }
      ctx.restore();
      drawWater(ctx, w, h, 172, p, t);
      break;
    }

    // ══════════════════ 13. ZURICH ══════════════════
    case 'zurich_avenue': {
      // Snow-capped Swiss Alps peaks reflected in Lake Zurich + sailboat
      drawSky(ctx, w, h, p, t, 0.25, 0.24);
      const peaks = [
        [0, 146, 86, 48, 180, 146],
        [96, 146, 206, 26, 316, 146],
        [240, 146, 354, 42, 440, 146],
      ];
      for (const [x1, y1, px, py, x2, y2] of peaks) {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(px, py);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();
        // Snow cap
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 28, py + 44);
        ctx.lineTo(px - 6, py + 32);
        ctx.lineTo(px + 10, py + 46);
        ctx.lineTo(px + 30, py + 40);
        ctx.closePath();
        ctx.fill();
      }
      drawWater(ctx, w, h, 144, p, t);
      // Graceful lakeside sailboat
      const bx = 280 + Math.sin(t * 0.8) * 14;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(bx, 174);
      ctx.lineTo(bx + 18, 126);
      ctx.lineTo(bx + 32, 174);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx - 4, 176, 42, 7);
      drawConifer(ctx, 38, 152, 1.35);
      drawConifer(ctx, 74, 156, 1.1);
      break;
    }
    case 'zurich_waterfront': {
      // Ornate clock spire (Fraumünster green copper needle) + Swiss red banners!
      drawSky(ctx, w, h, p, t, 0.78, 0.22);
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(46, 98, 114, 102);
      ctx.fillRect(280, 92, 114, 108);
      drawWindows(ctx, 56, 108, 94, 72, 4, 4, p.winGlow);
      drawWindows(ctx, 290, 102, 94, 78, 4, 4, p.winGlow);
      // Central Fraumünster spire
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(190, 96, 60, 104);
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(220, 118, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath();
      ctx.moveTo(194, 96);
      ctx.lineTo(220, 14);
      ctx.lineTo(246, 96);
      ctx.closePath();
      ctx.fill();
      // Iconic Swiss Cross Flags!
      for (const fx of [136, 304]) {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(fx - 12, 124, 24, 24);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx - 3, 128, 6, 16);
        ctx.fillRect(fx - 8, 133, 16, 6);
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 198, w, 26);
      break;
    }
    case 'zurich_technical': {
      // Twin-domed Grossmünster Cathedral on Limmat riverfront
      drawSky(ctx, w, h, p, t, 0.22, 0.22);
      ctx.fillStyle = '#d6d3c4';
      ctx.fillRect(136, 98, 168, 72);
      for (const tx of [144, 250]) {
        ctx.fillStyle = '#e7e2d5';
        ctx.fillRect(tx, 52, 46, 118);
        // Classic octagonal Romanesque domed top
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(tx + 23, 52, 20, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(tx + 21, 22, 4, 14);
      }
      drawWater(ctx, w, h, 168, p, t);
      break;
    }

    // ══════════════════ 14. NEW YORK ══════════════════
    case 'newyork_avenue': {
      // Empire State Building + glowing Times Square angled LED billboards!
      drawSky(ctx, w, h, p, t, 0.8, 0.18);
      // Flanking skyscrapers
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 44, 108, 180);
      ctx.fillRect(332, 34, 108, 190);
      // Giant bright Times Square LED boards
      const boards = [
        [10, 62, 82, 52, '#ef4444'],
        [16, 126, 72, 42, '#38bdf8'],
        [346, 48, 80, 58, '#facc15'],
        [350, 118, 74, 48, '#a855f7'],
      ] as const;
      for (const [bx, by, bw, bh, bc] of boards) {
        ctx.fillStyle = bc;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + 8, by + 12, bw - 16, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx + 8, by + 26, bw - 26, 6);
      }
      // Iconic stepped Empire State Building center!
      const cx = 220;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - 42, 108, 84, 102);
      ctx.fillRect(cx - 28, 72, 56, 38);
      ctx.fillRect(cx - 16, 44, 32, 30);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - 4, 6, 8, 40);
      drawWindows(ctx, cx - 34, 114, 68, 84, 5, 6, p.winGlow);
      // Yellow cabs street foreground
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 200, w, 24);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(148, 198, 28, 11);
      ctx.fillRect(264, 198, 28, 11);
      break;
    }
    case 'newyork_waterfront': {
      // Emerald Central Park pond & Bow Bridge framed by dramatic Midtown skyline
      drawSky(ctx, w, h, p, t, 0.24, 0.2);
      // Dramatic Midtown skyline wall
      const bldgs = [
        [0, 56, 48], [52, 28, 42], [100, 68, 52], [158, 36, 46],
        [210, 48, 54], [270, 22, 48], [324, 62, 50], [380, 38, 60],
      ];
      for (const [bx, by, bw] of bldgs) {
        ctx.fillStyle = p.isNight ? '#0f172a' : '#64748b';
        ctx.fillRect(bx, by, bw, 148 - by);
        drawWindows(ctx, bx + 4, by + 6, bw - 8, 134 - by, 3, 7, p.winGlow);
      }
      // Lush park treeline
      ctx.fillStyle = p.isNight ? '#14532d' : '#16a34a';
      for (let x = 0; x <= w; x += 36) {
        ctx.beginPath();
        ctx.arc(x, 146, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      drawWater(ctx, w, h, 158, p, t);
      // White cast-iron Bow Bridge arch
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(136, 178);
      ctx.quadraticCurveTo(220, 148, 304, 178);
      ctx.stroke();
      break;
    }
    case 'newyork_technical': {
      // Gothic Brooklyn Bridge twin stone towers + spiderweb cables + One WTC spire
      drawSky(ctx, w, h, p, t, 0.72, 0.26);
      // Lower Manhattan + tapered glass One WTC on left
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(46, 166);
      ctx.lineTo(62, 34);
      ctx.lineTo(74, 34);
      ctx.lineTo(88, 166);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(67, 12, 3, 22);
      drawWater(ctx, w, h, 168, p, t);
      // Iconic Brooklyn Bridge stone Gothic twin arches
      const drawBBridgeTower = (tx: number) => {
        ctx.fillStyle = '#b4a694';
        ctx.fillRect(tx - 24, 48, 48, 128);
        ctx.fillStyle = p.skyMid;
        for (const ax of [tx - 10, tx + 10]) {
          ctx.beginPath();
          ctx.moveTo(ax - 7, 122);
          ctx.lineTo(ax - 7, 74);
          ctx.lineTo(ax, 60);
          ctx.lineTo(ax + 7, 74);
          ctx.lineTo(ax + 7, 122);
          ctx.closePath();
          ctx.fill();
        }
      };
      drawBBridgeTower(228);
      // Spiderweb suspension cables
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo(208, 62);
        ctx.lineTo(28 + i * 24, 152);
        ctx.moveTo(248, 62);
        ctx.lineTo(254 + i * 22, 152);
        ctx.stroke();
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 150, w, 10);
      break;
    }

    // ══════════════════ 15. SAN FRANCISCO ══════════════════
    case 'sanfrancisco_avenue': {
      // Iconic International Orange Golden Gate Bridge + rolling fog!
      drawSky(ctx, w, h, p, t, 0.25, 0.24);
      // Coastal headlands
      ctx.fillStyle = p.isSunset ? '#7c2d12' : '#3f6212';
      ctx.beginPath();
      ctx.moveTo(0, 146);
      ctx.lineTo(104, 126);
      ctx.lineTo(126, 166);
      ctx.lineTo(0, 166);
      ctx.closePath();
      ctx.fill();
      drawWater(ctx, w, h, 166, p, t);
      drawTowerBridgeStyleSpan(ctx, 20, 440, 148, 106, '#c2410c', '#ea580c');
      // Soft rolling SF fog ribbon at deck base
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(310 + Math.sin(t) * 14, 166, 110, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sanfrancisco_waterfront': {
      // Fisherman's Wharf pier, sailboat masts, & iconic red-white lighthouse
      drawSky(ctx, w, h, p, t, 0.78, 0.24);
      drawWater(ctx, w, h, 134, p, t);
      // Pier wooden decking
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, 162, 310, 22);
      for (let px = 14; px < 300; px += 34) ctx.fillRect(px, 184, 8, 40);
      // Pier 39 coastal warehouse & white/red lighthouse
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(42, 116, 86, 46);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(34, 108, 102, 10);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(342, 92, 26, 74);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(342, 114, 26, 14);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(348, 78, 14, 14);
      // Sailboats bobbing
      for (const bx of [190, 246]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(bx, 156);
        ctx.lineTo(bx + 12, 106);
        ctx.lineTo(bx + 24, 156);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'sanfrancisco_technical': {
      // Steep winding Lombard brick street + colorful Victorian Painted Ladies!
      drawSky(ctx, w, h, p, t, 0.22, 0.2);
      // Row of pastel Victorian Painted Ladies across top ridge
      const vCols = ['#f472b6', '#60a5fa', '#fde047', '#34d399', '#c084fc'];
      vCols.forEach((vc, i) => {
        const vx = 42 + i * 74;
        ctx.fillStyle = vc;
        ctx.fillRect(vx, 42, 62, 74);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(vx - 4, 42);
        ctx.lineTo(vx + 31, 22);
        ctx.lineTo(vx + 66, 42);
        ctx.closePath();
        ctx.fill();
        drawWindows(ctx, vx + 10, 52, 42, 50, 2, 2, '#1e293b');
      });
      // Green hillside & winding brick Lombard zig-zag road!
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 114, w, 110);
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(220, 116);
      ctx.bezierCurveTo(360, 128, 360, 150, 180, 160);
      ctx.bezierCurveTo(60, 168, 80, 198, 280, 214);
      ctx.stroke();
      // Pink hydrangea flower dots along bends
      ctx.fillStyle = '#f472b6';
      for (const [fx, fy] of [[112, 134], [326, 178], [220, 188], [94, 206]]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // ══════════════════ 16. MIAMI ══════════════════
    case 'miami_avenue': {
      // Pastel Art Deco Ocean Drive Hotels with neon horizontal fins!
      drawSky(ctx, w, h, p, t, 0.78, 0.24);
      const hotels = [
        [24, 92, 92, '#f9a8d4', '#00f0ff'],
        [136, 72, 108, '#fde047', '#ff4da6'],
        [264, 86, 104, '#67e8f9', '#fb7185'],
      ] as const;
      for (const [hx, hy, hw, wall, neon] of hotels) {
        ctx.fillStyle = wall;
        ctx.fillRect(hx, hy, hw, 198 - hy);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(hx - 4, hy - 8, hw + 8, 12);
        // Neon Art Deco eyebrow trim!
        ctx.fillStyle = neon;
        ctx.fillRect(hx + 6, hy + 20, hw - 12, 6);
        ctx.fillRect(hx + hw / 2 - 4, hy - 22, 8, 42);
      }
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 196, w, 28);
      drawPalm(ctx, 18, 208, 1.0, p.isNight);
      drawPalm(ctx, 404, 208, 1.15, p.isNight);
      break;
    }
    case 'miami_waterfront': {
      // Long white arched causeway streaking over dazzling turquoise sea + lifeguard hut!
      drawSky(ctx, w, h, p, t, 0.28, 0.24);
      drawWater(ctx, w, h, 118, p, t);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, 148);
      ctx.quadraticCurveTo(220, 116, 440, 144);
      ctx.lineTo(440, 156);
      ctx.quadraticCurveTo(220, 128, 0, 160);
      ctx.closePath();
      ctx.fill();
      for (let x = 36; x < w; x += 62) ctx.fillRect(x, 140, 8, 26);
      // Iconic bright coral pastel Miami lifeguard hut on sand!
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 182, w, 42);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(92, 134, 58, 48);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(80, 134);
      ctx.lineTo(121, 110);
      ctx.lineTo(162, 134);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(92, 178, 58, 8);
      drawPalm(ctx, 378, 198, 1.1, p.isNight);
      break;
    }
    case 'miami_technical': {
      // Brickell glass skyline outlined in magenta & cyan neon + bayfront wheel
      drawSky(ctx, w, h, p, t, 0.5, 0.18);
      const bldgs = [
        [34, 62, 62, '#ec4899'],
        [114, 34, 72, '#22d3ee'],
        [204, 52, 68, '#facc15'],
        [292, 42, 66, '#a855f7'],
      ] as const;
      for (const [bx, by, bw, rim] of bldgs) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx, by, bw, 176 - by);
        ctx.strokeStyle = rim;
        ctx.lineWidth = 3;
        ctx.strokeRect(bx, by, bw, 176 - by);
        drawWindows(ctx, bx + 8, by + 10, bw - 16, 150 - by, 3, 7, rim);
      }
      drawFerrisWheel(ctx, 392, 132, 32, '#22d3ee', t);
      drawWater(ctx, w, h, 176, p, t, 'rgba(236,72,153,0.35)');
      break;
    }

    // ══════════════════ 17. VANCOUVER ══════════════════
    case 'vancouver_avenue': {
      // Stanley Park conifers + Coast Mountains + Lions Gate green suspension bridge!
      drawSky(ctx, w, h, p, t, 0.25, 0.24);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(0, 148);
      ctx.lineTo(126, 48);
      ctx.lineTo(240, 118);
      ctx.lineTo(352, 42);
      ctx.lineTo(440, 128);
      ctx.lineTo(440, 158);
      ctx.lineTo(0, 158);
      ctx.closePath();
      ctx.fill();
      // Snow caps
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(126, 48);
      ctx.lineTo(96, 76);
      ctx.lineTo(156, 76);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(352, 42);
      ctx.lineTo(322, 72);
      ctx.lineTo(382, 72);
      ctx.closePath();
      ctx.fill();
      drawWater(ctx, w, h, 154, p, t);
      drawTowerBridgeStyleSpan(ctx, 60, 440, 142, 78, '#10b981', '#6ee7b7');
      drawConifer(ctx, 34, 176, 1.7, '#065f46');
      drawConifer(ctx, 74, 182, 1.4, '#047857');
      break;
    }
    case 'vancouver_waterfront': {
      // Iconic Canada Place five white fabric sails jutting into harbour!
      drawSky(ctx, w, h, p, t, 0.78, 0.22);
      ctx.fillStyle = p.isNight ? '#1e293b' : '#64748b';
      ctx.fillRect(36, 46, 72, 120);
      ctx.fillRect(326, 36, 80, 130);
      drawWindows(ctx, 44, 56, 56, 98, 4, 7, p.winGlow);
      drawWindows(ctx, 336, 46, 60, 108, 4, 8, p.winGlow);
      // 5 bright white Canada Place sails!
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < 5; i++) {
        const sx = 98 + i * 48;
        ctx.beginPath();
        ctx.moveTo(sx, 162);
        ctx.lineTo(sx + 24, 92);
        ctx.lineTo(sx + 54, 162);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(92, 158, 256, 12);
      drawWater(ctx, w, h, 168, p, t);
      break;
    }
    case 'vancouver_technical': {
      // Sparkling silver geodesic sphere of Science World glowing on False Creek!
      drawSky(ctx, w, h, p, t, 0.2, 0.2);
      drawWater(ctx, w, h, 162, p, t, 'rgba(56,189,248,0.35)');
      const cx = 220;
      const cy = 114;
      const r = 64;
      const sg = ctx.createRadialGradient(cx - 18, cy - 18, 6, cx, cy, r);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.55, '#bae6fd');
      sg.addColorStop(1, '#0284c7');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      // Geodesic triangle lattice
      ctx.strokeStyle = 'rgba(15,23,42,0.45)';
      ctx.lineWidth = 1.6;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, Math.abs(i) * 20 + 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.abs(i) * 20 + 6, r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(104, 156, 232, 12);
      break;
    }

    // ══════════════════ 18. RIO DE JANEIRO ══════════════════
    case 'rio_avenue': {
      // Copacabana wave boardwalk + Sugarloaf Mountain granite dome!
      drawSky(ctx, w, h, p, t, 0.25, 0.24);
      // Iconic steep Sugarloaf Mountain dome!
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.moveTo(192, 134);
      ctx.quadraticCurveTo(280, 12, 376, 134);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(358, 126, 62, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      drawWater(ctx, w, h, 132, p, t);
      // Golden sand
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 160, w, 24);
      // Iconic black-and-white undulating Copacabana Portuguese pavement!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 184, w, 40);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let x = -10; x <= w + 20; x += 4) {
        const y = 204 + Math.sin(x * 0.055) * 10;
        if (x === -10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      drawPalm(ctx, 56, 186, 1.25, p.isNight);
      break;
    }
    case 'rio_waterfront': {
      // Ipanema Beach + iconic twin jagged peaks of Morro Dois Irmãos!
      drawSky(ctx, w, h, p, t, 0.72, 0.34);
      ctx.fillStyle = p.isSunset ? '#431407' : '#365314';
      ctx.beginPath();
      ctx.moveTo(40, 148);
      ctx.lineTo(132, 38);
      ctx.lineTo(188, 108);
      ctx.lineTo(246, 54);
      ctx.lineTo(324, 148);
      ctx.closePath();
      ctx.fill();
      drawWater(ctx, w, h, 146, p, t);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 180, w, 44);
      // Colorful beach umbrellas!
      const uCols = ['#ef4444', '#facc15', '#38bdf8'];
      uCols.forEach((uc, i) => {
        const ux = 100 + i * 116;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(ux - 2, 174, 4, 24);
        ctx.fillStyle = uc;
        ctx.beginPath();
        ctx.arc(ux, 176, 22, Math.PI, 0);
        ctx.fill();
      });
      break;
    }
    case 'rio_technical': {
      // Christ the Redeemer atop Corcovado cliff + circular Maracanã Stadium bowl!
      drawSky(ctx, w, h, p, t, 0.22, 0.2);
      // Corcovado mountain peak
      ctx.fillStyle = p.isNight ? '#0f2922' : '#166534';
      ctx.beginPath();
      ctx.moveTo(10, 166);
      ctx.quadraticCurveTo(108, 62, 198, 166);
      ctx.closePath();
      ctx.fill();
      // Iconic outstretched Christ the Redeemer statue!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(102, 54, 10, 38);
      ctx.fillRect(76, 62, 62, 7);
      ctx.beginPath();
      ctx.arc(107, 48, 5, 0, Math.PI * 2);
      ctx.fill();
      // Iconic glowing oval Maracanã stadium bowl on right!
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(294, 172, 118, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(294, 168, 76, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(294, 168, 98, 34, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    // ══════════════════ 19. SYDNEY ══════════════════
    case 'sydney_avenue': {
      // Sydney Opera House white vaulted shells + steel arch Harbour Bridge!
      drawSky(ctx, w, h, p, t, 0.24, 0.22);
      // Harbour Bridge massive steel arch in background
      ctx.strokeStyle = p.isNight ? '#64748b' : '#475569';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(316, 162, 112, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(176, 128, 264, 9);
      drawWater(ctx, w, h, 158, p, t);
      // Iconic interlocking white sails of Sydney Opera House!
      ctx.fillStyle = '#f8fafc';
      const shells = [
        [28, 166, 98, 80, 126, 166],
        [78, 166, 156, 62, 192, 166],
        [142, 166, 212, 86, 248, 166],
        [204, 166, 258, 108, 286, 166],
      ];
      for (const [x1, y1, px, py, x2, y2] of shells) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(x1 + 14, py, px, py);
        ctx.quadraticCurveTo(px + 20, y1 - 24, x2, y2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(18, 162, 276, 12);
      break;
    }
    case 'sydney_waterfront': {
      // Sweeping Bondi Beach headland, rolling surf & red-yellow surf flags!
      drawSky(ctx, w, h, p, t, 0.78, 0.24);
      // Dramatic coastal sandstone headland
      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.moveTo(260, 146);
      ctx.lineTo(318, 92);
      ctx.lineTo(440, 88);
      ctx.lineTo(440, 156);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(320, 86, 120, 12);
      drawWater(ctx, w, h, 124, p, t);
      // Sweeping crescent golden beach sand
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(0, 134);
      ctx.quadraticCurveTo(188, 198, 440, 180);
      ctx.lineTo(440, 224);
      ctx.lineTo(0, 224);
      ctx.closePath();
      ctx.fill();
      // White surf foam ribbon
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 136);
      ctx.quadraticCurveTo(188, 196, 440, 178);
      ctx.stroke();
      // Classic red & yellow Australian beach patrol flags
      for (const fx of [136, 268]) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(fx, 158, 3, 38);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(fx + 3, 158, 20, 9);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(fx + 3, 167, 20, 9);
      }
      break;
    }
    case 'sydney_technical': {
      // Glowing golden Sydney Tower Eye + harbour Ferris wheel!
      drawSky(ctx, w, h, p, t, 0.24, 0.2);
      drawFerrisWheel(ctx, 356, 132, 34, '#38bdf8', t);
      ctx.fillStyle = p.isNight ? '#1e293b' : '#64748b';
      ctx.fillRect(52, 92, 68, 86);
      ctx.fillRect(246, 102, 58, 76);
      drawWindows(ctx, 60, 100, 52, 68, 4, 5, p.winGlow);
      // Sydney Tower Eye slender golden shaft + turret!
      const cx = 190;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - 8, 62, 16, 118);
      // Golden basket turret
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(cx - 28, 68);
      ctx.lineTo(cx - 20, 48);
      ctx.lineTo(cx + 20, 48);
      ctx.lineTo(cx + 28, 68);
      ctx.lineTo(cx + 12, 82);
      ctx.lineTo(cx - 12, 82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 20, 56, 40, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 2.5, 10, 5, 40);
      drawWater(ctx, w, h, 174, p, t, 'rgba(234,179,8,0.35)');
      break;
    }

    // ══════════════════ 20. CAIRO ══════════════════
    case 'cairo_avenue': {
      // Three monumental Great Pyramids of Giza + Great Sphinx!
      drawSky(ctx, w, h, p, t, 0.78, 0.24);
      // Golden desert dunes
      ctx.fillStyle = p.isNight ? '#453222' : '#d9a45b';
      ctx.fillRect(0, 162, w, 62);
      // Three Great Pyramids (shaded left/right facets!)
      const pyrs = [
        [24, 172, 118, 68, 214, 172],
        [152, 172, 266, 36, 382, 172],
        [308, 172, 382, 84, 444, 172],
      ];
      for (const [x1, y1, px, py, x2, y2] of pyrs) {
        ctx.fillStyle = p.isNight ? '#7c5d3a' : '#eab308';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(px, py);
        ctx.lineTo(px + 6, y2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.isNight ? '#453222' : '#b45309';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x2, y2);
        ctx.lineTo(px + 6, y2);
        ctx.closePath();
        ctx.fill();
      }
      // Great Sphinx silhouette in foreground!
      ctx.fillStyle = '#92400e';
      ctx.fillRect(92, 168, 76, 26);
      ctx.fillRect(150, 144, 24, 26);
      ctx.beginPath();
      ctx.arc(162, 144, 13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cairo_waterfront': {
      // Nile river + graceful white-sailed Felucca boats + lattice Cairo Tower!
      drawSky(ctx, w, h, p, t, 0.28, 0.28);
      // Lattice lotus-crowned Cairo Tower
      ctx.fillStyle = '#e7d5be';
      ctx.fillRect(204, 46, 32, 118);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(204, 54 + i * 18);
        ctx.lineTo(236, 72 + i * 18);
        ctx.moveTo(236, 54 + i * 18);
        ctx.lineTo(204, 72 + i * 18);
        ctx.stroke();
      }
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(220, 44, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      drawWater(ctx, w, h, 154, p, t);
      // Graceful Felucca sailboats!
      for (const fx of [104 + Math.sin(t) * 10, 316 - Math.sin(t) * 8]) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(fx - 20, 186, 40, 8);
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(fx - 4, 184);
        ctx.lineTo(fx + 6, 126);
        ctx.lineTo(fx + 22, 184);
        ctx.closePath();
        ctx.fill();
      }
      drawPalm(ctx, 36, 174, 1.15, p.isNight);
      drawPalm(ctx, 404, 174, 1.15, p.isNight);
      break;
    }
    case 'cairo_technical': {
      // Grand domed & twin-minaret Mosque of Muhammad Ali citadel + arched square!
      drawSky(ctx, w, h, p, t, 0.78, 0.24);
      // Sandstone base citadel wall
      ctx.fillStyle = '#c8a97e';
      ctx.fillRect(68, 128, 304, 82);
      // Grand central & side domes
      ctx.fillStyle = '#a3a38c';
      ctx.beginPath();
      ctx.arc(220, 128, 62, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(146, 134, 34, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(294, 134, 34, Math.PI, 0);
      ctx.fill();
      // Iconic twin slender pencil minarets!
      for (const mx of [98, 342]) {
        ctx.fillStyle = '#f5ebe0';
        ctx.fillRect(mx - 6, 42, 12, 92);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(mx - 8, 42);
        ctx.lineTo(mx, 14);
        ctx.lineTo(mx + 8, 42);
        ctx.closePath();
        ctx.fill();
      }
      // Golden crescent atop main dome
      ctx.fillStyle = '#facc15';
      ctx.fillRect(218, 52, 4, 16);
      // Illuminated Tahrir arched portal
      ctx.fillStyle = '#451a03';
      for (const ax of [136, 220, 304]) {
        ctx.beginPath();
        ctx.arc(ax, 184, 22, Math.PI, 0);
        ctx.fillRect(ax - 22, 184, 44, 28);
        ctx.fill();
      }
      break;
    }

    default: {
      drawSky(ctx, w, h, p, t);
      ctx.fillStyle = p.silhouette;
      ctx.fillRect(0, 120, w, 104);
      break;
    }
  }

  // Soft atmospheric glow + delicate glowing route-line accent harmonizing with the map
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.42, h * 0.25, w * 0.5, h * 0.5, w * 0.65);
  vignette.addColorStop(0, 'rgba(255,255,255,0)');
  vignette.addColorStop(1, p.isNight ? 'rgba(2,6,23,0.42)' : 'rgba(15,23,42,0.18)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // Subtle glowing bottom route accent ribbon
  ctx.save();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = p.isNight ? 'rgba(56,189,248,0.65)' : 'rgba(255,255,255,0.65)';
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -(t * 14);
  ctx.beginPath();
  ctx.moveTo(14, h - 8);
  ctx.lineTo(w - 14, h - 8);
  ctx.stroke();
  ctx.restore();
}
