import { Chess } from 'chess.js';
import type { GameRecord } from './storage';

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function pgnDate(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

export function toPgn(g: GameRecord): string {
  const c = new Chess(g.startFen);
  const event = !g.botId
    ? 'Imported game'
    : g.mode?.kind === 'ladder'
      ? `Chess Rivals Tower, floor ${g.mode.level + 1}`
      : g.mode?.kind === 'gauntlet'
        ? `Chess Rivals Gauntlet, round ${g.mode.round}`
        : 'Chess Rivals casual game';
  c.setHeader('Event', event);
  c.setHeader('Site', 'Chess Rivals (offline)');
  c.setHeader('Date', pgnDate(g.date));
  c.setHeader('White', g.white);
  c.setHeader('Black', g.black);
  c.setHeader('Result', g.result);
  if (g.opening) c.setHeader('Opening', g.opening);
  if (!g.fromInitial) {
    c.setHeader('SetUp', '1');
    c.setHeader('FEN', g.startFen);
  }
  for (const u of g.uci) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
  let pgn = c.pgn({ maxWidth: 80 });
  if (!pgn.trim().endsWith(g.result)) pgn = pgn.trim() + ' ' + g.result;
  return pgn;
}

/** File name for a text export, e.g. "2026-12-11 You vs Blaze (1400).txt" */
export function exportFileName(g: GameRecord, ext = 'txt') {
  const d = new Date(g.date);
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const clean = (s: string) => s.replace(/[^\w ()+-]/g, '').trim();
  return `${date} ${clean(g.white)} vs ${clean(g.black)}.${ext}`;
}

export function allGamesText(games: GameRecord[]) {
  return games
    .filter((g) => g.uci.length > 0)
    .map((g) => toPgn(g))
    .join('\n\n');
}

export interface ParsedImport {
  startFen: string;
  fromInitial: boolean;
  san: string[];
  uci: string[];
  white: string;
  black: string;
  result: GameRecord['result'];
}

/** Parses a PGN, or a bare FEN (starting an empty game from that position). */
export function parseImport(text: string): ParsedImport {
  const t = text.trim();
  if (/^[rnbqkpRNBQKP1-8]+(\/[rnbqkpRNBQKP1-8]+){7}\s+[wb]/.test(t)) {
    const c = new Chess(t);
    return { startFen: c.fen(), fromInitial: false, san: [], uci: [], white: 'White', black: 'Black', result: '*' };
  }
  const c = new Chess();
  c.loadPgn(t);
  const headers = c.getHeaders();
  const hist = c.history({ verbose: true });
  const startFen = headers.FEN || INITIAL_FEN;
  const res = headers.Result as GameRecord['result'];
  return {
    startFen,
    fromInitial: !headers.FEN || headers.FEN === INITIAL_FEN,
    san: hist.map((m) => m.san),
    uci: hist.map((m) => m.from + m.to + (m.promotion ?? '')),
    white: headers.White && headers.White !== '?' ? headers.White : 'White',
    black: headers.Black && headers.Black !== '?' ? headers.Black : 'Black',
    result: ['1-0', '0-1', '1/2-1/2'].includes(res) ? res : '*',
  };
}
