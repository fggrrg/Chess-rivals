// Local persistence (WebView localStorage, kept on the device).

import type { GameAnalysis } from '../analysis/analyze';
import type { CustomBotConfig } from '../bots/custom';

export type Result = '1-0' | '0-1' | '1/2-1/2' | '*';
export type Termination =
  | 'checkmate'
  | 'resignation'
  | 'stalemate'
  | 'repetition'
  | 'fifty-move'
  | 'insufficient'
  | 'agreement'
  | 'abandoned'
  | 'imported'
  | 'ongoing';

export type GameMode =
  | { kind: 'ladder'; level: number }
  | { kind: 'gauntlet'; runId: string; round: number };

export interface GameRecord {
  id: string;
  date: number;
  botId: string | null; // null for imported games
  elo: number | null;
  playerColor: 'w' | 'b' | null;
  white: string;
  black: string;
  startFen: string;
  fromInitial: boolean;
  san: string[];
  uci: string[];
  result: Result;
  termination: Termination;
  opening: string | null;
  hintsUsed: number;
  takebacks: number;
  analysis?: GameAnalysis;
  /** story ladder / gauntlet game */
  mode?: GameMode;
  /** snapshot of the custom bot's settings (botId 'custom') */
  custom?: CustomBotConfig;
}

export interface Settings {
  boardTheme: string;
  sound: boolean;
  haptics: boolean;
  coordinates: boolean;
  showLegal: boolean;
  analysisDepth: number;
  allowTakebacks: boolean;
  allowHints: boolean;
  autoQueen: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  boardTheme: 'slate',
  sound: true,
  haptics: true,
  coordinates: true,
  showLegal: true,
  analysisDepth: 14,
  allowTakebacks: true,
  allowHints: true,
  autoQueen: false,
};

const K_GAMES = 'cr.games.v1';
const K_CURRENT = 'cr.current.v1';
const K_SETTINGS = 'cr.settings.v1';
const K_BOTELO = 'cr.botelo.v1';
const K_LASTBOT = 'cr.lastbot.v1';
const MAX_GAMES = 400;

export function read<T>(key: string, fallback: T): T {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('storage full?', e);
  }
}

export function loadGames(): GameRecord[] {
  return read<GameRecord[]>(K_GAMES, []);
}

export function saveGame(g: GameRecord) {
  const games = loadGames().filter((x) => x.id !== g.id);
  games.unshift(g);
  games.sort((a, b) => b.date - a.date);
  if (games.length > MAX_GAMES) games.length = MAX_GAMES;
  write(K_GAMES, games);
}

export function getGame(id: string): GameRecord | undefined {
  return loadGames().find((g) => g.id === id);
}

export function deleteGame(id: string) {
  write(K_GAMES, loadGames().filter((g) => g.id !== id));
}

export function clearGames() {
  write(K_GAMES, []);
}

export function loadCurrent(): GameRecord | null {
  return read<GameRecord | null>(K_CURRENT, null);
}
export function saveCurrent(g: GameRecord | null) {
  if (g) write(K_CURRENT, g);
  else localStorage.removeItem(K_CURRENT);
}

export function loadSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K_SETTINGS, {}) };
}
export function saveSettings(s: Settings) {
  write(K_SETTINGS, s);
}

export function loadBotElo(): Record<string, number> {
  return read<Record<string, number>>(K_BOTELO, {});
}
export function saveBotElo(id: string, elo: number) {
  const m = loadBotElo();
  m[id] = elo;
  write(K_BOTELO, m);
}
export function loadLastBot(): string | null {
  return read<string | null>(K_LASTBOT, null);
}
export function saveLastBot(id: string) {
  write(K_LASTBOT, id);
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function playerWon(g: Pick<GameRecord, 'result' | 'playerColor'>) {
  return !!g.playerColor && (g.result === '1-0' || g.result === '0-1') && (g.result === '1-0') === (g.playerColor === 'w');
}

// ---- "beaten" records: highest Elo at which you beat each bot ----
export interface BeatenEntry {
  elo: number; // best (highest) Elo beaten
  date: number;
  wins: number;
}
const K_BEATEN = 'cr.beaten.v1';

export function loadBeaten(): Record<string, BeatenEntry> {
  const stored = read<Record<string, BeatenEntry> | null>(K_BEATEN, null);
  if (stored) return stored;
  // first run: build from the saved games
  const m: Record<string, BeatenEntry> = {};
  for (const g of loadGames()) {
    if (!g.botId || !playerWon(g) || g.elo == null) continue;
    const e = m[g.botId];
    if (!e) m[g.botId] = { elo: g.elo, date: g.date, wins: 1 };
    else {
      e.wins++;
      if (g.elo > e.elo) {
        e.elo = g.elo;
        e.date = g.date;
      }
    }
  }
  write(K_BEATEN, m);
  return m;
}

/** Registers a win; returns true when it is a new record for that bot. */
export function recordWin(botId: string, elo: number): boolean {
  const m = loadBeaten();
  const e = m[botId];
  let record = false;
  if (!e) {
    m[botId] = { elo, date: Date.now(), wins: 1 };
    record = true;
  } else {
    e.wins++;
    if (elo > e.elo) {
      e.elo = elo;
      e.date = Date.now();
      record = true;
    }
  }
  write(K_BEATEN, m);
  return record;
}

export function botRecord(botId: string) {
  let w = 0, d = 0, l = 0;
  for (const g of loadGames()) {
    if (g.botId !== botId || g.result === '*' || !g.playerColor) continue;
    if (g.result === '1/2-1/2') d++;
    else if ((g.result === '1-0') === (g.playerColor === 'w')) w++;
    else l++;
  }
  return { w, d, l };
}
