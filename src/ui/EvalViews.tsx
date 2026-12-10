import type { GameAnalysis } from '../analysis/analyze';
import type { Score } from '../engine/stockfish';
import { formatScore } from '../engine/score';
import { CLASS_INFO } from './common';

export function EvalBar({
  score, win, orientation, terminal, result,
}: { score: Score | null; win: number | null; orientation: 'white' | 'black'; terminal?: string; result: string }) {
  let w = win ?? 50;
  let label = score ? formatScore(score) : '';
  if (terminal === 'checkmate' || result === '1-0' || result === '0-1') {
    if (result === '1-0') w = 100;
    else if (result === '0-1') w = 0;
    label = result !== '*' ? result.replace('1/2-1/2', '½') : '#';
  } else if (terminal === 'draw') label = '½';
  const whiteAhead = w >= 50;
  return (
    <div class={`eval-bar ${orientation}`}>
      <div class="eval-white" style={{ height: `${w}%` }} />
      {label && <span class={`eval-label ${whiteAhead ? 'on-white' : 'on-black'}`}>{label.replace('+', '')}</span>}
    </div>
  );
}

export function EvalGraph({ analysis, ply, onSelect }: { analysis: GameAnalysis; ply: number; onSelect: (p: number) => void }) {
  const W = 400;
  const H = 70;
  const pts = analysis.positions.map((p) => p.winWhite);
  const n = pts.length - 1;
  const x = (i: number) => (n === 0 ? 0 : (i / n) * W);
  const y = (v: number) => H - (v / 100) * H;
  const line = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `0,${H} ${line} ${W},${H}`;
  const marks = analysis.moves.filter((m) => ['blunder', 'mistake', 'miss', 'brilliant', 'great'].includes(m.cls));

  const onPointer = (e: PointerEvent) => {
    const el = e.currentTarget as SVGElement;
    const r = el.getBoundingClientRect();
    const rel = (e.clientX - r.left) / r.width;
    onSelect(Math.max(0, Math.min(n, Math.round(rel * n))));
  };

  return (
    <svg class="eval-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerDown={onPointer} onPointerMove={(e) => e.buttons && onPointer(e)}>
      <rect x="0" y="0" width={W} height={H} class="eg-bg" />
      <polygon points={area} class="eg-area" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} class="eg-mid" />
      <line x1={x(ply)} x2={x(ply)} y1="0" y2={H} class="eg-cursor" />
      {marks.map((m) => (
        <circle cx={x(m.ply + 1)} cy={y(pts[m.ply + 1])} r="3.2" fill={CLASS_INFO[m.cls].color} stroke="#0008" stroke-width="0.8" vector-effect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
