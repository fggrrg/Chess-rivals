import { newId, saveCurrent, saveGame, loadCurrent, saveLastBot, type GameMode, type GameRecord } from './storage';
import { INITIAL_FEN } from './pgn';
import type { CustomBotConfig } from '../bots/custom';
import { abandonModeGame } from '../modes/progress';

export function createGame(opts: {
  botId: string;
  botName: string;
  elo: number;
  color: 'w' | 'b' | 'r';
  mode?: GameMode;
  custom?: CustomBotConfig;
}): GameRecord {
  const pc: 'w' | 'b' = opts.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : opts.color;
  const botName = `${opts.botName} (${opts.elo})`;
  return {
    id: newId(),
    date: Date.now(),
    botId: opts.botId,
    elo: opts.elo,
    playerColor: pc,
    white: pc === 'w' ? 'You' : botName,
    black: pc === 'b' ? 'You' : botName,
    startFen: INITIAL_FEN,
    fromInitial: true,
    san: [],
    uci: [],
    result: '*',
    termination: 'ongoing',
    opening: null,
    hintsUsed: 0,
    takebacks: 0,
    mode: opts.mode,
    custom: opts.custom,
  };
}

/** Makes `rec` the current game, archiving (and, in a run, scoring) an unfinished one. */
export function startGame(rec: GameRecord) {
  const current = loadCurrent();
  if (current && current.id !== rec.id && current.result === '*') {
    if (current.mode) abandonModeGame(current);
    else if (current.san.length >= 2) saveGame({ ...current, termination: 'abandoned' });
  }
  saveCurrent(rec);
  if (!rec.mode && rec.botId) saveLastBot(rec.botId);
}
