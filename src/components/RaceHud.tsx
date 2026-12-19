import { useMemo } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import type { BuiltTrackData, RaceHudState } from '../game/types';
import { ItemIcon } from './ItemIcons';

interface RaceHudProps {
  hud: RaceHudState;
  track: BuiltTrackData | null;
  muted: boolean;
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
  if (rank === 1) return '#ffd43b'; // Gold
  if (rank === 2) return '#cbd5e1'; // Silver
  if (rank === 3) return '#fb923c'; // Bronze
  return '#f8fafc'; // White
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const centi = Math.floor((totalSec * 100) % 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(centi).padStart(2, '0')}`;
}

export function RaceHud({
  hud,
  track,
  muted,
  onToggleMute,
  onPause,
  onTouchInput,
}: RaceHudProps) {
  const isFinalLap = hud.lap >= hud.totalLaps && hud.totalLaps > 1;

  // Build normalized SVG polyline for neon minimap
  const minimapData = useMemo(() => {
    if (!track) return null;
    const { minX, maxX, minZ, maxZ } = track.bounds;
    const pad = 18;
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxZ - minZ);
    const size = 148;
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
  }, [track]);

  const activeItem = hud.rouletteActive ? hud.rouletteDisplay : hud.itemSlot1;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Boost / Star Speed Lines Vignette */}
      {(hud.boostActive || hud.starActive) && (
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
                stroke={hud.starActive ? (i % 2 === 0 ? '#fde047' : '#38bdf8') : '#e0f2fe'}
                strokeWidth={i % 3 === 0 ? '0.65' : '0.32'}
                strokeOpacity="0.65"
              />
            );
          })}
        </svg>
      )}

      {/* Subtle opponent nameplates */}
      {hud.nameplates
        .filter((np) => np.visible && np.distance > 4 && np.distance < 75)
        .map((np) => (
          <div
            key={np.id}
            className="absolute -translate-x-1/2 -translate-y-full text-[11px] font-black hud-text-stroke-sm whitespace-nowrap"
            style={{ left: np.screenX, top: np.screenY, color: np.color }}
          >
            {np.rank}. {np.name}
          </div>
        ))}

      {/* TOP-LEFT: Glossy Dark Metallic Double Item Slot (inspired by attached PDF Page 3!) */}
      <div className="absolute top-4 left-5 flex items-start">
        {/* Small Secondary Bubble */}
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center relative z-10 -mr-3 mt-1"
          style={{
            background: 'radial-gradient(circle at 32% 28%, #4b5563 0%, #111827 72%)',
            border: '3px solid #374151',
            boxShadow: '0 6px 14px rgba(0,0,0,0.65)',
          }}
        >
          {hud.itemSlot2 && <ItemIcon type={hud.itemSlot2} size={32} />}
        </div>

        {/* Big Primary Bubble */}
        <div
          className="w-24 h-24 rounded-full flex items-center justify-center relative"
          style={{
            background: 'radial-gradient(circle at 32% 25%, #52525b 0%, #0f172a 75%)',
            border: '4px solid #64748b',
            boxShadow: hud.boostActive
              ? '0 0 24px rgba(56,189,248,0.8), 0 8px 18px rgba(0,0,0,0.7)'
              : '0 8px 18px rgba(0,0,0,0.75)',
          }}
        >
          <div className={hud.rouletteActive ? 'roulette-spin' : ''}>
            <ItemIcon type={activeItem} size={62} />
          </div>
          {hud.itemSlot1 === 'triple_mushroom' && hud.itemCharges > 0 && !hud.rouletteActive && (
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center border-2 border-slate-950">
              ×{hud.itemCharges}
            </span>
          )}
        </div>
      </div>

      {/* TOP-RIGHT: Race Timer + Utility Controls */}
      <div className="absolute top-4 right-5 flex items-center gap-2.5 pointer-events-auto">
        <div className="text-right mr-1 pointer-events-none">
          <div className="font-mono-num text-xl font-black text-white hud-text-stroke-sm leading-none">
            {formatTime(hud.elapsedMs)}
          </div>
          <div className="text-[10px] font-bold text-sky-200 hud-text-stroke-sm mt-0.5 tracking-wide">
            {hud.dataSourceLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'ミュート解除' : 'ミュート'}
          className="w-10 h-10 rounded-lg bg-slate-950/80 border border-white/20 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
        <button
          type="button"
          onClick={onPause}
          aria-label="ポーズ"
          className="w-10 h-10 rounded-lg bg-slate-950/80 border border-white/20 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
        >
          <Pause className="w-5 h-5" />
        </button>
      </div>

      {/* RIGHT EDGE: Neon Track Minimap */}
      {minimapData && (
        <div
          className="hidden sm:flex absolute right-5 top-1/2 -translate-y-1/2 items-center justify-center rounded-xl p-1"
          style={{
            background: 'rgba(9, 15, 28, 0.72)',
            border: '1.5px solid rgba(56, 189, 248, 0.45)',
          }}
        >
          <svg width={minimapData.size} height={minimapData.size} viewBox={`0 0 ${minimapData.size} ${minimapData.size}`}>
            <polyline
              points={minimapData.pts}
              fill="none"
              stroke="rgba(15, 23, 42, 0.9)"
              strokeWidth="9"
              strokeLinejoin="round"
            />
            <polyline
              points={minimapData.pts}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {hud.minimapKarts.map((mk) => {
              const { sx, sy } = minimapData.toSvg(mk.x, mk.z);
              return (
                <circle
                  key={mk.id}
                  cx={sx}
                  cy={sy}
                  r={mk.isLocal ? 6 : 4}
                  fill={mk.isLocal ? '#fde047' : mk.color}
                  stroke="#0f172a"
                  strokeWidth="1.8"
                />
              );
            })}
          </svg>
        </div>
      )}

      {/* CENTER: Countdown 3-2-1-GO! / Rocket Start / FINAL LAP / Wrong Way */}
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
        <div className="absolute top-28 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-5 py-1.5 rounded-full bg-gradient-to-r from-sky-500/90 via-cyan-400/90 to-amber-400/90 text-slate-950 font-display font-black italic text-xl md:text-2xl tracking-wide shadow-[0_0_24px_rgba(56,189,248,0.85)] border border-white/70 whitespace-nowrap">
            ROCKET START!
          </div>
        </div>
      )}

      {hud.countdown <= 0 && hud.rocketState === 'stall' && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-5 py-1.5 rounded-full bg-slate-900/88 text-amber-300 font-black text-base md:text-lg tracking-wider shadow-xl border border-amber-400/50 whitespace-nowrap">
            エンスト…
          </div>
        </div>
      )}

      {hud.finalLapBannerTimer > 0 && hud.countdown < 0 && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="font-display font-black italic text-4xl md:text-6xl text-rose-400 rank-stroke final-lap-pulse whitespace-nowrap">
            FINAL LAP!
          </div>
        </div>
      )}

      {hud.wrongWay && (
        <div className="absolute top-36 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-5 py-2 rounded-lg bg-rose-600/95 text-white font-black text-xl tracking-wider shadow-xl">
            逆走！ 方向転換
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT: Dynamic Bold Italic Rank Badge (PDF Page 6!) */}
      <div className="absolute bottom-5 left-6 flex items-end gap-3">
        <div
          key={hud.rank}
          className="font-display font-black italic leading-none rank-pop flex items-baseline"
          style={{ color: rankGradientColor(hud.rank) }}
        >
          <span className="text-7xl md:text-8xl rank-stroke">{hud.rank}</span>
          <span className="text-3xl md:text-4xl hud-text-stroke ml-0.5">
            {ordinalSuffix(hud.rank)}
          </span>
        </div>

        {/* Drift Mini-Turbo Charge Indicator */}
        {hud.driftTier > 0 && (
          <div
            className="mb-3 px-2.5 py-1 rounded-md text-xs font-black text-slate-950 uppercase"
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

      {/* BOTTOM-RIGHT: Clean Glassmorphism Panel (LAP / COINS only — no speedometer!) */}
      <div
        className="absolute bottom-5 right-5 px-6 py-3.5 rounded-2xl flex items-center gap-6 border border-white/20 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
        style={{ background: 'rgba(10, 16, 30, 0.84)' }}
      >
        <div className="text-center">
          <div
            className={`text-[11px] font-black tracking-widest leading-none mb-1 ${
              isFinalLap ? 'text-rose-400 final-lap-pulse' : 'text-sky-200/80'
            }`}
          >
            {isFinalLap ? 'FINAL LAP!' : 'LAP'}
          </div>
          <div
            className={`font-display font-black text-3xl md:text-4xl leading-none font-mono-num ${
              isFinalLap ? 'text-rose-400 final-lap-pulse' : 'text-white'
            }`}
          >
            {hud.lap}
            <span className={`text-lg md:text-xl ${isFinalLap ? 'text-rose-300/80' : 'text-slate-400'}`}>
              /{hud.totalLaps}
            </span>
          </div>
        </div>

        <div className="w-px h-11 bg-white/20" />

        <div className="text-center">
          <div className="text-[11px] font-black text-amber-300 tracking-widest leading-none mb-1">
            COINS
          </div>
          <div className="font-mono-num font-black text-3xl md:text-4xl leading-none text-amber-400">
            {String(hud.coins).padStart(2, '0')}
            <span className="text-lg md:text-xl text-amber-200/70">/10</span>
          </div>
        </div>
      </div>

      {/* Touch Controls for Narrow Mobile Screens */}
      <div className="sm:hidden fixed bottom-24 left-3 right-3 flex items-center justify-between pointer-events-none">
        <div className="flex gap-2 pointer-events-auto">
          <button
            type="button"
            aria-label="左に曲がる"
            onPointerDown={() => onTouchInput('left', true)}
            onPointerUp={() => onTouchInput('left', false)}
            onPointerLeave={() => onTouchInput('left', false)}
            className="w-12 h-12 rounded-xl bg-slate-950/75 border border-white/25 text-white font-black text-lg"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="右に曲がる"
            onPointerDown={() => onTouchInput('right', true)}
            onPointerUp={() => onTouchInput('right', false)}
            onPointerLeave={() => onTouchInput('right', false)}
            className="w-12 h-12 rounded-xl bg-slate-950/75 border border-white/25 text-white font-black text-lg"
          >
            ▶
          </button>
        </div>
        <div className="flex gap-2 pointer-events-auto">
          <button
            type="button"
            aria-label="アイテム使用"
            onPointerDown={() => onTouchInput('item', true)}
            onPointerUp={() => onTouchInput('item', false)}
            className="w-12 h-12 rounded-xl bg-amber-400/90 text-slate-950 font-black text-xs"
          >
            ITEM
          </button>
          <button
            type="button"
            aria-label="アクセル"
            onPointerDown={() => onTouchInput('forward', true)}
            onPointerUp={() => onTouchInput('forward', false)}
            onPointerLeave={() => onTouchInput('forward', false)}
            className="w-14 h-12 rounded-xl bg-sky-500/90 text-slate-950 font-black text-xs"
          >
            GO
          </button>
        </div>
      </div>
    </div>
  );
}
