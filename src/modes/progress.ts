// Bookkeeping when a game ends: "beaten" records, story stars, gauntlet runs.

import { playerWon, recordWin, saveGame, type GameRecord } from '../lib/storage';
import { LEVELS, loadLadder, saveLadder, starsFor } from './ladder';
import { applyResult, loadRun, type GauntletRun } from './gauntlet';

export interface Outcome {
  won: boolean;
  /** first win against this bot, or a win at a higher Elo than before */
  newRecord: boolean;
  ladder?: { level: number; stars: number; prevStars: number; unlockedNext: boolean };
  gauntlet?: GauntletRun;
}

export function onGameFinished(rec: GameRecord): Outcome {
  const won = playerWon(rec);
  const out: Outcome = { won, newRecord: false };
  if (won && rec.botId && rec.elo != null) out.newRecord = recordWin(rec.botId, rec.elo);

  if (rec.mode?.kind === 'ladder') {
    const level = rec.mode.level;
    const p = loadLadder();
    const prevStars = p.stars[level] ?? 0;
    const stars = starsFor(won, rec.hintsUsed, rec.takebacks, rec.uci.length);
    if (stars > prevStars) {
      p.stars[level] = stars;
      saveLadder(p);
    }
    out.ladder = { level, stars, prevStars, unlockedNext: won && prevStars === 0 && level < LEVELS.length - 1 };
  }

  if (rec.mode?.kind === 'gauntlet') {
    const run = loadRun();
    if (run && run.id === rec.mode.runId) {
      const result = rec.result === '1/2-1/2' ? 'd' : won ? 'w' : 'l';
      out.gauntlet = applyResult(run, { botId: rec.botId!, elo: rec.elo ?? 0, result, gameId: rec.id });
    }
  }
  return out;
}

/** An unfinished story/gauntlet game is being replaced by a new game. */
export function abandonModeGame(rec: GameRecord) {
  if (rec.mode?.kind === 'gauntlet') {
    // leaving a gauntlet game counts as a loss
    const done: GameRecord = { ...rec, result: rec.playerColor === 'w' ? '0-1' : '1-0', termination: 'resignation', date: rec.date };
    saveGame(done);
    onGameFinished(done);
  } else if (rec.san.length >= 2) {
    saveGame({ ...rec, termination: 'abandoned' });
  }
}
