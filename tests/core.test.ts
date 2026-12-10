import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { OPENINGS, openingName, isBookSequence, bookCandidates } from '../src/bots/openings';
import { extractFeatures } from '../src/bots/features';
import { classify } from '../src/analysis/analyze';
import { winProb, formatScore } from '../src/engine/score';
import { parseImport, toPgn } from '../src/lib/pgn';
import { BOTS } from '../src/bots/personalities';
import { paramsFor } from '../src/bots/brain';

describe('opening book', () => {
  it('contains only legal lines', () => {
    for (const o of OPENINGS) {
      const c = new Chess();
      for (const san of o.moves.split(' ')) {
        expect(() => c.move(san), `${o.name}: ${san}`).not.toThrow();
      }
    }
  });
  it('names openings', () => {
    expect(openingName('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'.split(' '))).toBe('Sicilian Defense: Najdorf');
    expect(openingName('e4 e5 Nf3 Nc6 Bb5'.split(' '))).toMatch(/Ruy Lopez/);
    expect(openingName(['e4', 'e5'])).toBe("King's Pawn Game");
    expect(isBookSequence(['e4', 'e5', 'Nf3'])).toBe(true);
    expect(isBookSequence(['a3', 'h6'])).toBe(false);
  });
  it('gambit-loving bots prefer gambits', () => {
    const gus = BOTS.find((b) => b.id === 'gus')!;
    const bastion = BOTS.find((b) => b.id === 'bastion')!;
    const afterE5 = ['e4', 'e5'];
    const g = bookCandidates(afterE5, gus.openings);
    const b = bookCandidates(afterE5, bastion.openings);
    const share = (m: Map<string, number>, k: string) => (m.get(k) ?? 0) / [...m.values()].reduce((a, x) => a + x, 0);
    expect(share(g, 'f4') + share(g, 'd4')).toBeGreaterThan(share(b, 'f4') + share(b, 'd4'));
  });
});

describe('features', () => {
  it('detects a piece sacrifice (Greek gift)', () => {
    // classic Bxh7+ setup
    const fen = 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R2QK2R w KQ - 0 9';
    const f = extractFeatures(fen, 'd3h7', ['d3h7', 'g8h7', 'f3g5', 'h7g8', 'd1h5']);
    expect(f.sacrifice ?? 0).toBeGreaterThan(0.6);
    expect(f.check).toBe(1);
  });
  it('a plain exchange is not a sacrifice', () => {
    const fen = 'rnbqkbnr/ppp2ppp/8/3pp3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3';
    const f = extractFeatures(fen, 'e4d5', ['e4d5', 'd8d5', 'b1c3']);
    expect(f.sacrifice ?? 0).toBe(0);
    expect(f.capture).toBeGreaterThan(0);
  });
  it('castling is flagged', () => {
    const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    expect(extractFeatures(fen, 'e1g1').castle).toBe(1);
  });
});

describe('classification', () => {
  const m = (fen: string, uci: string) => new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const base = { fenBefore: fen, move: m(fen, 'e2e4'), isEngineBest: false, secondWin: null, replyPv: [] as string[] };
  it('maps win% loss to categories', () => {
    expect(classify({ ...base, isEngineBest: true, loss: 0, winBest: 55, winAfter: 55 })).toBe('best');
    expect(classify({ ...base, loss: 1.8, winBest: 55, winAfter: 53.2 })).toBe('excellent');
    expect(classify({ ...base, loss: 4, winBest: 55, winAfter: 51 })).toBe('good');
    expect(classify({ ...base, loss: 8, winBest: 55, winAfter: 47 })).toBe('inaccuracy');
    expect(classify({ ...base, loss: 15, winBest: 55, winAfter: 40 })).toBe('mistake');
    expect(classify({ ...base, loss: 35, winBest: 55, winAfter: 20 })).toBe('blunder');
    expect(classify({ ...base, loss: 30, winBest: 90, winAfter: 60 })).toBe('miss');
    expect(classify({ ...base, isEngineBest: true, loss: 0, winBest: 60, winAfter: 60, secondWin: 30 })).toBe('great');
  });
});

describe('score + pgn', () => {
  it('win probability is symmetric', () => {
    expect(winProb(0)).toBeCloseTo(50);
    expect(winProb(300) + winProb(-300)).toBeCloseTo(100);
    expect(winProb({ mate: 3 })).toBe(100);
    expect(formatScore({ cp: 123 })).toBe('+1.2');
    expect(formatScore({ mate: -2 })).toBe('-M2');
  });
  it('round-trips PGN', () => {
    const p = parseImport('[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0');
    expect(p.san).toHaveLength(7);
    expect(p.result).toBe('1-0');
    const pgn = toPgn({
      id: 'x', date: 0, botId: null, elo: null, playerColor: 'w', white: 'A', black: 'B', startFen: p.startFen, fromInitial: true,
      san: p.san, uci: p.uci, result: '1-0', termination: 'checkmate', opening: null, hintsUsed: 0, takebacks: 0,
    });
    expect(pgn).toContain('4. Qxf7#');
  });
  it('accepts a FEN', () => {
    const p = parseImport('8/8/8/4k3/8/8/4K3/4R3 w - - 0 1');
    expect(p.fromInitial).toBe(false);
    expect(p.san).toHaveLength(0);
  });
});

describe('elo params', () => {
  it('get stronger with elo', () => {
    const alex = BOTS[0];
    const lo = paramsFor(400, alex);
    const hi = paramsFor(2800, alex);
    expect(hi.depth).toBeGreaterThan(lo.depth);
    expect(hi.blunderRate).toBeLessThan(lo.blunderRate);
    expect(hi.temperature).toBeLessThan(lo.temperature);
  });
});

describe('opening names', () => {
  it('falls back to the family name after a deviation', () => {
    expect(openingName('e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5'.split(' '))).toBe('Italian Game');
    expect(openingName(['e4', 'a5'])).toBe("King's Pawn Opening");
    expect(openingName('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'.split(' '))).toBe('Sicilian Defense: Najdorf');
    expect(openingName('d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 Qc2'.split(' '))).toBe("Queen's Gambit Declined");
  });
});
