// Full-game review: evaluates every position with Stockfish and classifies each
// move (brilliant, great, best, excellent, good, book, inaccuracy, mistake,
// miss, blunder) based on how much winning chance it gave away.

import { Chess, type Move } from 'chess.js';
import { CancelledError, type Engine, type Score } from '../engine/stockfish';
import { moveAccuracy, negate, winProb } from '../engine/score';
import { extractFeatures } from '../bots/features';
import { isBookSequence } from '../bots/openings';

export type Classification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export const CLASS_ORDER: Classification[] = [
  'brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder',
];

export interface PositionEval {
  /** evaluation from White's point of view */
  score: Score;
  /** White's win probability (0..100) */
  winWhite: number;
  bestUci: string | null;
  bestSan: string | null;
  /** principal variation in SAN (a few plies) */
  pvSan: string[];
  /** second-best move's score, side to move POV (for "only move" detection) */
  secondScore: Score | null;
  terminal?: 'checkmate' | 'draw';
}

export interface MoveReview {
  ply: number; // 0-based index of the move
  san: string;
  uci: string;
  color: 'w' | 'b';
  cls: Classification;
  winBefore: number; // mover's best achievable win% before the move
  winAfter: number; // mover's win% after the move
  accuracy: number;
}

export interface GameAnalysis {
  version: 1;
  depth: number;
  positions: PositionEval[]; // n+1 entries
  moves: MoveReview[]; // n entries
  accuracy: { w: number | null; b: number | null };
  counts: { w: Record<Classification, number>; b: Record<Classification, number> };
}

function emptyCounts(): Record<Classification, number> {
  return Object.fromEntries(CLASS_ORDER.map((c) => [c, 0])) as Record<Classification, number>;
}

function uciOf(m: Move) {
  return m.from + m.to + (m.promotion ?? '');
}

export function pvToSan(fen: string, pv: string[], max = 8): string[] {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const u of pv.slice(0, max)) {
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}

export async function evaluatePosition(engine: Engine, fen: string, depth: number, movetime: number): Promise<PositionEval & { pvUci: string[] }> {
  const chess = new Chess(fen);
  const stm = chess.turn();
  if (chess.isCheckmate()) {
    return {
      score: { mate: 0 }, winWhite: stm === 'w' ? 0 : 100, bestUci: null, bestSan: null, pvSan: [], pvUci: [], secondScore: null, terminal: 'checkmate',
    };
  }
  if (chess.isStalemate() || chess.isInsufficientMaterial() || chess.isThreefoldRepetition() || chess.isDrawByFiftyMoves()) {
    return { score: { cp: 0 }, winWhite: 50, bestUci: null, bestSan: null, pvSan: [], pvUci: [], secondScore: null, terminal: 'draw' };
  }
  const res = await engine.search(fen, { depth, movetime, multipv: 2 });
  const top = res.lines[0];
  const stmScore: Score = top?.score ?? { cp: 0 };
  const white = stm === 'w' ? stmScore : negate(stmScore);
  const winStm = winProb(stmScore);
  return {
    score: white,
    winWhite: stm === 'w' ? winStm : 100 - winStm,
    bestUci: top?.pv[0] ?? res.bestmove,
    bestSan: top ? pvToSan(fen, top.pv, 1)[0] ?? null : null,
    pvSan: top ? pvToSan(fen, top.pv, 8) : [],
    pvUci: top?.pv ?? [],
    secondScore: res.lines[1]?.score ?? null,
  };
}

export interface AnalyzeInput {
  startFen: string;
  uci: string[];
  fromInitial: boolean;
}

export async function analyzeGame(
  engine: Engine,
  input: AnalyzeInput,
  depth: number,
  onProgress?: (done: number, total: number) => void,
  isCancelled?: () => boolean,
): Promise<GameAnalysis> {
  const chess = new Chess(input.startFen);
  const fens: string[] = [chess.fen()];
  const moves: Move[] = [];
  for (const u of input.uci) {
    const m = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
    moves.push(m);
    fens.push(chess.fen());
  }
  // Repetition detection needs history, so evaluate terminal draws using the real game
  const finalDraw = chess.isDraw();

  const total = fens.length;
  const evals: (PositionEval & { pvUci: string[] })[] = [];
  const movetime = depth >= 18 ? 4000 : depth >= 15 ? 2500 : 1500;
  engine.newGame();
  for (let i = 0; i < fens.length; i++) {
    if (isCancelled?.()) throw new CancelledError();
    let ev = await evaluatePosition(engine, fens[i], depth, movetime);
    if (i === fens.length - 1 && finalDraw && !ev.terminal) {
      ev = { ...ev, score: { cp: 0 }, winWhite: 50, terminal: 'draw' };
    }
    evals.push(ev);
    onProgress?.(i + 1, total);
  }

  const reviews: MoveReview[] = [];
  const sanHistory: string[] = [];
  let stillBook = input.fromInitial;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const color = m.color;
    const before = evals[i];
    const after = evals[i + 1];
    const moverWin = (e: PositionEval) => (color === 'w' ? e.winWhite : 100 - e.winWhite);
    const winBest = moverWin(before);
    const winAfterRaw = moverWin(after);
    const played = uciOf(m);
    const isEngineBest = before.bestUci === played;
    const loss = isEngineBest ? 0 : Math.max(0, winBest - winAfterRaw);
    const winAfter = isEngineBest ? Math.max(winAfterRaw, winBest) : winAfterRaw;

    sanHistory.push(m.san);
    if (stillBook) stillBook = isBookSequence(sanHistory);

    let cls: Classification;
    if (stillBook) cls = 'book';
    else {
      cls = classify({
        fenBefore: fens[i],
        move: m,
        prev: moves[i - 1],
        isEngineBest,
        loss,
        winBest,
        winAfter,
        secondWin: before.secondScore ? winProb(before.secondScore) : null,
        replyPv: after.pvUci,
      });
    }
    reviews.push({ ply: i, san: m.san, uci: played, color, cls, winBefore: winBest, winAfter, accuracy: moveAccuracy(winBest, winBest - loss) });
  }

  const winsWhite = evals.map((e) => e.winWhite);
  const counts = { w: emptyCounts(), b: emptyCounts() };
  for (const r of reviews) counts[r.color][r.cls]++;
  return {
    version: 1,
    depth,
    positions: evals.map(({ pvUci: _ignored, ...rest }) => rest),
    moves: reviews,
    accuracy: { w: accuracyFor(reviews, winsWhite, 'w'), b: accuracyFor(reviews, winsWhite, 'b') },
    counts,
  };
}

interface ClassifyInput {
  fenBefore: string;
  move: Move;
  prev?: Move;
  isEngineBest: boolean;
  loss: number;
  winBest: number;
  winAfter: number;
  secondWin: number | null;
  replyPv: string[];
}

export function classify(x: ClassifyInput): Classification {
  const played = uciOf(x.move);
  const nearBest = x.isEngineBest || x.loss <= 1.5;

  if (nearBest) {
    // Brilliant: a sound piece sacrifice that keeps a good position
    const feat = extractFeatures(x.fenBefore, played, [played, ...x.replyPv]);
    const sac = (feat.sacrifice ?? 0) * 3; // back to pawns
    if (sac >= 1.9 && x.winAfter >= 50 && x.winBest < 98 && !x.move.promotion) return 'brilliant';

    // Great: the only move that keeps the evaluation
    const recapture = !!(x.prev?.captured && x.move.captured && x.prev.to === x.move.to);
    if (x.isEngineBest && x.secondWin !== null && x.winBest - x.secondWin >= 15 && x.winAfter >= 30 && !recapture) return 'great';
    if (x.isEngineBest || x.loss <= 0.3) return 'best';
  }

  // Miss: had a big advantage available and let most of it slip
  if (x.loss >= 10 && x.winBest >= 75 && x.winAfter >= 30 && x.winAfter < 65) return 'miss';

  if (x.loss <= 2) return 'excellent';
  if (x.loss <= 5) return 'good';
  if (x.loss <= 10) return 'inaccuracy';
  if (x.loss <= 20) return 'mistake';
  return 'blunder';
}

function accuracyFor(reviews: MoveReview[], winsWhite: number[], color: 'w' | 'b'): number | null {
  const n = winsWhite.length;
  if (n < 2) return null;
  const windowSize = Math.max(2, Math.min(8, Math.floor((n - 1) / 10)));
  const items: { acc: number; w: number }[] = [];
  for (const r of reviews) {
    if (r.color !== color) continue;
    const start = Math.max(0, Math.min(r.ply - Math.floor(windowSize / 2), n - windowSize));
    const win = winsWhite.slice(start, start + windowSize);
    const mean = win.reduce((a, b) => a + b, 0) / win.length;
    const sd = Math.sqrt(win.reduce((a, b) => a + (b - mean) ** 2, 0) / win.length);
    items.push({ acc: r.accuracy, w: Math.max(0.5, Math.min(12, sd)) });
  }
  if (!items.length) return null;
  const wSum = items.reduce((a, b) => a + b.w, 0);
  const weighted = items.reduce((a, b) => a + b.acc * b.w, 0) / wSum;
  const harmonic = items.length / items.reduce((a, b) => a + 1 / Math.max(b.acc, 1), 0);
  return Math.round(((weighted + harmonic) / 2) * 10) / 10;
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Cheap pre-filter: after this move, does the mover leave a piece (knight or bigger) en prise? */
export function looksLikeSacrifice(fenBefore: string, uci: string): boolean {
  const c = new Chess(fenBefore);
  const me = c.turn();
  const them = me === 'w' ? 'b' : 'w';
  let mv: Move;
  try {
    mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
  } catch {
    return false;
  }
  if (mv.promotion) return false;
  for (const row of c.board()) {
    for (const p of row) {
      if (!p || p.color !== me || VALUE[p.type] < 3) continue;
      const att = c.attackers(p.square, them);
      if (!att.length) continue;
      const minAtt = Math.min(...att.map((s) => VALUE[c.get(s)?.type ?? 'k'] || 100));
      const defended = c.attackers(p.square, me).length > 0;
      if (minAtt < VALUE[p.type] || !defended) return true;
    }
  }
  return false;
}

/**
 * Classifies a single move right after it was played (used for the live
 * "brilliant!" celebration). Same logic as the full review, at lower depth.
 */
export async function classifyLive(engine: Engine, fenBefore: string, uci: string, depth = 14): Promise<Classification | null> {
  const c = new Chess(fenBefore);
  const color = c.turn();
  let move: Move;
  try {
    move = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
  } catch {
    return null;
  }
  const before = await evaluatePosition(engine, fenBefore, depth, 1500);
  const after = await evaluatePosition(engine, c.fen(), depth, 1500);
  const moverWin = (e: PositionEval) => (color === 'w' ? e.winWhite : 100 - e.winWhite);
  const winBest = moverWin(before);
  const winAfterRaw = moverWin(after);
  const isEngineBest = before.bestUci === uci;
  const loss = isEngineBest ? 0 : Math.max(0, winBest - winAfterRaw);
  return classify({
    fenBefore,
    move,
    isEngineBest,
    loss,
    winBest,
    winAfter: isEngineBest ? Math.max(winAfterRaw, winBest) : winAfterRaw,
    secondWin: before.secondScore ? winProb(before.secondScore) : null,
    replyPv: after.pvUci,
  });
}
