// The move-selection layer that sits on top of Stockfish. Stockfish supplies
// a handful of candidate moves with evaluations; this module turns them into a
// "human" decision coloured by the bot's personality and Elo setting.

import { Chess, type Move } from 'chess.js';
import { CancelledError, type Engine, type PvLine } from '../engine/stockfish';
import { winProb } from '../engine/score';
import { bookCandidates } from './openings';
import { extractFeatures, styleBonus, PIECE_VALUE, type Features } from './features';
import type { BotPersonality } from './personalities';

export interface BotParams {
  depth: number;
  movetime: number;
  multipv: number;
  temperature: number; // softmax temperature in win% points
  maxLoss: number; // never choose a move losing more win% than this (outside of blunders)
  blunderRate: number; // chance of a "human error" move
  bookPlies: number; // how deep the bot follows its opening book
  styleScale: number;
}

// Anchor points, roughly calibrated to online (chess.com style) ratings.
const TABLE: [number, Omit<BotParams, 'styleScale' | 'multipv'>][] = [
  [400, { depth: 3, movetime: 300, temperature: 14, maxLoss: 45, blunderRate: 0.28, bookPlies: 2 }],
  [700, { depth: 4, movetime: 400, temperature: 10, maxLoss: 32, blunderRate: 0.17, bookPlies: 4 }],
  [1000, { depth: 6, movetime: 500, temperature: 7, maxLoss: 22, blunderRate: 0.1, bookPlies: 6 }],
  [1300, { depth: 8, movetime: 700, temperature: 4.8, maxLoss: 14, blunderRate: 0.055, bookPlies: 8 }],
  [1600, { depth: 10, movetime: 900, temperature: 3.2, maxLoss: 9, blunderRate: 0.025, bookPlies: 10 }],
  [1900, { depth: 12, movetime: 1100, temperature: 2.0, maxLoss: 6, blunderRate: 0.012, bookPlies: 12 }],
  [2200, { depth: 13, movetime: 1400, temperature: 1.2, maxLoss: 3.5, blunderRate: 0.004, bookPlies: 14 }],
  [2500, { depth: 15, movetime: 1800, temperature: 0.6, maxLoss: 2, blunderRate: 0.001, bookPlies: 16 }],
  [2800, { depth: 17, movetime: 2200, temperature: 0.25, maxLoss: 1, blunderRate: 0, bookPlies: 18 }],
  [3000, { depth: 20, movetime: 3000, temperature: 0.05, maxLoss: 0.4, blunderRate: 0, bookPlies: 20 }],
];

export function paramsFor(nominalElo: number, bot: BotPersonality): BotParams {
  const elo = nominalElo + (bot.eloBoost ?? 0);
  let lo = TABLE[0];
  let hi = TABLE[TABLE.length - 1];
  for (let i = 0; i < TABLE.length - 1; i++) {
    if (elo >= TABLE[i][0] && elo <= TABLE[i + 1][0]) {
      lo = TABLE[i];
      hi = TABLE[i + 1];
      break;
    }
  }
  const t = hi[0] === lo[0] ? 0 : Math.max(0, Math.min(1, (elo - lo[0]) / (hi[0] - lo[0])));
  const lerp = (a: number, b: number) => a + (b - a) * t;
  const p = lo[1];
  const q = hi[1];
  // style matters a lot at club level and fades (but never vanishes) towards super-GM
  const styleScale = bot.styleStrength * Math.max(0.65, Math.min(2.0, 2.15 - nominalElo / 1800));
  return {
    depth: Math.round(lerp(p.depth, q.depth)),
    movetime: Math.round(lerp(p.movetime, q.movetime)),
    multipv: bot.engineLike ? (elo >= 2600 ? 2 : 5) : bot.chaos > 0.5 ? 12 : 8,
    temperature: lerp(p.temperature, q.temperature) * (1 + bot.chaos),
    maxLoss: lerp(p.maxLoss, q.maxLoss) * (1 + bot.chaos * 0.6),
    blunderRate: lerp(p.blunderRate, q.blunderRate) * (bot.engineLike ? 0.5 : 1) * (1 + bot.chaos * 0.5),
    bookPlies: Math.round(lerp(p.bookPlies, q.bookPlies)),
    styleScale,
  };
}

export interface BotDecision {
  uci: string;
  san: string;
  source: 'book' | 'engine' | 'error' | 'forced';
  features: Features;
  /** bot's evaluation of the position before its move, in its own win % */
  winBefore: number | null;
}

function sampleSoftmax<T>(items: T[], utility: (t: T) => number, temperature: number): T {
  const us = items.map(utility);
  const max = Math.max(...us);
  const ws = us.map((u) => Math.exp((u - max) / Math.max(0.05, temperature)));
  const sum = ws.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function weightedPick(map: Map<string, number>): string | null {
  const entries = [...map.entries()].filter(([, w]) => w > 0);
  if (!entries.length) return null;
  const sum = entries.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * sum;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[entries.length - 1][0];
}

function uciOf(m: Move) {
  return m.from + m.to + (m.promotion ?? '');
}

/**
 * Picks the bot's next move.
 * @param fen current position (bot to move)
 * @param historySan moves played so far (SAN, from the initial position) or null
 *        if the game did not start from the initial position
 */
export async function chooseMove(
  engine: Engine,
  fen: string,
  historySan: string[] | null,
  bot: BotPersonality,
  elo: number,
  opts: { lastOpponentUci?: string | null } = {},
): Promise<BotDecision> {
  const params = paramsFor(elo, bot);
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 1) {
    return { uci: uciOf(legal[0]), san: legal[0].san, source: 'forced', features: {}, winBefore: null };
  }

  // 1) Opening book
  if (historySan && historySan.length < params.bookPlies && Math.random() < bot.bookLoyalty) {
    const cands = bookCandidates(historySan, bot.openings);
    const san = weightedPick(cands);
    if (san) {
      const m = legal.find((x) => x.san === san);
      if (m) return { uci: uciOf(m), san: m.san, source: 'book', features: {}, winBefore: null };
    }
  }

  // 2) Engine candidates
  const res = await engine.search(fen, { depth: params.depth, movetime: params.movetime, multipv: params.multipv });
  const lines = res.lines.filter((l) => l.pv.length > 0);
  if (lines.length === 0) {
    const m = legal[Math.floor(Math.random() * legal.length)];
    return { uci: uciOf(m), san: m.san, source: 'engine', features: {}, winBefore: null };
  }

  const best = lines[0];
  const bestWin = winProb(best.score);

  type Cand = { line: PvLine; uci: string; win: number; loss: number; feat: Features; bonus: number };
  const cands: Cand[] = lines.map((l) => {
    const feat = extractFeatures(fen, l.pv[0], l.pv);
    const win = winProb(l.score);
    return { line: l, uci: l.pv[0], win, loss: Math.max(0, bestWin - win), feat, bonus: styleBonus(feat, bot.weights) };
  });

  // Mate in one: strong-ish players basically never miss it
  if (best.score.mate === 1 && Math.random() < Math.min(0.98, (elo - 200) / 1000)) {
    return finish(chess, best.pv[0], 'engine', cands[0].feat, bestWin);
  }

  // Copycat: mirror the opponent's last move if that is not too costly
  if (bot.mimic && opts.lastOpponentUci && Math.random() < 0.92) {
    const mirror = mirrorUci(opts.lastOpponentUci);
    if (legal.some((m) => uciOf(m) === mirror)) {
      let win = cands.find((c) => c.uci === mirror)?.win;
      if (win === undefined) {
        try {
          const r = await engine.search(fen, { depth: params.depth, movetime: params.movetime, multipv: 1, searchmoves: [mirror] });
          const l = r.lines.find((x) => x.pv[0] === mirror) ?? r.lines[0];
          if (l && l.pv[0] === mirror) win = winProb(l.score);
        } catch (e) {
          if (e instanceof CancelledError) throw e;
        }
      }
      if (win !== undefined && bestWin - win <= Math.min(12, params.maxLoss * 0.6 + 3)) {
        return finish(chess, mirror, 'engine', extractFeatures(fen, mirror), bestWin);
      }
    }
  }

  // 3) Human-like error: choose by "how the move looks", not by calculation
  if (Math.random() < params.blunderRate) {
    // Weak players hang pieces; strong players "only" misjudge between candidate moves.
    const grossShare = Math.max(0, Math.min(1, (1800 - elo) / 1400));
    const gross = !bot.engineLike && Math.random() < grossShare;
    const pick = gross ? humanError(fen, legal, bot, params) : engineError(cands);
    if (pick) return finish(chess, pick, 'error', extractFeatures(fen, pick), bestWin);
  }

  // 4) Personality-weighted choice among reasonable candidates
  const slack = params.maxLoss + Math.max(0, ...cands.map((c) => c.bonus * params.styleScale)) * 0.6;
  const pool = cands.filter((c, i) => i === 0 || c.loss <= slack);
  const noise = bot.chaos * 4;
  const choice = sampleSoftmax(
    pool,
    (c) => -c.loss + params.styleScale * c.bonus + (noise ? (Math.random() - 0.5) * noise : 0),
    params.temperature,
  );
  return finish(chess, choice.uci, 'engine', choice.feat, bestWin);
}

/** e2e4 -> e7e5 (same file, mirrored rank) */
export function mirrorUci(uci: string) {
  const fl = (sq: string) => sq[0] + String(9 - parseInt(sq[1], 10));
  return fl(uci.slice(0, 2)) + fl(uci.slice(2, 4)) + (uci[4] ?? '');
}

function finish(chess: Chess, uci: string, source: BotDecision['source'], features: Features, winBefore: number): BotDecision {
  const m = chess.moves({ verbose: true }).find((x) => uciOf(x) === uci);
  return { uci, san: m?.san ?? uci, source, features, winBefore };
}

function engineError(cands: { uci: string; loss: number }[]): string | null {
  // a plausible but objectively worse candidate: prefer moves that lose "some" but not everything
  const pool = cands.slice(1).filter((c) => c.loss < 35);
  if (pool.length === 0) return null;
  return sampleSoftmax(pool, (c) => -Math.abs(c.loss - 10), 6).uci;
}

/**
 * A plausible-looking but uncalculated move: greedy captures, checks, natural
 * developing moves... scored by one-ply heuristics plus the bot's taste.
 */
function humanError(fen: string, legal: Move[], bot: BotPersonality, params: BotParams): string | null {
  const scored = legal.map((m) => {
    const feat = extractFeatures(fen, uciOf(m));
    let s = 0;
    if (m.captured) s += PIECE_VALUE[m.captured] * 2.2;
    if (feat.check) s += 2;
    if (m.promotion) s += 6;
    s += (feat.development ?? 0) * 1.5 + (feat.centerPawn ?? 0) + (feat.threat ?? 0) * 1.5;
    s += styleBonus(feat, bot.weights) * 0.6 * Math.max(0.5, params.styleScale);
    s += Math.random() * 5;
    return { uci: uciOf(m), s };
  });
  scored.sort((a, b) => b.s - a.s);
  return scored[0]?.uci ?? null;
}

/** Should the bot accept a draw offer? winForBot in %, ply = number of half-moves played */
export function acceptsDraw(bot: BotPersonality, winForBot: number, ply: number): boolean {
  if (ply < 30) return false;
  if (winForBot > 60) return false;
  if (winForBot < 35) return true;
  return Math.random() < bot.drawAcceptance;
}
