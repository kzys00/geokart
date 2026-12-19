import type { CityId, CityMeta, CourseDef, CourseId, WorldRegion } from './types';

export const REGION_TABS: Array<{ id: WorldRegion; labelJa: string }> = [
  { id: 'all', labelJa: 'すべて' },
  { id: 'asia_me', labelJa: 'アジア・中東' },
  { id: 'europe', labelJa: 'ヨーロッパ' },
  { id: 'americas', labelJa: 'アメリカ大陸' },
  { id: 'oceania_africa', labelJa: 'オセアニア・アフリカ' },
];

export const CITIES: CityMeta[] = [
  // ── Asia & Middle East (6) ──
  {
    id: 'tokyo',
    flag: '🇯🇵',
    nameJa: '東京',
    nameEn: 'TOKYO',
    region: 'asia_me',
    archStyle: 'neon_glass',
    accentColor: '#00d8ff',
    secondaryColor: '#ff3b7f',
    skyDay: '#68b5ff',
    skySunset: '#ff8a5b',
    skyNight: '#0b1428',
    groundColor: '#7ea888',
    waterColor: '#0b5f8a',
    treeStyle: 'sakura',
    landmarkKind: 'tokyo_tower',
    descriptionJa: 'ネオンとガラス超高層が輝く眠らない大都市。',
  },
  {
    id: 'kyoto',
    flag: '🇯🇵',
    nameJa: '京都',
    nameEn: 'KYOTO',
    region: 'asia_me',
    archStyle: 'kyoto_machiya',
    accentColor: '#e63946',
    secondaryColor: '#f59e0b',
    skyDay: '#7cc0f8',
    skySunset: '#f98f5c',
    skyNight: '#121526',
    groundColor: '#3f4f38',
    waterColor: '#1f6f78',
    treeStyle: 'sakura',
    landmarkKind: 'torii_pagoda',
    descriptionJa: '瓦屋根と町家、朱色の鳥居が映える千年の古都。',
  },
  {
    id: 'seoul',
    flag: '🇰🇷',
    nameJa: 'ソウル',
    nameEn: 'SEOUL',
    region: 'asia_me',
    archStyle: 'asia_led',
    accentColor: '#38bdf8',
    secondaryColor: '#a855f7',
    skyDay: '#69b1f7',
    skySunset: '#f58268',
    skyNight: '#0c1226',
    groundColor: '#344054',
    waterColor: '#166088',
    treeStyle: 'deciduous',
    landmarkKind: 'namsan_tower',
    descriptionJa: 'LED看板と漢江のワイドな高速大通りが融合。',
  },
  {
    id: 'taipei',
    flag: '🇹🇼',
    nameJa: '台北',
    nameEn: 'TAIPEI',
    region: 'asia_me',
    archStyle: 'taipei_neon',
    accentColor: '#fbbf24',
    secondaryColor: '#06b6d4',
    skyDay: '#66b9eb',
    skySunset: '#fb8c52',
    skyNight: '#11162a',
    groundColor: '#37473f',
    waterColor: '#136b7a',
    treeStyle: 'palm',
    landmarkKind: 'taipei_101',
    descriptionJa: '活気ある看板街と超高層101がそびえる熱帯都市。',
  },
  {
    id: 'singapore',
    flag: '🇸🇬',
    nameJa: 'シンガポール',
    nameEn: 'SINGAPORE',
    region: 'asia_me',
    archStyle: 'futuristic_palm',
    accentColor: '#10b981',
    secondaryColor: '#22d3ee',
    skyDay: '#52bdf2',
    skySunset: '#ff9666',
    skyNight: '#091829',
    groundColor: '#2c523c',
    waterColor: '#0284a8',
    treeStyle: 'palm',
    landmarkKind: 'marina_ship',
    descriptionJa: '近未来建築とヤシ並木が水面に反射するベイシティ。',
  },
  {
    id: 'dubai',
    flag: '🇦🇪',
    nameJa: 'ドバイ',
    nameEn: 'DUBAI',
    region: 'asia_me',
    archStyle: 'dubai_tower',
    accentColor: '#f59e0b',
    secondaryColor: '#38bdf8',
    skyDay: '#76b8eb',
    skySunset: '#f5842e',
    skyNight: '#161426',
    groundColor: '#c2a67a',
    waterColor: '#0e7490',
    treeStyle: 'desert',
    landmarkKind: 'burj_spire',
    descriptionJa: '黄金の夕陽と超巨大摩天楼が輝く砂漠の未来都市。',
  },
  // ── Europe (7) ──
  {
    id: 'paris',
    flag: '🇫🇷',
    nameJa: 'パリ',
    nameEn: 'PARIS',
    region: 'europe',
    archStyle: 'haussmann',
    accentColor: '#fbbf24',
    secondaryColor: '#3b82f6',
    skyDay: '#77b6f2',
    skySunset: '#f7956d',
    skyNight: '#141a2e',
    groundColor: '#485942',
    waterColor: '#2c6e8f',
    treeStyle: 'deciduous',
    landmarkKind: 'eiffel_arc',
    descriptionJa: '石造りオスマン建築と凱旋門を駆け抜ける芸術の都。',
  },
  {
    id: 'london',
    flag: '🇬🇧',
    nameJa: 'ロンドン',
    nameEn: 'LONDON',
    region: 'europe',
    archStyle: 'london_brick',
    accentColor: '#ef4444',
    secondaryColor: '#f59e0b',
    skyDay: '#8aa7c7',
    skySunset: '#df8360',
    skyNight: '#131724',
    groundColor: '#3a4a3f',
    waterColor: '#2b4f68',
    treeStyle: 'deciduous',
    landmarkKind: 'big_ben',
    descriptionJa: '赤レンガと時計塔、歴史と王道が交差するテムズ河畔。',
  },
  {
    id: 'rome',
    flag: '🇮🇹',
    nameJa: 'ローマ',
    nameEn: 'ROME',
    region: 'europe',
    archStyle: 'roman_terracotta',
    accentColor: '#ea580c',
    secondaryColor: '#fbbf24',
    skyDay: '#6cb3f5',
    skySunset: '#f4864b',
    skyNight: '#181423',
    groundColor: '#6f6448',
    waterColor: '#2f6d7e',
    treeStyle: 'deciduous',
    landmarkKind: 'colosseum',
    descriptionJa: '古代遺跡のアーチとテラコッタ屋根が並ぶ永遠の都。',
  },
  {
    id: 'barcelona',
    flag: '🇪🇸',
    nameJa: 'バルセロナ',
    nameEn: 'BARCELONA',
    region: 'europe',
    archStyle: 'mediterranean',
    accentColor: '#f97316',
    secondaryColor: '#06b6d4',
    skyDay: '#4daef0',
    skySunset: '#ff8a50',
    skyNight: '#10182b',
    groundColor: '#b59d76',
    waterColor: '#0284c7',
    treeStyle: 'palm',
    landmarkKind: 'sagrada_spires',
    descriptionJa: '地中海の陽光とアート建築が彩る情熱のリゾート。',
  },
  {
    id: 'berlin',
    flag: '🇩🇪',
    nameJa: 'ベルリン',
    nameEn: 'BERLIN',
    region: 'europe',
    archStyle: 'berlin_stone',
    accentColor: '#facc15',
    secondaryColor: '#38bdf8',
    skyDay: '#81a9cf',
    skySunset: '#e0895c',
    skyNight: '#101622',
    groundColor: '#3e4c3f',
    waterColor: '#28566e',
    treeStyle: 'deciduous',
    landmarkKind: 'brandenburg',
    descriptionJa: '重厚な石造建築と広大な大通りが続く疾走都市。',
  },
  {
    id: 'amsterdam',
    flag: '🇳🇱',
    nameJa: 'アムステルダム',
    nameEn: 'AMSTERDAM',
    region: 'europe',
    archStyle: 'canal_gable',
    accentColor: '#f97316',
    secondaryColor: '#22d3ee',
    skyDay: '#7fb5df',
    skySunset: '#f08b63',
    skyNight: '#11192c',
    groundColor: '#3b5742',
    waterColor: '#1d687d',
    treeStyle: 'deciduous',
    landmarkKind: 'windmill_gable',
    descriptionJa: '運河と切妻屋根の街並みが連続する水の都。',
  },
  {
    id: 'zurich',
    flag: '🇨🇭',
    nameJa: 'チューリッヒ',
    nameEn: 'ZURICH',
    region: 'europe',
    archStyle: 'alpine_classic',
    accentColor: '#ef4444',
    secondaryColor: '#bae6fd',
    skyDay: '#5ca9ef',
    skySunset: '#f5986e',
    skyNight: '#0d1829',
    groundColor: '#3b6647',
    waterColor: '#0f749b',
    treeStyle: 'conifer',
    landmarkKind: 'alpine_peaks',
    descriptionJa: '澄んだ湖畔とアルプスの山並みが広がる精密時計都市。',
  },
  // ── Americas (5) ──
  {
    id: 'newyork',
    flag: '🇺🇸',
    nameJa: 'ニューヨーク',
    nameEn: 'NEW YORK',
    region: 'americas',
    archStyle: 'manhattan_grid',
    accentColor: '#fbbf24',
    secondaryColor: '#00d4ff',
    skyDay: '#6daee8',
    skySunset: '#f47b52',
    skyNight: '#0c1224',
    groundColor: '#303947',
    waterColor: '#1d4f6e',
    treeStyle: 'deciduous',
    landmarkKind: 'empire_grid',
    descriptionJa: '摩天楼の峡谷とイエローキャブの大通りを突き抜ける。',
  },
  {
    id: 'sanfrancisco',
    flag: '🇺🇸',
    nameJa: 'サンフランシスコ',
    nameEn: 'SAN FRANCISCO',
    region: 'americas',
    archStyle: 'victorian_hill',
    accentColor: '#dc2626',
    secondaryColor: '#38bdf8',
    skyDay: '#63b0ec',
    skySunset: '#ff7e4f',
    skyNight: '#111829',
    groundColor: '#485b49',
    waterColor: '#166080',
    treeStyle: 'conifer',
    landmarkKind: 'golden_gate',
    descriptionJa: '名物の急坂起伏と赤い吊り橋が迫るダイナミックコース。',
  },
  {
    id: 'miami',
    flag: '🇺🇸',
    nameJa: 'マイアミ',
    nameEn: 'MIAMI',
    region: 'americas',
    archStyle: 'art_deco',
    accentColor: '#ff4da6',
    secondaryColor: '#00f0ff',
    skyDay: '#42b8f5',
    skySunset: '#ff6f8e',
    skyNight: '#140e29',
    groundColor: '#c9b385',
    waterColor: '#00a3c4',
    treeStyle: 'palm',
    landmarkKind: 'miami_tower',
    descriptionJa: 'アールデコ建築とパステルネオン、ヤシ並木の楽園。',
  },
  {
    id: 'vancouver',
    flag: '🇨🇦',
    nameJa: 'バンクーバー',
    nameEn: 'VANCOUVER',
    region: 'americas',
    archStyle: 'pacific_glass',
    accentColor: '#38bdf8',
    secondaryColor: '#10b981',
    skyDay: '#6eb8eb',
    skySunset: '#f08c65',
    skyNight: '#0c1829',
    groundColor: '#2d533c',
    waterColor: '#0d6e8f',
    treeStyle: 'conifer',
    landmarkKind: 'vancouver_sails',
    descriptionJa: '海辺の針葉樹とガラス高層ビルが調和する港湾都市。',
  },
  {
    id: 'rio',
    flag: '🇧🇷',
    nameJa: 'リオデジャネイロ',
    nameEn: 'RIO DE JANEIRO',
    region: 'americas',
    archStyle: 'tropical_coastal',
    accentColor: '#22c55e',
    secondaryColor: '#facc15',
    skyDay: '#3da9f5',
    skySunset: '#ff8547',
    skyNight: '#0e1929',
    groundColor: '#c8b683',
    waterColor: '#0288b5',
    treeStyle: 'palm',
    landmarkKind: 'christ_ridge',
    descriptionJa: '白い砂浜と熱帯の緑、圧巻の海岸大通りを快走。',
  },
  // ── Oceania & Africa (2) ──
  {
    id: 'sydney',
    flag: '🇦🇺',
    nameJa: 'シドニー',
    nameEn: 'SYDNEY',
    region: 'oceania_africa',
    archStyle: 'harbour_sail',
    accentColor: '#38bdf8',
    secondaryColor: '#fbbf24',
    skyDay: '#4cb0f7',
    skySunset: '#f78852',
    skyNight: '#0b182c',
    groundColor: '#4c7048',
    waterColor: '#0476a8',
    treeStyle: 'palm',
    landmarkKind: 'opera_house',
    descriptionJa: '白帆のランドマークと広大な港湾を望む南半球の華。',
  },
  {
    id: 'cairo',
    flag: '🇪🇬',
    nameJa: 'カイロ',
    nameEn: 'CAIRO',
    region: 'oceania_africa',
    archStyle: 'sandstone_pyramid',
    accentColor: '#eab308',
    secondaryColor: '#f97316',
    skyDay: '#79b7eb',
    skySunset: '#f08232',
    skyNight: '#1c1522',
    groundColor: '#cca972',
    waterColor: '#1f6a7d',
    treeStyle: 'desert',
    landmarkKind: 'pyramids',
    descriptionJa: '巨大ピラミッドと砂岩の街並みが広がる悠久の砂漠路。',
  },
];

/**
 * Helper to create clean typed course definitions. Every single one of the
 * 60 courses carries real, distinct lat/lon waypoints tracing actual city districts.
 */
function c(
  cityId: CityId,
  variant: CourseDef['variant'],
  slotNumber: 1 | 2 | 3,
  nameJa: string,
  subtitleJa: string,
  difficultyStars: 1 | 2 | 3,
  defaultTime: CourseDef['defaultTime'],
  lengthHintM: number,
  waypoints: Array<[number, number]>
): CourseDef {
  return {
    id: `${cityId}_${variant}`,
    cityId,
    variant,
    slotNumber,
    nameJa,
    subtitleJa,
    difficultyStars,
    defaultTime,
    lengthHintM,
    waypoints: waypoints.map(([lat, lon]) => ({ lat, lon })),
  };
}

export const COURSES: CourseDef[] = [
  // ── 1. 東京 (TOKYO) ──
  c('tokyo', 'avenue', 1, '銀座〜皇居外苑GP', '王道大通り・高速シケイン', 1, 'day', 2600, [
    [35.6717, 139.7650], [35.6752, 139.7671], [35.6798, 139.7634],
    [35.6789, 139.7576], [35.6744, 139.7549], [35.6711, 139.7598],
  ]),
  c('tokyo', 'waterfront', 2, 'お台場レインボー湾岸', '海風ストレート・ビッグジャンプ', 2, 'sunset', 2900, [
    [35.6275, 139.7760], [35.6308, 139.7810], [35.6278, 139.7868],
    [35.6224, 139.7845], [35.6202, 139.7775], [35.6238, 139.7734],
  ]),
  c('tokyo', 'technical', 3, '新宿高層ビル街', 'ネオン峡谷・連続コーナー', 3, 'night', 2400, [
    [35.6896, 139.6917], [35.6932, 139.6938], [35.6940, 139.6996],
    [35.6894, 139.7011], [35.6868, 139.6968], [35.6876, 139.6924],
  ]),

  // ── 2. 京都 (KYOTO) ──
  c('kyoto', 'avenue', 1, '京都駅〜鴨川ストレート', '古都の王道・リバーサイド快走', 1, 'day', 2500, [
    [34.9858, 135.7588], [34.9882, 135.7642], [34.9946, 135.7664],
    [34.9970, 135.7622], [34.9922, 135.7574], [34.9866, 135.7556],
  ]),
  c('kyoto', 'waterfront', 2, '嵐山〜渡月橋リバーサイド', '竹林と川風が抜ける景観路', 2, 'sunset', 2600, [
    [35.0128, 135.6777], [35.0160, 135.6798], [35.0176, 135.6746],
    [35.0150, 135.6708], [35.0110, 135.6725], [35.0108, 135.6762],
  ]),
  c('kyoto', 'technical', 3, '祇園〜東山クラシック', '町家と鳥居を抜ける技巧コース', 3, 'night', 2250, [
    [35.0037, 135.7752], [35.0068, 135.7788], [35.0052, 135.7834],
    [34.9998, 135.7819], [34.9988, 135.7772], [35.0016, 135.7740],
  ]),

  // ── 3. ソウル (SEOUL) ──
  c('seoul', 'avenue', 1, '江南大通り', 'ワイド高速・現代アジアの王道', 1, 'day', 2700, [
    [37.4979, 127.0276], [37.5015, 127.0258], [37.5038, 127.0320],
    [37.5008, 127.0372], [37.4962, 127.0352], [37.4958, 127.0298],
  ]),
  c('seoul', 'waterfront', 2, '漢江リバーサイド', '広大な川沿い・スリップストリーム', 2, 'sunset', 3000, [
    [37.5262, 126.9325], [37.5290, 126.9390], [37.5256, 126.9445],
    [37.5208, 126.9412], [37.5210, 126.9348], [37.5236, 126.9308],
  ]),
  c('seoul', 'technical', 3, '明洞〜南山タワー麓', 'ネオンLEDと起伏ヘアピン', 3, 'night', 2350, [
    [37.5608, 126.9858], [37.5632, 126.9906], [37.5594, 126.9938],
    [37.5554, 126.9900], [37.5558, 126.9844], [37.5586, 126.9828],
  ]),

  // ── 4. 台北 (TAIPEI) ──
  c('taipei', 'avenue', 1, '台北101〜信義区GP', '超高層を望むワイドサーキット', 1, 'day', 2600, [
    [25.0339, 121.5645], [25.0382, 121.5648], [25.0394, 121.5706],
    [25.0350, 121.5724], [25.0315, 121.5688], [25.0316, 121.5636],
  ]),
  c('taipei', 'waterfront', 2, '淡水河ウォーターフロント', '夕陽の川岸・快走グライダー路', 2, 'sunset', 2800, [
    [25.0558, 121.5072], [25.0604, 121.5082], [25.0616, 121.5134],
    [25.0574, 121.5150], [25.0528, 121.5126], [25.0526, 121.5080],
  ]),
  c('taipei', 'technical', 3, '西門町ネオンストリート', '看板街・タイト連続ドリフト', 3, 'night', 2250, [
    [25.0422, 121.5078], [25.0454, 121.5094], [25.0448, 121.5136],
    [25.0410, 121.5142], [25.0388, 121.5106], [25.0398, 121.5068],
  ]),

  // ── 5. シンガポール (SINGAPORE) ──
  c('singapore', 'avenue', 1, 'マリーナベイ市街地', '名門ナイトGP風ベイサーキット', 1, 'night', 2800, [
    [1.2897, 103.8518], [1.2932, 103.8565], [1.2904, 103.8632],
    [1.2845, 103.8618], [1.2828, 103.8555], [1.2862, 103.8508],
  ]),
  c('singapore', 'waterfront', 2, 'セントーサ島リゾート', 'ヤシ並木と海岸線の爽快ループ', 2, 'day', 2650, [
    [1.2494, 103.8295], [1.2530, 103.8330], [1.2512, 103.8390],
    [1.2462, 103.8384], [1.2450, 103.8328], [1.2470, 103.8286],
  ]),
  c('singapore', 'technical', 3, 'オーチャードロード', '近未来モール街・テクニカルS字', 3, 'sunset', 2400, [
    [1.3042, 103.8318], [1.3065, 103.8364], [1.3034, 103.8414],
    [1.2994, 103.8398], [1.2988, 103.8342], [1.3016, 103.8304],
  ]),

  // ── 6. ドバイ (DUBAI) ──
  c('dubai', 'avenue', 1, 'ブルジュ・ハリファ周辺', '世界一の摩天楼・超高速大通り', 1, 'sunset', 2900, [
    [25.1972, 55.2744], [25.2022, 55.2768], [25.2016, 55.2830],
    [25.1958, 55.2836], [25.1928, 55.2782], [25.1938, 55.2728],
  ]),
  c('dubai', 'waterfront', 2, 'パーム・ジュメイラ海岸線', '人工島の黄金オーシャンライン', 2, 'day', 3100, [
    [25.1124, 55.1390], [25.1180, 55.1422], [25.1172, 55.1490],
    [25.1108, 55.1498], [25.1072, 55.1442], [25.1086, 55.1380],
  ]),
  c('dubai', 'technical', 3, 'ドバイマリーナ', '運河と高層群のネオンテクニカル', 3, 'night', 2500, [
    [25.0805, 55.1403], [25.0846, 55.1428], [25.0830, 55.1482],
    [25.0778, 55.1476], [25.0758, 55.1426], [25.0774, 55.1390],
  ]),

  // ── 7. パリ (PARIS) ──
  c('paris', 'avenue', 1, '凱旋門〜シャンゼリゼ通り', '王道の直線加速と石畳ロータリー', 1, 'day', 2650, [
    [48.8738, 2.2950], [48.8712, 2.3032], [48.8672, 2.3088],
    [48.8648, 2.3046], [48.8674, 2.2974], [48.8710, 2.2918],
  ]),
  c('paris', 'waterfront', 2, 'エッフェル塔〜セーヌ川沿い', '黄金色の塔を背に駆け抜ける河畔', 2, 'sunset', 2750, [
    [48.8584, 2.2945], [48.8618, 2.2998], [48.8594, 2.3064],
    [48.8542, 2.3042], [48.8528, 2.2972], [48.8554, 2.2924],
  ]),
  c('paris', 'technical', 3, 'ルーヴル美術館周辺', '宮殿回廊のテクニカルコーナー', 3, 'night', 2350, [
    [48.8606, 2.3376], [48.8634, 2.3418], [48.8612, 2.3468],
    [48.8576, 2.3448], [48.8572, 2.3388], [48.8588, 2.3348],
  ]),

  // ── 8. ロンドン (LONDON) ──
  c('london', 'avenue', 1, 'ビッグベン〜ウェストミンスター', '時計塔を望む伝統の王道GP', 1, 'day', 2550, [
    [51.5007, -0.1246], [51.5042, -0.1232], [51.5046, -0.1168],
    [51.5004, -0.1154], [51.4978, -0.1194], [51.4982, -0.1258],
  ]),
  c('london', 'waterfront', 2, 'バッキンガム宮殿〜ザ・マル', '赤レンガと並木道の高速パレード', 2, 'sunset', 2700, [
    [51.5014, -0.1419], [51.5050, -0.1368], [51.5056, -0.1298],
    [51.5018, -0.1290], [51.4988, -0.1346], [51.4992, -0.1408],
  ]),
  c('london', 'technical', 3, 'タワーブリッジ周辺', '夜霧の跳ね橋・連続ヘアピン', 3, 'night', 2400, [
    [51.5055, -0.0754], [51.5092, -0.0736], [51.5090, -0.0672],
    [51.5046, -0.0668], [51.5022, -0.0718], [51.5032, -0.0774],
  ]),

  // ── 9. ローマ (ROME) ──
  c('rome', 'avenue', 1, 'コロッセオ外周サーキット', '円形闘技場を巡る古代王道レース', 1, 'day', 2450, [
    [41.8902, 12.4922], [41.8932, 12.4956], [41.8914, 12.5012],
    [41.8872, 12.4998], [41.8866, 12.4938], [41.8884, 12.4896],
  ]),
  c('rome', 'waterfront', 2, 'テヴェレ川〜サンタンジェロ城', '石橋と夕焼けの川岸高速ライン', 2, 'sunset', 2650, [
    [41.9031, 12.4663], [41.9062, 12.4708], [41.9036, 12.4760],
    [41.8992, 12.4738], [41.8986, 12.4678], [41.9006, 12.4642],
  ]),
  c('rome', 'technical', 3, 'スペイン広場〜中心街', 'テラコッタ路地の技巧バトル', 3, 'night', 2250, [
    [41.9058, 12.4823], [41.9086, 12.4856], [41.9068, 12.4902],
    [41.9028, 12.4892], [41.9020, 12.4842], [41.9038, 12.4804],
  ]),

  // ── 10. バルセロナ (BARCELONA) ──
  c('barcelona', 'avenue', 1, 'サグラダ・ファミリア周辺', 'アート建築を囲むグリッド王道', 1, 'day', 2500, [
    [41.4036, 2.1744], [41.4070, 2.1778], [41.4052, 2.1836],
    [41.4008, 2.1820], [41.3998, 2.1762], [41.4016, 2.1720],
  ]),
  c('barcelona', 'waterfront', 2, 'バルセロネータ海岸通り', '地中海ビーチ・豪快ロングターン', 2, 'sunset', 2800, [
    [41.3784, 2.1925], [41.3822, 2.1964], [41.3806, 2.2022],
    [41.3754, 2.2008], [41.3738, 2.1948], [41.3758, 2.1904],
  ]),
  c('barcelona', 'technical', 3, 'カタルーニャ広場〜グラシア', '夜間ライトアップの市街シケイン', 3, 'night', 2350, [
    [41.3870, 2.1700], [41.3908, 2.1722], [41.3900, 2.1774],
    [41.3854, 2.1772], [41.3838, 2.1726], [41.3848, 2.1684],
  ]),

  // ── 11. ベルリン (BERLIN) ──
  c('berlin', 'avenue', 1, 'ブランデンブルク門〜大通り', '重厚な門を突き抜ける直線勝負', 1, 'day', 2700, [
    [52.5163, 13.3777], [52.5194, 13.3828], [52.5168, 13.3894],
    [52.5122, 13.3872], [52.5116, 13.3802], [52.5140, 13.3750],
  ]),
  c('berlin', 'waterfront', 2, 'ティアガルテン公園外周', '緑の並木道を全開で駆け抜ける', 2, 'sunset', 2850, [
    [52.5145, 13.3501], [52.5180, 13.3558], [52.5152, 13.3626],
    [52.5106, 13.3604], [52.5100, 13.3532], [52.5122, 13.3478],
  ]),
  c('berlin', 'technical', 3, 'アレクサンダープラッツ', 'テレビ塔下のネオンテクニカル', 3, 'night', 2400, [
    [52.5219, 13.4132], [52.5250, 13.4176], [52.5224, 13.4232],
    [52.5184, 13.4216], [52.5178, 13.4158], [52.5198, 13.4114],
  ]),

  // ── 12. アムステルダム (AMSTERDAM) ──
  c('amsterdam', 'avenue', 1, '中央駅〜運河リング', '橋と水面の美しい王道サーキット', 1, 'day', 2500, [
    [52.3791, 4.9003], [52.3768, 4.9062], [52.3724, 4.9044],
    [52.3712, 4.8976], [52.3746, 4.8932], [52.3782, 4.8950],
  ]),
  c('amsterdam', 'waterfront', 2, 'ミュージアム広場周辺', '緑の芝生と美術館を抜ける快走', 2, 'sunset', 2550, [
    [52.3584, 4.8811], [52.3612, 4.8864], [52.3586, 4.8914],
    [52.3544, 4.8894], [52.3538, 4.8834], [52.3560, 4.8794],
  ]),
  c('amsterdam', 'technical', 3, 'アイ湾ウォーターフロント', '切妻屋根と港湾ナイトコーナー', 3, 'night', 2400, [
    [52.3822, 4.9048], [52.3854, 4.9098], [52.3832, 4.9154],
    [52.3788, 4.9140], [52.3782, 4.9078], [52.3802, 4.9032],
  ]),

  // ── 13. チューリッヒ (ZURICH) ──
  c('zurich', 'avenue', 1, 'チューリッヒ湖畔プロムナード', 'アルプスを望む爽快湖畔ルート', 1, 'day', 2700, [
    [47.3667, 8.5450], [47.3632, 8.5504], [47.3588, 8.5488],
    [47.3582, 8.5426], [47.3622, 8.5388], [47.3660, 8.5404],
  ]),
  c('zurich', 'waterfront', 2, 'バーンホフ通り', '時計台と洗練された大通り勝負', 2, 'sunset', 2500, [
    [47.3769, 8.5391], [47.3736, 8.5428], [47.3698, 8.5402],
    [47.3694, 8.5346], [47.3732, 8.5326], [47.3764, 8.5350],
  ]),
  c('zurich', 'technical', 3, '旧市街リマト川沿い', '石造旧市街のタイトS字バトル', 3, 'night', 2300, [
    [47.3712, 8.5432], [47.3742, 8.5468], [47.3720, 8.5514],
    [47.3680, 8.5500], [47.3672, 8.5450], [47.3690, 8.5416],
  ]),

  // ── 14. ニューヨーク (NEW YORK) ──
  c('newyork', 'avenue', 1, 'タイムズスクエア〜マンハッタン', '巨大ビジョンと摩天楼グリッド', 1, 'night', 2650, [
    [40.7580, -73.9855], [40.7618, -73.9836], [40.7606, -73.9776],
    [40.7556, -73.9788], [40.7534, -73.9838], [40.7554, -73.9876],
  ]),
  c('newyork', 'waterfront', 2, 'セントラルパーク外周', '緑と摩天楼コントラスト高速路', 2, 'day', 2900, [
    [40.7681, -73.9819], [40.7728, -73.9784], [40.7722, -73.9718],
    [40.7666, -73.9720], [40.7644, -73.9778], [40.7658, -73.9830],
  ]),
  c('newyork', 'technical', 3, 'ウォール街〜ブルックリン橋手前', '超狭峡谷・連続90度ターン', 3, 'sunset', 2350, [
    [40.7061, -74.0087], [40.7098, -74.0056], [40.7082, -73.9998],
    [40.7036, -74.0006], [40.7022, -74.0062], [40.7040, -74.0102],
  ]),

  // ── 15. サンフランシスコ (SAN FRANCISCO) ──
  c('sanfrancisco', 'avenue', 1, 'ゴールデンゲートブリッジ周辺', '名物の赤い吊り橋と大海原の絶景', 1, 'sunset', 2950, [
    [37.8079, -122.4750], [37.8132, -122.4728], [37.8126, -122.4658],
    [37.8068, -122.4648], [37.8038, -122.4706], [37.8050, -122.4762],
  ]),
  c('sanfrancisco', 'waterfront', 2, 'フィッシャーマンズワーフ海岸', 'ベイサイドの高速コーナー連続', 2, 'day', 2650, [
    [37.8080, -122.4177], [37.8098, -122.4114], [37.8062, -122.4068],
    [37.8026, -122.4106], [37.8032, -122.4168], [37.8058, -122.4198],
  ]),
  c('sanfrancisco', 'technical', 3, 'ロンバード風急坂市街', 'ジェットコースター急坂ヘアピン', 3, 'night', 2250, [
    [37.8021, -122.4187], [37.8042, -122.4142], [37.8012, -122.4098],
    [37.7976, -122.4118], [37.7974, -122.4172], [37.7998, -122.4202],
  ]),

  // ── 16. マイアミ (MIAMI) ──
  c('miami', 'avenue', 1, 'オーシャン・ドライブ海岸線', 'アールデコ＆ヤシ並木の王道路', 1, 'sunset', 2700, [
    [25.7826, -80.1304], [25.7878, -80.1292], [25.7874, -80.1348],
    [25.7816, -80.1364], [25.7782, -80.1332], [25.7796, -80.1288],
  ]),
  c('miami', 'waterfront', 2, 'マイアミビーチ〜コーズウェイ', '海上ストレート全開ブースト', 2, 'day', 3000, [
    [25.7781, -80.1460], [25.7824, -80.1408], [25.7798, -80.1344],
    [25.7742, -80.1364], [25.7728, -80.1426], [25.7750, -80.1476],
  ]),
  c('miami', 'technical', 3, 'ダウンタウン・ブリックル', 'パステルネオンのナイトビル街', 3, 'night', 2400, [
    [25.7664, -80.1918], [25.7704, -80.1894], [25.7690, -80.1844],
    [25.7640, -80.1856], [25.7628, -80.1904], [25.7644, -80.1938],
  ]),

  // ── 17. バンクーバー (VANCOUVER) ──
  c('vancouver', 'avenue', 1, 'スタンレーパーク海沿い一周', '針葉樹と湾岸の王道シーウォール', 1, 'day', 2900, [
    [49.3017, -123.1417], [49.3062, -123.1368], [49.3046, -123.1294],
    [49.2994, -123.1298], [49.2974, -123.1364], [49.2992, -123.1430],
  ]),
  c('vancouver', 'waterfront', 2, 'ダウンタウン・ロブソン通り', 'ガラス高層群を抜ける夕陽の道', 2, 'sunset', 2500, [
    [49.2827, -123.1207], [49.2862, -123.1162], [49.2844, -123.1104],
    [49.2800, -123.1118], [49.2792, -123.1176], [49.2810, -123.1224],
  ]),
  c('vancouver', 'technical', 3, 'フォールスクリーク湾岸', '港湾イルミネーション連続S字', 3, 'night', 2450, [
    [49.2734, -123.1038], [49.2768, -123.0996], [49.2752, -123.0940],
    [49.2708, -123.0952], [49.2698, -123.1010], [49.2714, -123.1052],
  ]),

  // ── 18. リオデジャネイロ (RIO DE JANEIRO) ──
  c('rio', 'avenue', 1, 'コパカバーナ海岸大通り', '白砂と熱帯ヤシの超爽快コース', 1, 'day', 2850, [
    [-22.9711, -43.1825], [-22.9668, -43.1782], [-22.9690, -43.1726],
    [-22.9744, -43.1742], [-22.9756, -43.1802], [-22.9736, -43.1844],
  ]),
  c('rio', 'waterfront', 2, 'イパネマビーチ', '黄金色の海を望む豪快ターン路', 2, 'sunset', 2750, [
    [-22.9868, -43.2044], [-22.9828, -43.2008], [-22.9844, -43.1948],
    [-22.9896, -43.1960], [-22.9908, -43.2016], [-22.9888, -43.2062],
  ]),
  c('rio', 'technical', 3, 'マラカナン周辺シティ', '情熱のナイトシティ・タイト勝負', 3, 'night', 2450, [
    [-22.9121, -43.2302], [-22.9084, -43.2266], [-22.9102, -43.2212],
    [-22.9150, -43.2224], [-22.9162, -43.2280], [-22.9144, -43.2318],
  ]),

  // ── 19. シドニー (SYDNEY) ──
  c('sydney', 'avenue', 1, 'オペラハウス〜ハーバーブリッジ', '白帆と巨大鉄橋の港湾グランプリ', 1, 'day', 2750, [
    [-33.8568, 151.2153], [-33.8532, 151.2116], [-33.8550, 151.2054],
    [-33.8604, 151.2064], [-33.8618, 151.2122], [-33.8598, 151.2168],
  ]),
  c('sydney', 'waterfront', 2, 'ボンダイビーチ沿岸', '豪州サーフコーストの高速波路', 2, 'sunset', 2700, [
    [-33.8915, 151.2767], [-33.8878, 151.2798], [-33.8866, 151.2738],
    [-33.8902, 151.2698], [-33.8944, 151.2712], [-33.8946, 151.2756],
  ]),
  c('sydney', 'technical', 3, 'ダーリングハーバー', '港のネオン水鏡・連続ドリフト', 3, 'night', 2400, [
    [-33.8736, 151.1994], [-33.8700, 151.2028], [-33.8688, 151.1972],
    [-33.8722, 151.1932], [-33.8764, 151.1948], [-33.8764, 151.1986],
  ]),

  // ── 20. カイロ (CAIRO) ──
  c('cairo', 'avenue', 1, 'ギザのピラミッド外周ルート', '古代遺跡の砂漠大通り＆ジャンプ', 1, 'day', 2900, [
    [29.9792, 31.1342], [29.9838, 31.1388], [29.9820, 31.1456],
    [29.9758, 31.1448], [29.9742, 31.1382], [29.9766, 31.1328],
  ]),
  c('cairo', 'waterfront', 2, 'ナイル川リバーサイド', '夕陽の母なる大河・超高速直線', 2, 'sunset', 2800, [
    [30.0444, 31.2357], [30.0492, 31.2342], [30.0498, 31.2278],
    [30.0446, 31.2266], [30.0414, 31.2308], [30.0418, 31.2364],
  ]),
  c('cairo', 'technical', 3, 'タハリール広場周辺', '砂岩の夜街・ロータリー攻防戦', 3, 'night', 2400, [
    [30.0444, 31.2357], [30.0478, 31.2398], [30.0454, 31.2448],
    [30.0406, 31.2432], [30.0398, 31.2374], [30.0420, 31.2338],
  ]),
];

export function getCity(id: CityId): CityMeta {
  return CITIES.find((x) => x.id === id) ?? CITIES[0];
}

export function getCourse(id: CourseId): CourseDef {
  return COURSES.find((x) => x.id === id) ?? COURSES[0];
}

export function getCoursesByCity(cityId: CityId): CourseDef[] {
  return COURSES.filter((x) => x.cityId === cityId).sort((a, b) => a.slotNumber - b.slotNumber);
}

export function getCitiesByRegion(region: WorldRegion): CityMeta[] {
  if (region === 'all') return CITIES;
  return CITIES.filter((c) => c.region === region);
}
