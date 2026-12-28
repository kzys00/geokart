import { X } from 'lucide-react';
import type { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-5 gkw-modal-backdrop">
      <div className="w-full max-w-md rounded-3xl gkw-glass p-7 flex flex-col gap-6 gkw-modal-pop">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-white tracking-tight">サウンド・操作設定</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center cursor-pointer gkw-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="flex flex-col gap-2 text-sm font-bold text-slate-200">
          <div className="flex justify-between">
            <span>BGM・効果音ボリューム</span>
            <span className="font-mono-num text-sky-300">{Math.round(settings.volume * 100)}%</span>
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

        <label className="flex flex-col gap-2 text-sm font-bold text-slate-200">
          <div className="flex justify-between">
            <span>ハンドル感度</span>
            <span className="font-mono-num text-amber-300">{settings.steerSensitivity.toFixed(1)}x</span>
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

        <div className="rounded-2xl bg-slate-950/50 border border-white/10 p-4 text-xs text-slate-200/90 leading-relaxed flex flex-col gap-1">
          <div className="font-bold text-white mb-0.5">操作方法</div>
          <div>アクセル: W / ↑　ブレーキ: S / ↓</div>
          <div>ハンドル: A・D / ←・→</div>
          <div>ドリフト (ミニターボ): Shift</div>
          <div>アイテム使用: Space / E</div>
          <div>ポーズ: Esc / P　ミュート: M</div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="h-12 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black shadow-lg shadow-sky-500/25 cursor-pointer gkw-btn"
        >
          保存して閉じる
        </button>
      </div>
    </div>
  );
}
