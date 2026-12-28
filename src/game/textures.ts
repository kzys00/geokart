import * as THREE from 'three';
import type { CityVisualPalette } from './cityPalettes';
import type { CityArchStyle, TimeOfDay } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface RoadTextureBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/** Clean modern semi-flat asphalt road with crisp white shoulder lines & center dashes for instant readability */
export function createAsphaltTextures(maxAniso = 8): RoadTextureBundle {
  const [cMap, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#3b4252';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle clean lane tone differentiation
  const gCenter = ctx.createLinearGradient(0, 0, 512, 0);
  gCenter.addColorStop(0, 'rgba(15,23,42,0.14)');
  gCenter.addColorStop(0.18, 'rgba(255,255,255,0.02)');
  gCenter.addColorStop(0.5, 'rgba(15,23,42,0.06)');
  gCenter.addColorStop(0.82, 'rgba(255,255,255,0.02)');
  gCenter.addColorStop(1, 'rgba(15,23,42,0.14)');
  ctx.fillStyle = gCenter;
  ctx.fillRect(0, 0, 512, 512);

  // Very subtle matte tarmac grain (clean, zero harsh visual noise)
  for (let i = 0; i < 650; i++) {
    const x = (i * 211) % 512;
    const y = (i * 353) % 512;
    const shade = 58 + ((i * 7) % 10);
    ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Bold high-contrast white outer shoulder lines
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(12, 0, 14, 512);
  ctx.fillRect(486, 0, 14, 512);

  // Clean subtle multi-lane dashed lines for wide 21m track readability
  ctx.fillStyle = 'rgba(241, 245, 249, 0.52)';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(132, y, 7, 62);
    ctx.fillRect(373, y, 7, 62);
  }
  ctx.fillStyle = '#f8fafc';
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(250, y, 12, 74);
  }

  // Ultra-subtle bump map for flat clean look
  const [cBump, bCtx] = makeCanvas(128, 128);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 800; i++) {
    const x = (i * 97) % 128;
    const y = (i * 173) % 128;
    const v = 118 + ((i * 13) % 20);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // High matte roughness to eliminate distracting glare
  const [cRough, rCtx] = makeCanvas(128, 128);
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, 128, 128);

  return {
    map: finalizeTexture(cMap, 1, 1, true, maxAniso),
    bumpMap: finalizeTexture(cBump, 1, 1, false, maxAniso),
    roughnessMap: finalizeTexture(cRough, 1, 1, false, maxAniso),
  };
}

/** City-themed alternating racing curb texture with soft rounded shading */
export function createCurbTexture(
  maxAniso = 8,
  primaryHex = '#ef5350',
  secondaryHex = '#f8fafc'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? primaryHex : secondaryHex;
    ctx.fillRect(0, y, 128, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y + 58, 128, 6);
  }
  return finalizeTexture(canvas, 1, 1, true, maxAniso);
}

/** Checkered flag texture for start/finish line & arch banner */
export function createCheckerTexture(cols = 12, rows = 2, maxAniso = 8): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  const cw = 512 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(c * cw, r * ch, cw + 1, ch + 1);
    }
  }
  return finalizeTexture(canvas, 1, 1, true, maxAniso);
}

/** Arch gantry banner reading GEO KART WORLD */
export function createStartBannerTexture(cityNameEn: string, accentColor: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#091124');
  grad.addColorStop(0.5, '#132447');
  grad.addColorStop(1, '#091124');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Checkered left/right trim
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(c * 24, r * 32, 24, 32);
      ctx.fillRect(1024 - 96 + c * 24, r * 32, 24, 32);
    }
  }

  // Accent top/bottom bars
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 242, 1024, 14);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GEO KART WORLD', 512, 104);

  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`${cityNameEn} GRAND PRIX`, 512, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural carbon fiber weave texture for kart accents & gliders */
export function createCarbonFiberTexture(maxAniso = 8): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const parity = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = parity ? '#1f2937' : '#0f172a';
      ctx.fillRect(x, y, 8, 8);
      ctx.fillStyle = parity ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(x + 1, y + 1, 6, 3);
    }
  }
  return finalizeTexture(canvas, 3, 3, true, maxAniso);
}

/** Tire tread bump texture */
export function createTireTreadBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = '#181818';
  ctx.lineWidth = 8;
  for (let y = -16; y < 280; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y + 16);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  return finalizeTexture(canvas, 1, 2, false, 4);
}

/** Grounded soft radial contact shadow disc */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Curve warning chevron holographic arrow sign */
export function createCurveArrowTexture(dir: 'left' | 'right', accentColor: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = 'rgba(10, 18, 36, 0.92)';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const ox of [72, 138, 204]) {
    ctx.beginPath();
    if (dir === 'left') {
      ctx.moveTo(ox + 12, 26);
      ctx.lineTo(ox - 24, 64);
      ctx.lineTo(ox + 12, 102);
    } else {
      ctx.moveTo(ox - 34, 26);
      ctx.lineTo(ox + 2, 64);
      ctx.lineTo(ox - 34, 102);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Boost / Glider jump ramp striped chevron surface (arrows point toward +V / crest!) */
export function createBoostPadTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, '#facc15');
  grad.addColorStop(0.5, '#06b6d4');
  grad.addColorStop(1, '#2563eb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 0, 18, 256);
  ctx.fillRect(238, 0, 18, 256);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const oy of [60, 140, 220]) {
    ctx.beginPath();
    ctx.moveTo(40, oy + 24);
    ctx.lineTo(128, oy - 34);
    ctx.lineTo(216, oy + 24);
    ctx.stroke();
  }
  const tex = finalizeTexture(canvas, 1, 1, true, 8);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Iridescent rainbow `?` texture for Item Boxes (inspired by attached PDF page 5!) */
export function createItemBoxTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#ff6bff');
  grad.addColorStop(0.28, '#38bdf8');
  grad.addColorStop(0.55, '#5efce8');
  grad.addColorStop(0.8, '#fde047');
  grad.addColorStop(1, '#fb7185');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle holographic polka dots
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let y = 24; y < 256; y += 44) {
    for (let x = 24; x < 256; x += 44) {
      ctx.beginPath();
      ctx.arc(x + ((y / 44) % 2) * 20, y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Facet border
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  // Bold white/blue `?`
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 170px Impact, "Arial Black", sans-serif';
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#1d4ed8';
  ctx.strokeText('?', 128, 134);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('?', 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Hexagonal glossy shell carapace texture with crisp white/cream panel seams */
export function createShellCarapaceTexture(
  kind: 'green_shell' | 'red_shell' | 'blue_shell'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 96, 18, 128, 128, 150);
  if (kind === 'blue_shell') {
    grad.addColorStop(0, '#7dd3fc');
    grad.addColorStop(0.48, '#2563eb');
    grad.addColorStop(1, '#1e3a8a');
  } else if (kind === 'red_shell') {
    grad.addColorStop(0, '#ff8787');
    grad.addColorStop(0.5, '#dc2626');
    grad.addColorStop(1, '#7f1d1d');
  } else {
    grad.addColorStop(0, '#86efac');
    grad.addColorStop(0.5, '#16a34a');
    grad.addColorStop(1, '#14532d');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Tiled hexagonal white seam pattern
  const seamColor = kind === 'red_shell' ? '#fef08a' : '#f8fafc';
  ctx.strokeStyle = seamColor;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  const r = 42;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < 5; row++) {
    for (let col = -1; col < 6; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Procedural cozy semi-flat city facade generator driven by Step 0 CityVisualPalette */
export function createFacadeTexture(
  archStyle: CityArchStyle,
  kind: 'skyscraper' | 'commercial' | 'residential',
  timeOfDay: TimeOfDay,
  variant: number,
  accentColor: string,
  palette?: CityVisualPalette
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';

  const palettesDay: Record<CityArchStyle, string[]> = {
    neon_glass: ['#d7e2ee', '#c5d6e6', '#e4ecf4', '#b8cadc'],
    kyoto_machiya: ['#b89b82', '#ebe4d6', '#9e8268', '#d4c3aa'],
    asia_led: ['#d2dfec', '#c0d1e2', '#e2e9f0', '#b7c7d8'],
    taipei_neon: ['#dce4eb', '#cdd8e2', '#eaeff4', '#c5d0db'],
    futuristic_palm: ['#f1f5f9', '#e2e8f0', '#dbeafe', '#cbd5e1'],
    dubai_tower: ['#d6eefb', '#ead6b7', '#e2e8f0', '#f1e5cd'],
    haussmann: ['#efe7d6', '#e6dac2', '#dcd0b8', '#f4ede0'],
    london_brick: ['#b86b5e', '#a9856c', '#c97b6d', '#d8cec0'],
    roman_terracotta: ['#e6a47e', '#ecc89e', '#dc8d68', '#f0d4b4'],
    mediterranean: ['#f7f0e2', '#f8dcbe', '#edd0b0', '#e1ebf0'],
    berlin_stone: ['#cbd0d4', '#d8d0c2', '#b8bec5', '#dcdfe4'],
    canal_gable: ['#b36565', '#6e8094', '#6b8e78', '#c48f62'],
    alpine_classic: ['#f3f4f6', '#e5e7eb', '#d4dde6', '#ded4c2'],
    manhattan_grid: ['#c5cfd9', '#b2bfcc', '#d7dfe7', '#a8b5c2'],
    victorian_hill: ['#e4d8ca', '#b8cbd9', '#dcc2aa', '#c0cfc0'],
    art_deco: ['#f8dce6', '#c8eef3', '#f7f3e8', '#e0d4f5'],
    pacific_glass: ['#b8d1e2', '#cddfeb', '#e2eaf0', '#a9c6da'],
    tropical_coastal: ['#f7f2ea', '#e5dac8', '#cfe4ef', '#eed6b6'],
    harbour_sail: ['#f1f5f9', '#e2e8f0', '#cce0fb', '#cbd5e1'],
    sandstone_pyramid: ['#e3c89e', '#dbb888', '#ebd5b0', '#d0ae7a'],
  };

  const palettesNight: Record<CityArchStyle, string[]> = {
    neon_glass: ['#1e293b', '#0f172a', '#334155', '#1d3557'],
    kyoto_machiya: ['#5c4033', '#d6cfc2', '#4a3728', '#8b7355'],
    asia_led: ['#1f2d40', '#2b3a4f', '#384b63', '#1a2433'],
    taipei_neon: ['#283548', '#475569', '#334155', '#52525b'],
    futuristic_palm: ['#e2e8f0', '#cbd5e1', '#1e3a5f', '#94a3b8'],
    dubai_tower: ['#bae6fd', '#d6b68a', '#334155', '#e2d2b5'],
    haussmann: ['#e8dec8', '#ddd0b3', '#cfc1a3', '#ede4d3'],
    london_brick: ['#8b3a2e', '#6f4e37', '#a04a3a', '#c4b7a6'],
    roman_terracotta: ['#d98a5f', '#e3b587', '#c97149', '#e8c5a0'],
    mediterranean: ['#f1e7d5', '#f5d0a9', '#e5c19e', '#d6e2e9'],
    berlin_stone: ['#8c8f91', '#b4a998', '#6b7280', '#9ca3af'],
    canal_gable: ['#7f2f2f', '#334155', '#365341', '#9a5b32'],
    alpine_classic: ['#e5e7eb', '#d1d5db', '#94a3b8', '#c7b8a1'],
    manhattan_grid: ['#475569', '#334155', '#64748b', '#3f3f46'],
    victorian_hill: ['#d6c5b3', '#9fb3c8', '#c9a98d', '#a8b8a4'],
    art_deco: ['#f8d4e0', '#b8e8ee', '#f5f0e1', '#d8c8f5'],
    pacific_glass: ['#385c75', '#5c7f99', '#cbd5e1', '#2d495e'],
    tropical_coastal: ['#f4efe6', '#d8cbb8', '#b8d8e8', '#e5c8a2'],
    harbour_sail: ['#e2e8f0', '#cbd5e1', '#93c5fd', '#475569'],
    sandstone_pyramid: ['#d4b27f', '#c9a06a', '#e0c69a', '#b58e58'],
  };

  const palettes = isNight ? palettesNight : palettesDay;
  const wallColor = palette
    ? palette.wallPalette[variant % palette.wallPalette.length]
    : palettes[archStyle][variant % palettes[archStyle].length];
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle top cornice shadow for cozy toy-like miniature separation
  if (isNight) {
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.fillRect(0, 0, 256, 256);
  }
  ctx.fillStyle = isNight ? 'rgba(0,0,0,0.08)' : 'rgba(15,23,42,0.04)';
  ctx.fillRect(0, 0, 256, 12);
  for (let x = 0; x < 256; x += 64) {
    ctx.fillRect(x, 0, 2, 256);
  }

  // Soft, friendly rounded window grid
  const cols = kind === 'skyscraper' ? 6 : kind === 'commercial' ? 4 : 3;
  const rows = kind === 'skyscraper' ? 8 : kind === 'commercial' ? 5 : 4;
  const cw = 256 / cols;
  const ch = 256 / rows;
  const winDay = palette?.windowDayColor ?? '#8bb0cf';
  const winLit = palette?.windowLitColor ?? '#fde68a';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const litRoll = ((r * 31 + c * 17 + variant * 13) % 100) / 100;
      const isLit = isNight ? litRoll > 0.48 : isSunset ? litRoll > 0.68 : false;

      if (kind === 'skyscraper') {
        ctx.fillStyle = isLit
          ? litRoll > 0.87
            ? accentColor
            : winLit
          : isNight
            ? '#132033'
            : winDay;
      } else {
        ctx.fillStyle = isLit ? winLit : isNight ? '#1c2a40' : winDay;
      }
      const padX = Math.max(5, cw * 0.22);
      const padY = Math.max(5, ch * 0.26);
      const wx = c * cw + padX;
      const wy = r * ch + padY;
      const ww = cw - padX * 2;
      const wh = ch - padY * 2;
      const rad = Math.min(5, ww * 0.22, wh * 0.22);
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, rad);
      ctx.fill();
    }
  }

  // Subtle single accent plinth band for commercial blocks
  if (kind === 'commercial') {
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(0, 224, 256, 8);
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = isNight ? '#0f172a' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, 232, 256, 24);
  }

  return finalizeTexture(canvas, 0.055, kind === 'skyscraper' ? 0.038 : 0.055, true, 4);
}

/** Natural subtle flat-modern urban/grass ground texture */
export function createGroundTexture(colorHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);
  // Crisp calm map-app-like block grid without noisy polka dots
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);
  ctx.strokeStyle = 'rgba(0,0,0,0.05)';
  ctx.lineWidth = 2;
  ctx.strokeRect(128, 0, 128, 128);
  ctx.strokeRect(0, 128, 128, 128);
  return finalizeTexture(canvas, 42, 42, true, 4);
}

/** Neon wireframe globe texture for title background */
export function createGlobeWireframeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(0, 216, 255, 0.55)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Glowing stylized continent silhouettes
  ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
  const blobs = [
    [95, 76, 55, 36], [130, 148, 30, 44], [250, 74, 40, 28],
    [262, 136, 36, 42], [356, 86, 68, 36], [420, 178, 32, 22],
  ];
  for (const [bx, by, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Racing checkered decal texture for garage turntable rim */
export function createGarageFloorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.7, '#0f172a');
  grad.addColorStop(1, '#020617');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Concentric technical rings
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 4;
  for (const r of [110, 185, 232]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Checkered ring markers
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.translate(256 + Math.cos(a) * 208, 256 + Math.sin(a) * 208);
    ctx.rotate(a);
    ctx.fillRect(-10, -8, 20, 16);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural red-brick texture with crisp mortar courses (Tokyo Station, London brick landmarks) */
export function createRedBrickTexture(maxAniso = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ddd3c4'; // warm lime mortar
  ctx.fillRect(0, 0, 256, 256);

  const brickH = 16;
  const brickW = 32;
  const tones = ['#a33c2e', '#9a3527', '#b24738', '#8f3124', '#ad4232'];
  for (let row = 0; row < 256 / brickH; row++) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < 256 / brickW + 1; col++) {
      ctx.fillStyle = tones[(row * 7 + col * 3 + 10) % tones.length];
      ctx.fillRect(col * brickW + offset + 1, row * brickH + 1, brickW - 2, brickH - 2);
      ctx.fillStyle = 'rgba(255,245,230,0.08)';
      ctx.fillRect(col * brickW + offset + 1, row * brickH + 1, brickW - 2, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.4);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/** Procedural ashlar / ishigaki stone block texture (Imperial Palace, Osaka Castle, Arc de Triomphe, Colosseum) */
export function createStoneWallTexture(baseHex = '#8c9094', maxAniso = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3b3e42';
  ctx.fillRect(0, 0, 256, 256);

  const base = new THREE.Color(baseHex);
  const blockH = 24;
  for (let row = 0; row < Math.ceil(256 / blockH); row++) {
    let x = row % 2 === 0 ? 0 : -18;
    let col = 0;
    while (x < 256) {
      const w = 30 + ((row * 17 + col * 23) % 24);
      const shade = 0.88 + (((row * 11 + col * 19) % 10) / 40);
      const c = base.clone().multiplyScalar(shade);
      ctx.fillStyle = `#${c.getHexString()}`;
      ctx.fillRect(x + 1.5, row * blockH + 1.5, w - 3, blockH - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + 1.5, row * blockH + 1.5, w - 3, 3);
      x += w;
      col++;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/** Procedural ribbed roof tile texture (kawara / rokusho verdigris roofs for Kyoto & Osaka) */
export function createRoofTileTexture(baseHex = '#2e8b7a', maxAniso = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 2, 0, 4, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x + 12, 0, 4, 256);
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, y, 256, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/** Procedural crisp Art-Deco / modern skyscraper window facade for hero landmarks */
export function createLandmarkWindowTexture(
  wallHex: string,
  timeOfDay: TimeOfDay,
  litHex = '#fef08a'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';
  ctx.fillStyle = isNight ? '#1f2b3a' : wallHex;
  ctx.fillRect(0, 0, 256, 512);

  // Vertical Art Deco limestone pilasters
  ctx.fillStyle = isNight ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.22)';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 7, 512);
  }

  const cols = 8;
  const rows = 20;
  const cw = 256 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const roll = ((r * 29 + c * 13 + 7) % 100) / 100;
      const lit = isNight ? roll > 0.36 : isSunset ? roll > 0.62 : false;
      ctx.fillStyle = lit ? litHex : isNight ? '#0f172a' : '#5f7e9c';
      ctx.fillRect(c * cw + 8, r * ch + 6, cw - 13, ch - 10);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

