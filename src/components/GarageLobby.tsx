import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Flag,
  Globe,
  Moon,
  Sun,
  Sunset,
  Wrench,
} from 'lucide-react';
import {
  CHASSIS_CATALOG,
  computeStatBars,
  GLIDER_CATALOG,
  TIRE_CATALOG,
} from '../game/catalog';
import { soundEngine } from '../game/audio';
import { getCitiesByRegion, getCity, getCourse, getCoursesByCity, REGION_TABS } from '../game/worlds';
import type {
  ChassisId,
  CourseId,
  CpuDifficulty,
  GliderId,
  KartStatBars,
  PlayerLobbyInfo,
  PlayMode,
  RoomSettings,
  TimeOfDay,
  TireId,
  WorldRegion,
} from '../game/types';
import { GarageViewport } from './GarageViewport';

interface GarageLobbyProps {
  playMode: PlayMode;
  roomId: string;
  localPlayerId: string;
  players: PlayerLobbyInfo[];
  roomSettings: RoomSettings;
  chassisId: ChassisId;
  tireId: TireId;
  gliderId: GliderId;
  isReady: boolean;
  onChangeParts: (c: ChassisId, t: TireId, g: GliderId) => void;
  onUpdateSettings: (next: RoomSettings) => void;
  onToggleReady: () => void;
  onStartRace: () => void;
  onBackTitle: () => void;
}

const STAT_ROWS: Array<{ key: keyof KartStatBars; labelJa: string }> = [
  { key: 'speed', labelJa: 'スピード' },
  { key: 'accel', labelJa: 'かそく' },
  { key: 'weight', labelJa: 'おもさ' },
  { key: 'handling', labelJa: 'まがりやすさ' },
  { key: 'grip', labelJa: 'すべりにくさ' },
];

export function GarageLobby({
  playMode,
  roomId,
  localPlayerId,
  players,
  roomSettings,
  chassisId,
  tireId,
  gliderId,
  isReady,
  onChangeParts,
  onUpdateSettings,
  onToggleReady,
  onStartRace,
  onBackTitle,
}: GarageLobbyProps) {
  const isHost = playMode === 'solo' || playMode === 'host';
  const [tab, setTab] = useState<'world' | 'garage'>(playMode === 'client' ? 'garage' : 'world');
  const [region, setRegion] = useState<WorldRegion>('all');
  const [copied, setCopied] = useState(false);

  // Track previous bars to display cyan gain / red loss deltas live!
  const [baseBars, setBaseBars] = useState<KartStatBars>(() =>
    computeStatBars(chassisId, tireId, gliderId)
  );
  const currentBars = useMemo(
    () => computeStatBars(chassisId, tireId, gliderId),
    [chassisId, tireId, gliderId]
  );

  const selectedCourse = getCourse(roomSettings.courseId);
  const selectedCity = getCity(selectedCourse.cityId);
  const localColor = players.find((p) => p.id === localPlayerId)?.color ?? '#ef4444';
  const visibleCities = useMemo(() => getCitiesByRegion(region), [region]);

  const selectParts = (nextC: ChassisId, nextT: TireId, nextG: GliderId) => {
    setBaseBars(currentBars);
    soundEngine.playPartSnap();
    onChangeParts(nextC, nextT, nextG);
  };

  const handleCopyCode = () => {
    if (!roomId) return;
    navigator.clipboard?.writeText(roomId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const selectCourse = (courseId: CourseId) => {
    if (!isHost) return;
    soundEngine.playClick();
    const c = getCourse(courseId);
    onUpdateSettings({
      ...roomSettings,
      courseId,
      timeOfDay: c.defaultTime,
    });
  };

  const timeIcon = (t: TimeOfDay) => {
    if (t === 'day') return <Sun className="w-4 h-4" />;
    if (t === 'sunset') return <Sunset className="w-4 h-4" />;
    return <Moon className="w-4 h-4" />;
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-50 overflow-hidden">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 px-5 py-3 bg-slate-900/95 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackTitle}
            className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            タイトル
          </button>
          <div className="font-display text-lg md:text-xl font-black tracking-wide text-white whitespace-nowrap">
            GEO KART <span className="text-sky-400">WORLD</span>
          </div>
        </div>

        {/* Center Segmented Tab */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('world')}
            className={`px-4 py-1.5 rounded-md text-xs md:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'world' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="w-4 h-4" />
            ワールド選択 (20都市)
          </button>
          <button
            type="button"
            onClick={() => setTab('garage')}
            className={`px-4 py-1.5 rounded-md text-xs md:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'garage' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Wrench className="w-4 h-4" />
            マシンカスタム
          </button>
        </div>

        {/* Right Room Code Chip (only in online mode) */}
        <div className="flex items-center gap-2">
          {roomId ? (
            <button
              type="button"
              onClick={handleCopyCode}
              className="h-9 px-3 rounded-lg bg-slate-950 border border-amber-400/50 text-amber-300 font-mono-num text-sm font-bold flex items-center gap-2 cursor-pointer"
              title="ルームコードをコピー"
            >
              <span>ROOM: {roomId}</span>
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          ) : (
            <span className="text-xs font-bold text-slate-400 whitespace-nowrap">ソロプレイ</span>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      {tab === 'garage' ? (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Pane: 3D Spotlight Turntable + 5-axis Stat Bars */}
          <div className="lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 bg-slate-950">
            <div className="relative flex-1 min-h-[240px]">
              <GarageViewport
                chassisId={chassisId}
                tireId={tireId}
                gliderId={gliderId}
                paintColor={localColor}
              />
              <div className="pointer-events-none absolute top-3 left-4 text-xs font-bold text-sky-300/80">
                ドラッグでマシン回転
              </div>
            </div>

            {/* 5-Axis Stat Bars with Cyan/Red Live Deltas */}
            <div className="p-4 bg-slate-900/95 border-t border-white/10 flex flex-col gap-2.5">
              {STAT_ROWS.map((row) => {
                const val = currentBars[row.key];
                const prev = baseBars[row.key];
                const diff = Math.round((val - prev) * 100) / 100;
                const valPct = (val / 5) * 100;
                const prevPct = (prev / 5) * 100;

                return (
                  <div key={row.key} className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-3 text-xs font-bold text-slate-200 whitespace-nowrap">
                      {row.labelJa}
                    </span>
                    <div className="col-span-7 relative h-3.5 rounded-full bg-slate-800 overflow-hidden">
                      {/* Base bar */}
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-400 transition-all duration-200"
                        style={{ width: `${Math.min(valPct, prevPct)}%` }}
                      />
                      {/* Gain segment (Cyan!) */}
                      {diff > 0 && (
                        <div
                          className="absolute inset-y-0 bg-cyan-400 transition-all duration-200"
                          style={{ left: `${prevPct}%`, width: `${valPct - prevPct}%` }}
                        />
                      )}
                      {/* Loss segment (Red!) */}
                      {diff < 0 && (
                        <div
                          className="absolute inset-y-0 bg-rose-500 transition-all duration-200"
                          style={{ left: `${valPct}%`, width: `${prevPct - valPct}%` }}
                        />
                      )}
                      {/* Equalizer segment ticks */}
                      <div className="absolute inset-0 flex">
                        {[1, 2, 3, 4].map((t) => (
                          <div key={t} className="flex-1 border-r border-slate-950/60" />
                        ))}
                        <div className="flex-1" />
                      </div>
                    </div>
                    <span
                      className={`col-span-2 text-right font-mono-num text-xs font-bold ${
                        diff > 0 ? 'text-cyan-400' : diff < 0 ? 'text-rose-400' : 'text-slate-300'
                      }`}
                    >
                      {val.toFixed(1)}
                      {diff > 0 ? ` +${diff.toFixed(1)}` : diff < 0 ? ` ${diff.toFixed(1)}` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Pane: 3-Row Selector (5 Chassis / 5 Tires / 4 Gliders) */}
          <div className="lg:col-span-7 p-5 overflow-y-auto gkw-scroll flex flex-col gap-5 bg-slate-900/40">
            {/* Row 1: Chassis (5) */}
            <section>
              <h2 className="text-sm font-black text-amber-300 mb-2.5 tracking-wide">
                フレーム（5種）
              </h2>
              <div className="flex xl:grid xl:grid-cols-5 gap-2.5 overflow-x-auto pb-2 gkw-scroll">
                {CHASSIS_CATALOG.map((c) => {
                  const active = c.id === chassisId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectParts(c.id, tireId, gliderId)}
                      className={`shrink-0 w-36 xl:w-auto p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-sky-500/25 border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                          : 'bg-slate-900 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-md border border-white/30 shrink-0"
                          style={{ background: c.primaryColor }}
                        />
                        <span className="text-[11px] font-black text-white leading-tight">{c.nameJa}</span>
                      </div>
                      <p className="text-[10px] text-slate-300 truncate">{c.subtitleJa}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Row 2: Tires (5) */}
            <section>
              <h2 className="text-sm font-black text-sky-300 mb-2.5 tracking-wide">
                タイヤ（5種）
              </h2>
              <div className="flex xl:grid xl:grid-cols-5 gap-2.5 overflow-x-auto pb-2 gkw-scroll">
                {TIRE_CATALOG.map((t) => {
                  const active = t.id === tireId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectParts(chassisId, t.id, gliderId)}
                      className={`shrink-0 w-36 xl:w-auto p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-sky-500/25 border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                          : 'bg-slate-900 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className="w-4 h-4 rounded-full border-2 shrink-0"
                          style={{ background: t.treadColor, borderColor: t.rimColor }}
                        />
                        <span className="text-xs font-black text-white truncate">{t.nameJa}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 truncate">{t.subtitleJa}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Row 3: Gliders (4) */}
            <section>
              <h2 className="text-sm font-black text-emerald-300 mb-2.5 tracking-wide">
                グライダー（4種）
              </h2>
              <div className="flex xl:grid xl:grid-cols-4 gap-2.5 overflow-x-auto pb-2 gkw-scroll">
                {GLIDER_CATALOG.map((g) => {
                  const active = g.id === gliderId;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectParts(chassisId, tireId, g.id)}
                      className={`shrink-0 w-40 xl:w-auto p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-sky-500/25 border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                          : 'bg-slate-900 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className="w-5 h-3.5 rounded-sm border shrink-0"
                          style={{ background: g.sailColor, borderColor: g.accentColor }}
                        />
                        <span className="text-xs font-black text-white truncate">{g.nameJa}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 truncate">{g.subtitleJa}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Connected Players Roster */}
            <section className="mt-auto pt-3 border-t border-white/10">
              <h3 className="text-xs font-bold text-slate-400 mb-2">
                参加レーサー ({players.length}人 + CPU {roomSettings.cpuCount}台)
              </h3>
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold"
                  >
                    <span className="w-3 h-3 rounded-full" style={{ background: p.color }} />
                    <span>{p.name}</span>
                    {p.isHost && <span className="text-amber-400">HOST</span>}
                    {p.ready && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* ── World Select (20 Cities × 3 Courses = 60 Courses!) ── */
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          <div className="flex-1 flex flex-col overflow-hidden p-4 md:p-5 gap-4">
            {/* Region Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
              {REGION_TABS.map((rt) => {
                const active = region === rt.id;
                return (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setRegion(rt.id)}
                    className={`px-4 py-2 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 border border-white/10 hover:border-white/30'
                    }`}
                  >
                    {rt.labelJa}
                  </button>
                );
              })}
            </div>

            {/* 20 Cities Grid */}
            <div className="flex-1 overflow-y-auto gkw-scroll grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pr-1">
              {visibleCities.map((city) => {
                const cityCourses = getCoursesByCity(city.id);
                const isCitySelected = selectedCity.id === city.id;
                return (
                  <div
                    key={city.id}
                    className={`rounded-xl p-3 border transition-colors ${
                      isCitySelected
                        ? 'bg-slate-900 border-amber-400/80'
                        : 'bg-slate-900/75 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xl" aria-hidden="true">{city.flag}</span>
                        <div>
                          <div className="text-sm font-black text-white leading-tight">{city.nameJa}</div>
                          <div className="text-[10px] font-bold text-slate-400 tracking-wider">{city.nameEn}</div>
                        </div>
                      </div>
                      <span
                        className="w-3 h-8 rounded-full shrink-0"
                        style={{ background: city.accentColor }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-300 mb-2.5 line-clamp-1">{city.descriptionJa}</p>
                    <div className="flex flex-col gap-1.5">
                      {cityCourses.map((cr) => {
                        const active = cr.id === roomSettings.courseId;
                        return (
                          <button
                            key={cr.id}
                            type="button"
                            disabled={!isHost}
                            onClick={() => selectCourse(cr.id)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between transition-colors cursor-pointer disabled:cursor-default ${
                              active
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-950/75 text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <span className="truncate">
                              {cr.slotNumber}. {cr.nameJa}
                            </span>
                            <span className="text-[10px] opacity-80 shrink-0 ml-1">
                              {'★'.repeat(cr.difficultyStars)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Rules & Selected Course Summary Sidebar */}
          <aside className="w-full lg:w-80 shrink-0 bg-slate-900/95 border-t lg:border-t-0 lg:border-l border-white/10 p-4 flex flex-col gap-4 overflow-y-auto">
            <div>
              <div className="text-xs font-bold text-sky-400 mb-1">選択中のコース</div>
              <div className="text-lg font-black text-white">
                {selectedCity.flag} {selectedCity.nameJa}
              </div>
              <div className="text-sm font-bold text-amber-300">{selectedCourse.nameJa}</div>
              <div className="text-xs text-slate-300 mt-1">{selectedCourse.subtitleJa}</div>
            </div>

            {/* Time of Day */}
            <div>
              <div className="text-xs font-bold text-slate-400 mb-1.5">時間帯</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['day', 'sunset', 'night'] as TimeOfDay[]).map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ ...roomSettings, timeOfDay: tod })}
                    className={`py-2 rounded-lg text-xs font-bold flex flex-col items-center gap-1 cursor-pointer ${
                      roomSettings.timeOfDay === tod
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-950 text-slate-300 border border-white/10'
                    }`}
                  >
                    {timeIcon(tod)}
                    <span>{tod === 'day' ? 'デイ' : tod === 'sunset' ? 'サンセット' : 'ナイト'}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Rules: Laps, CPU Count, Difficulty, Items */}
            <div className="flex flex-col gap-3">
              <label className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-300">ラップ数</span>
                <select
                  disabled={!isHost}
                  value={roomSettings.laps}
                  onChange={(e) => onUpdateSettings({ ...roomSettings, laps: Number(e.target.value) })}
                  className="bg-slate-950 border border-white/20 rounded-md px-2.5 py-1 text-white"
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
                  className="bg-slate-950 border border-white/20 rounded-md px-2.5 py-1 text-white"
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
                    onUpdateSettings({
                      ...roomSettings,
                      cpuDifficulty: e.target.value as CpuDifficulty,
                    })
                  }
                  className="bg-slate-950 border border-white/20 rounded-md px-2.5 py-1 text-white"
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
                className="flex items-center justify-between text-xs font-bold px-3 py-2 rounded-lg bg-slate-950 border border-white/15 cursor-pointer"
              >
                <span className="text-slate-300">アイテム戦</span>
                <span className={roomSettings.itemsEnabled ? 'text-emerald-400' : 'text-rose-400'}>
                  {roomSettings.itemsEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Giant Bottom Action Bar */}
      <footer className="px-5 py-3 bg-slate-900 border-t border-white/10 flex items-center justify-between gap-4 shrink-0">
        <div className="text-xs font-bold text-slate-300 truncate">
          {selectedCity.flag} {selectedCity.nameJa} · {selectedCourse.nameJa} · {roomSettings.laps}周 · CPU {roomSettings.cpuCount}台
        </div>
        {isHost ? (
          <button
            type="button"
            data-start="true"
            onClick={onStartRace}
            className="chamfer-btn h-12 px-8 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base flex items-center gap-2 cursor-pointer shrink-0 shadow-lg"
          >
            <Flag className="w-5 h-5" />
            準備OK？ レース開始！
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleReady}
            className={`chamfer-btn h-12 px-8 font-black text-base flex items-center gap-2 cursor-pointer shrink-0 ${
              isReady ? 'bg-emerald-400 text-slate-950' : 'bg-sky-500 text-slate-950'
            }`}
          >
            <Check className="w-5 h-5" />
            {isReady ? '準備完了！（ホスト待機中）' : '準備完了にする'}
          </button>
        )}
      </footer>
    </div>
  );
}
