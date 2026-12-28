export type GameScreen = 'title' | 'lobby' | 'loading' | 'playing' | 'paused' | 'gameover';

export type PlayMode = 'solo' | 'host' | 'client';

export type WorldRegion = 'all' | 'asia_me' | 'europe' | 'americas' | 'oceania_africa';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type CityId =
  | 'jp'
  | 'kr'
  | 'tw'
  | 'sg'
  | 'ae'
  | 'th'
  | 'fr'
  | 'gb'
  | 'it'
  | 'es'
  | 'de'
  | 'nl'
  | 'ch'
  | 'us'
  | 'ca'
  | 'br'
  | 'mx'
  | 'au'
  | 'eg'
  | 'za';

export type CourseVariant = 'avenue' | 'waterfront' | 'technical';

export type CourseId = `${CityId}_${string}`;

export type ChassisId = 'pipe' | 'aero_gt' | 'street_b' | 'hyper_f1' | 'off_quad';

export type TireId = 'standard' | 'slick_pro' | 'offroad' | 'roller_mini' | 'cyber_disc';

export type GliderId = 'super_wing' | 'cloud_kite' | 'cyber_delta' | 'gold_paraglider';

export type ItemType =
  | 'mushroom'
  | 'triple_mushroom'
  | 'golden_mushroom'
  | 'green_shell'
  | 'red_shell'
  | 'blue_shell'
  | 'banana'
  | 'star';

export type CameraMode = 'chase' | 'overhead' | 'dynamic' | 'front';

export interface AiStrategyHint {
  lookAheadSteps: number;
  laneBias: number;
  itemAggression: number;
  gapJumpConfidence: number;
  tacticLabel: string;
}

export type CpuDifficulty = 'easy' | 'normal' | 'hard';

export type QualityMode = 'auto' | 'balanced' | 'light';

export type CityArchStyle =
  | 'neon_glass'
  | 'kyoto_machiya'
  | 'asia_led'
  | 'taipei_neon'
  | 'futuristic_palm'
  | 'dubai_tower'
  | 'haussmann'
  | 'london_brick'
  | 'roman_terracotta'
  | 'mediterranean'
  | 'berlin_stone'
  | 'canal_gable'
  | 'alpine_classic'
  | 'manhattan_grid'
  | 'victorian_hill'
  | 'art_deco'
  | 'pacific_glass'
  | 'tropical_coastal'
  | 'harbour_sail'
  | 'sandstone_pyramid';

export type LandmarkKind =
  | 'tokyo_tower'
  | 'torii_pagoda'
  | 'osaka_castle'
  | 'namsan_tower'
  | 'harbour_bridge'
  | 'taipei_101'
  | 'marina_ship'
  | 'ferris_wheel'
  | 'burj_spire'
  | 'mosque_dome'
  | 'temple_spire'
  | 'eiffel_arc'
  | 'riviera_promenade'
  | 'big_ben'
  | 'castle_keep'
  | 'colosseum'
  | 'venice_bridge'
  | 'cathedral_dome'
  | 'sagrada_spires'
  | 'brandenburg'
  | 'windmill_gable'
  | 'alpine_peaks'
  | 'empire_grid'
  | 'golden_gate'
  | 'miami_tower'
  | 'vancouver_sails'
  | 'cn_tower'
  | 'christ_ridge'
  | 'aztec_pyramid'
  | 'opera_house'
  | 'pyramids'
  | 'table_mountain';

export type BgmFlavor =
  | 'citypop'
  | 'koto_fusion'
  | 'funk_brass'
  | 'electro_neon'
  | 'euro_strings'
  | 'tropical_marimba'
  | 'desert_oud'
  | 'rock_highway';

export interface BgmThemeConfig {
  id: string;
  labelJa: string;
  bpm: number;
  rootMidi: number;
  scale: 'major' | 'minor' | 'pentatonic' | 'dorian' | 'mixolydian' | 'phrygian';
  leadWave: OscillatorType;
  counterWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  flavor: BgmFlavor;
  transposeSemis: number;
}

export interface CourseVisualTheme {
  moodJa: string;
  skyDay: string;
  skySunset: string;
  skyNight: string;
  fogDay: string;
  fogSunset: string;
  fogNight: string;
  groundColor: string;
  parkColor: string;
  waterColor: string;
  roadTint: string;
  curbPrimary: string;
  curbSecondary: string;
  wallPalette: [string, string, string, string];
  roofColor: string;
  roofNightColor: string;
  windowDayColor: string;
  windowLitColor: string;
  treeCanopyColors: [string, string];
  treeTrunkColor: string;
  streetlightStyle: 'classic_globe' | 'modern_arm' | 'lantern' | 'sleek_arch';
  streetlightColor: string;
  lampGlowColor: string;
  accentColor: string;
  secondaryColor: string;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export interface CityMeta {
  id: CityId;
  flag: string;
  flagColors: [string, string, string];
  countryCode: string;
  nameJa: string;
  nameEn: string;
  region: Exclude<WorldRegion, 'all'>;
  archStyle: CityArchStyle;
  accentColor: string;
  secondaryColor: string;
  skyDay: string;
  skySunset: string;
  skyNight: string;
  groundColor: string;
  waterColor: string;
  treeStyle: 'deciduous' | 'palm' | 'sakura' | 'conifer' | 'desert';
  landmarkKind: LandmarkKind;
  descriptionJa: string;
}

export interface CourseDef {
  id: CourseId;
  cityId: CityId;
  countryCode: string;
  countryNameJa: string;
  cityNameJa: string;
  cityNameEn: string;
  variant: CourseVariant;
  slotNumber: 1 | 2 | 3;
  nameJa: string;
  courseNameJa: string;
  subtitleJa: string;
  difficultyStars: 1 | 2 | 3;
  defaultTime: TimeOfDay;
  lengthHintM: number;
  center: LatLon;
  waypoints: LatLon[];
  fallbackLoop: Array<{ x: number; z: number }>;
  archStyle: CityArchStyle;
  treeStyle: 'deciduous' | 'palm' | 'sakura' | 'conifer' | 'desert';
  landmarkKind: LandmarkKind;
  theme: CourseVisualTheme;
  bgmTheme: BgmThemeConfig;
}

export interface KeyBindings {
  item: string;
  drift: string;
  accelerate: string;
  brake: string;
  left: string;
  right: string;
}

export interface GameSettings {
  bindings: KeyBindings;
  muted: boolean;
  volume: number; // 0..1
  quality: QualityMode;
  steerSensitivity: number;
}

/** 5-axis normalized display ratings (1.0 .. 5.0) + physics parameters */
export interface KartStatBars {
  speed: number;    // スピード
  accel: number;    // かそく
  weight: number;   // おもさ
  handling: number; // まがりやすさ
  grip: number;     // すべりにくさ
}

export interface KartPhysicsStats {
  maxSpeed: number;    // m/s (~28..34 => ~101..122 km/h)
  accel: number;       // m/s^2 (reaches top speed in ~3s)
  handling: number;    // steering responsiveness
  weight: number;      // 1..5
  grip: number;        // lateral grip / off-road retention 0.5..0.96
  airControl: number;  // glider control multiplier
}

export interface ChassisDef {
  id: ChassisId;
  nameJa: string;
  nameEn: string;
  subtitleJa: string;
  primaryColor: string;
  accentColor: string;
  bars: KartStatBars;
  bodyStyle: ChassisId;
}

export interface TireDef {
  id: TireId;
  nameJa: string;
  nameEn: string;
  subtitleJa: string;
  barMod: KartStatBars;
  radius: number;
  width: number;
  treadColor: string;
  rimColor: string;
  accentColor: string;
}

export interface GliderDef {
  id: GliderId;
  nameJa: string;
  nameEn: string;
  subtitleJa: string;
  barMod: KartStatBars;
  sailColor: string;
  trimColor: string;
  accentColor: string;
}

export type RaceMode = 'single' | 'gp';

export interface RoomSettings {
  courseId: CourseId;
  timeOfDay: TimeOfDay;
  laps: number;
  cpuCount: number; // 0..7
  cpuDifficulty: CpuDifficulty;
  itemsEnabled: boolean;
  raceMode: RaceMode;
}

export interface PlayerLobbyInfo {
  id: string;
  name: string;
  color: string;
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
  ready: boolean;
  isHost: boolean;
  isCpu: boolean;
}

export interface KartCustomization {
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
}

export interface KartState {
  id: string;
  name: string;
  color: string;
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
  isCpu: boolean;
  isLocal: boolean;

  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number; // forward = (sin(heading), 0, cos(heading))
  speed: number;
  steerAngle: number;
  grounded: boolean;
  gliding: boolean;
  rampJumpPending?: boolean;

  // Drift & Mini-Turbo
  drifting: boolean;
  driftDir: -1 | 0 | 1;
  driftCharge: number; // seconds held in drift
  driftTier: 0 | 1 | 2 | 3; // 0=none, 1=blue, 2=orange, 3=purple
  hopTimer: number;

  // Rocket start
  rocketCharge: number; // 0..1 during countdown
  rocketTriggered: boolean;
  rocketState: 'none' | 'boost' | 'stall';
  rocketFxTimer: number;

  // Effects
  boostTimer: number;
  boostStrength: number; // 1.0 = normal, 1.35 = purple turbo/mushroom
  slowTimer: number;
  spinTimer: number;
  invulnTimer: number;
  starTimer: number;
  wrongWay: boolean;
  offTrack: boolean;

  // Items & Coins (Double Item Slot!)
  itemSlot1: ItemType | null;
  itemSlot2: ItemType | null;
  itemCharges: number; // e.g., 3 for triple_mushroom
  goldenMushroomTimer?: number; // active duration for unlimited rapid bursts
  rouletteTimer: number;
  rouletteDisplay: ItemType | null;
  coins: number; // 0..10

  // Slipstream drafting
  slipstreamCharge?: number; // 0..1.05s behind a rival
  slipstreamActive?: boolean;

  // Race progress
  lap: number;
  waypointIdx: number;
  sectorMask: number; // bitmask 0b0001..0b1111 for anti-lap-skip validation
  trackProgress: number;
  maxProgressReached: number;
  finished: boolean;
  finishTimeMs: number | null;
  rank: number;

  // CPU / Autopilot helper
  cpuLaneBias: number;
  cpuDecisionTimer: number;
  cpuStuckTimer: number;
  aiStrategy?: AiStrategyHint;
}

export interface HazardEntity {
  id: string;
  type: 'banana';
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotationY: number;
  settled: boolean;
  ttl: number;
}

export interface ProjectileEntity {
  id: string;
  type: 'green_shell' | 'red_shell' | 'blue_shell';
  ownerId: string;
  targetId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  rotationY: number;
  bouncesLeft: number;
  ttl: number;
}

export interface ItemBoxState {
  id: string;
  x: number;
  y: number;
  z: number;
  respawnTimer: number;
}

export interface CoinState {
  id: string;
  x: number;
  y: number;
  z: number;
  respawnTimer: number;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  itemJustPressed: boolean;
}

export interface NameplateProjection {
  id: string;
  name: string;
  color: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  distance: number;
  rank: number;
}

export interface RaceHudState {
  countdown: number; // 3, 2, 1, 0 (GO!), -1 (running)
  rank: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  finalLapBannerTimer: number;
  lapBannerTimer?: number;
  lapBannerText?: string;
  coins: number;
  speedKmh: number;
  itemSlot1: ItemType | null;
  itemSlot2: ItemType | null;
  itemCharges: number;
  goldenMushroomTimer?: number;
  rouletteActive: boolean;
  rouletteDisplay: ItemType | null;
  boostActive: boolean;
  starActive: boolean;
  spinActive: boolean;
  slipstreamActive?: boolean;
  rocketState: 'none' | 'boost' | 'stall';
  rocketFxTimer?: number;
  gliding: boolean;
  driftTier: 0 | 1 | 2 | 3;
  wrongWay: boolean;
  elapsedMs: number;
  localFinished: boolean;
  finishedCount: number;
  waitingForFinishers?: boolean;
  postFinishRemainingSec?: number;
  autopilotActive?: boolean;
  autopilotLabel?: string;
  cameraMode?: CameraMode;
  spectateTargetId?: string;
  localFinishTimeMs: number | null;
  dataSourceLabel: string;
  minimapKarts: Array<{
    id: string;
    x: number;
    z: number;
    color: string;
    isLocal: boolean;
  }>;
  nameplates: NameplateProjection[];
}

export interface RaceResultEntry {
  id: string;
  name: string;
  color: string;
  rank: number;
  finishTimeMs: number | null;
  coins: number;
  isLocal: boolean;
  isCpu: boolean;
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
}

// ── Geo Data Structures (OSRM + Open-Meteo + Overpass + Fallback) ──

export interface GeoPoint {
  x: number;
  y: number;
  z: number;
}

export interface GeoBuilding {
  id: string;
  polygon: Array<{ x: number; z: number }>;
  height: number;
  baseY: number;
  kind: 'skyscraper' | 'commercial' | 'residential';
  tintIndex: number;
  hasHelipad?: boolean;
  hasNeonSign?: boolean;
}

export interface GeoCrossRoad {
  points: Array<{ x: number; z: number }>;
  width: number;
}

export interface GeoWaterArea {
  polygon: Array<{ x: number; z: number }>;
  isLine?: boolean;
  width?: number;
}

export interface GeoParkArea {
  polygon: Array<{ x: number; z: number }>;
}

export interface GeoLandmarkFootprint {
  id: string;
  name?: string;
  kind: 'station' | 'castle' | 'monument' | 'water_moat';
  polygon: Array<{ x: number; z: number }>;
  center: { x: number; z: number };
}

export interface BuiltTrackData {
  courseId: CourseId;
  cityId: CityId;
  roadHalfWidth: number; // 10.5m (total width = 21.0m, 8 karts side-by-side)
  points: GeoPoint[];
  tangents: Array<{ x: number; z: number }>;
  normals: Array<{ x: number; z: number }>;
  curvatures: number[]; // signed curvature rad/m
  totalLength: number;
  rampIndices: number[]; // glider jump ramp segments
  itemBoxRows: number[]; // spline indices
  coinArcs: number[]; // spline indices
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  buildings: GeoBuilding[];
  crossRoads: GeoCrossRoad[];
  waterAreas: GeoWaterArea[];
  parks: GeoParkArea[];
  landmarks?: GeoLandmarkFootprint[];
  landmarkAnchors?: Array<{
    kind: 'tokyo_station' | 'imperial_palace' | 'city_main';
    x: number;
    z: number;
    y: number;
    rotationY: number;
    scale: number;
  }>;
  source: {
    road: 'osrm' | 'fallback';
    elevation: 'open-meteo' | 'fallback';
    mapObjects: 'overpass' | 'fallback';
  };
}

export interface GeoLoadProgress {
  stage: 'road' | 'elevation' | 'buildings' | 'mesh' | 'done';
  label: string;
  pct: number;
  detail: string;
}

// ── PeerJS / WebSocket Relay Wire Protocol ──

export interface GpStanding {
  id: string;
  name: string;
  color: string;
  totalPoints: number;
  lastPoints: number;
  totalTimeMs: number | null;
  lastRank: number;
  lastFinishTimeMs: number | null;
  isLocal: boolean;
  isCpu: boolean;
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
}

export type NetMessage =
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number }
  | {
      type: 'join_request';
      name: string;
      chassisId: ChassisId;
      tireId: TireId;
      gliderId: GliderId;
    }
  | { type: 'join_rejected'; reason: string }
  | { type: 'welcome'; playerId: string; players: PlayerLobbyInfo[]; settings: RoomSettings }
  | { type: 'lobby_state'; players: PlayerLobbyInfo[]; settings: RoomSettings }
  | {
      type: 'player_update';
      chassisId: ChassisId;
      tireId: TireId;
      gliderId: GliderId;
      ready: boolean;
      name?: string;
    }
  | {
      type: 'start_race';
      settings: RoomSettings;
      players: PlayerLobbyInfo[];
      seed: number;
      gpCourseIdx?: number;
      gpStandings?: GpStanding[];
    }
  | {
      type: 'gp_advance';
      settings: RoomSettings;
      players: PlayerLobbyInfo[];
      gpCourseIdx: number;
      gpStandings: GpStanding[];
      seed: number;
    }
  | {
      type: 'kart_sync';
      id: string;
      x: number;
      y: number;
      z: number;
      heading: number;
      speed: number;
      steerAngle: number;
      gliding: boolean;
      driftTier: 0 | 1 | 2 | 3;
      boostTimer: number;
      starTimer: number;
      spinTimer: number;
      rocketState?: 'none' | 'boost' | 'stall';
      rocketFxTimer?: number;
      coins: number;
      lap: number;
      trackProgress: number;
      finished: boolean;
      finishTimeMs: number | null;
    }
  | { type: 'spawn_hazard'; hazard: HazardEntity }
  | { type: 'spawn_projectile'; projectile: ProjectileEntity }
  | { type: 'item_box_taken'; boxId: string }
  | { type: 'coin_taken'; coinId: string }
  | { type: 'hazard_removed'; hazardId: string }
  | { type: 'projectile_removed'; projectileId: string }
  | { type: 'return_to_lobby' };
