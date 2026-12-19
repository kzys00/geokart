import { Trophy, RotateCcw, Home, Play, Wrench } from 'lucide-react';
import type { RaceResultEntry } from '../game/types';

function formatTime(ms: number | null): string {
  if (ms === null) return '---';
  const sec = Math.max(0, ms / 1000);
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  const centi = Math.floor((sec * 100) % 100);
  return `${mins}:${String(rem).padStart(2, '0')}.${String(centi).padStart(2, '0')}`;
}

export function ResultsModal({
  results,
  onPlayAgain,
  onReturnGarage,
  onBackTitle,
}: {
  results: RaceResultEntry[];
  onPlayAgain: () => void;
  onReturnGarage: () => void;
  onBackTitle: () => void;
}) {
  const top3 = results.slice(0, 3);
  const local = results.find((r) => r.isLocal);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-amber-400/40 p-6 shadow-2xl flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-amber-300 tracking-wider">RACE RESULTS</div>
            <h2 className="font-display text-4xl font-black italic text-white">
              {local ? `${local.rank}位 フィニッシュ！` : 'レース終了！'}
            </h2>
          </div>
          <Trophy className="w-12 h-12 text-amber-400" />
        </div>

        {/* Podium Top 3 */}
        <div className="grid grid-cols-3 gap-3 items-end pt-2">
          {[top3[1], top3[0], top3[2]].map((entry, idx) => {
            if (!entry) return <div key={idx} />;
            const heights = ['h-24', 'h-32', 'h-20'];
            const colors = ['bg-slate-400/20 border-slate-300/50', 'bg-amber-400/20 border-amber-400', 'bg-orange-400/20 border-orange-400/60'];
            return (
              <div
                key={entry.id}
                className={`rounded-xl border p-3 flex flex-col justify-between items-center text-center ${heights[idx]} ${colors[idx]}`}
              >
                <div className="font-display text-2xl font-black text-white">{entry.rank}位</div>
                <div className="w-full truncate text-xs font-black text-white">{entry.name}</div>
                <div className="font-mono-num text-[11px] font-bold text-amber-300">
                  {formatTime(entry.finishTimeMs)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Full Standings Table */}
        <div className="max-h-52 overflow-y-auto gkw-scroll divide-y divide-white/10 rounded-xl bg-slate-950/75 border border-white/10">
          {results.map((r) => (
            <div
              key={r.id}
              className={`px-4 py-2.5 flex items-center justify-between text-sm ${
                r.isLocal ? 'bg-sky-500/20 font-black' : 'font-semibold'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-mono-num w-6 text-amber-300">{r.rank}.</span>
                <span className="w-3 h-3 rounded-full" style={{ background: r.color }} />
                <span className="text-white">{r.name}</span>
                {r.isLocal && <span className="text-[10px] text-sky-300">YOU</span>}
              </div>
              <div className="flex items-center gap-4 font-mono-num text-xs">
                <span className="text-amber-300">🪙 {r.coins}</span>
                <span className="text-slate-200">{formatTime(r.finishTimeMs)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            もう一度走る
          </button>
          <button
            type="button"
            onClick={onReturnGarage}
            className="h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            ワールド・ガレージ
          </button>
          <button
            type="button"
            onClick={onBackTitle}
            className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            タイトル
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-white/15 p-6 shadow-2xl flex flex-col gap-3">
        <h2 className="font-display text-3xl font-black text-center text-white mb-2">PAUSED</h2>
        <button
          type="button"
          onClick={onResume}
          className="h-12 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          レース再開
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          最初からリスタート
        </button>
        <button
          type="button"
          onClick={onReturnGarage}
          className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Wrench className="w-4 h-4" />
          コース選択へ
        </button>
        <button
          type="button"
          onClick={onBackTitle}
          className="h-11 rounded-xl bg-slate-950 border border-white/15 text-slate-300 font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          タイトルへ戻る
        </button>
      </div>
    </div>
  );
}
