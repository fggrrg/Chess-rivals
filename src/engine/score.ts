import type { Score } from './stockfish';

/** Converts a score to centipawns (mate scores mapped to large values). */
export function scoreToCp(s: Score): number {
  if (s.mate !== undefined) {
    if (s.mate === 0) return -100000; // side to move is mated
    return s.mate > 0 ? 100000 - s.mate * 100 : -100000 - s.mate * 100;
  }
  return s.cp ?? 0;
}

/** Win probability in percent (0..100) for the side the score refers to. */
export function winProb(s: Score | number): number {
  if (typeof s !== 'number') {
    if (s.mate !== undefined) return s.mate > 0 ? 100 : s.mate < 0 ? 0 : 0;
    s = s.cp ?? 0;
  }
  const cp = Math.max(-1500, Math.min(1500, s));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function negate(s: Score): Score {
  if (s.mate !== undefined) return { mate: -s.mate };
  return { cp: -(s.cp ?? 0) };
}

/** Human readable evaluation, always from White's point of view. */
export function formatScore(white: Score): string {
  if (white.mate !== undefined) {
    if (white.mate === 0) return '#';
    return (white.mate > 0 ? '' : '-') + 'M' + Math.abs(white.mate);
  }
  const v = (white.cp ?? 0) / 100;
  if (Math.abs(v) < 0.05) return '0.0';
  return (v > 0 ? '+' : '') + v.toFixed(1);
}

/** Per-move accuracy from the win-probability drop (lichess-style formula). */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const diff = Math.max(0, winBefore - winAfter);
  const raw = 103.1668 * Math.exp(-0.04354 * diff) - 3.1669 + 1;
  return Math.max(0, Math.min(100, raw));
}
