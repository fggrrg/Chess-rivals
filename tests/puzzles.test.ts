import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const { loadStats, ratePuzzle, pickPuzzle, climbTarget, ratedTarget, uciMove, THEME_LABEL } = await import(
  '../src/puzzles/puzzles'
);
type Puzzle = import('../src/puzzles/puzzles').Puzzle;

beforeEach(() => mem.clear());

const raw: { puzzles: [string, string, string, number, string][] } = JSON.parse(
  readFileSync(new URL('../public/puzzles.json', import.meta.url), 'utf8'),
);
const all: Puzzle[] = raw.puzzles.map(([id, fen, moves, rating, themes]) => ({
  id,
  fen,
  moves: moves.split(' '),
  rating,
  themes: themes ? themes.split(' ') : [],
}));

describe('puzzle database', () => {
  it('has many puzzles over a wide rating range', () => {
    expect(all.length).toBeGreaterThan(40);
    const ratings = all.map((p) => p.rating);
    expect(Math.min(...ratings)).toBeLessThan(700);
    expect(Math.max(...ratings)).toBeGreaterThan(1500);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
  });

  it('every line is legal, ends with the solver to move last and uses known themes', () => {
    for (const p of all) {
      const c = new Chess(p.fen);
      expect(p.moves.length % 2, p.id).toBe(0); // opponent move + solver/opponent pairs, solver last
      for (const u of p.moves) uciMove(c, u); // throws on an illegal move
      for (const t of p.themes) expect(THEME_LABEL[t], `${p.id} ${t}`).toBeDefined();
    }
  });
});

describe('puzzle rating', () => {
  const at = (rating: number): Puzzle => ({ id: 'x' + rating, fen: '', moves: [], rating, themes: [] });

  it('goes up for a solve and down for a miss, more for upsets', () => {
    const s = loadStats();
    expect(s.rating).toBe(800);
    const easyWin = ratePuzzle(s, at(500), true);
    const hardWin = ratePuzzle(loadStats(), at(1400), true);
    expect(easyWin).toBeGreaterThan(0);
    expect(hardWin).toBeGreaterThan(easyWin);
    const before = loadStats().rating;
    const miss = ratePuzzle(loadStats(), at(500), false);
    expect(miss).toBeLessThan(0);
    expect(loadStats().rating).toBe(before + miss);
    expect(loadStats().streak).toBe(0);
    expect(loadStats().bestStreak).toBe(2);
  });

  it('a strong solver climbs toward harder puzzles', () => {
    const s = loadStats();
    for (let i = 0; i < 40; i++) {
      const p = pickPuzzle(all, ratedTarget(s.rating), s.seen);
      ratePuzzle(s, p, p.rating < 1900); // solves everything below 1900
    }
    expect(s.rating).toBeGreaterThan(1300);
  });
});

describe('puzzle picking', () => {
  it('stays near the target and skips seen puzzles', () => {
    const p = pickPuzzle(all, 1000, new Set());
    expect(Math.abs(p.rating - 1000)).toBeLessThan(260);
    const seen = new Set(all.filter((q) => q.id !== all[3].id).map((q) => q.id));
    expect(pickPuzzle(all, 2500, seen).id).toBe(all[3].id);
  });

  it('the climb gets harder with every solved puzzle', () => {
    for (let n = 1; n < 20; n++) expect(climbTarget(n)).toBeGreaterThan(climbTarget(n - 1));
    const seen = new Set<string>();
    const picked = [];
    for (let n = 0; n < 12; n++) {
      const p = pickPuzzle(all, climbTarget(n), seen);
      seen.add(p.id);
      picked.push(p.rating);
    }
    // not strictly monotone (random within a window) but clearly rising
    expect(picked[11]).toBeGreaterThan(picked[0] + 300);
  });
});
