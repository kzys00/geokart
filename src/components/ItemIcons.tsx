import { useEffect, useRef } from 'react';
import type { ItemType } from '../game/types';

function drawMushroom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  hue: 'red' | 'bright' | 'deep' = 'red'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft drop shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stem (warm ivory gradient)
  const stemGrad = ctx.createLinearGradient(-11, 2, 11, 24);
  stemGrad.addColorStop(0, '#fff9db');
  stemGrad.addColorStop(0.55, '#fef0c7');
  stemGrad.addColorStop(1, '#e6c28b');
  ctx.fillStyle = stemGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, 4);
  ctx.lineTo(11, 4);
  ctx.quadraticCurveTo(13, 21, 7, 25);
  ctx.lineTo(-7, 25);
  ctx.quadraticCurveTo(-13, 21, -11, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#0f172a';
  for (const ex of [-4.2, 4.2]) {
    ctx.beginPath();
    ctx.roundRect(ex - 2, 10, 4, 9.5, 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.5, 12.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
  }

  // Glossy Cap
  const capGrad = ctx.createRadialGradient(-8, -14, 3, 0, -2, 30);
  if (hue === 'bright') {
    capGrad.addColorStop(0, '#ff8787');
    capGrad.addColorStop(0.5, '#f03e3e');
    capGrad.addColorStop(1, '#991b1b');
  } else if (hue === 'deep') {
    capGrad.addColorStop(0, '#ff6b6b');
    capGrad.addColorStop(0.5, '#c92a2a');
    capGrad.addColorStop(1, '#7f1d1d');
  } else {
    capGrad.addColorStop(0, '#ff7878');
    capGrad.addColorStop(0.45, '#ef233c');
    capGrad.addColorStop(1, '#9b1c1c');
  }
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.moveTo(-25, 3);
  ctx.bezierCurveTo(-26, -26, 26, -26, 25, 3);
  ctx.bezierCurveTo(25, 10, -25, 10, -25, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White spots clipped to cap
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -10, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-18, 0, 7.2, 8.2, -0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(18, 0, 7.2, 8.2, 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Specular curved gloss highlight
  const gloss = ctx.createLinearGradient(-16, -20, 4, -8);
  gloss.addColorStop(0, 'rgba(255,255,255,0.68)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(-8, -14, 10, 4.5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawShell(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: 'green' | 'red') {
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 23, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream underbelly
  const bellyGrad = ctx.createLinearGradient(0, 4, 0, 22);
  bellyGrad.addColorStop(0, '#fff9db');
  bellyGrad.addColorStop(1, '#d9b98b');
  ctx.fillStyle = bellyGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 12, 23, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy dome carapace
  const domeGrad = ctx.createRadialGradient(-9, -10, 3, 0, 0, 26);
  if (color === 'red') {
    domeGrad.addColorStop(0, '#ffa8a8');
    domeGrad.addColorStop(0.45, '#e03131');
    domeGrad.addColorStop(1, '#7f1d1d');
  } else {
    domeGrad.addColorStop(0, '#a9f7bc');
    domeGrad.addColorStop(0.45, '#16a34a');
    domeGrad.addColorStop(1, '#14532d');
  }
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.moveTo(-22, 9);
  ctx.bezierCurveTo(-24, -22, 24, -22, 22, 9);
  ctx.quadraticCurveTo(0, 14, -22, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hexagonal panel seams clipped to dome
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = color === 'red' ? '#fef08a' : '#f8fafc';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(10, -7);
  ctx.lineTo(8, 5);
  ctx.lineTo(-8, 5);
  ctx.lineTo(-10, -7);
  ctx.closePath();
  ctx.stroke();

  // Radial seams
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, -24);
  ctx.moveTo(10, -7);
  ctx.lineTo(22, -10);
  ctx.moveTo(-10, -7);
  ctx.lineTo(-22, -10);
  ctx.moveTo(8, 5);
  ctx.lineTo(18, 12);
  ctx.moveTo(-8, 5);
  ctx.lineTo(-18, 12);
  ctx.stroke();

  // Gloss shine
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.beginPath();
  ctx.ellipse(-9, -9, 9, 4.5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sculpted white rim band
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-24.5, 6, 49, 6.8, 3.4);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawBanana(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy + 2);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 21, 20, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const peelGrad = ctx.createLinearGradient(-22, -18, 22, 22);
  peelGrad.addColorStop(0, '#fff3a0');
  peelGrad.addColorStop(0.5, '#facc15');
  peelGrad.addColorStop(1, '#ca8a04');

  ctx.fillStyle = peelGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.1;
  ctx.lineJoin = 'round';

  // Flared back petal
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(22, -4, 24, 15);
  ctx.quadraticCurveTo(10, 22, 2, 7);
  ctx.quadraticCurveTo(-8, 22, -23, 15);
  ctx.quadraticCurveTo(-20, -4, 0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center standing peel tongue
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.quadraticCurveTo(-12, 4, -7, 17);
  ctx.quadraticCurveTo(0, 23, 7, 17);
  ctx.quadraticCurveTo(12, 4, 8, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brown woody stem
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.roundRect(-4.5, -24, 9, 10, 2.5);
  ctx.fill();
  ctx.stroke();

  // Cute cheeky eyes
  ctx.fillStyle = '#0f172a';
  for (const ex of [-4.2, 4.2]) {
    ctx.beginPath();
    ctx.ellipse(ex, -1, 1.9, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.5, -2.5, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
  }

  // Gloss highlight on right flare
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -4);
  ctx.quadraticCurveTo(17, 2, 18, 10);
  ctx.stroke();

  ctx.restore();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle rainbow glow halo
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 30);
  halo.addColorStop(0, 'rgba(254,240,138,0.85)');
  halo.addColorStop(0.55, 'rgba(56,189,248,0.35)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();

  // 5-point bevel star path
  const starPath = () => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 25.5 : 11.8;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  const starGrad = ctx.createLinearGradient(-18, -22, 18, 24);
  starGrad.addColorStop(0, '#fff7ad');
  starGrad.addColorStop(0.45, '#fde047');
  starGrad.addColorStop(0.85, '#f59e0b');
  starGrad.addColorStop(1, '#d97706');

  starPath();
  ctx.fillStyle = starGrad;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner highlight bevel facet
  ctx.save();
  ctx.scale(0.68, 0.68);
  starPath();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
  ctx.restore();

  // Expressive eyes
  ctx.fillStyle = '#0f172a';
  for (const ex of [-4.5, 4.5]) {
    ctx.beginPath();
    ctx.roundRect(ex - 2.1, -4, 4.2, 10.5, 2.1);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.5, -1.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
  }

  // Sparkle glints
  ctx.fillStyle = '#ffffff';
  const drawSparkle = (sx: number, sy: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r * 0.28, sy - r * 0.28);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + r * 0.28, sy + r * 0.28);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r * 0.28, sy + r * 0.28);
    ctx.lineTo(sx - r, sy);
    ctx.lineTo(sx - r * 0.28, sy - r * 0.28);
    ctx.closePath();
    ctx.fill();
  };
  drawSparkle(-18, -14, 5);
  drawSparkle(20, -10, 4);

  ctx.restore();
}

export function ItemIcon({ type, size = 56 }: { type: ItemType | null; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !type) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const logical = 68;
    canvas.width = logical * dpr;
    canvas.height = logical * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, logical, logical);

    switch (type) {
      case 'mushroom':
        drawMushroom(ctx, 34, 34, 1.0, 'red');
        break;
      case 'triple_mushroom':
        drawMushroom(ctx, 19, 25, 0.56, 'deep');
        drawMushroom(ctx, 49, 25, 0.56, 'red');
        drawMushroom(ctx, 34, 41, 0.68, 'bright');
        break;
      case 'green_shell':
        drawShell(ctx, 34, 35, 'green');
        break;
      case 'red_shell':
        drawShell(ctx, 34, 35, 'red');
        break;
      case 'banana':
        drawBanana(ctx, 34, 33);
        break;
      case 'star':
        drawStar(ctx, 34, 34);
        break;
    }
  }, [type]);

  if (!type) return null;

  return (
    <canvas
      ref={canvasRef}
      width={68}
      height={68}
      style={{ width: size, height: size }}
      className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
      aria-label={type}
    />
  );
}
