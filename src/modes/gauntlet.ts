// Roguelike mode: endless opponents that keep getting stronger, three lives,
// and a boon to pick after every win.

import { newId, read, write } from '../lib/storage';
import { BOTS, MAX_ELO } from '../bots/personalities';

export type BoonId = 'life' | 'hints' | 'undo' | 'white' | 'dodge' | 'scout';

export const BOONS: Record<BoonId, { icon: string; title: string; text: string }> = {
  life: { icon: '❤️', title: 'Extra life', text: '+1 life (up to 5).' },
  hints: { icon: '💡', title: 'Two hints', text: '+2 hint tokens to use in any game.' },
  undo: { icon: '↩️', title: 'Second chance', text: '+1 takeback token.' },
  white: { icon: '♔', title: 'First move', text: 'You play White in the next game.' },
  dodge: { icon: '🛡️', title: 'Breather', text: 'The next opponent is 150 Elo weaker.' },
  scout: { icon: '🔭', title: 'Scouting report', text: 'Pick the next opponent yourself, from three choices.' },
};

export const DIFFICULTIES = [
  { id: 'easy', label: 'Easy', startElo: 500 },
  { id: 'normal', label: 'Normal', startElo: 900 },
  { id: 'hard', label: 'Hard', startElo: 1300 },
  { id: 'brutal', label: 'Brutal', startElo: 1700 },
] as const;
export type DifficultyId = (typeof DIFFICULTIES)[number]['id'];

export const ELO_STEP = 100;
export const MAX_LIVES = 5;

export interface Opponent {
  botId: string;
  elo: number;
  color: 'w' | 'b';
}

export interface RunEntry {
  botId: string;
  elo: number;
  result: 'w' | 'd' | 'l';
  gameId: string;
}

export interface GauntletRun {
  id: string;
  started: number;
  difficulty: DifficultyId;
  /** the Elo the "ladder" has reached; opponents are drawn around it */
  elo: number;
  lives: number;
  hints: number;
  takebacks: number;
  history: RunEntry[];
  next: Opponent;
  /** boons offered after a win, waiting for the player's pick */
  boonChoice: BoonId[] | null;
  /** opponents offered by the scouting boon */
  scoutChoice: Opponent[] | null;
  over: boolean;
}

export interface GauntletBest {
  wins: number;
  bestElo: number;
  date: number;
}

const K_RUN = 'cr.gauntlet.v1';
const K_BEST = 'cr.gauntletbest.v1';

export function loadRun(): GauntletRun | null {
  return read<GauntletRun | null>(K_RUN, null);
}
export function saveRun(r: GauntletRun | null) {
  if (r) write(K_RUN, r);
  else localStorage.removeItem(K_RUN);
}
export function loadBest(): Partial<Record<DifficultyId, GauntletBest>> {
  return read<Partial<Record<DifficultyId, GauntletBest>>>(K_BEST, {});
}

const POOL = () => BOTS.map((b) => b.id);

function pickOpponent(run: Pick<GauntletRun, 'history' | 'elo'>, exclude: string[] = [], forceWhite = false, eloDelta = 0): Opponent {
  const recent = run.history.slice(-4).map((h) => h.botId);
  let pool = POOL().filter((id) => !recent.includes(id) && !exclude.includes(id));
  // the engine only shows up once things get serious
  if (run.elo < 1600) pool = pool.filter((id) => id !== 'unit7');
  if (run.elo > 1500) pool = pool.filter((id) => id !== 'mila');
  if (!pool.length) pool = POOL();
  const botId = pool[Math.floor(Math.random() * pool.length)];
  const jitter = Math.round((Math.random() * 2 - 1) * 2) * 25; // -50..+50
  const elo = clampElo(run.elo + jitter + eloDelta);
  return { botId, elo, color: forceWhite ? 'w' : Math.random() < 0.5 ? 'w' : 'b' };
}

function clampElo(e: number) {
  return Math.max(400, Math.min(MAX_ELO, Math.round(e / 25) * 25));
}

export function newRun(difficulty: DifficultyId): GauntletRun {
  const startElo = DIFFICULTIES.find((d) => d.id === difficulty)!.startElo;
  const base = { history: [] as RunEntry[], elo: startElo };
  const run: GauntletRun = {
    id: newId(),
    started: Date.now(),
    difficulty,
    elo: startElo,
    lives: 3,
    hints: 1,
    takebacks: 1,
    history: [],
    next: pickOpponent(base),
    boonChoice: null,
    scoutChoice: null,
    over: false,
  };
  saveRun(run);
  return run;
}

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export function winsOf(run: GauntletRun) {
  return run.history.filter((h) => h.result === 'w').length;
}
export function bestEloOf(run: GauntletRun) {
  return Math.max(0, ...run.history.filter((h) => h.result === 'w').map((h) => h.elo));
}

/** Applies a finished game to the run. Returns the updated run (already saved). */
export function applyResult(run: GauntletRun, entry: RunEntry): GauntletRun {
  if (run.over || run.history.some((h) => h.gameId === entry.gameId)) return run;
  const next: GauntletRun = { ...run, history: [...run.history, entry], boonChoice: null, scoutChoice: null };
  if (entry.result === 'w') {
    next.elo = clampElo(run.elo + ELO_STEP);
    const options = (Object.keys(BOONS) as BoonId[]).filter((b) => b !== 'life' || run.lives < MAX_LIVES);
    next.boonChoice = shuffle(options).slice(0, 3);
  } else if (entry.result === 'd') {
    next.elo = clampElo(run.elo + ELO_STEP / 2);
  } else {
    next.lives = run.lives - 1;
  }
  if (next.lives <= 0) {
    next.over = true;
    recordBest(next);
  } else {
    next.next = pickOpponent(next);
  }
  saveRun(next);
  return next;
}

export function chooseBoon(run: GauntletRun, boon: BoonId): GauntletRun {
  const next: GauntletRun = { ...run, boonChoice: null };
  switch (boon) {
    case 'life':
      next.lives = Math.min(MAX_LIVES, run.lives + 1);
      break;
    case 'hints':
      next.hints = run.hints + 2;
      break;
    case 'undo':
      next.takebacks = run.takebacks + 1;
      break;
    case 'white':
      next.next = { ...run.next, color: 'w' };
      break;
    case 'dodge':
      next.next = { ...run.next, elo: clampElo(run.next.elo - 150) };
      break;
    case 'scout': {
      const a = pickOpponent(run);
      const b = pickOpponent(run, [a.botId]);
      const c = pickOpponent(run, [a.botId, b.botId]);
      next.scoutChoice = [a, b, c];
      break;
    }
  }
  saveRun(next);
  return next;
}

export function chooseScouted(run: GauntletRun, o: Opponent): GauntletRun {
  const next = { ...run, next: o, scoutChoice: null };
  saveRun(next);
  return next;
}

export function spendToken(run: GauntletRun, kind: 'hints' | 'takebacks'): GauntletRun | null {
  if (run[kind] <= 0) return null;
  const next = { ...run, [kind]: run[kind] - 1 };
  saveRun(next);
  return next;
}

function recordBest(run: GauntletRun) {
  const best = loadBest();
  const wins = winsOf(run);
  const prev = best[run.difficulty];
  if (!prev || wins > prev.wins || (wins === prev.wins && bestEloOf(run) > prev.bestElo)) {
    best[run.difficulty] = { wins, bestElo: bestEloOf(run), date: Date.now() };
    write(K_BEST, best);
  }
}

export function giveUp(run: GauntletRun) {
  const next = { ...run, over: true, lives: 0, boonChoice: null, scoutChoice: null };
  recordBest(next);
  saveRun(next);
  return next;
}
