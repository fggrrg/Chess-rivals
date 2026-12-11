// Tactics puzzles: data loading, rating and selection.
// The puzzles come from scripts/gen_puzzles.py (Stockfish-generated) and are
// shipped as public/puzzles.json, so they work offline.

import { Chess } from 'chess.js';
import { read, write } from '../lib/storage';

export interface Puzzle {
  id: string;
  /** position before the opponent's last move */
  fen: string;
  /** moves[0] is the opponent's move, then solver / opponent alternately */
  moves: string[];
  rating: number;
  themes: string[];
}

let cache: Promise<Puzzle[]> | null = null;

export function loadPuzzles(): Promise<Puzzle[]> {
  cache ??= fetch('./puzzles.json')
    .then((r) => r.json())
    .then((d: { puzzles: [string, string, string, number, string][] }) =>
      d.puzzles.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes ? themes.split(' ') : [] })),
    )
    .catch((e) => {
      cache = null;
      throw e;
    });
  return cache;
}

export const THEME_LABEL: Record<string, string> = {
  mateIn1: 'Mate in 1',
  mateIn2: 'Mate in 2',
  mateIn3: 'Mate in 3',
  mateIn4: 'Mate in 4+',
  fork: 'Fork',
  hangingPiece: 'Hanging piece',
  sacrifice: 'Sacrifice',
  promotion: 'Promotion',
  endgame: 'Endgame',
  check: 'Check',
  quietMove: 'Quiet move',
};

// ---- progress ----
export interface PuzzleStats {
  rating: number;
  attempts: number;
  solved: number;
  /** puzzle ids already played in rated mode */
  seen: Record<string, 1>;
  /** last results, newest last */
  recent: { id: string; ok: boolean; delta: number }[];
  climbBest: number;
  climbBestRating: number;
  streak: number;
  bestStreak: number;
}

const K = 'cr.puzzles.v1';
export const START_RATING = 800;

export function loadStats(): PuzzleStats {
  return {
    rating: START_RATING,
    attempts: 0,
    solved: 0,
    seen: {},
    recent: [],
    climbBest: 0,
    climbBestRating: 0,
    streak: 0,
    bestStreak: 0,
    ...read<Partial<PuzzleStats>>(K, {}),
  };
}
export function saveStats(s: PuzzleStats) {
  write(K, s);
}

/** Elo-style update; returns the rating change. Early on the rating moves faster. */
export function ratePuzzle(stats: PuzzleStats, p: Puzzle, ok: boolean): number {
  const expected = 1 / (1 + Math.pow(10, (p.rating - stats.rating) / 400));
  const k = stats.attempts < 15 ? 60 : stats.attempts < 50 ? 36 : 22;
  const delta = Math.round(k * ((ok ? 1 : 0) - expected));
  stats.rating = Math.max(400, Math.min(3000, stats.rating + delta));
  stats.attempts++;
  if (ok) {
    stats.solved++;
    stats.streak++;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
  } else stats.streak = 0;
  stats.seen[p.id] = 1;
  stats.recent = [...stats.recent, { id: p.id, ok, delta }].slice(-30);
  saveStats(stats);
  return delta;
}

/** A puzzle close to `target` that has not been used yet (falls back to seen ones). */
export function pickPuzzle(all: Puzzle[], target: number, exclude: Set<string> | Record<string, 1>): Puzzle {
  const isEx = (id: string) => (exclude instanceof Set ? exclude.has(id) : !!exclude[id]);
  for (const win of [60, 120, 250, 500, 3000]) {
    const pool = all.filter((p) => Math.abs(p.rating - target) <= win && !isEx(p.id));
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  // everything played: allow repeats
  let best = all[0];
  for (const p of all) if (Math.abs(p.rating - target) < Math.abs(best.rating - target)) best = p;
  return best;
}

/** Rated mode aims slightly above your rating, so puzzles keep getting harder as you improve. */
export function ratedTarget(rating: number) {
  return rating + 30 + Math.round((Math.random() - 0.5) * 80);
}

/** Climb mode: puzzle n (0-based) gets steadily harder. */
export function climbTarget(n: number) {
  return 450 + n * 70;
}

export function uciMove(c: Chess, uci: string) {
  return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
}
