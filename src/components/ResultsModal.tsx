import { ArrowRight, Home, Map, Play, RotateCcw, Trophy } from 'lucide-react';
import { calculateGpPoints } from '../game/gp';
import type { GpStanding, RaceMode, RaceResultEntry } from '../game/types';

function formatTime(ms: number | null): string {
  if (ms === null) return '---';
  const sec = Math.max(0, ms / 1000);
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  const centi = Math.floor((sec * 100) % 100);
  return `${mins}:${String(rem).padStart(2, '0')}.${String(centi).padStart(2, '0')}`;
}

function ordinalLabel(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}

function rankBadgeClass(rank: number): string {
  if (rank === 1) return 'text-amber-300';
  if (rank === 2) return 'text-slate-200';
  if (rank === 3) return 'text-orange-300';
  return 'text-slate-300/85';
}

export function ResultsModal({
  results,
  raceMode,
  cityNameJa,
  courseNameJa,
  gpCourseIdx,
  gpStandings,
  isHost,
  onNextGpCourse,
  onPlayAgain,
  onReturnGarage,
  onBackTitle,
}: {
  results: RaceResultEntry[];
  raceMode: RaceMode;
  cityNameJa: string;
  courseNameJa: string;
  gpCourseIdx: number; // 0, 1, 2
  gpStandings: GpStanding[];
  isHost: boolean;
  onNextGpCourse: () => void;
  onPlayAgain: () => void;
  onReturnGarage: () => void;
  onBackTitle: () => void;
}) {
  const isGp = raceMode === 'gp';
  const isGpFinal = isGp && gpCourseIdx >= 2;
  const isGpIntermediate = isGp && gpCourseIdx < 2;

  const displayRows = isGp && gpStandings.length > 0
    ? gpStandings.map((s, idx) => ({
        id: s.id,
        rank: isGpFinal ? idx + 1 : s.lastRank,
        overallRank: idx + 1,
        name: s.name,
        color: s.color,
        timeMs: isGpFinal ? s.totalTimeMs : s.lastFinishTimeMs,
        earnedPts: s.lastPoints,
        totalPts: s.totalPoints,
        isLocal: s.isLocal,
      }))
    : results.map((r) => ({
        id: r.id,
        rank: r.rank,
        overallRank: r.rank,
        name: r.name,
        color: r.color,
        timeMs: r.finishTimeMs,
        earnedPts: calculateGpPoints(r.rank),
        totalPts: calculateGpPoints(r.rank),
        isLocal: r.isLocal,
      }));

  // In intermediate GP view keep order by cumulative points so player sees live cup standings clearly
  const sortedRows = isGp
    ? displayRows
    : displayRows.slice().sort((a, b) => a.rank - b.rank);

  const localRow = sortedRows.find((r) => r.isLocal);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/62 backdrop-blur-md p-6 md:p-10">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-3xl bg-slate-900/78 backdrop-blur-xl border border-white/18 shadow-[0_28px_80px_rgba(2,6,23,0.72)] p-7 md:p-10 flex flex-col gap-7 overflow-hidden">
        {/* Clean Modern Header */}
        <div className="flex items-start justify-between gap-4 shrink-0">
          <div className="flex flex-col gap-1.5">
            <div className="text-xs font-black tracking-[0.22em] text-sky-300/90 uppercase">
              {isGpFinal
                ? `${cityNameJa} · GRAND PRIX 最終結果`
                : isGpIntermediate
                  ? `${cityNameJa} · GRAND PRIX RACE ${gpCourseIdx + 1}/3`
                  : `${cityNameJa} · ${courseNameJa}`}
            </div>
            <h2 className="font-display text-3xl md:text-5xl font-black italic text-white leading-tight tracking-tight">
              {localRow
                ? isGpFinal
                  ? `総合 ${ordinalLabel(localRow.overallRank)} フィニッシュ`
                  : `${ordinalLabel(localRow.rank)} フィニッシュ`
                : 'RACE RESULTS'}
            </h2>
          </div>

          <div className="shrink-0 w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center">
            <Trophy className="w-7 h-7 text-amber-300" />
          </div>
        </div>

        {/* Column Labels */}
        <div className="grid grid-cols-12 items-center px-5 -mb-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase shrink-0">
          <div className="col-span-2">Rank</div>
          <div className={isGp ? 'col-span-5' : 'col-span-7'}>Racer</div>
          <div className="col-span-3 text-right">{isGpFinal ? 'Total Time' : 'Time'}</div>
          {isGp && <div className="col-span-2 text-right">Pts</div>}
        </div>

        {/* Spacious Staggered Ranked List (Zero Podium!) */}
        <div className="flex-1 min-h-0 overflow-y-auto gkw-scroll pr-1 flex flex-col gap-2.5">
          {sortedRows.map((row, idx) => {
            const shownRank = isGp ? row.overallRank : row.rank;
            return (
              <div
                key={row.id}
                style={{ animationDelay: `${idx * 65}ms` }}
                className={`gkw-row-slide relative grid grid-cols-12 items-center px-5 py-3.5 rounded-2xl border overflow-hidden transition-colors ${
                  row.isLocal
                    ? 'bg-sky-400/18 border-sky-300/65 shadow-[0_0_24px_rgba(56,189,248,0.22)]'
                    : 'bg-white/[0.045] border-white/10 hover:bg-white/[0.07]'
                }`}
              >
                {/* Left Player Color Bar */}
                <span
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ background: row.color }}
                  aria-hidden="true"
                />

                {/* Rank */}
                <div className="col-span-2 flex items-center gap-2">
                  <span
                    className={`font-display font-black italic text-xl md:text-2xl leading-none ${rankBadgeClass(shownRank)}`}
                  >
                    {ordinalLabel(shownRank)}
                  </span>
                </div>

                {/* Swatch + Name */}
                <div className={`flex items-center gap-3.5 min-w-0 ${isGp ? 'col-span-5' : 'col-span-7'}`}>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white/25"
                    style={{ background: row.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-bold text-sm md:text-base text-white">
                    {row.name}
                  </span>
                  {row.isLocal && (
                    <span className="shrink-0 text-[10px] font-black tracking-wider px-2 py-0.5 rounded-md bg-sky-400/25 text-sky-200 border border-sky-300/40">
                      YOU
                    </span>
                  )}
                </div>

                {/* Time */}
                <div className="col-span-3 text-right font-mono-num text-sm md:text-base font-bold text-slate-100">
                  {formatTime(row.timeMs)}
                </div>

                {/* GP Points */}
                {isGp && (
                  <div className="col-span-2 text-right flex flex-col items-end leading-tight">
                    <span className="font-mono-num font-black text-base md:text-lg text-amber-300">
                      {row.totalPts}
                      <span className="text-[11px] font-bold text-amber-200/80 ml-0.5">pt</span>
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                      +{row.earnedPts}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Clean Spacious Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 shrink-0">
          {isGpIntermediate ? (
            isHost ? (
              <button
                type="button"
                data-start="true"
                onClick={onNextGpCourse}
                className="h-12 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm md:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
              >
                次のコースへ
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="h-12 px-4 rounded-2xl bg-slate-800/85 border border-white/15 text-sky-200 font-bold text-xs md:text-sm flex items-center justify-center">
                ホストの進行を待機中...
              </div>
            )
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="h-12 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm md:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
            >
              <RotateCcw className="w-4 h-4" />
              もういちど
            </button>
          )}

          <button
            type="button"
            onClick={onReturnGarage}
            className="h-12 px-5 rounded-2xl bg-sky-500/90 hover:bg-sky-400 text-slate-950 font-black text-sm md:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Map className="w-4 h-4" />
            コース選択へ
          </button>

          <button
            type="button"
            onClick={onBackTitle}
            className="h-12 px-5 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-white font-bold text-sm md:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            タイトルへ
          </button>
        </div>
      </div>
    </div>
  );
}

export function PauseModal({
  onResume,
  onRestart,
  onReturnGarage,
  onBackTitle,
}: {
  onResume: () => void;
  onRestart: () => void;
  onReturnGarage: () => void;
  onBackTitle: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/68 backdrop-blur-md p-6">
      <div className="w-full max-w-sm rounded-3xl bg-slate-900/90 border border-white/15 p-8 shadow-2xl flex flex-col gap-3.5">
        <h2 className="font-display text-3xl font-black text-center text-white mb-3 tracking-wide">
          PAUSED
        </h2>
        <button
          type="button"
          onClick={onResume}
          className="h-12 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          レース再開
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="h-11 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/10 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          最初からリスタート
        </button>
        <button
          type="button"
          onClick={onReturnGarage}
          className="h-11 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/10 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Map className="w-4 h-4" />
          コース選択へ
        </button>
        <button
          type="button"
          onClick={onBackTitle}
          className="h-11 rounded-2xl bg-slate-950/80 border border-white/15 text-slate-300 hover:text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          タイトルへ戻る
        </button>
      </div>
    </div>
  );
}
