import React, { useEffect, useRef } from 'react';
import type { ItemType } from '../game/types';

/**
 * Flat cel-ink sticker-style item icons (bold rounded black outlines + solid flat fills, zero gradients).
 * Drawn on crisp high-DPI HTML5 Canvas so icons stay razor-sharp at every slot size.
 */

const INK = '#111114';

function setupInk(ctx: CanvasRenderingContext2D, lineWidth = 4.4) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function drawMushroom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  golden = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  setupInk(ctx, 4.6);

  // Cream rounded stem / face
  ctx.fillStyle = golden ? '#f2d98d' : '#eee0c4';
  ctx.beginPath();
  ctx.roundRect(-21, 5, 42, 31, [9, 9, 17, 17]);
  ctx.fill();
  ctx.stroke();

  // Tall black oval eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(-8, 21, 3.6, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(8, 21, 3.6, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cap silhouette (chunky rounded dome)
  const traceCap = () => {
    ctx.beginPath();
    ctx.moveTo(-40, 10);
    ctx.bezierCurveTo(-42, -31, 42, -31, 40, 10);
    ctx.quadraticCurveTo(0, 17, -40, 10);
    ctx.closePath();
  };

  traceCap();
  ctx.fillStyle = golden ? '#ffaa1d' : '#e53935';
  ctx.fill();

  // Flat white spots clipped cleanly inside cap (keep rich red/gold dominant!)
  ctx.save();
  traceCap();
  ctx.clip();
  ctx.fillStyle = golden ? '#fff6c2' : '#ffffff';
  if (!golden) {
    ctx.beginPath();
    ctx.ellipse(0, -10, 9.2, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-29, 0, 7.6, 9.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(29, 0, 7.6, 9.2, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -9, 7.8, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-28, 1, 6.2, 7.6, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(28, 1, 6.2, 7.6, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Bold outer cap ink stroke
  traceCap();
  ctx.stroke();

  // Golden crown perched directly on top for Powerful Dash Mushroom
  if (golden) {
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(-16, -18);
    ctx.lineTo(-19, -35);
    ctx.lineTo(-7, -27);
    ctx.lineTo(0, -40);
    ctx.lineTo(7, -27);
    ctx.lineTo(19, -35);
    ctx.lineTo(16, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Small crisp crown jewels
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.arc(0, -24.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-9.5, -23.5, 2.2, 0, Math.PI * 2);
    ctx.arc(9.5, -23.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawShell(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  kind: 'green_shell' | 'red_shell' | 'blue_shell'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.2);
  ctx.scale(scale, scale);
  setupInk(ctx, 4.4);

  const domeCol =
    kind === 'blue_shell' ? '#1d75e8' : kind === 'red_shell' ? '#e53935' : '#3ea840';

  // Flat tan underbelly (slightly angled 3/4 view)
  ctx.fillStyle = '#d9b56a';
  ctx.beginPath();
  ctx.ellipse(2, 18, 33, 18, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle curved belly segment lines
  ctx.save();
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-22, 22);
  ctx.quadraticCurveTo(0, 31, 24, 21);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, 15);
  ctx.lineTo(-17, 32);
  ctx.moveTo(2, 16);
  ctx.lineTo(1, 35);
  ctx.moveTo(18, 15);
  ctx.lineTo(17, 31);
  ctx.stroke();
  ctx.restore();

  // Dark inner front opening shadow
  ctx.fillStyle = '#2d241b';
  ctx.beginPath();
  ctx.ellipse(-18, 14, 8, 6.5, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Spikes behind rim for Spiny (Blue) Shell
  const drawSpike = (x: number, y: number, rot: number, w = 8.5, h = 15) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Small base collar
    ctx.fillStyle = '#d9b56a';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.42, w * 0.92, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.stroke();
    // Crisp white cone spike
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-w * 0.8, h * 0.42);
    ctx.lineTo(0, -h * 0.88);
    ctx.lineTo(w * 0.8, h * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3.8;
    ctx.stroke();
    ctx.restore();
  };

  if (kind === 'blue_shell') {
    drawSpike(-30, -10, -1.05, 7.5, 13.5);
    drawSpike(31, -8, 1.05, 7.5, 13.5);
  }

  // Main rounded dome silhouette
  const traceDome = () => {
    ctx.beginPath();
    ctx.moveTo(-37, 10);
    ctx.bezierCurveTo(-39, -31, 37, -33, 38, 10);
    ctx.quadraticCurveTo(0, 17, -37, 10);
    ctx.closePath();
  };

  traceDome();
  ctx.fillStyle = domeCol;
  ctx.fill();

  // Crisp flat shell panel ink seams clipped inside dome
  ctx.save();
  traceDome();
  ctx.clip();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  // Center pentagon/hexagon ridge
  ctx.beginPath();
  ctx.moveTo(-12, -13);
  ctx.lineTo(12, -13);
  ctx.lineTo(19, -2);
  ctx.lineTo(12, 9);
  ctx.lineTo(-12, 9);
  ctx.lineTo(-19, -2);
  ctx.closePath();
  ctx.stroke();
  // Radiating plate ribs
  ctx.beginPath();
  ctx.moveTo(-12, -13);
  ctx.lineTo(-22, -26);
  ctx.moveTo(12, -13);
  ctx.lineTo(22, -26);
  ctx.moveTo(-19, -2);
  ctx.lineTo(-37, -3);
  ctx.moveTo(19, -2);
  ctx.lineTo(37, -3);
  ctx.moveTo(-12, 9);
  ctx.lineTo(-20, 16);
  ctx.moveTo(12, 9);
  ctx.lineTo(20, 16);
  ctx.stroke();
  ctx.restore();

  // Outer dome bold ink line
  traceDome();
  ctx.stroke();

  // Crisp white rim collar pill
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-40, 12);
  ctx.quadraticCurveTo(0, 22, 41, 11);
  ctx.quadraticCurveTo(42, 3, 36, 3);
  ctx.quadraticCurveTo(0, 12, -35, 3);
  ctx.quadraticCurveTo(-41, 4, -40, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Foreground spikes on top of the Blue Shell dome
  if (kind === 'blue_shell') {
    drawSpike(-15, -24, -0.42, 7.8, 13.5);
    drawSpike(15, -23, 0.42, 7.8, 13.5);
    drawSpike(0, -2, 0, 8.2, 14.2);
  }

  ctx.restore();
}

function drawBanana(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  setupInk(ctx, 4.3);

  // Subtle top-right curled inner peel tip
  ctx.fillStyle = '#fff59d';
  ctx.beginPath();
  ctx.moveTo(-4, -22);
  ctx.quadraticCurveTo(4, -26, 8, -16);
  ctx.lineTo(4, -6);
  ctx.lineTo(-5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left curled-out peel wing
  ctx.fillStyle = '#ffe933';
  ctx.beginPath();
  ctx.moveTo(-6, -11);
  ctx.bezierCurveTo(-9, 10, -18, 22, -37, 17);
  ctx.bezierCurveTo(-31, 32, -14, 34, -2, 26);
  ctx.quadraticCurveTo(3, 18, 2, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right curled-out peel wing
  ctx.fillStyle = '#ffe933';
  ctx.beginPath();
  ctx.moveTo(6, -11);
  ctx.bezierCurveTo(9, 10, 18, 22, 37, 17);
  ctx.bezierCurveTo(31, 32, 14, 34, 2, 26);
  ctx.quadraticCurveTo(-3, 18, -2, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center front peel curving gently upward
  ctx.fillStyle = '#ffe933';
  ctx.beginPath();
  ctx.moveTo(-7, -14);
  ctx.bezierCurveTo(-9, 6, -10, 22, 2, 30);
  ctx.bezierCurveTo(13, 33, 21, 28, 26, 20);
  ctx.bezierCurveTo(14, 23, 8, 12, 7, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Clean interior fold crease lines
  ctx.save();
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-11, 24);
  ctx.quadraticCurveTo(-20, 26, -29, 21);
  ctx.moveTo(2, 23);
  ctx.quadraticCurveTo(1, 5, 1, -11);
  ctx.stroke();
  ctx.restore();

  // Cute curved dark-brown stem nub at top
  ctx.fillStyle = '#6b4423';
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(-3, -31);
  ctx.quadraticCurveTo(1, -36, 6, -32);
  ctx.lineTo(5, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.12);
  ctx.scale(scale, scale);
  setupInk(ctx, 4.8);

  // Chubby rounded 5-point Super Star silhouette matching reference sticker look
  const rOut = 43;
  const rIn = 23;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const prev = pts[(i + 9) % 10];
    const curr = pts[i];
    const next = pts[(i + 1) % 10];
    const mx1 = (prev.x + curr.x) * 0.5;
    const my1 = (prev.y + curr.y) * 0.5;
    const mx2 = (curr.x + next.x) * 0.5;
    const my2 = (curr.y + next.y) * 0.5;
    if (i === 0) ctx.moveTo(mx1, my1);
    ctx.quadraticCurveTo(curr.x, curr.y, mx2, my2);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffe933';
  ctx.fill();
  ctx.stroke();

  // Tall minimalist black pill eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(-7.5, -2, 3.2, 8.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(7.5, -2, 3.2, 8.8, 0, 0, Math.PI * 2);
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
  const cy = size * 0.52;
  const s = size / 112;

  switch (item) {
    case 'mushroom':
      drawMushroom(ctx, cx, cy, s * 1.0, false);
      break;
    case 'triple_mushroom':
      drawMushroom(ctx, cx - size * 0.19, cy - size * 0.11, s * 0.62, false);
      drawMushroom(ctx, cx + size * 0.19, cy - size * 0.11, s * 0.62, false);
      drawMushroom(ctx, cx, cy + size * 0.13, s * 0.66, false);
      break;
    case 'golden_mushroom':
      drawMushroom(ctx, cx, cy + size * 0.08, s * 0.94, true);
      break;
    case 'green_shell':
      drawShell(ctx, cx, cy + size * 0.02, s * 0.98, 'green_shell');
      break;
    case 'red_shell':
      drawShell(ctx, cx, cy + size * 0.02, s * 0.98, 'red_shell');
      break;
    case 'blue_shell':
      drawShell(ctx, cx, cy + size * 0.06, s * 0.92, 'blue_shell');
      break;
    case 'banana':
      drawBanana(ctx, cx, cy + size * 0.04, s * 1.02);
      break;
    case 'star':
      drawStar(ctx, cx, cy, s * 1.0);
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
