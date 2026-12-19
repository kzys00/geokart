import type { ItemType } from '../game/types';

export function ItemIcon({ type, size = 56 }: { type: ItemType | null; size?: number }) {
  if (!type) return null;

  switch (type) {
    case 'mushroom':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="drop-shadow-lg">
          <defs>
            <radialGradient id="mushRed" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ff6b6b" />
              <stop offset="100%" stopColor="#b91c1c" />
            </radialGradient>
          </defs>
          <path d="M22 36 h20 v16 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill="#fef3c7" stroke="#0f172a" strokeWidth="3.5" />
          <path d="M10 38 C10 14, 54 14, 54 38 C54 42, 46 44, 32 44 C18 44, 10 42, 10 38 Z" fill="url(#mushRed)" stroke="#0f172a" strokeWidth="3.5" />
          <circle cx="32" cy="24" r="8" fill="#ffffff" />
          <ellipse cx="17" cy="33" rx="4.5" ry="6" fill="#ffffff" />
          <ellipse cx="47" cy="33" rx="4.5" ry="6" fill="#ffffff" />
          <rect x="26" y="42" width="3.5" height="9" rx="1.8" fill="#0f172a" />
          <rect x="34.5" y="42" width="3.5" height="9" rx="1.8" fill="#0f172a" />
        </svg>
      );

    case 'triple_mushroom':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="drop-shadow-lg">
          <g transform="translate(-10,-8) scale(0.65)">
            <path d="M22 36 h20 v16 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill="#fef3c7" stroke="#0f172a" strokeWidth="4" />
            <path d="M10 38 C10 14, 54 14, 54 38 C54 42, 46 44, 32 44 C18 44, 10 42, 10 38 Z" fill="#dc2626" stroke="#0f172a" strokeWidth="4" />
            <circle cx="32" cy="24" r="8" fill="#fff" />
          </g>
          <g transform="translate(28,-8) scale(0.65)">
            <path d="M22 36 h20 v16 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill="#fef3c7" stroke="#0f172a" strokeWidth="4" />
            <path d="M10 38 C10 14, 54 14, 54 38 C54 42, 46 44, 32 44 C18 44, 10 42, 10 38 Z" fill="#ef4444" stroke="#0f172a" strokeWidth="4" />
            <circle cx="32" cy="24" r="8" fill="#fff" />
          </g>
          <g transform="translate(10,16) scale(0.68)">
            <path d="M22 36 h20 v16 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill="#fef3c7" stroke="#0f172a" strokeWidth="4" />
            <path d="M10 38 C10 14, 54 14, 54 38 C54 42, 46 44, 32 44 C18 44, 10 42, 10 38 Z" fill="#f87171" stroke="#0f172a" strokeWidth="4" />
            <circle cx="32" cy="24" r="8" fill="#fff" />
          </g>
        </svg>
      );

    case 'green_shell':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="drop-shadow-lg">
          <defs>
            <radialGradient id="shlG" cx="35%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#86efac" />
              <stop offset="100%" stopColor="#15803d" />
            </radialGradient>
          </defs>
          <ellipse cx="32" cy="40" rx="22" ry="12" fill="#fef3c7" stroke="#0f172a" strokeWidth="3.5" />
          <path d="M12 38 C12 12, 52 12, 52 38 Z" fill="url(#shlG)" stroke="#0f172a" strokeWidth="3.5" />
          <polygon points="32,18 41,25 38,34 26,34 23,25" fill="none" stroke="#ffffff" strokeWidth="3" />
          <rect x="10" y="36" width="44" height="6" rx="3" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
        </svg>
      );

    case 'red_shell':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="drop-shadow-lg">
          <defs>
            <radialGradient id="shlR" cx="35%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#fca5a5" />
              <stop offset="100%" stopColor="#b91c1c" />
            </radialGradient>
          </defs>
          <ellipse cx="32" cy="40" rx="22" ry="12" fill="#fef3c7" stroke="#0f172a" strokeWidth="3.5" />
          <path d="M12 38 C12 12, 52 12, 52 38 Z" fill="url(#shlR)" stroke="#0f172a" strokeWidth="3.5" />
          <polygon points="32,18 41,25 38,34 26,34 23,25" fill="none" stroke="#fef08a" strokeWidth="3" />
          <rect x="10" y="36" width="44" height="6" rx="3" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
        </svg>
      );

    case 'banana':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="drop-shadow-lg">
          <path
            d="M36 10 C42 20, 48 34, 52 46 C44 48, 36 42, 32 34 C28 42, 20 48, 12 46 C16 34, 24 20, 30 10 Z"
            fill="#facc15"
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect x="29" y="6" width="8" height="7" rx="2" fill="#713f12" stroke="#0f172a" strokeWidth="2.5" />
          <rect x="25" y="24" width="3.5" height="8" rx="1.8" fill="#0f172a" />
          <rect x="35.5" y="24" width="3.5" height="8" rx="1.8" fill="#0f172a" />
        </svg>
      );

    case 'star':
      return (
        <svg viewBox="0 0 64 64" width={size} height={size} className="drop-shadow-lg">
          <defs>
            <linearGradient id="starGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <polygon
            points="32,6 39.5,22 57,24.5 44,36.8 47.5,54 32,45.5 16.5,54 20,36.8 7,24.5 24.5,22"
            fill="url(#starGrad)"
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect x="26.5" y="27" width="3.5" height="10" rx="1.8" fill="#0f172a" />
          <rect x="34" y="27" width="3.5" height="10" rx="1.8" fill="#0f172a" />
        </svg>
      );
  }
}
