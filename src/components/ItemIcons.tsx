import React, { useEffect, useRef } from 'react';
import type { ItemType } from '../game/types';

/**
 * Clean flat filled icon-logo style item artwork (ZERO black outlines/strokes!).
 * Drawn on crisp 2D HTML5 Canvas for sharp scaling at any DPI.
 */

function drawMushroomFlat(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  golden = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft stem
  ctx.fillStyle = golden ? '#fef9c3' : '#fff7ed';
  ctx.beginPath();
  ctx.roundRect(-22, 6, 44, 34, [8, 8, 16, 16]);
  ctx.fill();

  // Stem eyes (clean minimal flat pills — no outline)
  ctx.fillStyle = golden ? '#92400e' : '#334155';
  ctx.beginPath();
  ctx.roundRect(-10, 16, 6, 14, 3);
  ctx.roundRect(4, 16, 6, 14, 3);
  ctx.fill();

  // Rounded cap silhouette (borderless flat fill with soft two-tone shadow)
  ctx.beginPath();
  ctx.moveTo(-42, 10);
  ctx.bezierCurveTo(-42, -34, 42, -34, 42, 10);
  ctx.quadraticCurveTo(0, 20, -42, 10);
  ctx.closePath();
  ctx.fillStyle = golden ? '#f59e0b' : '#ef4444';
  ctx.fill();

  // Lower right tonal shade (clip inside cap)
  ctx.save();
  ctx.clip();
  ctx.fillStyle = golden ? '#d97706' : '#dc2626';
  ctx.beginPath();
  ctx.ellipse(22, 14, 38, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp flat cap spots
  ctx.fillStyle = golden ? '#fef08a' : '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -10, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-28, -2, 10, 13, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(28, -2, 10, 13, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Golden crown band
  if (golden) {
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.lineTo(-10, -34);
    ctx.lineTo(-2, -26);
    ctx.lineTo(0, -37);
    ctx.lineTo(2, -26);
    ctx.lineTo(10, -34);
    ctx.lineTo(14, -22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crown sitting cleanly above cap for golden mushroom
  if (golden) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(-14, -39);
    ctx.lineTo(-5, -31);
    ctx.lineTo(0, -44);
    ctx.lineTo(5, -31);
    ctx.lineTo(14, -39);
    ctx.lineTo(16, -24);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawShellFlat(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  kind: 'green_shell' | 'red_shell' | 'blue_shell'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const mainCol =
    kind === 'blue_shell' ? '#2563eb' : kind === 'red_shell' ? '#ef4444' : '#22c55e';
  const darkCol =
    kind === 'blue_shell' ? '#1d4ed8' : kind === 'red_shell' ? '#b91c1c' : '#15803d';
  const lightCol =
    kind === 'blue_shell' ? '#60a5fa' : kind === 'red_shell' ? '#fca5a5' : '#86efac';

  // Side wings for blue shell (clean flat geometric wings)
  if (kind === 'blue_shell') {
    ctx.fillStyle = '#e0f2fe';
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      ctx.beginPath();
      ctx.moveTo(32, -2);
      ctx.quadraticCurveTo(56, -24, 52, 6);
      ctx.quadraticCurveTo(42, 16, 32, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Clean white spikes
    ctx.fillStyle = '#f8fafc';
    const spikes = [
      { x: 0, y: -42, rot: 0, w: 10, h: 18 },
      { x: -25, y: -28, rot: -0.62, w: 8, h: 14 },
      { x: 25, y: -28, rot: 0.62, w: 8, h: 14 },
    ];
    for (const sp of spikes) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot);
      ctx.beginPath();
      ctx.moveTo(-sp.w, sp.h * 0.5);
      ctx.lineTo(0, -sp.h);
      ctx.lineTo(sp.w, sp.h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Belly base
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.ellipse(0, 22, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main dome (flat borderless silhouette)
  ctx.beginPath();
  ctx.moveTo(-38, 16);
  ctx.bezierCurveTo(-38, -32, 38, -32, 38, 16);
  ctx.quadraticCurveTo(0, 24, -38, 16);
  ctx.closePath();
  ctx.fillStyle = mainCol;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Soft two-tone side shading
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.ellipse(22, 14, 34, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  // Flat specular highlight arc
  ctx.fillStyle = lightCol;
  ctx.beginPath();
  ctx.ellipse(-15, -10, 14, 8, -0.42, 0, Math.PI * 2);
  ctx.fill();
  // Hexagonal flat emblem center
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const px = Math.cos(a) * 14;
    const py = -2 + Math.sin(a) * 14;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Clean crisp white rim pill (no black outline!)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-41, 12, 82, 11, 6);
  ctx.fill();

  ctx.restore();
}

function drawBananaFlat(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft pale base ring
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.ellipse(0, 30, 32, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer left peel
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(-30, -4, -38, 28);
  ctx.quadraticCurveTo(-18, 22, -6, 20);
  ctx.closePath();
  ctx.fill();

  // Outer right peel
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(30, -4, 38, 28);
  ctx.quadraticCurveTo(18, 22, 6, 20);
  ctx.closePath();
  ctx.fill();

  // Center core silhouette
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(-12, 24);
  ctx.quadraticCurveTo(-14, -18, 0, -24);
  ctx.quadraticCurveTo(14, -18, 12, 24);
  ctx.quadraticCurveTo(0, 32, -12, 24);
  ctx.closePath();
  ctx.fill();

  // Soft flat highlight
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.ellipse(-4, -2, 4, 13, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Flat brown stem
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.roundRect(-5, -36, 10, 14, 4);
  ctx.fill();

  ctx.restore();
}

function drawStarFlat(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const traceStar = (rOut: number, rIn: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? rOut : rIn;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Warm flat rounded star
  traceStar(44, 21);
  ctx.fillStyle = '#facc15';
  ctx.fill();

  // Subtle inner bright star layer (zero stroke!)
  traceStar(30, 14);
  ctx.fillStyle = '#fef08a';
  ctx.fill();

  // Minimal flat eyes
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.roundRect(-9, -6, 5.5, 13, 2.75);
  ctx.roundRect(3.5, -6, 5.5, 13, 2.75);
  ctx.fill();

  ctx.restore();
}

export function drawItemArtwork(
  ctx: CanvasRenderingContext2D,
  item: ItemType,
  size: number
) {
  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.53;
  const s = size / 116;

  switch (item) {
    case 'mushroom':
      drawMushroomFlat(ctx, cx, cy, s * 1.04, false);
      break;
    case 'triple_mushroom':
      drawMushroomFlat(ctx, cx - size * 0.2, cy + size * 0.08, s * 0.68, false);
      drawMushroomFlat(ctx, cx + size * 0.2, cy + size * 0.08, s * 0.68, false);
      drawMushroomFlat(ctx, cx, cy - size * 0.14, s * 0.72, false);
      break;
    case 'golden_mushroom':
      drawMushroomFlat(ctx, cx, cy + size * 0.05, s * 0.98, true);
      break;
    case 'green_shell':
      drawShellFlat(ctx, cx, cy + size * 0.02, s * 1.0, 'green_shell');
      break;
    case 'red_shell':
      drawShellFlat(ctx, cx, cy + size * 0.02, s * 1.0, 'red_shell');
      break;
    case 'blue_shell':
      drawShellFlat(ctx, cx, cy + size * 0.06, s * 0.94, 'blue_shell');
      break;
    case 'banana':
      drawBananaFlat(ctx, cx, cy, s * 1.05);
      break;
    case 'star':
      drawStarFlat(ctx, cx, cy - size * 0.02, s * 1.02);
      break;
  }
}

export const ItemIcon: React.FC<{ item: ItemType; size?: number; className?: string }> = ({
  item,
  size = 56,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawItemArtwork(ctx, item, size);
  }, [item, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`pointer-events-none select-none ${className}`}
    />
  );
};
