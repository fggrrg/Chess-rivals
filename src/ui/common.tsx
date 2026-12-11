import type { ComponentChildren } from 'preact';
import type { Classification } from '../analysis/analyze';
import type { BotPersonality } from '../bots/personalities';

export function Avatar({ bot, size = 48 }: { bot: Pick<BotPersonality, 'avatar' | 'color'>; size?: number }) {
  return (
    <div class="avatar" style={{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.55}px`, '--c': bot.color }}>
      <span>{bot.avatar}</span>
    </div>
  );
}

export function Modal({ children, onClose, sheet }: { children: ComponentChildren; onClose?: () => void; sheet?: boolean }) {
  return (
    <div class={`modal-backdrop ${sheet ? 'sheet' : ''}`} onClick={() => onClose?.()}>
      <div class="modal" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label class="toggle-row">
      <span class="toggle-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      <span class="switch" />
    </label>
  );
}

export const CLASS_INFO: Record<Classification, { label: string; symbol: string; color: string; text: string }> = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: '#22c3c3', text: 'a brilliant sacrifice' },
  great: { label: 'Great', symbol: '!', color: '#4c8df6', text: 'a great move, the only good one' },
  best: { label: 'Best', symbol: '★', color: '#7cc242', text: 'the best move' },
  excellent: { label: 'Excellent', symbol: '✓', color: '#5fb36a', text: 'an excellent move' },
  good: { label: 'Good', symbol: '✓', color: '#8fae8a', text: 'a good move' },
  book: { label: 'Book', symbol: '≡', color: '#b08d68', text: 'a book move' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: '#e9c33d', text: 'an inaccuracy' },
  mistake: { label: 'Mistake', symbol: '?', color: '#f08a3c', text: 'a mistake' },
  miss: { label: 'Miss', symbol: '✗', color: '#e46c6c', text: 'a missed win' },
  blunder: { label: 'Blunder', symbol: '??', color: '#e03e3e', text: 'a blunder' },
};

export function ClassBadge({ cls, size = 18 }: { cls: Classification; size?: number }) {
  const info = CLASS_INFO[cls];
  return (
    <span class="cls-badge" style={{ background: info.color, width: `${size}px`, height: `${size}px`, fontSize: `${size * (info.symbol.length > 1 ? 0.5 : 0.62)}px` }} title={info.label}>
      {info.symbol}
    </span>
  );
}

/** SVG markup used on the board (chessground customSvg) for a classification badge. */
export function classBadgeSvg(cls: Classification) {
  const info = CLASS_INFO[cls];
  const fs = info.symbol.length > 1 ? 30 : 38;
  // viewBox is 100x100 per square, badge sits on the top-right corner
  return `<g transform="translate(78 22)"><circle r="21" fill="${info.color}" stroke="rgba(0,0,0,.25)" stroke-width="2"/><text y="${fs * 0.36}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${fs}" fill="#fff">${info.symbol}</text></g>`;
}

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    play: 'M8 5v14l11-7z',
    list: 'M4 6h16M4 12h16M4 18h10',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    back: 'M15 18l-6-6 6-6',
    first: 'M18 18l-6-6 6-6M7 6v12',
    prev: 'M15 18l-6-6 6-6',
    next: 'M9 18l6-6-6-6',
    last: 'M6 18l6-6-6-6M17 6v12',
    flip: 'M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4',
    flag: 'M4 22V4M4 4h13l-2 4 2 4H4',
    undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
    bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
    handshake: 'M2 12l4-4 4 2 4-4 4 2 4 4-6 6-4-3-3 3z',
    share: 'M4 12v8h16v-8M12 3v13M7 8l5-5 5 5',
    trash: 'M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    cpu: 'M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10v14H7z',
    x: 'M6 6l12 12M18 6L6 18',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    puzzle: 'M10 3h4v3a2 2 0 1 0 4 0V5h3v6h-2a2 2 0 1 0 0 4h2v6h-6v-2a2 2 0 1 0-4 0v2H3v-6h2a2 2 0 1 0 0-4H3V5h7z',
    download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  };
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d={paths[name] ?? ''} fill={name === 'play' ? 'currentColor' : 'none'} />
    </svg>
  );
}
