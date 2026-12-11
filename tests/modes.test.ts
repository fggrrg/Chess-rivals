import { beforeEach, describe, expect, it } from 'vitest';

// minimal localStorage for node
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const { LEVELS, CHAPTERS, starsFor, loadLadder, unlockedUpTo } = await import('../src/modes/ladder');
const gauntlet = await import('../src/modes/gauntlet');
const { onGameFinished } = await import('../src/modes/progress');
const { loadBeaten, recordWin } = await import('../src/lib/storage');
const { createGame } = await import('../src/lib/newGame');
const { buildCustomBot, DEFAULT_CUSTOM } = await import('../src/bots/custom');
const { BOTS, getBot } = await import('../src/bots/personalities');
const { mirrorUci } = await import('../src/bots/brain');
const { looksLikeSacrifice } = await import('../src/analysis/analyze');
const { toPgn, exportFileName } = await import('../src/lib/pgn');

beforeEach(() => mem.clear());

describe('story ladder', () => {
  it('gets stronger every floor, uses known bots and every chapter', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].elo).toBeGreaterThan(LEVELS[i - 1].elo);
      expect(LEVELS[i].botId).not.toBe(LEVELS[i - 1].botId);
    }
    for (const l of LEVELS) expect(BOTS.some((b) => b.id === l.botId)).toBe(true);
    expect(new Set(LEVELS.map((l) => l.chapter)).size).toBe(CHAPTERS.length);
    expect(LEVELS[LEVELS.length - 1].botId).toBe('unit7');
  });
  it('awards stars', () => {
    expect(starsFor(false, 0, 0, 30)).toBe(0);
    expect(starsFor(true, 1, 0, 30)).toBe(1);
    expect(starsFor(true, 0, 0, 120)).toBe(2);
    expect(starsFor(true, 0, 0, 60)).toBe(3);
  });
  it('unlocks the next floor after a win', () => {
    expect(unlockedUpTo(loadLadder())).toBe(0);
    const g = createGame({ botId: 'mila', botName: 'Coach Mila', elo: 400, color: 'w', mode: { kind: 'ladder', level: 0 } });
    const out = onGameFinished({ ...g, result: '1-0', termination: 'checkmate', uci: new Array(50).fill('e2e4') });
    expect(out.won).toBe(true);
    expect(out.ladder?.stars).toBe(3);
    expect(out.newRecord).toBe(true);
    expect(unlockedUpTo(loadLadder())).toBe(1);
  });
});

describe('beaten records', () => {
  it('keeps the highest Elo', () => {
    expect(recordWin('blaze', 1200)).toBe(true);
    expect(recordWin('blaze', 1000)).toBe(false);
    expect(recordWin('blaze', 1500)).toBe(true);
    expect(loadBeaten().blaze).toMatchObject({ elo: 1500, wins: 3 });
  });
});

describe('gauntlet', () => {
  it('loses lives and ends the run', () => {
    let run = gauntlet.newRun('normal');
    expect(run.lives).toBe(3);
    const start = run.elo;
    run = gauntlet.applyResult(run, { botId: run.next.botId, elo: run.next.elo, result: 'w', gameId: 'a' });
    expect(run.elo).toBe(start + gauntlet.ELO_STEP);
    expect(run.boonChoice?.length).toBe(3);
    // same game twice is ignored
    expect(gauntlet.applyResult(run, { botId: 'x', elo: 0, result: 'l', gameId: 'a' }).lives).toBe(3);
    run = gauntlet.chooseBoon(run, 'hints');
    expect(run.hints).toBe(3);
    for (const id of ['b', 'c', 'd']) run = gauntlet.applyResult(run, { botId: run.next.botId, elo: run.next.elo, result: 'l', gameId: id });
    expect(run.over).toBe(true);
    expect(gauntlet.loadBest().normal?.wins).toBe(1);
  });
  it('never repeats the last opponents', () => {
    let run = gauntlet.newRun('hard');
    for (let i = 0; i < 12; i++) {
      const prev = run.history.slice(-4).map((h) => h.botId);
      expect(prev).not.toContain(run.next.botId);
      run = gauntlet.applyResult(run, { botId: run.next.botId, elo: run.next.elo, result: 'd', gameId: String(i) });
    }
  });
  it('counts an abandoned gauntlet game as a loss', async () => {
    const run = gauntlet.newRun('easy');
    const g = createGame({ botId: run.next.botId, botName: 'x', elo: run.next.elo, color: 'w', mode: { kind: 'gauntlet', runId: run.id, round: 1 } });
    const { saveCurrent } = await import('../src/lib/storage');
    const { startGame } = await import('../src/lib/newGame');
    saveCurrent(g);
    startGame(createGame({ botId: 'alex', botName: 'Alex', elo: 800, color: 'w' }));
    expect(gauntlet.loadRun()?.lives).toBe(2);
  });
});

describe('custom bot and new bots', () => {
  it('maps sliders to weights', () => {
    const neutral = buildCustomBot(DEFAULT_CUSTOM);
    expect(neutral.weights.sacrifice ?? 0).toBe(0);
    const wild = buildCustomBot({ ...DEFAULT_CUSTOM, aggression: 10, sacrifices: 10, chaos: 10 });
    expect(wild.weights.kingPressure).toBeGreaterThan(2);
    expect(wild.weights.sacrifice).toBeGreaterThan(3);
    expect(wild.chaos).toBeCloseTo(0.6);
    expect(wild.eloBoost).toBeGreaterThan(200);
    const calm = buildCustomBot({ ...DEFAULT_CUSTOM, simplify: 10, safety: 10 });
    expect(calm.weights.queenTrade).toBeGreaterThan(3);
    expect(calm.weights.castle).toBeGreaterThan(2);
  });
  it('mirrors moves', () => {
    expect(mirrorUci('e2e4')).toBe('e7e5');
    expect(mirrorUci('g1f3')).toBe('g8f6');
    expect(mirrorUci('a7a8q')).toBe('a2a1q');
    expect(getBot('mimi').mimic).toBe(true);
    expect(getBot('mila').coach).toBe(true);
  });
});

describe('live brilliant pre-check', () => {
  it('flags hanging pieces only', () => {
    // Bxf7+ in the Italian: bishop can be taken by the king
    expect(looksLikeSacrifice('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3', 'c4f7')).toBe(true);
    // quiet developing move
    expect(looksLikeSacrifice('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'g1f3')).toBe(false);
  });
});

describe('text export', () => {
  it('writes chess.com friendly PGN with a mode event', () => {
    const g = createGame({ botId: 'blaze', botName: 'Blaze', elo: 1400, color: 'w', mode: { kind: 'ladder', level: 10 } });
    const rec = { ...g, san: ['e4', 'e5'], uci: ['e2e4', 'e7e5'], result: '1/2-1/2' as const };
    const pgn = toPgn(rec);
    expect(pgn).toContain('[Event "Chess Rivals Tower, floor 11"]');
    expect(pgn).toContain('1. e4 e5 1/2-1/2');
    expect(exportFileName(rec)).toMatch(/^\d{4}-\d\d-\d\d You vs Blaze \(1400\)\.txt$/);
  });
});
