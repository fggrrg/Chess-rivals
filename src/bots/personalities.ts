import type { FeatureName } from './features';

export interface BotPersonality {
  id: string;
  name: string;
  title: string; // short tagline
  avatar: string; // emoji
  color: string; // accent colour for the card
  bio: string;
  defaultElo: number;
  /** Style weights, in "win-probability points" per feature unit. */
  weights: Partial<Record<FeatureName, number>>;
  /** How strongly style overrides objectivity (1 = normal). */
  styleStrength: number;
  /** Extra randomness on top of the Elo-based temperature. */
  chaos: number;
  /** Internal strength bonus that compensates for risky style choices, so the slider stays honest. */
  eloBoost?: number;
  /** Opening tag affinities for the bot's repertoire. */
  openings: Record<string, number>;
  /** 0..1, how likely the bot sticks to its book in the opening. */
  bookLoyalty: number;
  /** If true, the bot plays errors like an engine (noise), not like a human. */
  engineLike?: boolean;
  /** Copies (mirrors) the opponent's last move whenever that is reasonable. */
  mimic?: boolean;
  /** Warns you after a blunder and offers a takeback. */
  coach?: boolean;
  /** Offers draws itself in quiet, balanced positions. */
  offersDraws?: boolean;
  /** Shown as a small tag on the card */
  isNew?: boolean;
  /** Radar stats for the profile card (0..5) */
  stats: { attack: number; defense: number; tactics: number; strategy: number; risk: number };
  drawAcceptance: number; // 0..1
  resigns: boolean;
  lines: {
    greet: string[];
    win: string[];
    lose: string[];
    draw: string[];
    blunderByPlayer: string[];
    sacrifice: string[];
    check: string[];
    losingBadly: string[];
    winningBig: string[];
  };
}

export const BOTS: BotPersonality[] = [
  {
    id: 'alex',
    name: 'Alex',
    title: 'The Balanced',
    avatar: '🙂',
    color: '#4f8cff',
    bio: 'A friendly all-rounder. Develops pieces, castles, takes free material and plays sensible, human chess. The perfect sparring partner.',
    defaultElo: 1000,
    weights: { development: 1.5, castle: 2, earlyQueen: -1.5, kingWalk: -2.5, centerPawn: 0.8, capture: 1.0 },
    styleStrength: 0.8,
    chaos: 0,
    openings: { quiet: 1, solid: 1, positional: 1, offbeat: -0.9, gambit: -0.4 },
    bookLoyalty: 0.85,
    stats: { attack: 3, defense: 3, tactics: 3, strategy: 3, risk: 2 },
    drawAcceptance: 0.5,
    resigns: false,
    lines: {
      greet: ["Hi! Let's have a good game.", 'Ready when you are. Good luck!', 'Nice to meet you. Shall we?'],
      win: ['Good game! That was fun.', 'GG! Want a rematch?'],
      lose: ['Well played, you got me!', 'Nice game, you deserved that one.'],
      draw: ['A fair result, I think.', 'Balanced to the end!'],
      blunderByPlayer: ['Oh, are you sure about that?', 'Hmm, I think I can take that.'],
      sacrifice: ["Let's try something!"],
      check: ['Check!'],
      losingBadly: ["This isn't going great for me..."],
      winningBig: ['Things are going my way!'],
    },
  },
  {
    id: 'bastion',
    name: 'Bastion',
    title: 'The Wall',
    avatar: '🛡️',
    color: '#7b8fa6',
    bio: 'Safety first. Castles early, trades pieces whenever possible and builds fortresses. Will happily take a draw. Getting through him takes patience.',
    defaultElo: 1200,
    weights: {
      castle: 3.5, trade: 3.0, queenTrade: 3.5, retreat: 1.2, kingWalk: -4, shieldWeaken: -3.5, sacrifice: -6,
      pawnStorm: -2.5, crossesMid: -0.8, restrict: 1.0, structureDamage: -1.5, sharpness: -2.5, check: -0.5, imbalance: -1.2,
    },
    styleStrength: 1.2,
    chaos: 0,
    eloBoost: 60,
    openings: { solid: 4, quiet: 2.5, positional: 1, gambit: -1, sharp: -1, aggressive: -0.9, offbeat: -1 },
    bookLoyalty: 0.95,
    stats: { attack: 1, defense: 5, tactics: 2, strategy: 3, risk: 0 },
    drawAcceptance: 0.95,
    offersDraws: true,
    resigns: false,
    lines: {
      greet: ['Patience wins games.', "Let's keep things nice and safe.", 'Slow and steady.'],
      win: ['Solid play pays off.', 'You overextended. It happens.'],
      lose: ['You found a way through. Impressive.', 'My walls have fallen...'],
      draw: ['A draw. Perfectly acceptable.', 'Nobody lost. I call that a success.'],
      blunderByPlayer: ['Thank you, I will take that. Carefully.'],
      sacrifice: ['...I really did not want to do that.'],
      check: ['Check. Calm down.'],
      losingBadly: ['Hold the line... hold the line...'],
      winningBig: ["Now let's trade everything."],
    },
  },
  {
    id: 'blaze',
    name: 'Blaze',
    title: 'The Attacker',
    avatar: '🔥',
    color: '#ff5a36',
    bio: 'All gas, no brakes. Throws pawns at your king, sacrifices pieces and never, ever trades queens. Defend well or burn.',
    defaultElo: 1200,
    weights: {
      kingPressure: 3.2, approach: 1.8, check: 2.6, sacrifice: 3.2, pawnStorm: 3.0, threat: 1.5, trade: -2.6, queenTrade: -6,
      retreat: -2.5, crossesMid: 1.2, sharpness: 2.2, castle: 0.5,
    },
    styleStrength: 1.4,
    chaos: 0.1,
    eloBoost: 80,
    openings: { aggressive: 4, gambit: 3, sharp: 2, solid: -0.8, quiet: -1 },
    bookLoyalty: 0.9,
    stats: { attack: 5, defense: 1, tactics: 4, strategy: 2, risk: 5 },
    drawAcceptance: 0.05,
    resigns: false,
    lines: {
      greet: ['Hope your king likes heat. 🔥', "I'm coming for your king!", 'Defend yourself!'],
      win: ['BURNED! 🔥', 'Attack always wins!'],
      lose: ['Next time the attack goes through...', 'Ugh. Defended. Fine.'],
      draw: ['A draw?! That feels like losing.'],
      blunderByPlayer: ['Ooh, a gift! 🔥'],
      sacrifice: ['Material is temporary, attacks are forever!', 'Take it. I dare you.', 'Sacrifice time!'],
      check: ['Check! Run!', 'Your king is getting warm.'],
      losingBadly: ["I'll go down swinging!"],
      winningBig: ['The fire spreads!'],
    },
  },
  {
    id: 'vex',
    name: 'Vex',
    title: 'The Tactician',
    avatar: '🦊',
    color: '#f2a93b',
    bio: 'A tricky fox. Loves forks, pins and forcing lines. Picks the sharpest, most complicated continuation and waits for you to slip.',
    defaultElo: 1400,
    weights: { capture: 2.4, check: 2.2, threat: 3.2, sharpness: 3.4, sacrifice: 1.5, imbalance: 1.2, trade: -0.5, retreat: -1.0, restrict: 0.5 },
    styleStrength: 1.2,
    chaos: 0.05,
    eloBoost: 40,
    openings: { sharp: 3, dynamic: 1.5, gambit: 1.5, quiet: -1, solid: -0.5 },
    bookLoyalty: 0.85,
    stats: { attack: 4, defense: 2, tactics: 5, strategy: 2, risk: 4 },
    drawAcceptance: 0.2,
    resigns: false,
    lines: {
      greet: ['Watch your pieces. All of them.', "Let's make this complicated.", 'I see tricks everywhere.'],
      win: ['Tactics flow from a superior position... or from your mistakes.', 'Gotcha!'],
      lose: ['You saw through my tricks. Respect.', 'Hm. Outfoxed.'],
      draw: ['All the tricks cancelled out.'],
      blunderByPlayer: ['Hehe. I saw that.', 'Did you check all the forks?'],
      sacrifice: ["It's not a sacrifice if it works."],
      check: ['Check. And what about the rest?', 'Check!'],
      losingBadly: ['Still looking for a trick...'],
      winningBig: ['Everything is hanging, my friend.'],
    },
  },
  {
    id: 'professor',
    name: 'Professor Hale',
    title: 'The Strategist',
    avatar: '🎓',
    color: '#3fb68b',
    bio: 'Plays slow, deep positional chess: outposts, healthy pawns, the bishop pair and squeezing you square by square. Hates "cheap tricks".',
    defaultElo: 1600,
    weights: {
      outpost: 3.0, structureDamage: -3.0, losesBishopPair: -2.2, restrict: 2.2, mobility: 1.4, centerPawn: 1.5, development: 1.5,
      sharpness: -1.5, sacrifice: -1.5, kingWalk: -2.5, earlyQueen: -2.5, castle: 1.5, rim: -1.5, weird: -2,
    },
    styleStrength: 1.0,
    chaos: 0,
    openings: { positional: 4, solid: 1.5, quiet: 0.5, gambit: -1, offbeat: -1, sharp: -0.6 },
    bookLoyalty: 0.95,
    stats: { attack: 2, defense: 4, tactics: 3, strategy: 5, risk: 1 },
    drawAcceptance: 0.4,
    resigns: true,
    lines: {
      greet: ['Shall we begin the lesson?', 'Every pawn move is a commitment. Remember that.', 'Pieces belong on good squares.'],
      win: ['A lesson in prophylaxis. Class dismissed.', 'Small advantages accumulate.'],
      lose: ['Excellent play. You have earned high marks.', 'I resign. A well-deserved win.'],
      draw: ['A balanced game, as theory predicts.'],
      blunderByPlayer: ['Hmm. Rather careless, no?'],
      sacrifice: ['A positional sacrifice. Long-term compensation.'],
      check: ['Check.'],
      losingBadly: ['I may have misjudged this structure.'],
      winningBig: ['Note how your pieces have no good squares.'],
    },
  },
  {
    id: 'nova',
    name: 'Nova',
    title: 'The Dynamo',
    avatar: '⚡',
    color: '#9b6bff',
    bio: 'Initiative above everything. Activates pieces, opens lines, creates imbalances and keeps the position bubbling. Will give a pawn for activity.',
    defaultElo: 1500,
    weights: {
      mobility: 3.0, imbalance: 2.4, threat: 1.6, sacrifice: 1.4, crossesMid: 1.0, retreat: -1.8, trade: -1.2, queenTrade: -2.0,
      sharpness: 1.2, restrict: 1.0, centerPawn: 1.0, development: 1.2,
    },
    styleStrength: 1.2,
    chaos: 0.05,
    eloBoost: 50,
    openings: { dynamic: 4, sharp: 1.5, gambit: 1, quiet: -1, solid: -0.5 },
    bookLoyalty: 0.9,
    stats: { attack: 4, defense: 2, tactics: 4, strategy: 4, risk: 3 },
    drawAcceptance: 0.2,
    resigns: false,
    lines: {
      greet: ['Keep up, if you can! ⚡', 'Static positions are boring.', 'Lets get those pieces moving.'],
      win: ['Initiative wins!', 'Too much energy for you!'],
      lose: ['You absorbed all my energy... nicely done.'],
      draw: ['All that energy, and a draw?'],
      blunderByPlayer: ['Momentum shift!'],
      sacrifice: ['A pawn for the initiative? Always.'],
      check: ['Check! Keep moving!'],
      losingBadly: ['Need more activity... more!'],
      winningBig: ['Feel the pressure? ⚡'],
    },
  },
  {
    id: 'gus',
    name: 'Gambit Gus',
    title: 'The Romantic',
    avatar: '🎩',
    color: '#c9497a',
    bio: 'Lives in the 19th century. Plays only gambits, offers pawns from move one and chases glory over safety. Results may vary.',
    defaultElo: 1100,
    weights: { sacrifice: 4.0, check: 1.5, kingPressure: 2.0, development: 2.0, trade: -1.5, queenTrade: -3, retreat: -1.5, approach: 1.0 },
    styleStrength: 1.4,
    chaos: 0.15,
    eloBoost: 150,
    openings: { gambit: 8, aggressive: 2, sharp: 1, solid: -1, quiet: -1, positional: -0.9 },
    bookLoyalty: 1,
    stats: { attack: 5, defense: 1, tactics: 3, strategy: 1, risk: 5 },
    drawAcceptance: 0.1,
    resigns: false,
    lines: {
      greet: ['Pawns? Who needs pawns!', 'A gentleman always offers a gambit. 🎩', "Let's play like it's 1851!"],
      win: ['Glory to the romantic era!', 'A brilliancy, if I may say so.'],
      lose: ['A noble defeat! I regret nothing.', 'Alas, the gambit was refuted.'],
      draw: ['A draw? How unromantic.'],
      blunderByPlayer: ['Splendid! A gift for an old gentleman.'],
      sacrifice: ['Take it, take it! 🎩', 'Another offering!', 'Accept the gambit, I insist!'],
      check: ['Check, my good sir!'],
      losingBadly: ['Perhaps one pawn too many...'],
      winningBig: ['Fortune favours the bold!'],
    },
  },
  {
    id: 'edna',
    name: 'Endgame Edna',
    title: 'The Simplifier',
    avatar: '👵',
    color: '#d8a657',
    bio: "Wants the queens off as fast as possible, then grinds you down with her king and passed pawns. Don't underestimate the endgame.",
    defaultElo: 1300,
    weights: { trade: 3.5, queenTrade: 5.0, passedPush: 3.0, kingActivity: 3.0, sacrifice: -2.5, sharpness: -1.5, structureDamage: -1.5, kingPressure: -0.5 },
    styleStrength: 1.2,
    chaos: 0,
    openings: { quiet: 3, solid: 2.5, positional: 1, sharp: -1, gambit: -1 },
    bookLoyalty: 0.9,
    stats: { attack: 1, defense: 4, tactics: 2, strategy: 4, risk: 1 },
    drawAcceptance: 0.3,
    resigns: false,
    lines: {
      greet: ["Let's get to the good part quickly, dear.", 'The endgame is where games are won.', 'Fewer pieces, fewer problems.'],
      win: ['Endgames, dear. Study them.', 'The little pawn made it all the way!'],
      lose: ['Oh my, well played, youngster.'],
      draw: ['A drawn endgame. Textbook.'],
      blunderByPlayer: ["Oh dear, I'll just take that."],
      sacrifice: ['Simplifying!'],
      check: ['Check, dear.'],
      losingBadly: ['My knitting was more fun than this.'],
      winningBig: ['Now we trade the rest.'],
    },
  },
  {
    id: 'hugo',
    name: 'Hedgehog Hugo',
    title: 'The Counterpuncher',
    avatar: '🦔',
    color: '#8d6e63',
    bio: "Curls up on his first three ranks and lets you come to him. Tons of prophylaxis, no pawn moves beyond the third rank... until you overpress and he strikes back.",
    defaultElo: 1300,
    weights: { crossesMid: -3.0, restrict: 2.8, retreat: 0.5, pawnMove: -0.8, trade: 0.6, castle: 2.0, sharpness: -1.0, structureDamage: -1.5, kingWalk: -3, capture: 0.8 },
    styleStrength: 1.2,
    chaos: 0,
    openings: { quiet: 3, solid: 2, offbeat: 1.5, positional: 1, gambit: -1, aggressive: -1 },
    bookLoyalty: 0.9,
    stats: { attack: 1, defense: 5, tactics: 3, strategy: 3, risk: 1 },
    drawAcceptance: 0.6,
    offersDraws: true,
    resigns: false,
    lines: {
      greet: ['Come and get me. 🦔', "I'll wait. I'm very good at waiting.", 'Spikes out!'],
      win: ['You overpressed. Classic.', 'Counterattack complete!'],
      lose: ['You rolled me up. Well done.'],
      draw: ['Nothing happened. Perfect.'],
      blunderByPlayer: ['There it is. The overextension.'],
      sacrifice: ['Surprise from the hedgehog!'],
      check: ['Poke. Check.'],
      losingBadly: ['Curling into a ball...'],
      winningBig: ['Now the spikes come out!'],
    },
  },
  {
    id: 'charlie',
    name: 'Chaos Charlie',
    title: 'The Wildcard',
    avatar: '🃏',
    color: '#00b8a9',
    bio: 'Nobody knows what Charlie will play. Not even Charlie. Knights on the rim, early king walks, rook lifts and very strange ideas.',
    defaultElo: 900,
    weights: { weird: 4.0, rim: 2.5, sharpness: 1.5, imbalance: 1.8, earlyQueen: 2.0, kingWalk: 1.0, sacrifice: 1.5, development: -0.6 },
    styleStrength: 1.5,
    chaos: 0.6,
    eloBoost: 200,
    openings: { offbeat: 8, gambit: 1.5, quiet: -1, solid: -1, positional: -1 },
    bookLoyalty: 0.8,
    stats: { attack: 3, defense: 1, tactics: 3, strategy: 0, risk: 5 },
    drawAcceptance: 0.5,
    resigns: false,
    lines: {
      greet: ['Rules are more like guidelines. 🃏', 'Let chaos reign!', 'I have a plan. Just kidding.'],
      win: ['Chaos wins again!', 'I have no idea how I won that.'],
      lose: ['That was beautifully weird. GG!'],
      draw: ['A draw? How... orderly.'],
      blunderByPlayer: ['Ooh, chaos is contagious!'],
      sacrifice: ['Why not? 🃏', 'Wheee!'],
      check: ['Surprise check!'],
      losingBadly: ['Plan B: more chaos.'],
      winningBig: ['Even I am surprised.'],
    },
  },
  {
    id: 'mila',
    name: 'Coach Mila',
    title: 'The Mentor',
    avatar: '🧑‍🏫',
    color: '#5ec2e8',
    bio: 'A patient chess coach. Plays clean, principled chess and warns you when you blunder, so you can take the move back and find a better one.',
    defaultElo: 800,
    weights: { development: 2.5, castle: 3, centerPawn: 1.5, earlyQueen: -3, kingWalk: -3, rim: -1.5, weird: -2.5, structureDamage: -1 },
    styleStrength: 1.0,
    chaos: 0,
    openings: { quiet: 2, solid: 2, positional: 1.5, offbeat: -1, gambit: -0.8 },
    bookLoyalty: 0.95,
    coach: true,
    isNew: true,
    stats: { attack: 2, defense: 3, tactics: 3, strategy: 4, risk: 1 },
    drawAcceptance: 0.5,
    resigns: true,
    lines: {
      greet: ['Hi! Take your time and check every move.', 'Remember: develop, castle, connect the rooks.', "Let's learn something today!"],
      win: ['Good effort! Let us look at the review together.', 'You are improving. Check the review!'],
      lose: ['Excellent! You played like a real student of the game.', 'Well done, that was a clean win.'],
      draw: ['A draw against your coach? Not bad at all.'],
      blunderByPlayer: ['Careful, that move has a problem. Want to take it back?', 'Hmm, look again. Something is hanging. Take it back?', 'Stop and check: what does my reply do?'],
      sacrifice: ['Watch this idea closely.'],
      check: ['Check. Always look at checks, captures and threats.'],
      losingBadly: ['You are playing really well!'],
      winningBig: ['Try to find counterplay. Never give up!'],
    },
  },
  {
    id: 'mimi',
    name: 'Mimic Mo',
    title: 'The Copycat',
    avatar: '🪞',
    color: '#e88fd0',
    bio: 'Copies your moves. Literally. Whenever it can mirror what you just played, it will... unless that would lose too much. Can you use that against it?',
    defaultElo: 900,
    weights: { development: 1.0, castle: 1.5, centerPawn: 0.8 },
    styleStrength: 0.8,
    chaos: 0.05,
    eloBoost: 80,
    openings: { quiet: 1, solid: 1 },
    bookLoyalty: 0,
    mimic: true,
    isNew: true,
    stats: { attack: 3, defense: 3, tactics: 2, strategy: 1, risk: 3 },
    drawAcceptance: 0.5,
    resigns: false,
    lines: {
      greet: ['Whatever you do, I do. 🪞', 'Copy... paste.', 'Mirror, mirror on the board...'],
      win: ['I won by copying you. Awkward!', 'Great minds think alike. Mine just a bit better.'],
      lose: ['You broke the mirror! 🪞', 'I should have stopped copying earlier.'],
      draw: ['A perfectly symmetrical result.'],
      blunderByPlayer: ["I'm not copying THAT."],
      sacrifice: ['Hm, I had to stop copying for this one.'],
      check: ['Check! Not a copy this time.'],
      losingBadly: ['Copying you is not working...'],
      winningBig: ['Turns out I copy better than you play!'],
    },
  },
  {
    id: 'unit7',
    name: 'Unit-7',
    title: 'The Engine',
    avatar: '🤖',
    color: '#9aa4b2',
    bio: 'Pure calculation. No style, no emotions, no mercy. At high settings it plays perfect engine chess; at low settings it makes machine-like errors.',
    defaultElo: 2400,
    weights: {},
    styleStrength: 0,
    chaos: 0,
    openings: { positional: 1, sharp: 1, solid: 1 },
    bookLoyalty: 0.6,
    engineLike: true,
    stats: { attack: 4, defense: 4, tactics: 5, strategy: 5, risk: 2 },
    drawAcceptance: 0.3,
    resigns: true,
    lines: {
      greet: ['INITIALIZING. GOOD LUCK, HUMAN.', 'CALCULATING YOUR DEFEAT.', 'GAME SEQUENCE STARTED.'],
      win: ['RESULT: 1-0 IN MY FAVOUR. AS EXPECTED.', 'CHECKMATE. PROCESS COMPLETE.'],
      lose: ['ERROR. UNEXPECTED OUTCOME. RECALIBRATING.', 'RESIGNING. YOU ARE... IMPRESSIVE.'],
      draw: ['EQUILIBRIUM REACHED.'],
      blunderByPlayer: ['EVALUATION CHANGED: +3.0'],
      sacrifice: ['MATERIAL IS IRRELEVANT. EVALUATION IS EVERYTHING.'],
      check: ['CHECK.'],
      losingBadly: ['EVALUATION UNFAVOURABLE.'],
      winningBig: ['FORCED SEQUENCE DETECTED.'],
    },
  },
];

export function getBot(id: string) {
  return BOTS.find((b) => b.id === id) ?? BOTS[0];
}

export function findBot(id: string | null | undefined) {
  return BOTS.find((b) => b.id === id) ?? null;
}

export function eloTier(elo: number) {
  if (elo < 600) return 'Beginner';
  if (elo < 1000) return 'Novice';
  if (elo < 1400) return 'Intermediate';
  if (elo < 1800) return 'Club player';
  if (elo < 2100) return 'Advanced';
  if (elo < 2400) return 'Expert';
  if (elo < 2700) return 'Master';
  return 'Super-GM';
}

export const MIN_ELO = 400;
export const MAX_ELO = 3000;
