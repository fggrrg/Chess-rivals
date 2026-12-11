// Bot-vs-bot simulation. Skipped unless SIM is set, e.g.
//   SIM=elo SIM_GAMES=6 npx vitest run tests/simulate.test.ts
//   SIM=style SIM_BOT=blaze npx vitest run tests/simulate.test.ts
import { describe, it } from 'vitest';
import { Chess } from 'chess.js';
import { NodeEngine } from './nodeEngine';
import { chooseMove, mirrorUci } from '../src/bots/brain';
import { getBot, type BotPersonality } from '../src/bots/personalities';
import { winProb } from '../src/engine/score';
import type { Engine } from '../src/engine/stockfish';

import { appendFileSync } from 'node:fs';
const mode = process.env.SIM;
const log = (s: string) => appendFileSync(process.env.SIM_LOG ?? 'sim.log', s + '\n');

async function playGame(white: [BotPersonality, number], black: [BotPersonality, number], maxPlies = 120) {
  const eng = new NodeEngine() as unknown as Engine;
  const judge = new NodeEngine();
  const c = new Chess();
  const san: string[] = [];
  const mk = () => ({ caps: 0, checks: 0, sacs: 0, castled: false, kingMoves: 0, pawnMoves: 0, queenTradePly: -1, errors: 0, mirrors: 0, trades: 0 });
  const stats = { w: mk(), b: mk() };
  const uciHist: string[] = [];
  while (!c.isGameOver() && san.length < maxPlies) {
    const side = c.turn();
    const [bot, elo] = side === 'w' ? white : black;
    const last = uciHist[uciHist.length - 1] ?? null;
    const d = await chooseMove(eng, c.fen(), san, bot, elo, { lastOpponentUci: last });
    const m = c.move({ from: d.uci.slice(0, 2), to: d.uci.slice(2, 4), promotion: d.uci[4] || undefined });
    san.push(m.san);
    uciHist.push(d.uci);
    const s = stats[side];
    if (last && d.uci === mirrorUci(last)) s.mirrors++;
    if ((d.features.trade ?? 0) > 0) s.trades++;
    if (m.captured) s.caps++;
    if (m.san.includes('+')) s.checks++;
    if ((d.features.sacrifice ?? 0) >= 0.6) s.sacs++;
    if (m.san.startsWith('O-O')) s.castled = true;
    if (m.piece === 'k' && !m.san.startsWith('O-O')) s.kingMoves++;
    if (m.piece === 'p') s.pawnMoves++;
    if (d.source === 'error') s.errors++;
  }
  let result: string;
  if (c.isCheckmate()) result = c.turn() === 'w' ? '0-1' : '1-0';
  else if (c.isGameOver()) result = '1/2';
  else {
    const r = await judge.search(c.fen(), { depth: 12 });
    const sc = r.lines[0]?.score ?? { cp: 0 };
    const ww = c.turn() === 'w' ? winProb(sc) : 100 - winProb(sc);
    result = ww > 75 ? '1-0' : ww < 25 ? '0-1' : '1/2';
  }
  (eng as unknown as NodeEngine).terminate();
  judge.terminate();
  return { result, san, stats, plies: san.length };
}

describe.skipIf(!mode)('simulation', () => {
  it(
    'runs',
    async () => {
      const games = parseInt(process.env.SIM_GAMES ?? '4', 10);
      if (mode === 'elo') {
        const lo = parseInt(process.env.SIM_LO ?? '800', 10);
        const hi = parseInt(process.env.SIM_HI ?? '1600', 10);
        const bot = getBot(process.env.SIM_BOT ?? 'alex');
        let hiScore = 0;
        for (let i = 0; i < games; i++) {
          const hiWhite = i % 2 === 0;
          const g = await playGame(hiWhite ? [bot, hi] : [bot, lo], hiWhite ? [bot, lo] : [bot, hi]);
          const pts = g.result === '1/2' ? 0.5 : (g.result === '1-0') === hiWhite ? 1 : 0;
          hiScore += pts;
          log(`game ${i + 1}: ${hiWhite ? hi : lo} vs ${hiWhite ? lo : hi} -> ${g.result} (${g.plies} plies)  ${g.san.slice(0, 12).join(' ')}`);
        }
        log(`${bot.name} ${hi} scored ${hiScore}/${games} vs ${lo}`);
      } else if (mode === 'style') {
        const bot = getBot(process.env.SIM_BOT ?? 'blaze');
        const elo = parseInt(process.env.SIM_ELO ?? '1500', 10);
        const opp = getBot('alex');
        const agg = { caps: 0, checks: 0, sacs: 0, castled: 0, kingMoves: 0, pawnMoves: 0, plies: 0, score: 0, errors: 0, moves: 0, mirrors: 0, trades: 0 };
        for (let i = 0; i < games; i++) {
          const botWhite = i % 2 === 0;
          const g = await playGame(botWhite ? [bot, elo] : [opp, elo], botWhite ? [opp, elo] : [bot, elo], 80);
          const s = g.stats[botWhite ? 'w' : 'b'];
          agg.caps += s.caps; agg.checks += s.checks; agg.sacs += s.sacs; agg.castled += s.castled ? 1 : 0;
          agg.kingMoves += s.kingMoves; agg.pawnMoves += s.pawnMoves; agg.plies += g.plies; agg.errors += s.errors;
          agg.mirrors += s.mirrors; agg.trades += s.trades;
          agg.moves += Math.ceil(g.plies / 2);
          agg.score += g.result === '1/2' ? 0.5 : (g.result === '1-0') === botWhite ? 1 : 0;
          log(`${bot.name} ${botWhite ? 'W' : 'B'}: ${g.result} ${g.san.slice(0, 16).join(' ')}`);
        }
        const per = (x: number) => (x / agg.moves).toFixed(3);
        log(
          `STYLE ${bot.name}@${elo}: score ${agg.score}/${games} | per move: caps ${per(agg.caps)} checks ${per(agg.checks)} sacs ${per(agg.sacs)} king ${per(agg.kingMoves)} pawns ${per(agg.pawnMoves)} trades ${per(agg.trades)} mirrors ${per(agg.mirrors)} errors ${per(agg.errors)} | castled ${agg.castled}/${games} | avg plies ${(agg.plies / games).toFixed(0)}`,
        );
      }
    },
    60 * 60 * 1000,
  );
});
