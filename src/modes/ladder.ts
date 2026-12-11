// Story mode: "The Rivals Tower". Twenty floors, each guarded by a rival
// that is a little stronger than the last.

import { read, write } from '../lib/storage';

export interface Chapter {
  title: string;
  place: string;
  intro: string;
}

export interface Level {
  chapter: number;
  botId: string;
  elo: number;
  color: 'w' | 'b';
  /** one line of story before the game */
  story: string;
}

export const PROLOGUE =
  'They say that at the top of the Rivals Tower sits Unit-7, a machine that has never lost a game. Twenty rivals guard the floors below it. Every win takes you one floor higher.';

export const EPILOGUE =
  'Unit-7 flickers. "RECALIBRATING... YOU ARE THE NEW CHAMPION OF THE TOWER." The rivals gather below and, for once, they all agree: well played.';

export const CHAPTERS: Chapter[] = [
  { title: 'Chapter 1', place: 'The Park', intro: 'Every journey starts on a park bench. Coach Mila has agreed to show you the ropes.' },
  { title: 'Chapter 2', place: 'The Club', intro: 'Word spreads about the newcomer from the park. The club regulars want to test you.' },
  { title: 'Chapter 3', place: 'The City Open', intro: 'Tournament players now. They are sharper, faster, and they do not forgive mistakes.' },
  { title: 'Chapter 4', place: "The Masters' Hall", intro: 'Old rivals return, stronger than before. They have studied your games.' },
  { title: 'Chapter 5', place: 'The Summit', intro: 'The air is thin. Only the strongest remain, and behind the last door hums Unit-7.' },
];

export const LEVELS: Level[] = [
  { chapter: 0, botId: 'mila', elo: 400, color: 'w', story: 'Mila sets up the pieces. "No pressure. Just play your best."' },
  { chapter: 0, botId: 'alex', elo: 500, color: 'b', story: 'Alex waves you over to the next table. A friendly game?' },
  { chapter: 0, botId: 'charlie', elo: 600, color: 'w', story: 'A stranger in a jester hat claims the bench. Nobody knows what he will play.' },
  { chapter: 0, botId: 'mimi', elo: 700, color: 'b', story: 'The park champion only ever copies his opponents. Can you break the mirror?' },

  { chapter: 1, botId: 'gus', elo: 800, color: 'w', story: 'An old gentleman tips his hat and pushes his f-pawn. Gambits incoming.' },
  { chapter: 1, botId: 'hugo', elo: 900, color: 'b', story: 'Hugo curls up behind his pawns and waits for you to overreach.' },
  { chapter: 1, botId: 'edna', elo: 1000, color: 'w', story: 'Edna puts her knitting aside. "Let us get those queens off, dear."' },
  { chapter: 1, botId: 'bastion', elo: 1100, color: 'b', story: 'The club captain. Nobody has broken through his walls this season.' },

  { chapter: 2, botId: 'vex', elo: 1200, color: 'w', story: 'Vex grins across the board. Every piece of yours is a target.' },
  { chapter: 2, botId: 'nova', elo: 1300, color: 'b', story: 'Nova never sits still. Keep up with the initiative or get swept away.' },
  { chapter: 2, botId: 'blaze', elo: 1400, color: 'w', story: 'Blaze is already eyeing your king. Defend, then strike back.' },
  { chapter: 2, botId: 'professor', elo: 1500, color: 'b', story: 'The tournament favourite. Professor Hale squeezes, square by square.' },

  { chapter: 3, botId: 'edna', elo: 1650, color: 'w', story: 'Edna is back, and her endgames have only gotten sharper.' },
  { chapter: 3, botId: 'vex', elo: 1800, color: 'b', story: 'Vex has prepared new traps, just for you.' },
  { chapter: 3, botId: 'hugo', elo: 1950, color: 'w', story: 'Hugo learned to strike back faster. Overpress at your peril.' },
  { chapter: 3, botId: 'professor', elo: 2100, color: 'b', story: 'The Professor has studied every one of your games. Class is in session.' },

  { chapter: 4, botId: 'nova', elo: 2250, color: 'w', story: 'Nova at full power. The board will be on fire from move one.' },
  { chapter: 4, botId: 'blaze', elo: 2400, color: 'b', story: 'Blaze guards the second-to-last door. No brakes, no mercy.' },
  { chapter: 4, botId: 'bastion', elo: 2550, color: 'w', story: 'The last wall before the machine. Bastion does not give up a single square.' },
  { chapter: 4, botId: 'unit7', elo: 2800, color: 'b', story: '"GREETINGS, CHALLENGER. PROBABILITY OF YOUR VICTORY: 0.3%."' },
];

export interface LadderProgress {
  stars: number[]; // per level, 0..3
}

const K = 'cr.ladder.v1';

export function loadLadder(): LadderProgress {
  const p = read<LadderProgress>(K, { stars: [] });
  return { stars: LEVELS.map((_, i) => p.stars[i] ?? 0) };
}

export function saveLadder(p: LadderProgress) {
  write(K, p);
}

/** index of the highest level that can be played */
export function unlockedUpTo(p: LadderProgress) {
  let i = 0;
  while (i < LEVELS.length - 1 && p.stars[i] > 0) i++;
  return i;
}

export const STAR_RULES = ['Win the game', 'Win without hints or takebacks', 'Win without help in 40 moves or fewer'];

export function starsFor(won: boolean, hints: number, takebacks: number, plies: number) {
  if (!won) return 0;
  if (hints > 0 || takebacks > 0) return 1;
  return plies <= 80 ? 3 : 2;
}
