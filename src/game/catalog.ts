import type {
  ChassisDef,
  ChassisId,
  GameSettings,
  GliderDef,
  GliderId,
  ItemType,
  KartPhysicsStats,
  KartStatBars,
  TireDef,
  TireId,
} from './types';

export const PLAYER_COLORS = [
  '#FF3B30', // Racing Red
  '#00B8FF', // Cyber Cyan
  '#FFD000', // World Gold
  '#34C759', // Apex Emerald
  '#FF7A00', // Sunset Orange
  '#AF52DE', // Turbo Violet
  '#FF2D55', // Neon Magenta
  '#E5E7EB', // Pearl White
];

export const CPU_NAMES = [
  'KAZE',
  'SOLAR',
  'NOVA',
  'APEX',
  'VOLT',
  'AERO',
  'BLAZE',
  'ORBIT',
];

export const CHASSIS_CATALOG: ChassisDef[] = [
  {
    id: 'pipe',
    nameJa: 'パイプフレーム',
    nameEn: 'Pipe Frame',
    subtitleJa: '万能バランス型',
    primaryColor: '#e63946',
    accentColor: '#38bdf8',
    bars: { speed: 3.0, accel: 3.4, weight: 2.8, handling: 3.3, grip: 3.2 },
    bodyStyle: 'pipe',
  },
  {
    id: 'aero_gt',
    nameJa: 'エアロGT',
    nameEn: 'Aero GT',
    subtitleJa: '最高速特化クーペ',
    primaryColor: '#0284c7',
    accentColor: '#fbbf24',
    bars: { speed: 4.1, accel: 2.6, weight: 3.5, handling: 2.6, grip: 2.7 },
    bodyStyle: 'aero_gt',
  },
  {
    id: 'street_b',
    nameJa: 'ストリートB',
    nameEn: 'Street B',
    subtitleJa: 'コーナリング軽快',
    primaryColor: '#10b981',
    accentColor: '#ffffff',
    bars: { speed: 2.9, accel: 4.0, weight: 2.2, handling: 4.1, grip: 3.3 },
    bodyStyle: 'street_b',
  },
  {
    id: 'hyper_f1',
    nameJa: 'ハイパーF1',
    nameEn: 'Hyper F1',
    subtitleJa: '直線爆発フォーミュラ',
    primaryColor: '#f59e0b',
    accentColor: '#0f172a',
    bars: { speed: 4.6, accel: 2.4, weight: 3.9, handling: 2.4, grip: 2.5 },
    bodyStyle: 'hyper_f1',
  },
  {
    id: 'off_quad',
    nameJa: 'オフロードクワッド',
    nameEn: 'Off Quad',
    subtitleJa: '悪路・接触に強い',
    primaryColor: '#8b5cf6',
    accentColor: '#22d3ee',
    bars: { speed: 3.2, accel: 3.0, weight: 4.4, handling: 2.8, grip: 4.5 },
    bodyStyle: 'off_quad',
  },
];

export const TIRE_CATALOG: TireDef[] = [
  {
    id: 'standard',
    nameJa: 'スタンダード',
    nameEn: 'Standard',
    subtitleJa: '安定した標準グリップ',
    barMod: { speed: 0.0, accel: 0.0, weight: 0.0, handling: 0.0, grip: 0.0 },
    radius: 0.42,
    width: 0.3,
    treadColor: '#1f2937',
    rimColor: '#e2e8f0',
    accentColor: '#38bdf8',
  },
  {
    id: 'slick_pro',
    nameJa: 'スリックプロ',
    nameEn: 'Slick Pro',
    subtitleJa: '最高速重視の舗装用',
    barMod: { speed: 0.55, accel: -0.25, weight: 0.25, handling: -0.2, grip: -0.45 },
    radius: 0.44,
    width: 0.36,
    treadColor: '#111827',
    rimColor: '#fbbf24',
    accentColor: '#ef4444',
  },
  {
    id: 'offroad',
    nameJa: 'オフロード',
    nameEn: 'Off-Road',
    subtitleJa: '芝や砂でも減速なし',
    barMod: { speed: -0.2, accel: 0.1, weight: 0.35, handling: -0.1, grip: 0.75 },
    radius: 0.49,
    width: 0.4,
    treadColor: '#27272a',
    rimColor: '#d97706',
    accentColor: '#84cc16',
  },
  {
    id: 'roller_mini',
    nameJa: 'ローラーミニ',
    nameEn: 'Roller Mini',
    subtitleJa: '加速・旋回が超機敏',
    barMod: { speed: -0.45, accel: 0.65, weight: -0.45, handling: 0.7, grip: 0.25 },
    radius: 0.33,
    width: 0.28,
    treadColor: '#0284c7',
    rimColor: '#f8fafc',
    accentColor: '#38bdf8',
  },
  {
    id: 'cyber_disc',
    nameJa: 'サイバーディスク',
    nameEn: 'Cyber Disc',
    subtitleJa: '重厚・高速の未来輪',
    barMod: { speed: 0.35, accel: 0.15, weight: 0.2, handling: 0.1, grip: -0.1 },
    radius: 0.45,
    width: 0.33,
    treadColor: '#0f172a',
    rimColor: '#22d3ee',
    accentColor: '#a855f7',
  },
];

export const GLIDER_CATALOG: GliderDef[] = [
  {
    id: 'super_wing',
    nameJa: 'スーパーウイング',
    nameEn: 'Super Wing',
    subtitleJa: 'バランスの良い滑空翼',
    barMod: { speed: 0.0, accel: 0.0, weight: 0.0, handling: 0.0, grip: 0.0 },
    sailColor: '#38bdf8',
    trimColor: '#e2e8f0',
    accentColor: '#fbbf24',
  },
  {
    id: 'cloud_kite',
    nameJa: 'クラウドカイト',
    nameEn: 'Cloud Kite',
    subtitleJa: '軽量で加速と操作向上',
    barMod: { speed: -0.1, accel: 0.3, weight: -0.25, handling: 0.3, grip: 0.1 },
    sailColor: '#f8fafc',
    trimColor: '#7dd3fc',
    accentColor: '#0ea5e9',
  },
  {
    id: 'cyber_delta',
    nameJa: 'サイバーデルタ',
    nameEn: 'Cyber Delta',
    subtitleJa: '鋭利な高速グライダー',
    barMod: { speed: 0.25, accel: 0.05, weight: 0.1, handling: 0.05, grip: -0.05 },
    sailColor: '#0f172a',
    trimColor: '#22d3ee',
    accentColor: '#a855f7',
  },
  {
    id: 'gold_paraglider',
    nameJa: 'ゴールドパラ',
    nameEn: 'Gold Para',
    subtitleJa: '重厚な王者の黄金翼',
    barMod: { speed: 0.2, accel: -0.05, weight: 0.3, handling: -0.05, grip: 0.15 },
    sailColor: '#f59e0b',
    trimColor: '#fef08a',
    accentColor: '#b45309',
  },
];

export const ITEM_META: Record<
  ItemType,
  { nameJa: string; color: string; accent: string; descJa: string; charges: number }
> = {
  mushroom: {
    nameJa: 'ダッシュキノコ',
    color: '#ef4444',
    accent: '#fef08a',
    descJa: '瞬間ターボ加速',
    charges: 1,
  },
  triple_mushroom: {
    nameJa: 'トリプルキノコ',
    color: '#dc2626',
    accent: '#fde047',
    descJa: '3回連続ターボ',
    charges: 3,
  },
  golden_mushroom: {
    nameJa: '金のキノコ',
    color: '#f59e0b',
    accent: '#fef08a',
    descJa: '制限時間内に連打ダッシュ',
    charges: 1,
  },
  green_shell: {
    nameJa: 'ミドリこうら',
    color: '#22c55e',
    accent: '#bbf7d0',
    descJa: '直線バウンド弾',
    charges: 1,
  },
  red_shell: {
    nameJa: 'アカこうら',
    color: '#f43f5e',
    accent: '#fecdd3',
    descJa: '前方を自動追尾',
    charges: 1,
  },
  blue_shell: {
    nameJa: '青甲羅',
    color: '#2563eb',
    accent: '#e0f2fe',
    descJa: '1位を追尾して大回転',
    charges: 1,
  },
  banana: {
    nameJa: 'バナナ',
    color: '#facc15',
    accent: '#fef9c3',
    descJa: '後方に設置トラップ',
    charges: 1,
  },
  star: {
    nameJa: 'スーパースター',
    color: '#fde047',
    accent: '#38bdf8',
    descJa: '無敵・高速・弾き飛ばし',
    charges: 1,
  },
};

export function getChassis(id: ChassisId): ChassisDef {
  return CHASSIS_CATALOG.find((c) => c.id === id) ?? CHASSIS_CATALOG[0];
}

export function getTire(id: TireId): TireDef {
  return TIRE_CATALOG.find((t) => t.id === id) ?? TIRE_CATALOG[0];
}

export function getGlider(id: GliderId): GliderDef {
  return GLIDER_CATALOG.find((g) => g.id === id) ?? GLIDER_CATALOG[0];
}

function clampBar(v: number): number {
  return Math.max(0.6, Math.min(5.0, Math.round(v * 20) / 20));
}

export function computeStatBars(
  chassisId: ChassisId,
  tireId: TireId,
  gliderId: GliderId
): KartStatBars {
  const c = getChassis(chassisId).bars;
  const t = getTire(tireId).barMod;
  const g = getGlider(gliderId).barMod;
  return {
    speed: clampBar(c.speed + t.speed + g.speed),
    accel: clampBar(c.accel + t.accel + g.accel),
    weight: clampBar(c.weight + t.weight + g.weight),
    handling: clampBar(c.handling + t.handling + g.handling),
    grip: clampBar(c.grip + t.grip + g.grip),
  };
}

/**
 * Convert normalized 5-axis ratings into exhilarating high-speed, ultra-grippy physics numbers.
 * Top speed ~134–162 km/h (37.2–45.0 m/s, ~1.35x faster) with crisp launch & razor-sharp handling.
 */
export function computeKartPhysics(
  chassisId: ChassisId,
  tireId: TireId,
  gliderId: GliderId
): KartPhysicsStats {
  const bars = computeStatBars(chassisId, tireId, gliderId);
  return {
    maxSpeed: 37.2 + (bars.speed - 1) * 1.95,        // ~37.2 .. 45.0 m/s (134 .. 162 km/h)
    accel: 14.5 + (bars.accel - 1) * 2.15,           // snappy low-to-mid surge
    handling: 1.48 + (bars.handling - 1) * 0.24,     // calm, stable baseline steering
    weight: bars.weight,                              // 1.0 .. 5.0
    grip: 0.66 + (bars.grip - 1) * 0.08,             // strong corner & off-road retention
    airControl: 0.85 + (bars.handling - 2.5) * 0.08,
  };
}

export function rollWeightedItem(rank: number, totalRacers: number): ItemType {
  const ratio = totalRacers <= 1 ? 0 : (rank - 1) / (totalRacers - 1);
  const r = Math.random();
  if (ratio <= 0.25) {
    // Leader pack
    if (r < 0.42) return 'banana';
    if (r < 0.78) return 'green_shell';
    return 'mushroom';
  }
  if (ratio <= 0.6) {
    // Mid pack
    if (r < 0.22) return 'mushroom';
    if (r < 0.42) return 'red_shell';
    if (r < 0.60) return 'green_shell';
    if (r < 0.74) return 'banana';
    if (r < 0.85) return 'triple_mushroom';
    if (r < 0.92) return 'golden_mushroom';
    if (r < 0.96) return 'blue_shell';
    return 'star';
  }
  // Trailing pack (comeback items!)
  if (r < 0.20) return 'star';
  if (r < 0.42) return 'golden_mushroom';
  if (r < 0.58) return 'blue_shell';
  if (r < 0.78) return 'triple_mushroom';
  if (r < 0.92) return 'red_shell';
  return 'mushroom';
}

const SETTINGS_KEY = 'geo_kart_world_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  bindings: {
    item: 'Space',
    drift: 'ShiftLeft',
    accelerate: 'KeyW',
    brake: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
  },
  muted: false,
  volume: 0.7,
  quality: 'auto',
  steerSensitivity: 1.0,
};

export function loadSettings(): GameSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      bindings: {
        ...DEFAULT_SETTINGS.bindings,
        ...(parsed.bindings ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function formatKeyCode(code: string): string {
  if (code === 'Space') return 'Space';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code;
}
