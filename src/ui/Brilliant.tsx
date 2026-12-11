import { useEffect, useMemo } from 'preact/hooks';

/** Celebration overlay for a brilliant move, drawn on top of the board. */
export function BrilliantBurst({ square, orientation, onDone, label = 'Brilliant!' }: { square: string; orientation: 'white' | 'black'; onDone: () => void; label?: string }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2300);
    return () => clearTimeout(t);
  }, [square]);

  const f = square.charCodeAt(0) - 97;
  const r = parseInt(square[1], 10) - 1;
  const x = (orientation === 'white' ? f : 7 - f) * 12.5 + 6.25;
  const y = (orientation === 'white' ? 7 - r : r) * 12.5 + 6.25;

  const particles = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2 + Math.random() * 0.4;
        const d = 60 + Math.random() * 110;
        return {
          dx: `${Math.cos(a) * d}px`,
          dy: `${Math.sin(a) * d}px`,
          s: `${4 + Math.random() * 6}px`,
          delay: `${Math.random() * 120}ms`,
          hue: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#5ff2e6' : '#22c3c3',
        };
      }),
    [square],
  );

  return (
    <div class="brilliant-layer" aria-live="polite">
      <div class="brilliant-sweep" />
      <div class="brilliant-anchor" style={{ left: `${x}%`, top: `${y}%` }}>
        <div class="brilliant-ring" />
        <div class="brilliant-ring r2" />
        <div class="brilliant-rays" />
        {particles.map((p) => (
          <i class="brilliant-spark" style={{ '--dx': p.dx, '--dy': p.dy, '--s': p.s, animationDelay: p.delay, background: p.hue }} />
        ))}
        <div class="brilliant-badge">!!</div>
      </div>
      <div class="brilliant-banner">
        <span>{label}</span>
      </div>
    </div>
  );
}
