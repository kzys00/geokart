import { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, SlidersHorizontal, Sun, Sunset, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { drawCourseLandmarkPreview } from '../game/courseLandmarkPreview';
import { drawCityCupEmblem } from '../game/emblemCanvas';
import { getCitiesByRegion, getCity, getCourse, getCoursesByCity, REGION_TABS } from '../game/worlds';
import type {
  CityMeta,
  CourseDef,
  CourseId,
  CpuDifficulty,
  RoomSettings,
  TimeOfDay,
  WorldRegion,
} from '../game/types';

interface WorldMapSelectProps {
  isHost: boolean;
  roomSettings: RoomSettings;
  onSelectCourse: (courseId: CourseId) => void;
  onUpdateSettings: (next: RoomSettings) => void;
}

const NODE_COORDS: Array<{ x: number; y: number }> = [
  { x: 0.24, y: 0.67 },
  { x: 0.51, y: 0.52 },
  { x: 0.77, y: 0.63 },
];

/** Renders a single round checkered-ring + laurel GEO KART cup emblem */
function EmblemButton({
  city,
  selected,
  onClick,
}: {
  city: CityMeta;
  selected: boolean;
  onClick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawCityCupEmblem(ref.current, city, selected);
  }, [city, selected]);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${city.nameJa} (${city.nameEn})`}
      className={`relative shrink-0 flex flex-col items-center transition-transform duration-200 cursor-pointer focus:outline-none ${
        selected ? 'scale-110 z-20 -translate-y-2' : 'opacity-90 hover:opacity-100 hover:scale-105'
      }`}
    >
      <canvas
        ref={ref}
        width={128}
        height={128}
        className={`w-16 h-16 md:w-20 md:h-20 rounded-full transition-shadow ${
          selected ? 'drop-shadow-[0_0_16px_rgba(253,224,71,0.95)]' : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]'
        }`}
      />
      <span
        className="mt-1 flex w-8 h-1 rounded-full overflow-hidden shadow-sm border border-black/25"
        aria-hidden="true"
      >
        <span className="flex-1" style={{ backgroundColor: city.flagColors[0] }} />
        <span className="flex-1" style={{ backgroundColor: city.flagColors[1] }} />
        <span className="flex-1" style={{ backgroundColor: city.flagColors[2] }} />
      </span>
      <span
        className={`mt-1 text-[11px] font-black leading-none whitespace-nowrap px-1.5 py-0.5 rounded ${
          selected ? 'bg-slate-950 text-amber-300' : 'text-slate-950'
        }`}
      >
        {city.nameJa}
      </span>
      <span
        className={`mt-1 w-0 h-0 border-l-[6px] border-r-[6px] border-b-[7px] border-l-transparent border-r-transparent transition-opacity ${
          selected ? 'border-b-slate-950 opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      />
    </button>
  );
}

/** Bespoke illustrated landmark preview unique to each of the 60 courses */
function CoursePreviewCanvas({
  city,
  course,
  timeOfDay,
  selected,
}: {
  city: CityMeta;
  course: CourseDef;
  timeOfDay: TimeOfDay;
  selected: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;
    let frame = 0;
    const outW = 660;
    const outH = 336;
    const draw = () => {
      const t = frame * 0.035;
      drawCourseLandmarkPreview(canvas, city, course, timeOfDay, t);
      frame++;
      if (selected) {
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [city, course, timeOfDay, selected]);

  return <canvas ref={ref} width={660} height={336} className="w-full h-full block object-cover" />;
}

/** Interactive 2.5D Diorama World/City Map Background Canvas */
function DioramaMapCanvas({
  city,
  courses,
  selectedCourse,
}: {
  city: CityMeta;
  courses: CourseDef[];
  selectedCourse: CourseDef;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const w = 1280;
    const h = 620;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDesert = selectedCourse.treeStyle === 'desert';
    const isAlpine =
      selectedCourse.treeStyle === 'conifer' ||
      selectedCourse.id === 'ch_zurich' ||
      selectedCourse.id === 'ca_vancouver';
    const theme = selectedCourse.theme;
    const selectedCourseId = selectedCourse.id;
    let raf = 0;
    let tick = 0;

    const draw = () => {
      tick++;

      // Theme-driven Ocean / Coastal Backdrop
      const seaGrad = ctx.createLinearGradient(0, 0, 0, h);
      seaGrad.addColorStop(0, theme.waterColor || '#0ea5e9');
      seaGrad.addColorStop(0.55, '#0284c7');
      seaGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle ocean wave highlights
      ctx.strokeStyle = 'rgba(224,242,254,0.22)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 18; i++) {
        const wx = ((i * 173 + tick * 0.4) % (w + 160)) - 80;
        const wy = 40 + (i * 97) % (h - 80);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 24, wy - 7, wx + 48, wy);
        ctx.stroke();
      }

      // Main Stylized Diorama Island Continent with Thick Relief Drop Shadow!
      const drawContinentPath = (ox: number, oy: number) => {
        ctx.beginPath();
        ctx.moveTo(115 + ox, 315 + oy);
        ctx.bezierCurveTo(130 + ox, 130 + oy, 420 + ox, 95 + oy, 640 + ox, 145 + oy);
        ctx.bezierCurveTo(880 + ox, 92 + oy, 1140 + ox, 145 + oy, 1175 + ox, 325 + oy);
        ctx.bezierCurveTo(1195 + ox, 475 + oy, 980 + ox, 540 + oy, 650 + ox, 505 + oy);
        ctx.bezierCurveTo(320 + ox, 545 + oy, 95 + ox, 460 + oy, 115 + ox, 315 + oy);
        ctx.closePath();
      };

      // Sandy / Coastal Cliff Shadow
      drawContinentPath(0, 22);
      ctx.fillStyle = '#0c4a6e';
      ctx.fill();

      drawContinentPath(0, 10);
      ctx.fillStyle = '#fde68a';
      ctx.fill();

      // Main Lush Terrain Surface tinted by selected city theme
      drawContinentPath(0, 0);
      const landGrad = ctx.createLinearGradient(0, 110, 0, 520);
      if (isDesert) {
        landGrad.addColorStop(0, '#fde68a');
        landGrad.addColorStop(0.55, theme.groundColor || '#f59e0b');
        landGrad.addColorStop(1, '#b45309');
      } else if (isAlpine) {
        landGrad.addColorStop(0, '#f1f5f9');
        landGrad.addColorStop(0.45, theme.parkColor || '#86efac');
        landGrad.addColorStop(1, '#15803d');
      } else {
        landGrad.addColorStop(0, theme.parkColor || '#a3e635');
        landGrad.addColorStop(0.55, theme.groundColor || '#4ade80');
        landGrad.addColorStop(1, '#166534');
      }
      ctx.fillStyle = landGrad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.stroke();

      // Clipped Biomes inside Continent (city district plaza, hills, parks, dunes)
      ctx.save();
      drawContinentPath(0, 0);
      ctx.clip();

      // Pastel Urban District Patch near center
      ctx.fillStyle = isDesert ? 'rgba(254,243,199,0.55)' : 'rgba(226,232,240,0.65)';
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.48, 250, 110, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Mini stylized street grid blocks
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 2.5;
      for (let gx = 320; gx < 920; gx += 46) {
        ctx.beginPath();
        ctx.moveTo(gx, 190);
        ctx.lineTo(gx - 22, 410);
        ctx.stroke();
      }
      for (let gy = 215; gy < 400; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(280, gy);
        ctx.lineTo(950, gy);
        ctx.stroke();
      }

      // Stylized Hills / Peaks
      const hills = [
        [245, 225, 65],
        [330, 195, 50],
        [930, 215, 72],
        [1020, 255, 55],
        [430, 445, 60],
        [840, 455, 66],
      ];
      for (const [hx, hy, hr] of hills) {
        ctx.fillStyle = isDesert ? '#d97706' : isAlpine ? '#f8fafc' : '#15803d';
        ctx.beginPath();
        ctx.ellipse(hx, hy, hr, hr * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isDesert ? '#f59e0b' : isAlpine ? '#cbd5e1' : '#22c55e';
        ctx.beginPath();
        ctx.ellipse(hx - 10, hy - 8, hr * 0.72, hr * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Decorative trees / sakura clusters
      for (let i = 0; i < 24; i++) {
        const tx = 180 + ((i * 137 + city.id.charCodeAt(0) * 19) % 920);
        const ty = 175 + ((i * 83 + city.id.charCodeAt(1) * 11) % 300);
        ctx.fillStyle =
          selectedCourse.treeStyle === 'sakura'
            ? '#f472b6'
            : isDesert
              ? '#65a30d'
              : selectedCourse.treeStyle === 'palm'
                ? '#10b981'
                : theme.treeCanopyColors[0] || '#166534';
        ctx.beginPath();
        ctx.arc(tx, ty, 9 + (i % 4) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // White-bordered Black/White Checkered Dashed Route connecting the 3 Course Nodes!
      const pts = NODE_COORDS.map((nc) => ({ x: nc.x * w, y: nc.y * h }));
      const drawRoutePath = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.bezierCurveTo(
          pts[0].x + 115,
          pts[0].y - 110,
          pts[1].x - 105,
          pts[1].y - 25,
          pts[1].x,
          pts[1].y
        );
        ctx.bezierCurveTo(
          pts[1].x + 110,
          pts[1].y - 50,
          pts[2].x - 95,
          pts[2].y - 95,
          pts[2].x,
          pts[2].y
        );
      };

      // Thick outer shadow + crisp white border
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawRoutePath();
      ctx.strokeStyle = 'rgba(15,23,42,0.5)';
      ctx.lineWidth = 22;
      ctx.stroke();

      drawRoutePath();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 17;
      ctx.stroke();

      // Inner dark asphalt track base
      drawRoutePath();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 10;
      ctx.stroke();

      // Marching Checkered White Dash Pattern!
      drawRoutePath();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 9;
      ctx.setLineDash([14, 14]);
      ctx.lineDashOffset = -(tick * 0.45);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Node Base Pins on Map
      pts.forEach((p, idx) => {
        const cr = courses[idx];
        const isSel = cr?.id === selectedCourseId;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 12, isSel ? 30 : 22, isSel ? 12 : 9, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isSel ? '#facc15' : '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = isSel ? 5 : 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, isSel ? 28 : 20, isSel ? 13 : 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSel ? '#ef4444' : (cr?.theme.accentColor ?? theme.accentColor ?? city.accentColor);
        ctx.beginPath();
        ctx.ellipse(0, 0, isSel ? 16 : 11, isSel ? 7 : 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Soft Floating White Clouds
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 360 + tick * 0.25) % (w + 220)) - 110;
        const cy = 62 + (i % 2) * 34;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 48, 18, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 26, cy - 10, 32, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 24, cy - 6, 26, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [city, courses, selectedCourse]);

  return (
    <canvas
      ref={ref}
      width={1280}
      height={620}
      className="w-full h-full block select-none pointer-events-none"
    />
  );
}

export function WorldMapSelect({
  isHost,
  roomSettings,
  onSelectCourse,
  onUpdateSettings,
}: WorldMapSelectProps) {
  const [region, setRegion] = useState<WorldRegion>('all');
  const [rulesOpen, setRulesOpen] = useState(false);

  const selectedCourse = getCourse(roomSettings.courseId);
  const selectedCity = getCity(selectedCourse.cityId);
  const visibleCities = useMemo(() => getCitiesByRegion(region), [region]);
  const cityCourses = useMemo(() => getCoursesByCity(selectedCity.id), [selectedCity.id]);

  const handleSelectCity = (city: CityMeta) => {
    if (!isHost) return;
    soundEngine.playClick();
    const cs = getCoursesByCity(city.id);
    if (cs[0]) onSelectCourse(cs[0].id);
  };

  const timeIcon = (t: TimeOfDay) => {
    if (t === 'day') return <Sun className="w-4 h-4" />;
    if (t === 'sunset') return <Sunset className="w-4 h-4" />;
    return <Moon className="w-4 h-4" />;
  };

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden bg-sky-700">
      {/* FULL-BLEED INTERACTIVE DIORAMA WORLD MAP */}
      <div className="relative flex-1 overflow-hidden">
        <DioramaMapCanvas
          city={selectedCity}
          courses={cityCourses}
          selectedCourse={selectedCourse}
        />

        {/* Subtle Top-Edge Gradient Scrim for Crisp Header Contrast */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-28"
          style={{
            background: 'linear-gradient(180deg, rgba(15,23,42,0.52) 0%, rgba(15,23,42,0) 100%)',
          }}
        />

        {/* TOP-LEFT: Black Brush-Splash Ribbon Plate */}
        <div className="absolute top-4 left-5 z-20 flex flex-col items-start gap-1">
          <div
            className="relative px-6 py-2.5 bg-slate-950 text-amber-300 shadow-[0_8px_22px_rgba(0,0,0,0.55)]"
            style={{
              clipPath: 'polygon(1% 8%, 97% 0%, 100% 88%, 94% 96%, 4% 100%, 0% 80%)',
            }}
          >
            <div className="font-display font-black italic text-xl sm:text-2xl md:text-3xl tracking-wide leading-none drop-shadow">
              {selectedCity.nameEn} CUP · {selectedCourse.cityNameEn}
            </div>
            <div className="text-[11px] sm:text-xs font-bold text-white/90 tracking-wider mt-1">
              {selectedCity.flag} {selectedCity.nameJa} · {selectedCourse.cityNameJa} / {selectedCourse.courseNameJa}
            </div>
          </div>
        </div>

        {/* TOP-RIGHT: Real Race Mode Badge (SINGLE vs GP / 3 RACES) + Compact Rules Button */}
        <div className="absolute top-5 right-6 z-20 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRulesOpen((v) => !v)}
            className="h-11 px-4 rounded-xl bg-slate-950/85 backdrop-blur-md hover:bg-slate-800 border border-white/25 text-white text-xs font-black flex items-center gap-2 cursor-pointer shadow-lg"
          >
            <SlidersHorizontal className="w-4 h-4 text-sky-400" />
            ルール・時間帯
          </button>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => {
              soundEngine.playClick();
              onUpdateSettings({
                ...roomSettings,
                raceMode: roomSettings.raceMode === 'gp' ? 'single' : 'gp',
              });
            }}
            className={`chamfer-btn h-11 px-6 font-display font-black italic text-sm md:text-base tracking-wide shadow-[0_6px_16px_rgba(0,0,0,0.45)] cursor-pointer disabled:cursor-default whitespace-nowrap transition-colors ${
              roomSettings.raceMode === 'gp'
                ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
            }`}
          >
            {roomSettings.raceMode === 'gp' ? 'GP / 3 RACES' : 'SINGLE RACE'}
          </button>
        </div>

        {/* Floating Rules Popover */}
        {rulesOpen && (
          <div className="absolute top-16 right-5 z-30 w-72 max-h-[65dvh] overflow-y-auto gkw-scroll rounded-2xl bg-slate-950/95 border-2 border-amber-300/70 p-4 shadow-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-amber-300">レース設定</span>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                aria-label="閉じる"
                className="w-7 h-7 rounded-md bg-slate-800 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-400 mb-1.5">時間帯</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['day', 'sunset', 'night'] as TimeOfDay[]).map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ ...roomSettings, timeOfDay: tod })}
                    className={`py-1.5 rounded-lg text-[11px] font-bold flex flex-col items-center gap-0.5 cursor-pointer ${
                      roomSettings.timeOfDay === tod
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 border border-white/10'
                    }`}
                  >
                    {timeIcon(tod)}
                    <span>{tod === 'day' ? 'デイ' : tod === 'sunset' ? 'サンセット' : 'ナイト'}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">ラップ数</span>
              <select
                disabled={!isHost}
                value={roomSettings.laps}
                onChange={(e) => onUpdateSettings({ ...roomSettings, laps: Number(e.target.value) })}
                className="bg-slate-900 border border-white/20 rounded-md px-2.5 py-1 text-white"
              >
                {[1, 2, 3, 4, 5].map((l) => (
                  <option key={l} value={l}>
                    {l} 周
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">CPU台数</span>
              <select
                disabled={!isHost}
                value={roomSettings.cpuCount}
                onChange={(e) => onUpdateSettings({ ...roomSettings, cpuCount: Number(e.target.value) })}
                className="bg-slate-900 border border-white/20 rounded-md px-2.5 py-1 text-white"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n} 台
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">CPU強さ</span>
              <select
                disabled={!isHost}
                value={roomSettings.cpuDifficulty}
                onChange={(e) =>
                  onUpdateSettings({ ...roomSettings, cpuDifficulty: e.target.value as CpuDifficulty })
                }
                className="bg-slate-900 border border-white/20 rounded-md px-2.5 py-1 text-white"
              >
                <option value="easy">やさしい</option>
                <option value="normal">ふつう</option>
                <option value="hard">つよい</option>
              </select>
            </label>

            <button
              type="button"
              disabled={!isHost}
              onClick={() => onUpdateSettings({ ...roomSettings, itemsEnabled: !roomSettings.itemsEnabled })}
              className="flex items-center justify-between text-xs font-bold px-3 py-2 rounded-lg bg-slate-900 border border-white/15 cursor-pointer"
            >
              <span className="text-slate-300">アイテム戦</span>
              <span className={roomSettings.itemsEnabled ? 'text-emerald-400' : 'text-rose-400'}>
                {roomSettings.itemsEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        )}

        {/* 3 INTERACTIVE MODERN GLASSMORPHISM COURSE PREVIEW BUBBLES */}
        {cityCourses.map((cr, idx) => {
          const nc = NODE_COORDS[idx] ?? NODE_COORDS[0];
          const isSel = cr.id === roomSettings.courseId;
          return (
            <button
              key={cr.id}
              type="button"
              disabled={!isHost}
              onClick={() => onSelectCourse(cr.id)}
              style={{ left: `${nc.x * 100}%`, top: `${nc.y * 100}%` }}
              className={`group absolute -translate-x-1/2 -translate-y-[104%] flex flex-col items-center transition-all duration-300 ease-out cursor-pointer disabled:cursor-default focus:outline-none ${
                isSel
                  ? 'scale-105 z-20'
                  : 'scale-95 hover:scale-[1.03] hover:-translate-y-[109%] z-10'
              }`}
            >
              <div className={`flex flex-col items-center ${isSel ? 'gkw-bubble-float' : ''}`}>
              <div
                className={`w-40 sm:w-48 md:w-56 rounded-2xl overflow-hidden backdrop-blur-md transition-all duration-300 ${
                  isSel
                    ? 'bg-slate-900/80 border-[1.5px] border-amber-300/95 shadow-[0_0_0_1px_rgba(253,224,71,0.4),0_0_32px_rgba(251,191,36,0.48),0_18px_36px_rgba(2,6,23,0.62)]'
                    : 'bg-slate-900/68 border border-white/45 group-hover:border-sky-300/85 shadow-[0_12px_28px_rgba(2,6,23,0.46),inset_0_1px_0_rgba(255,255,255,0.35)]'
                }`}
              >
                <div className="h-20 sm:h-24 md:h-[116px] relative overflow-hidden">
                  <CoursePreviewCanvas
                    city={selectedCity}
                    course={cr}
                    timeOfDay={roomSettings.timeOfDay}
                    selected={isSel}
                  />
                  {/* Subtle top glass sheen */}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(155deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 36%, rgba(15,23,42,0) 60%, rgba(2,6,23,0.34) 100%)',
                    }}
                  />
                  <span
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-md backdrop-blur-md text-[10px] font-black tracking-wide border ${
                      isSel
                        ? 'bg-amber-300/90 text-slate-950 border-white/60 shadow'
                        : 'bg-slate-950/65 text-sky-200 border-white/25'
                    }`}
                  >
                    {cr.cityNameJa}
                  </span>
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md backdrop-blur-md bg-slate-950/65 border border-white/20 text-yellow-300 text-[10px] font-bold">
                    {'★'.repeat(cr.difficultyStars)}
                  </span>
                </div>
                <div
                  className={`px-3.5 py-2.5 text-left border-t backdrop-blur-md transition-colors ${
                    isSel
                      ? 'bg-gradient-to-r from-amber-300/95 via-amber-200/95 to-yellow-200/95 text-slate-950 border-white/40'
                      : 'bg-slate-950/78 text-white border-white/15 group-hover:bg-slate-900/85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black truncate">{cr.courseNameJa}</div>
                    <div className="flex items-center gap-1 shrink-0" aria-label="コースカラーパレット">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/25"
                        style={{ backgroundColor: cr.theme.skyDay }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/25"
                        style={{ backgroundColor: cr.theme.accentColor }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/25"
                        style={{ backgroundColor: cr.theme.roofColor }}
                      />
                    </div>
                  </div>
                  <div
                    className={`text-[10px] truncate mt-1 flex items-center justify-between gap-1.5 ${
                      isSel ? 'text-slate-900/85 font-bold' : 'text-sky-100/85'
                    }`}
                  >
                    <span className="truncate">♪ {cr.bgmTheme.labelJa}</span>
                    <span className="opacity-75 shrink-0">{cr.cityNameEn}</span>
                  </div>
                </div>
              </div>
              {/* Frosted Speech Bubble Pointer Triangle */}
              <div
                className={`w-0 h-0 border-l-[10px] border-r-[10px] border-t-[11px] border-l-transparent border-r-transparent -mt-[1px] drop-shadow ${
                  isSel ? 'border-t-amber-300/95' : 'border-t-slate-950/72'
                }`}
                aria-hidden="true"
              />
              </div>
            </button>
          );
        })}

        {/* Compact Region Filter Bar right above the Fiery Emblem Dock */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-slate-950/85 px-2 py-1.5 rounded-full border border-white/20 shadow-xl max-w-[96vw] overflow-x-auto gkw-scroll">
          {REGION_TABS.map((rt) => {
            const active = region === rt.id;
            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => setRegion(rt.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {rt.labelJa}
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM FIERY ORANGE-TO-YELLOW CHECKERED LAUREL EMBLEM DOCK */}
      <div
        className="shrink-0 relative px-4 pt-3.5 pb-2 border-t-[3px] border-slate-950 shadow-[0_-8px_24px_rgba(0,0,0,0.4)]"
        style={{
          background: 'linear-gradient(180deg, #ff7a00 0%, #ff9f00 52%, #ffd000 100%)',
        }}
      >
        <div className="flex items-end gap-3.5 overflow-x-auto gkw-scroll px-2 pt-2 pb-1">
          {visibleCities.map((city) => (
            <EmblemButton
              key={city.id}
              city={city}
              selected={city.id === selectedCity.id}
              onClick={() => handleSelectCity(city)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
