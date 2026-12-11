// The user-configurable "Custom bot": a few intuitive sliders that are mapped
// onto the same style weights the built-in personalities use.

import type { FeatureName } from './features';
import { findBot, getBot, type BotPersonality } from './personalities';

export interface CustomBotConfig {
  name: string;
  avatar: string;
  color: string;
  elo: number;
  /** all style sliders run 0..10, 5 = neutral */
  aggression: number;
  safety: number;
  tactics: number;
  positional: number;
  simplify: number;
  sacrifices: number;
  chaos: number;
  openings: 'any' | 'solid' | 'gambit' | 'sharp' | 'positional' | 'offbeat';
}

export const DEFAULT_CUSTOM: CustomBotConfig = {
  name: 'My Bot',
  avatar: '🧩',
  color: '#ffb020',
  elo: 1200,
  aggression: 5,
  safety: 5,
  tactics: 5,
  positional: 5,
  simplify: 5,
  sacrifices: 5,
  chaos: 0,
  openings: 'any',
};

export const CUSTOM_AVATARS = ['🧩', '🐉', '🦁', '🐺', '🦉', '🐙', '👾', '🧙', '🥷', '👑', '🐢', '🦈'];
export const CUSTOM_COLORS = ['#ffb020', '#4f8cff', '#ff5a36', '#3fb68b', '#9b6bff', '#e88fd0', '#00b8a9', '#9aa4b2'];

export const CUSTOM_SLIDERS: { key: keyof CustomBotConfig & ('aggression' | 'safety' | 'tactics' | 'positional' | 'simplify' | 'sacrifices' | 'chaos'); label: string; lo: string; hi: string }[] = [
  { key: 'aggression', label: 'Aggression', lo: 'Passive', hi: 'All-out attack' },
  { key: 'safety', label: 'King safety', lo: 'Reckless', hi: 'Bunker' },
  { key: 'tactics', label: 'Tactics', lo: 'Calm', hi: 'Forcing & sharp' },
  { key: 'positional', label: 'Positional play', lo: 'Ignores structure', hi: 'Squeezer' },
  { key: 'simplify', label: 'Trades', lo: 'Keeps pieces', hi: 'Trades everything' },
  { key: 'sacrifices', label: 'Sacrifices', lo: 'Never', hi: 'Loves them' },
  { key: 'chaos', label: 'Chaos', lo: 'Predictable', hi: 'Unhinged' },
];

const OPENING_AFFINITY: Record<CustomBotConfig['openings'], Record<string, number>> = {
  any: { quiet: 1, solid: 1, positional: 1, sharp: 1, dynamic: 1 },
  solid: { solid: 4, quiet: 2.5, gambit: -1, sharp: -1 },
  gambit: { gambit: 8, aggressive: 2, solid: -1, quiet: -1 },
  sharp: { sharp: 3, dynamic: 2, aggressive: 1.5, quiet: -1 },
  positional: { positional: 4, solid: 1.5, gambit: -1, offbeat: -1 },
  offbeat: { offbeat: 8, gambit: 1, quiet: -1, solid: -1 },
};

const K = 'cr.custombot.v1';

export function loadCustom(): CustomBotConfig {
  try {
    const s = localStorage.getItem(K);
    return s ? { ...DEFAULT_CUSTOM, ...JSON.parse(s) } : { ...DEFAULT_CUSTOM };
  } catch {
    return { ...DEFAULT_CUSTOM };
  }
}
export function saveCustom(c: CustomBotConfig) {
  try {
    localStorage.setItem(K, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

export function buildCustomBot(c: CustomBotConfig): BotPersonality {
  const s = (v: number) => (v - 5) / 5; // -1..1
  const w: Partial<Record<FeatureName, number>> = {};
  const add = (f: FeatureName, v: number) => {
    if (v) w[f] = (w[f] ?? 0) + v;
  };
  const a = s(c.aggression);
  add('kingPressure', 3 * a);
  add('approach', 1.8 * a);
  add('pawnStorm', 2.5 * a);
  add('check', 2 * a);
  add('crossesMid', 1.2 * a);
  add('retreat', -2 * a);
  const k = s(c.safety);
  add('castle', 2.5 * k);
  add('kingWalk', -3 * k);
  add('shieldWeaken', -3 * k);
  add('sharpness', -1.2 * k);
  add('restrict', 1.2 * k);
  const t = s(c.tactics);
  add('threat', 3 * t);
  add('sharpness', 3 * t);
  add('capture', 2 * t);
  add('imbalance', 1 * t);
  const p = s(c.positional);
  add('outpost', 3 * p);
  add('structureDamage', -3 * p);
  add('losesBishopPair', -2 * p);
  add('mobility', 1.5 * p);
  add('rim', -1.5 * p);
  add('development', 1.5 * p);
  const tr = s(c.simplify);
  add('trade', 3.5 * tr);
  add('queenTrade', 4.5 * tr);
  if (tr > 0) {
    add('passedPush', 2 * tr);
    add('kingActivity', 2 * tr);
  }
  const sac = s(c.sacrifices);
  add('sacrifice', 4 * sac);
  const chaos = (Math.max(0, Math.min(10, c.chaos)) / 10) * 0.6;
  add('weird', c.chaos * 0.4);
  // basic good habits so a neutral custom bot still plays sensibly
  add('development', 1);
  add('earlyQueen', -1);
  add('kingWalk', -1);

  const level = (v: number) => Math.max(0, Math.min(5, Math.round(v / 2)));
  return {
    id: 'custom',
    name: c.name.trim() || 'My Bot',
    title: 'Custom bot',
    avatar: c.avatar,
    color: c.color,
    bio: 'Your own creation. Tweak the sliders to change how it plays.',
    defaultElo: c.elo,
    weights: w,
    styleStrength: 1.2,
    chaos,
    eloBoost: Math.round(Math.max(0, sac) * 100 + (chaos / 0.6) * 150),
    openings: OPENING_AFFINITY[c.openings],
    bookLoyalty: 0.9,
    stats: {
      attack: level(c.aggression),
      defense: level(c.safety),
      tactics: level(c.tactics),
      strategy: level(c.positional),
      risk: level((c.sacrifices + c.chaos) / 2 + (10 - c.safety) / 4),
    },
    drawAcceptance: 0.4,
    resigns: false,
    lines: {
      greet: ['Built by you. Beaten by you?', 'Ready to test my settings?'],
      win: ['Maybe turn me down a notch?', 'Your creation wins!'],
      lose: ['You beat your own bot. Tweak me and try again!'],
      draw: ['A draw. Perfectly tuned.'],
      blunderByPlayer: ['My sliders noticed that.'],
      sacrifice: ['Sacrifice slider activated!'],
      check: ['Check!'],
      losingBadly: ['Maybe I need better settings...'],
      winningBig: ['These settings are working!'],
    },
  };
}

/** The bot that plays a given game (custom bots are rebuilt from the game's snapshot). */
export function botForGame(g: { botId: string | null; custom?: CustomBotConfig }): BotPersonality | null {
  if (!g.botId) return null;
  if (g.botId === 'custom') return buildCustomBot(g.custom ?? loadCustom());
  return findBot(g.botId) ?? getBot(g.botId);
}

/** Display info for any bot id (including the custom bot). */
export function botById(id: string): BotPersonality {
  if (id === 'custom') return buildCustomBot(loadCustom());
  return getBot(id);
}
