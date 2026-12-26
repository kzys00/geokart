import type { CityMeta } from './types';

function drawLaurelSide(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  side: -1 | 1,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  const count = 6;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const ang = side === -1 ? Math.PI * (0.76 + t * 0.48) : Math.PI * (0.24 - t * 0.48);
    const lx = Math.cos(ang) * radius;
    const ly = Math.sin(ang) * radius;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang + (side === -1 ? -Math.PI * 0.35 : Math.PI * 0.35));
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawCurvedBottomText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.save();
  ctx.font = '900 13px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  const totalSpread = 1.48; // radians
  const chars = text.split('');
  const step = totalSpread / Math.max(1, chars.length - 1);
  for (let i = 0; i < chars.length; i++) {
    const angle = Math.PI * 0.5 + totalSpread * 0.5 - i * step;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle - Math.PI * 0.5);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawSmallStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCityIcon(
  ctx: CanvasRenderingContext2D,
  city: CityMeta,
  cx: number,
  cy: number
) {
  ctx.save();
  ctx.translate(cx, cy - 4);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const ink = '#0f172a';
  const fillAccent = city.accentColor;

  switch (city.landmarkKind) {
    case 'tokyo_tower':
    case 'eiffel_arc':
    case 'namsan_tower':
    case 'miami_tower':
    case 'sagrada_spires':
    case 'cn_tower':
    case 'temple_spire': {
      // Bold stylized spire / tower silhouette
      ctx.fillStyle = city.landmarkKind === 'tokyo_tower' ? '#ef4444' : fillAccent;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(4, -6);
      ctx.lineTo(15, 20);
      ctx.lineTo(7, 20);
      ctx.quadraticCurveTo(0, 7, -7, 20);
      ctx.lineTo(-15, 20);
      ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-10, 2, 20, 5);
      ctx.strokeRect(-10, 2, 20, 5);
      ctx.fillRect(-7, -9, 14, 4);
      ctx.strokeRect(-7, -9, 14, 4);
      break;
    }
    case 'torii_pagoda':
    case 'osaka_castle': {
      // Bold Torii gate / castle keep
      ctx.fillStyle = city.landmarkKind === 'osaka_castle' ? '#0f766e' : '#ef233c';
      ctx.fillRect(-13, -10, 5.5, 30);
      ctx.strokeRect(-13, -10, 5.5, 30);
      ctx.fillRect(7.5, -10, 5.5, 30);
      ctx.strokeRect(7.5, -10, 5.5, 30);
      ctx.beginPath();
      ctx.moveTo(-22, -16);
      ctx.quadraticCurveTo(0, -10, 22, -16);
      ctx.lineTo(20, -9);
      ctx.quadraticCurveTo(0, -5, -20, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-17, -3, 34, 4.5);
      ctx.strokeRect(-17, -3, 34, 4.5);
      break;
    }
    case 'pyramids':
    case 'aztec_pyramid':
    case 'table_mountain': {
      // Golden pyramids trio + sun
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(10, -14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(-20, 18);
      ctx.lineTo(-4, -8);
      ctx.lineTo(12, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-2, 18);
      ctx.lineTo(10, -2);
      ctx.lineTo(22, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'golden_gate':
    case 'harbour_bridge':
    case 'venice_bridge':
    case 'opera_house':
    case 'vancouver_sails': {
      // Bold sweeping arch / sails
      ctx.fillStyle = city.landmarkKind === 'golden_gate' ? '#ea580c' : '#ffffff';
      if (city.landmarkKind === 'golden_gate' || city.landmarkKind === 'harbour_bridge') {
        ctx.fillRect(-14, -18, 5, 36);
        ctx.strokeRect(-14, -18, 5, 36);
        ctx.fillRect(9, -18, 5, 36);
        ctx.strokeRect(9, -18, 5, 36);
        ctx.fillRect(-22, 6, 44, 6);
        ctx.strokeRect(-22, 6, 44, 6);
        ctx.beginPath();
        ctx.moveTo(-22, 4);
        ctx.quadraticCurveTo(-11.5, -18, -11.5, -18);
        ctx.quadraticCurveTo(0, 6, 11.5, -18);
        ctx.quadraticCurveTo(22, 4, 22, 4);
        ctx.stroke();
      } else {
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(-18 + i * 11, 16);
          ctx.quadraticCurveTo(-16 + i * 11, -18 + i * 5, 2 + i * 11, 16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }
    case 'empire_grid':
    case 'taipei_101':
    case 'burj_spire': {
      // Lightning / crown / stepped skyscraper icon
      ctx.fillStyle = fillAccent;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(4, -14);
      ctx.lineTo(8, -14);
      ctx.lineTo(8, -2);
      ctx.lineTo(13, -2);
      ctx.lineTo(13, 19);
      ctx.lineTo(-13, 19);
      ctx.lineTo(-13, -2);
      ctx.lineTo(-8, -2);
      ctx.lineTo(-8, -14);
      ctx.lineTo(-4, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'big_ben':
    case 'brandenburg':
    case 'colosseum':
    case 'marina_ship':
    case 'castle_keep':
    case 'cathedral_dome':
    case 'mosque_dome':
    case 'ferris_wheel':
    case 'riviera_promenade': {
      // Regal Crown / Cup Crest
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-19, 16);
      ctx.lineTo(-22, -6);
      ctx.lineTo(-9, 3);
      ctx.lineTo(0, -18);
      ctx.lineTo(9, 3);
      ctx.lineTo(22, -6);
      ctx.lineTo(19, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fillAccent;
      ctx.beginPath();
      ctx.arc(0, 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      // Dynamic stylized emblem icon rotated by city index
      const key = city.id.charCodeAt(0) % 5;
      if (key === 0) {
        // Lightning bolt
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(4, -22);
        ctx.lineTo(-14, 2);
        ctx.lineTo(-1, 2);
        ctx.lineTo(-6, 22);
        ctx.lineTo(15, -3);
        ctx.lineTo(2, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (key === 1) {
        // World Globe
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 19, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-19, 0);
        ctx.lineTo(19, 0);
        ctx.stroke();
      } else if (key === 2) {
        // Champion Star
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 22 : 10;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (key === 3) {
        // Racing Wheel / Tire
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Flame crest
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(0, -23);
        ctx.bezierCurveTo(18, -8, 22, 16, 0, 21);
        ctx.bezierCurveTo(-22, 16, -18, -8, 0, -23);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.bezierCurveTo(9, 2, 10, 13, 0, 15);
        ctx.bezierCurveTo(-10, 13, -9, 2, 0, -6);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

/**
 * Draw a bold checkered-ring + laurel wreath + curved `GEO KART` cup emblem
 * directly inspired by the user's attached emblem design.
 */
export function drawCityCupEmblem(
  canvas: HTMLCanvasElement,
  city: CityMeta,
  selected: boolean
): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const size = 128;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Outer golden highlight aura when selected
  if (selected) {
    const aura = ctx.createRadialGradient(cx, cy, 46, cx, cy, 64);
    aura.addColorStop(0, 'rgba(254, 240, 138, 1)');
    aura.addColorStop(0.7, 'rgba(250, 204, 21, 0.72)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 64, 0, Math.PI * 2);
    ctx.fill();
  }

  // Base plate disc (bold black border + vibrant gold/yellow interior)
  ctx.fillStyle = selected ? '#fef08a' : '#facc15';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = selected ? 5 : 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Checkered flag outer ring (2 concentric rings of alternating black & white tiles!)
  const segments = 24;
  for (let ring = 0; ring < 2; ring++) {
    const rOuter = 53 - ring * 5.2;
    const rInner = rOuter - 5.2;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const isBlack = (i + ring) % 2 === 0;
      ctx.fillStyle = isBlack ? '#0f172a' : '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, a0, a1);
      ctx.arc(cx, cy, rInner, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Crisp inner divider ring with subtle country flag color segments
  const flagCols = city.flagColors ?? [city.accentColor, '#ffffff', city.accentColor];
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    const a1 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / 3;
    ctx.strokeStyle = flagCols[i] ?? city.accentColor;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 41.2, a0, a1);
    ctx.stroke();
  }
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(cx, cy, 42.6, 0, Math.PI * 2);
  ctx.stroke();

  // Inner metallic/warm badge background
  const innerGrad = ctx.createRadialGradient(cx - 8, cy - 14, 4, cx, cy, 38);
  innerGrad.addColorStop(0, '#fff9db');
  innerGrad.addColorStop(0.65, selected ? '#fde047' : '#f5c518');
  innerGrad.addColorStop(1, '#e59a00');
  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 33, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Laurel wreaths on left & right flanking icon
  const leafColor = selected ? '#16a34a' : '#1e293b';
  drawLaurelSide(ctx, cx, cy - 2, 26, -1, leafColor);
  drawLaurelSide(ctx, cx, cy - 2, 26, 1, leafColor);

  // Small champion stars under the center icon
  drawSmallStar(ctx, cx - 10, cy + 22, 3.6, '#0f172a');
  drawSmallStar(ctx, cx, cy + 24.5, 4.4, '#0f172a');
  drawSmallStar(ctx, cx + 10, cy + 22, 3.6, '#0f172a');

  // Curved "GEO KART" label along bottom band between checkered ring & center disc
  drawCurvedBottomText(ctx, 'GEO KART', cx, cy, 37.6);

  // Bold center city/landmark vector icon
  drawCityIcon(ctx, city, cx, cy);

  // Selected bright gold outer rim highlight
  if (selected) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 57, 0, Math.PI * 2);
    ctx.stroke();
  }
}
