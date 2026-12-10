// Extracts "style features" for a candidate move. Each bot personality weights
// these features differently, which is what gives the bots their character.
// All features are from the point of view of the side making the move.

import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3.2, r: 5, q: 9, k: 0 };

export type FeatureName =
  | 'capture'
  | 'check'
  | 'sacrifice'
  | 'kingPressure'
  | 'approach'
  | 'pawnStorm'
  | 'centerPawn'
  | 'castle'
  | 'kingWalk'
  | 'kingActivity'
  | 'shieldWeaken'
  | 'retreat'
  | 'development'
  | 'earlyQueen'
  | 'trade'
  | 'queenTrade'
  | 'mobility'
  | 'restrict'
  | 'threat'
  | 'sharpness'
  | 'imbalance'
  | 'passedPush'
  | 'outpost'
  | 'structureDamage'
  | 'losesBishopPair'
  | 'rim'
  | 'crossesMid'
  | 'weird'
  | 'pawnMove'
  | 'promotion';

export type Features = Partial<Record<FeatureName, number>>;

const FILES = 'abcdefgh';

function fileOf(sq: Square) {
  return sq.charCodeAt(0) - 97;
}
function rankOf(sq: Square) {
  return sq.charCodeAt(1) - 49; // 0..7
}
/** rank from the perspective of `color` (0 = own back rank) */
function relRank(sq: Square, color: Color) {
  const r = rankOf(sq);
  return color === 'w' ? r : 7 - r;
}
function dist(a: Square, b: Square) {
  return Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
}
function sq(f: number, r: number): Square {
  return (FILES[f] + (r + 1)) as Square;
}
function opp(c: Color): Color {
  return c === 'w' ? 'b' : 'w';
}

export function materialOf(chess: Chess, color: Color) {
  let m = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.color === color) m += PIECE_VALUE[p.type];
  return m;
}

function nonPawnMaterial(chess: Chess) {
  let m = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') m += PIECE_VALUE[p.type];
  return m;
}

function countPieces(chess: Chess, color: Color, type: PieceSymbol) {
  let n = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.color === color && p.type === type) n++;
  return n;
}

function kingSquare(chess: Chess, color: Color): Square | null {
  return chess.findPiece({ type: 'k', color })[0] ?? null;
}

function kingZone(k: Square): Square[] {
  const out: Square[] = [];
  const f = fileOf(k);
  const r = rankOf(k);
  for (let df = -1; df <= 1; df++)
    for (let dr = -1; dr <= 1; dr++) {
      const nf = f + df;
      const nr = r + dr;
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(sq(nf, nr));
    }
  return out;
}

function zoneAttacks(chess: Chess, by: Color) {
  const k = kingSquare(chess, opp(by));
  if (!k) return 0;
  let n = 0;
  for (const s of kingZone(k)) n += chess.attackers(s, by).length;
  return n;
}

/** Number of legal moves `color` would have in this position (null-move style). */
function mobilityOf(chess: Chess, color: Color) {
  if (chess.turn() === color) return chess.moves().length;
  const parts = chess.fen().split(' ');
  parts[1] = color;
  parts[3] = '-';
  try {
    const c = new Chess(parts.join(' '), { skipValidation: true });
    return c.moves().length;
  } catch {
    return 0;
  }
}

/** Game phase: 1 = opening/middlegame with all pieces, 0 = bare endgame. */
export function phaseOf(chess: Chess) {
  return Math.min(1, nonPawnMaterial(chess) / 62);
}

function isPassed(chess: Chess, s: Square, color: Color) {
  const f = fileOf(s);
  const r = rankOf(s);
  const dir = color === 'w' ? 1 : -1;
  for (let df = -1; df <= 1; df++) {
    const nf = f + df;
    if (nf < 0 || nf > 7) continue;
    for (let nr = r + dir; nr >= 0 && nr < 8; nr += dir) {
      const p = chess.get(sq(nf, nr));
      if (p && p.type === 'p' && p.color !== color) return false;
    }
  }
  return true;
}

function pawnStructurePenalty(chess: Chess, color: Color) {
  const files = new Array(8).fill(0);
  for (const row of chess.board()) for (const p of row) if (p && p.type === 'p' && p.color === color) files[fileOf(p.square)]++;
  let pen = 0;
  for (let f = 0; f < 8; f++) {
    if (files[f] > 1) pen += files[f] - 1; // doubled
    if (files[f] > 0 && (f === 0 || files[f - 1] === 0) && (f === 7 || files[f + 1] === 0)) pen += files[f] * 0.7; // isolated
  }
  return pen;
}

function canBeHitByPawn(chess: Chess, s: Square, color: Color) {
  // can an enemy pawn ever attack this square (pawns on adjacent files further up)?
  const f = fileOf(s);
  const r = rankOf(s);
  const enemyDir = color === 'w' ? -1 : 1; // direction enemy pawns move
  for (const df of [-1, 1]) {
    const nf = f + df;
    if (nf < 0 || nf > 7) continue;
    for (let nr = r - enemyDir; nr >= 0 && nr < 8; nr -= enemyDir) {
      const p = chess.get(sq(nf, nr));
      if (p && p.type === 'p' && p.color !== color) return true;
    }
  }
  return false;
}

function playUci(chess: Chess, uci: string): Move | null {
  try {
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
  } catch {
    return null;
  }
}

/**
 * @param fen position before the move
 * @param uci the candidate move
 * @param pv engine principal variation starting with the candidate (may be just [uci])
 */
export function extractFeatures(fen: string, uci: string, pv: string[] = [uci]): Features {
  const before = new Chess(fen);
  const me = before.turn();
  const them = opp(me);
  const f: Features = {};

  const after = new Chess(fen);
  const mv = playUci(after, uci);
  if (!mv) return f;

  const phase = phaseOf(before);
  const fullmove = parseInt(fen.split(' ')[5] || '1', 10);
  const piece = mv.piece;

  if (mv.captured) f.capture = PIECE_VALUE[mv.captured] / 9;
  if (mv.promotion) f.promotion = 1;
  if (after.inCheck()) f.check = 1;
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) f.castle = 1;

  // --- material along the principal variation (sacrifices, trades) ---
  const m0 = materialOf(before, me) - materialOf(before, them);
  const sim = new Chess(fen);
  const bal: number[] = [];
  const line = pv[0] === uci ? pv : [uci, ...pv];
  let checksCaps = 0;
  for (let i = 0; i < Math.min(line.length, 6); i++) {
    const m = playUci(sim, line[i]);
    if (!m) break;
    if (m.captured || sim.inCheck()) checksCaps++;
    bal.push(materialOf(sim, me) - materialOf(sim, them));
  }
  if (bal.length >= 3) {
    // deficit that persists after the opponent's reply and our follow-up
    const d1 = m0 - bal[1];
    const d2 = m0 - bal[2];
    const sac = Math.min(d1, d2);
    if (sac >= 0.9) f.sacrifice = Math.min(sac, 9) / 3;
  } else if (bal.length === 2) {
    const d1 = m0 - bal[1];
    if (d1 >= 2.5) f.sacrifice = Math.min(d1, 9) / 3;
  }
  f.sharpness = checksCaps / Math.max(3, Math.min(line.length, 6));

  const npmBefore = nonPawnMaterial(before);
  const npmAfter = nonPawnMaterial(sim);
  const reduction = npmBefore - npmAfter;
  if (reduction > 0) f.trade = Math.min(reduction / 6, 2);
  if (countPieces(before, 'w', 'q') + countPieces(before, 'b', 'q') >= 2 && countPieces(sim, 'w', 'q') + countPieces(sim, 'b', 'q') === 0)
    f.queenTrade = 1;

  // imbalance after the variation: different minor/major composition
  const comp = (c: Chess, col: Color) => [countPieces(c, col, 'n'), countPieces(c, col, 'b'), countPieces(c, col, 'r'), countPieces(c, col, 'q')];
  const cm = comp(sim, me);
  const ct = comp(sim, them);
  const imbBefore = comp(before, me).some((v, i) => v !== comp(before, them)[i]);
  const imbAfter = cm.some((v, i) => v !== ct[i]);
  if (imbAfter && !imbBefore) f.imbalance = 1;
  else if (imbAfter) f.imbalance = 0.4;

  // bishop pair
  if (countPieces(before, me, 'b') >= 2 && countPieces(sim, me, 'b') < 2 && countPieces(sim, them, 'b') >= countPieces(sim, me, 'b'))
    f.losesBishopPair = 1;

  // pawn structure after the variation
  const sp = pawnStructurePenalty(sim, me) - pawnStructurePenalty(before, me);
  if (sp > 0) f.structureDamage = Math.min(sp, 3);

  // --- king attack ---
  const zb = zoneAttacks(before, me);
  const za = zoneAttacks(after, me);
  if (za > zb) f.kingPressure = Math.min((za - zb) / 2, 2);
  const ek = kingSquare(before, them);
  if (ek && piece !== 'k' && piece !== 'p') {
    const dd = dist(mv.from, ek) - dist(mv.to, ek);
    if (dd !== 0) f.approach = dd / 3;
  }
  if (piece === 'p' && ek) {
    const kf = fileOf(ek);
    const enemyCastled = kf <= 2 || kf >= 5;
    if (enemyCastled && Math.abs(fileOf(mv.to) - kf) <= 1 && relRank(ek, them) <= 1) {
      f.pawnStorm = 0.6 + 0.2 * Math.max(0, relRank(mv.to, me) - 2);
    }
  }

  // --- own king safety ---
  const myK = kingSquare(before, me);
  if (piece === 'k' && !f.castle) {
    if (phase > 0.45) f.kingWalk = 1;
    else {
      // endgame: king should centralize / become active
      const c = (s: Square) => Math.max(Math.abs(fileOf(s) - 3.5), Math.abs(rankOf(s) - 3.5));
      f.kingActivity = (c(mv.from) - c(mv.to)) * (1 - phase);
    }
  }
  if (piece === 'p' && myK && phase > 0.5 && relRank(myK, me) === 0) {
    const kf = fileOf(myK);
    if ((kf <= 2 || kf >= 5) && Math.abs(fileOf(mv.from) - kf) <= 1 && relRank(mv.from, me) === 1) f.shieldWeaken = 1;
  }

  // --- piece play ---
  if (piece !== 'p' && piece !== 'k') {
    const dr = relRank(mv.to, me) - relRank(mv.from, me);
    if (dr < 0 && !mv.captured) f.retreat = Math.min(-dr, 3) / 2;
    if ((piece === 'n' || piece === 'b') && relRank(mv.from, me) === 0 && fullmove <= 14) f.development = 1;
    if (piece === 'q' && fullmove <= 7) f.earlyQueen = 1;
    if (piece === 'n' && (fileOf(mv.to) === 0 || fileOf(mv.to) === 7)) f.rim = 1;
    if ((piece === 'n' || piece === 'b') && relRank(mv.to, me) >= 3 && relRank(mv.to, me) <= 5) {
      const defendedByPawn = after.attackers(mv.to, me).some((s) => after.get(s)?.type === 'p');
      if (defendedByPawn && !canBeHitByPawn(after, mv.to, me)) f.outpost = 1;
    }
    if (piece === 'r' && relRank(mv.to, me) === 2 && relRank(mv.from, me) === 0 && phase > 0.5) f.weird = 0.8; // rook lift
    if (piece === 'q' && fullmove <= 5) f.weird = (f.weird ?? 0) + 0.6;
  }
  if (piece === 'k' && phase > 0.6 && !f.castle) f.weird = (f.weird ?? 0) + 1;

  if (piece === 'p') {
    f.pawnMove = 1;
    const to = mv.to;
    const rr = relRank(to, me);
    if (['d', 'e'].includes(to[0]) && (rr === 3 || rr === 4)) f.centerPawn = 1;
    if (isPassed(after, to, me) && rr >= 3) f.passedPush = (rr - 2) / 3;
    if ((to[0] === 'a' || to[0] === 'h' || to[0] === 'g' || to[0] === 'b') && fullmove <= 10 && !f.pawnStorm) f.weird = (f.weird ?? 0) + 0.5;
  }
  if (relRank(mv.to, me) >= 4 && piece !== 'k') f.crossesMid = 1;

  // --- threats: moved piece attacks something valuable or undefended ---
  if (!after.isCheckmate()) {
    let threat = 0;
    for (const m of mobilityTargets(after, mv.to, me)) {
      const target = after.get(m);
      if (!target || target.color !== them || target.type === 'k') continue;
      const defended = after.attackers(m, them).length > 0;
      if (PIECE_VALUE[target.type] > PIECE_VALUE[piece] || !defended) threat = Math.max(threat, PIECE_VALUE[target.type] / 5);
    }
    if (threat) f.threat = Math.min(threat, 1.8);
  }

  // --- mobility / restriction ---
  const myMobB = mobilityOf(before, me);
  const myMobA = mobilityOf(after, me);
  f.mobility = (myMobA - myMobB) / 10;
  const thMobB = mobilityOf(before, them);
  const thMobA = after.moves().length;
  f.restrict = (thMobB - thMobA) / 10;

  return f;
}

/** Squares attacked by the piece on `from` (pseudo, via a turn-flipped position). */
function mobilityTargets(chess: Chess, from: Square, color: Color): Square[] {
  const parts = chess.fen().split(' ');
  parts[1] = color;
  parts[3] = '-';
  try {
    const c = new Chess(parts.join(' '), { skipValidation: true });
    return c.moves({ square: from, verbose: true }).filter((m) => m.captured).map((m) => m.to);
  } catch {
    return [];
  }
}

export function styleBonus(features: Features, weights: Partial<Record<FeatureName, number>>) {
  let s = 0;
  for (const k in weights) {
    const v = features[k as FeatureName];
    if (v) s += v * (weights[k as FeatureName] ?? 0);
  }
  return s;
}
