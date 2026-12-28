import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Pause, Square, Video, Volume2, VolumeX, Wind } from 'lucide-react';
import type {
  BuiltTrackData,
  CameraMode,
  PlayerLobbyInfo,
  RaceHudState,
} from '../game/types';
import { ItemIcon } from './ItemIcons';

interface RaceHudProps {
  hud: RaceHudState;
  track: BuiltTrackData | null;
  racers: PlayerLobbyInfo[];
  muted: boolean;
  cameraMode: CameraMode;
  spectateTargetId: string;
  recordingSupported: boolean;
  isRecording: boolean;
  recordElapsedSec: number;
  recordError: string | null;
  onChangeCameraMode: (mode: CameraMode) => void;
  onChangeSpectateTarget: (id: string) => void;
  onToggleRecord: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onTouchInput: (key: 'left' | 'right' | 'forward' | 'drift' | 'item', pressed: boolean) => void;
}

function ordinalSuffix(rank: number): string {
  if (rank === 1) return 'st';
  if (rank === 2) return 'nd';
  if (rank === 3) return 'rd';
  return 'th';
}

function rankGradientColor(rank: number): string {
  if (rank === 1) return '#ffd43b';
  if (rank === 2) return '#cbd5e1';
  if (rank === 3) return '#fb923c';
  return '#f8fafc';
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const centi = Math.floor((totalSec * 100) % 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(centi).padStart(2, '0')}`;
}

function formatRecTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

const CAMERA_OPTIONS: Array<{ mode: CameraMode; label: string }> = [
  { mode: 'chase', label: '追従' },
  { mode: 'dynamic', label: 'TV' },
  { mode: 'overhead', label: '俯瞰' },
  { mode: 'front', label: '正面寄り' },
];

export function RaceHud({
  hud,
  track,
  racers,
  muted,
  cameraMode,
  spectateTargetId,
  recordingSupported,
  isRecording,
  recordElapsedSec,
  recordError,
  onChangeCameraMode,
  onChangeSpectateTarget,
  onToggleRecord,
  onToggleMute,
  onPause,
  onTouchInput,
}: RaceHudProps) {
  const [showCamPanel, setShowCamPanel] = useState(false);
  const [coinPopKey, setCoinPopKey] = useState(0);
  const [coinFloats, setCoinFloats] = useState<Array<{ id: number; label: string }>>([]);
  const prevCoinsRef = useRef(hud.coins);
  const [lockFlashKey, setLockFlashKey] = useState(0);
  const prevRouletteRef = useRef(hud.rouletteActive);

  useEffect(() => {
    if (hud.coins > prevCoinsRef.current) {
      const diff = hud.coins - prevCoinsRef.current;
      const fid = Date.now() + Math.random();
      setCoinPopKey((k) => k + 1);
      setCoinFloats((prev) => [...prev.slice(-2), { id: fid, label: `+${diff}` }]);
      window.setTimeout(() => {
        setCoinFloats((prev) => prev.filter((item) => item.id !== fid));
      }, 720);
    }
    prevCoinsRef.current = hud.coins;
  }, [hud.coins]);

  useEffect(() => {
    if (prevRouletteRef.current && !hud.rouletteActive && hud.itemSlot1) {
      setLockFlashKey((k) => k + 1);
    }
    prevRouletteRef.current = hud.rouletteActive;
  }, [hud.rouletteActive, hud.itemSlot1]);

  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [isCompactLandscape, setIsCompactLandscape] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth >= window.innerHeight &&
        (window.innerHeight < 520 || 'ontouchstart' in window || navigator.maxTouchPoints > 0)
      : false
  );

  useEffect(() => {
    const syncOrientation = () => {
      const w = window.visualViewport?.width ?? window.innerWidth;
      const h = window.visualViewport?.height ?? window.innerHeight;
      const portrait = h > w;
      const hasTouch =
        typeof navigator !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      setIsPortrait(portrait);
      setIsCompactLandscape(!portrait && (h < 520 || hasTouch));
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    window.visualViewport?.addEventListener('resize', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      window.visualViewport?.removeEventListener('resize', syncOrientation);
    };
  }, []);

  const isFinalLap = hud.lap >= hud.totalLaps && hud.totalLaps > 1;
  const remainingRacers = Math.max(0, hud.totalRacers - hud.finishedCount);
  const showDirectorControls = showCamPanel || isRecording || hud.waitingForFinishers;
  const lapBannerActive =
    (hud.lapBannerTimer ?? 0) > 0 && hud.countdown < 0 && !hud.localFinished && !!hud.lapBannerText;

  const minimapData = useMemo(() => {
    if (!track) return null;
    const { minX, maxX, minZ, maxZ } = track.bounds;
    const pad = 16;
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxZ - minZ);
    const size = isPortrait ? 88 : 144;
    const scale = (size - pad * 2) / Math.max(w, h);
    const offX = (size - w * scale) * 0.5;
    const offY = (size - h * scale) * 0.5;

    const toSvg = (x: number, z: number) => ({
      sx: offX + (x - minX) * scale,
      sy: offY + (z - minZ) * scale,
    });

    const pts = track.points
      .filter((_, i) => i % 2 === 0)
      .map((p) => {
        const { sx, sy } = toSvg(p.x, p.z);
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');

    return { size, pts, toSvg };
  }, [track, isPortrait]);

  const activeItem = hud.rouletteActive ? hud.rouletteDisplay : hud.itemSlot1;
  const goldenTimeLeft = hud.goldenMushroomTimer ?? 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Boost / Star / Slipstream Speed Lines Vignette */}
      {(hud.boostActive || hud.starActive || hud.slipstreamActive) && (
        <svg
          className="absolute inset-0 w-full h-full speed-lines-active"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Array.from({ length: 24 }).map((_, i) => {
            const ang = (i / 24) * Math.PI * 2;
            const x1 = 50 + Math.cos(ang) * 36;
            const y1 = 50 + Math.sin(ang) * 36;
            const x2 = 50 + Math.cos(ang) * 74;
            const y2 = 50 + Math.sin(ang) * 74;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={
                  hud.starActive
                    ? i % 2 === 0
                      ? '#fde047'
                      : '#38bdf8'
                    : hud.slipstreamActive && !hud.boostActive
                      ? '#bae6fd'
                      : '#e0f2fe'
                }
                strokeWidth={i % 3 === 0 ? '0.62' : '0.3'}
                strokeOpacity={hud.slipstreamActive && !hud.boostActive ? '0.45' : '0.65'}
              />
            );
          })}
        </svg>
      )}

      {/* Subtle opponent nameplates (kept behind HUD panels/minimap) */}
      <div className="absolute inset-0 -z-10 pointer-events-none">
        {hud.nameplates
          .filter((np) => np.visible && np.distance > 4 && np.distance < 72)
          .map((np) => (
            <div
              key={np.id}
              className="absolute -translate-x-1/2 -translate-y-full text-[11px] font-black hud-text-stroke-sm whitespace-nowrap"
              style={{ left: np.screenX, top: np.screenY, color: np.color }}
            >
              {np.rank}. {np.name}
            </div>
          ))}
      </div>

      {/* TOP-LEFT: Clean Double Item Slot */}
      <div
        className={`absolute flex items-start ${
          isPortrait ? 'top-3.5 left-3.5' : 'top-5 left-6'
        }`}
      >
        <div
          className={`rounded-full flex items-center justify-center relative z-10 -mr-3 mt-1 ${
            isPortrait ? 'w-10 h-10' : 'w-12 h-12'
          }`}
          style={{
            background: 'radial-gradient(circle at 32% 28%, #475569 0%, #0f172a 74%)',
            border: '2.5px solid #475569',
            boxShadow: '0 6px 14px rgba(0,0,0,0.55)',
          }}
        >
          {hud.itemSlot2 && <ItemIcon item={hud.itemSlot2} size={isPortrait ? 26 : 32} />}
        </div>

        <div
          className={`rounded-full flex items-center justify-center relative overflow-hidden ${
            isPortrait ? 'w-18 h-18' : 'w-24 h-24'
          }`}
          style={{
            background:
              goldenTimeLeft > 0
                ? 'radial-gradient(circle at 32% 25%, rgba(245,158,11,0.92) 0%, rgba(120,53,15,0.88) 85%)'
                : 'radial-gradient(circle at 32% 25%, rgba(71,85,105,0.72) 0%, rgba(15,23,42,0.82) 78%)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: goldenTimeLeft > 0 ? '3.5px solid #fde047' : '1.5px solid rgba(255,255,255,0.24)',
            boxShadow:
              goldenTimeLeft > 0
                ? '0 0 28px rgba(250,204,21,0.8), 0 10px 24px rgba(0,0,0,0.45)'
                : hud.boostActive
                  ? '0 0 24px rgba(56,189,248,0.72), 0 10px 24px rgba(0,0,0,0.45)'
                  : '0 10px 24px rgba(2,6,23,0.48), inset 0 1px 0 rgba(255,255,255,0.18)',
          }}
        >
          {hud.rouletteActive && (
            <div className="absolute inset-0 pointer-events-none gkw-roulette-gloss" />
          )}
          {lockFlashKey > 0 && (
            <div
              key={lockFlashKey}
              className="absolute inset-0 rounded-full bg-white/80 pointer-events-none gkw-item-flash"
            />
          )}
          {activeItem && (
            <div className={`relative z-10 ${hud.rouletteActive ? 'roulette-spin' : ''}`}>
              <ItemIcon item={activeItem} size={isPortrait ? 46 : 62} />
            </div>
          )}
          {hud.itemSlot1 === 'triple_mushroom' && hud.itemCharges > 0 && !hud.rouletteActive && (
            <span className="absolute -bottom-0.5 -right-0.5 z-20 w-7 h-7 rounded-full bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center shadow-md">
              ×{hud.itemCharges}
            </span>
          )}
          {hud.itemSlot1 === 'golden_mushroom' && goldenTimeLeft > 0 && !hud.rouletteActive && (
            <span className="absolute -bottom-1 -right-1 z-20 px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 font-mono-num font-black text-xs shadow-md">
              {goldenTimeLeft.toFixed(1)}s
            </span>
          )}
        </div>
      </div>

      {/* TOP-RIGHT: Race Timer + Record / Camera / Mute / Pause */}
      <div
        className={`absolute flex flex-col items-end gap-2 pointer-events-auto ${
          isPortrait ? 'top-3.5 right-3.5' : 'top-5 right-6'
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="text-right mr-0.5 pointer-events-none">
            <div
              className={`font-mono-num font-black text-white hud-text-stroke-sm leading-none ${
                isPortrait ? 'text-base' : 'text-xl'
              }`}
            >
              {formatTime(hud.elapsedMs)}
            </div>
            {!isPortrait && (
              <div className="text-[10px] font-bold text-sky-200 hud-text-stroke-sm mt-0.5 tracking-wide">
                {hud.dataSourceLabel}
              </div>
            )}
          </div>

          {recordingSupported && (
            <button
              type="button"
              onClick={onToggleRecord}
              aria-label={isRecording ? '録画を停止して保存' : 'レース動画を録画'}
              title={isRecording ? '録画停止・保存' : 'ハイライト録画（音声付き）'}
              className={`h-10 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer gkw-btn ${
                isRecording
                  ? 'bg-rose-500/95 hover:bg-rose-400 border border-rose-200/70 text-white shadow-[0_0_18px_rgba(244,63,94,0.6)]'
                  : 'gkw-glass-soft hover:bg-white/15 text-white'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span className="font-mono-num">{formatRecTime(recordElapsedSec)}</span>
                </>
              ) : (
                <>
                  <Video className="w-4 h-4 text-rose-300" />
                  {!isPortrait && <span>REC</span>}
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowCamPanel((v) => !v)}
            aria-label="カメラ・視点切替"
            title="視点・対象プレイヤー選択"
            className={`w-10 h-10 rounded-xl text-white flex items-center justify-center cursor-pointer gkw-btn ${
              showCamPanel
                ? 'bg-sky-400/95 border border-sky-200 text-slate-950 shadow-lg shadow-sky-400/25'
                : 'gkw-glass-soft hover:bg-white/15'
            }`}
          >
            <Camera className="w-4.5 h-4.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'ミュート解除' : 'ミュート'}
            className="w-10 h-10 rounded-xl gkw-glass-soft hover:bg-white/15 text-white flex items-center justify-center cursor-pointer gkw-btn"
          >
            {muted ? <VolumeX className="w-4.5 h-4.5" /> : <Volume2 className="w-4.5 h-4.5" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="ポーズ"
            className="w-10 h-10 rounded-xl gkw-glass-soft hover:bg-white/15 text-white flex items-center justify-center cursor-pointer gkw-btn"
          >
            <Pause className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Recording Error Inline Notice */}
        {recordError && (
          <div className="max-w-xs px-4 py-2.5 rounded-2xl bg-rose-950/90 backdrop-blur-md border border-rose-400/45 text-rose-100 text-xs font-bold shadow-xl">
            {recordError}
          </div>
        )}

        {/* Camera View & Target Racer Panel (Highlight Recording / Autopilot Spectating) */}
        {showDirectorControls && (
          <div className="w-60 sm:w-64 rounded-2xl gkw-glass p-4 flex flex-col gap-3 gkw-modal-pop">
            <div className="flex items-center justify-between text-[11px] font-black text-sky-200 tracking-wide">
              <span>視点・カメラ</span>
              {hud.autopilotActive && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-400/20 text-emerald-300 border border-emerald-300/35">
                  AI自動走行中
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CAMERA_OPTIONS.map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => onChangeCameraMode(opt.mode)}
                  className={`h-8 rounded-lg text-[11px] font-black transition-colors cursor-pointer ${
                    cameraMode === opt.mode
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-white/10 text-slate-200 hover:bg-white/18'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-300">フォーカス対象</span>
              <select
                value={spectateTargetId}
                onChange={(e) => onChangeSpectateTarget(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-slate-900 border border-white/20 text-white text-xs font-bold outline-none focus:border-sky-400"
              >
                {racers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {/* Minimap (repositioned cleanly on Portrait so zero overlap!) */}
      {minimapData && (
        <div
          className={`flex absolute items-center justify-center rounded-2xl p-1.5 gkw-glass-soft ${
            isPortrait
              ? 'right-3.5 top-20'
              : isCompactLandscape
                ? 'right-4 top-16 scale-[0.72] origin-top-right'
                : 'right-6 top-24'
          }`}
        >
          <svg
            width={minimapData.size}
            height={minimapData.size}
            viewBox={`0 0 ${minimapData.size} ${minimapData.size}`}
          >
            <polyline
              points={minimapData.pts}
              fill="none"
              stroke="rgba(15, 23, 42, 0.9)"
              strokeWidth={isPortrait ? '7' : '9'}
              strokeLinejoin="round"
            />
            <polyline
              points={minimapData.pts}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={isPortrait ? '2.8' : '3.5'}
              strokeLinejoin="round"
            />
            {hud.minimapKarts.map((mk) => {
              const { sx, sy } = minimapData.toSvg(mk.x, mk.z);
              return (
                <circle
                  key={mk.id}
                  cx={sx}
                  cy={sy}
                  r={mk.isLocal ? (isPortrait ? 4.8 : 6) : isPortrait ? 3.2 : 4}
                  fill={mk.isLocal ? '#fde047' : mk.color}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>
        </div>
      )}

      {/* CENTER BANNERS */}
      {hud.countdown >= 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className="font-display font-black italic text-8xl md:text-9xl rank-stroke"
            style={{ color: hud.countdown === 0 ? '#4ade80' : '#fde047' }}
          >
            {hud.countdown === 0 ? 'GO!' : hud.countdown}
          </div>
        </div>
      )}

      {hud.countdown <= 0 && hud.rocketState === 'boost' && (
        <div className="absolute top-24 sm:top-28 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-5 py-1.5 rounded-full bg-gradient-to-r from-sky-500/90 via-cyan-400/90 to-amber-400/90 text-slate-950 font-display font-black italic text-lg md:text-2xl tracking-wide shadow-[0_0_24px_rgba(56,189,248,0.85)] border border-white/70 whitespace-nowrap">
            ROCKET START!
          </div>
        </div>
      )}

      {hud.countdown <= 0 && hud.rocketState === 'stall' && (
        <div className="absolute top-24 sm:top-28 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-5 py-1.5 rounded-full bg-slate-900/90 text-amber-300 font-black text-base md:text-lg tracking-wider shadow-xl border border-amber-400/50 whitespace-nowrap">
            エンスト…
          </div>
        </div>
      )}

      {(lapBannerActive || (hud.finalLapBannerTimer > 0 && hud.countdown < 0 && !hud.localFinished)) && (
        <div
          key={`${hud.lap}_${isFinalLap ? 'f' : 'n'}`}
          className="absolute top-16 sm:top-20 left-1/2 pointer-events-none gkw-lap-slide z-30"
        >
          <div
            className={`px-7 py-2 rounded-2xl border backdrop-blur-md shadow-2xl font-display font-black italic tracking-wider whitespace-nowrap ${
              isFinalLap
                ? 'bg-rose-950/70 border-rose-300/60 text-rose-300 text-3xl md:text-5xl final-lap-pulse'
                : 'gkw-glass text-white text-2xl md:text-4xl'
            }`}
          >
            {isFinalLap ? 'FINAL LAP!' : hud.lapBannerText || `LAP ${hud.lap}`}
          </div>
        </div>
      )}

      {/* Post-Finish Subtle Bottom-Right Waiting Notice (directly above LAP/COINS panel) */}
      {hud.waitingForFinishers && (
        <div
          className={`absolute pointer-events-none z-30 ${
            isPortrait
              ? 'right-3.5 bottom-48 max-w-[16rem]'
              : isCompactLandscape
                ? 'right-4 bottom-24 max-w-[17rem]'
                : 'right-7 bottom-28 max-w-[20rem]'
          }`}
        >
          <div className="px-4 py-2.5 rounded-2xl bg-slate-950/88 backdrop-blur-md border border-emerald-300/45 shadow-xl flex flex-col gap-0.5 text-right">
            <div className="text-xs sm:text-sm font-black text-amber-300 leading-tight">
              FINISH! 他のレーサーを待機中...
            </div>
            <div className="text-[11px] font-bold text-slate-200 leading-tight">
              {hud.rank}{ordinalSuffix(hud.rank)} · 残り {remainingRacers}台
              {hud.postFinishRemainingSec !== undefined && (
                <span className="ml-1.5 font-mono-num text-sky-300">
                  ({Math.max(0, Math.ceil(hud.postFinishRemainingSec))}s)
                </span>
              )}
            </div>
            <div className="text-[10px] font-bold text-emerald-300">
              AI自動走行: {hud.autopilotLabel || '譲り巡航'}
            </div>
          </div>
        </div>
      )}

      {hud.slipstreamActive && !hud.localFinished && hud.countdown < 0 && (
        <div className="absolute top-24 sm:top-32 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-4 py-1.5 rounded-full bg-sky-400/90 text-slate-950 font-black text-xs sm:text-sm tracking-wider flex items-center gap-1.5 shadow-[0_0_20px_rgba(56,189,248,0.85)] whitespace-nowrap">
            <Wind className="w-4 h-4" />
            SLIPSTREAM!
          </div>
        </div>
      )}

      {hud.wrongWay && !hud.localFinished && (
        <div className="absolute top-36 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-5 py-2 rounded-lg bg-rose-600/95 text-white font-black text-lg sm:text-xl tracking-wider shadow-xl">
            逆走！ 方向転換
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT: Bold Italic Rank Badge */}
      <div
        className={`absolute flex items-end gap-2.5 ${
          isPortrait
            ? 'bottom-28 left-3.5'
            : isCompactLandscape
              ? 'bottom-[82px] left-4'
              : 'bottom-6 left-7'
        }`}
      >
        <div
          key={hud.rank}
          className="font-display font-black italic leading-none rank-pop flex items-baseline"
          style={{ color: rankGradientColor(hud.rank) }}
        >
          <span
            className={`${
              isPortrait || isCompactLandscape ? 'text-5xl' : 'text-7xl md:text-8xl'
            } rank-stroke`}
          >
            {hud.rank}
          </span>
          <span
            className={`${
              isPortrait || isCompactLandscape ? 'text-2xl' : 'text-3xl md:text-4xl'
            } hud-text-stroke ml-0.5`}
          >
            {ordinalSuffix(hud.rank)}
          </span>
        </div>

        {hud.driftTier > 0 && (
          <div
            className="mb-2 px-2.5 py-1 rounded-md text-[11px] font-black text-slate-950 uppercase"
            style={{
              background:
                hud.driftTier === 3
                  ? '#c084fc'
                  : hud.driftTier === 2
                    ? '#fb923c'
                    : '#38bdf8',
            }}
          >
            {hud.driftTier === 3 ? 'ULTRA!' : hud.driftTier === 2 ? 'SUPER' : 'MINI'}
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: Glass LAP / COINS Panel (zero speedometer!) */}
      <div
        className={`absolute rounded-2xl flex items-center gkw-glass ${
          isPortrait
            ? 'bottom-28 right-3.5 px-4 py-2.5 gap-4'
            : isCompactLandscape
              ? 'bottom-[82px] right-4 px-4 py-2 gap-4'
              : 'bottom-6 right-7 px-7 py-4 gap-7'
        }`}
      >
        <div className="text-center">
          <div
            className={`text-[10px] sm:text-[11px] font-black tracking-widest leading-none mb-1 ${
              isFinalLap ? 'text-rose-400 final-lap-pulse' : 'text-sky-200/85'
            }`}
          >
            {isFinalLap ? 'FINAL LAP!' : 'LAP'}
          </div>
          <div
            className={`font-display font-black leading-none font-mono-num ${
              isPortrait || isCompactLandscape ? 'text-2xl' : 'text-3xl md:text-4xl'
            } ${isFinalLap ? 'text-rose-400 final-lap-pulse' : 'text-white'}`}
          >
            {hud.lap}
            <span
              className={`${isPortrait || isCompactLandscape ? 'text-sm' : 'text-lg md:text-xl'} ${
                isFinalLap ? 'text-rose-300/80' : 'text-slate-400'
              }`}
            >
              /{hud.totalLaps}
            </span>
          </div>
        </div>

        <div className={`${isPortrait || isCompactLandscape ? 'h-8' : 'h-11'} w-px bg-white/18`} />

        <div className="text-center relative">
          {coinFloats.map((cf) => (
            <span
              key={cf.id}
              className="absolute -top-5 right-0 text-sm font-black text-amber-300 hud-text-stroke-sm pointer-events-none gkw-coin-float"
            >
              {cf.label}
            </span>
          ))}
          <div className="text-[10px] sm:text-[11px] font-black text-amber-300 tracking-widest leading-none mb-1">
            COINS
          </div>
          <div
            key={coinPopKey}
            className={`font-mono-num font-black leading-none text-amber-400 ${
              coinPopKey > 0 ? 'gkw-coin-pop' : ''
            } ${isPortrait || isCompactLandscape ? 'text-2xl' : 'text-3xl md:text-4xl'}`}
          >
            {String(hud.coins).padStart(2, '0')}
            <span className={`${isPortrait || isCompactLandscape ? 'text-sm' : 'text-lg md:text-xl'} text-amber-200/70`}>
              /10
            </span>
          </div>
        </div>
      </div>

      {/* Touch Controls for Mobile Portrait & Compact Landscape Screens */}
      <div
        className={`${
          isPortrait || isCompactLandscape ? 'flex' : 'sm:hidden flex'
        } fixed ${
          isCompactLandscape ? 'bottom-3 left-3.5 right-3.5' : 'bottom-4 left-3.5 right-3.5'
        } items-end justify-between pointer-events-none`}
      >
        <div className="flex gap-2.5 pointer-events-auto">
          <button
            type="button"
            aria-label="左に曲がる"
            onPointerDown={() => onTouchInput('left', true)}
            onPointerUp={() => onTouchInput('left', false)}
            onPointerLeave={() => onTouchInput('left', false)}
            onPointerCancel={() => onTouchInput('left', false)}
            className="w-15 h-15 rounded-2xl bg-slate-950/78 border border-white/25 text-white font-black text-2xl active:bg-sky-500/70"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="右に曲がる"
            onPointerDown={() => onTouchInput('right', true)}
            onPointerUp={() => onTouchInput('right', false)}
            onPointerLeave={() => onTouchInput('right', false)}
            onPointerCancel={() => onTouchInput('right', false)}
            className="w-15 h-15 rounded-2xl bg-slate-950/78 border border-white/25 text-white font-black text-2xl active:bg-sky-500/70"
          >
            ▶
          </button>
        </div>

        <div className="flex gap-2 pointer-events-auto items-end">
          <button
            type="button"
            aria-label="ドリフト"
            onPointerDown={() => onTouchInput('drift', true)}
            onPointerUp={() => onTouchInput('drift', false)}
            onPointerLeave={() => onTouchInput('drift', false)}
            onPointerCancel={() => onTouchInput('drift', false)}
            className="w-13 h-13 rounded-2xl bg-violet-500/88 text-white font-black text-[10px] active:bg-violet-400"
          >
            DRIFT
          </button>
          <button
            type="button"
            aria-label="アイテム使用"
            onPointerDown={() => onTouchInput('item', true)}
            onPointerUp={() => onTouchInput('item', false)}
            className={`w-14 h-14 rounded-2xl font-black text-xs active:scale-95 transition-transform ${
              goldenTimeLeft > 0
                ? 'bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(250,204,21,0.9)]'
                : 'bg-amber-400/92 text-slate-950'
            }`}
          >
            {goldenTimeLeft > 0 ? '連打!' : 'ITEM'}
          </button>
          <button
            type="button"
            aria-label="アクセル"
            onPointerDown={() => onTouchInput('forward', true)}
            onPointerUp={() => onTouchInput('forward', false)}
            onPointerLeave={() => onTouchInput('forward', false)}
            onPointerCancel={() => onTouchInput('forward', false)}
            className="w-16 h-16 rounded-2xl bg-sky-400/92 text-slate-950 font-black text-sm active:bg-sky-300"
          >
            GO
          </button>
        </div>
      </div>
    </div>
  );
}
