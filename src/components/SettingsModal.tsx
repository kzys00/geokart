import { X } from 'lucide-react';
import type { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-white/15 p-6 shadow-2xl flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-white">サウンド・操作設定</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="flex flex-col gap-1.5 text-sm font-bold text-slate-200">
          <div className="flex justify-between">
            <span>BGM・効果音ボリューム</span>
            <span className="font-mono-num text-sky-400">{Math.round(settings.volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })}
            className="accent-sky-400"
          />
        </label>

        <label className="flex items-center justify-between text-sm font-bold text-slate-200">
          <span>ミュート</span>
          <input
            type="checkbox"
            checked={settings.muted}
            onChange={(e) => onChange({ ...settings, muted: e.target.checked })}
            className="w-5 h-5 accent-sky-400"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-bold text-slate-200">
          <div className="flex justify-between">
            <span>ハンドル感度</span>
            <span className="font-mono-num text-amber-400">{settings.steerSensitivity.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.6}
            step={0.1}
            value={settings.steerSensitivity}
            onChange={(e) => onChange({ ...settings, steerSensitivity: Number(e.target.value) })}
            className="accent-amber-400"
          />
        </label>

        <div className="rounded-xl bg-slate-950/70 border border-white/10 p-3.5 text-xs text-slate-300 leading-relaxed">
          <div className="font-bold text-white mb-1">操作方法</div>
          <div>アクセル: W / ↑　ブレーキ: S / ↓</div>
          <div>ハンドル: A・D / ←・→</div>
          <div>ドリフト (ミニターボ): Shift</div>
          <div>アイテム使用: Space / E</div>
          <div>ポーズ: Esc / P　ミュート: M</div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black cursor-pointer"
        >
          保存して閉じる
        </button>
      </div>
    </div>
  );
}
