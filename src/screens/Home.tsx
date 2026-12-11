import { useMemo, useState } from 'preact/hooks';
import type { Nav } from '../app';
import { BOTS, eloTier, MAX_ELO, MIN_ELO, type BotPersonality } from '../bots/personalities';
import {
  buildCustomBot, CUSTOM_AVATARS, CUSTOM_COLORS, CUSTOM_SLIDERS, loadCustom, saveCustom, botForGame, type CustomBotConfig,
} from '../bots/custom';
import { Avatar, Modal, Toggle } from '../ui/common';
import { botRecord, loadBeaten, loadBotElo, loadCurrent, loadLastBot, saveBotElo, type BeatenEntry, type GameRecord } from '../lib/storage';
import { updateSettings, useSettings } from '../lib/settings';
import { tap } from '../lib/platform';
import { createGame, startGame } from '../lib/newGame';
import { LEVELS, loadLadder, unlockedUpTo } from '../modes/ladder';
import { loadBest, loadRun, winsOf } from '../modes/gauntlet';

export function HomeScreen({ nav }: { nav: Nav }) {
  const [selected, setSelected] = useState<BotPersonality | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const current = useMemo(() => loadCurrent(), []);
  const beaten = useMemo(() => loadBeaten(), []);
  const lastBot = loadLastBot();
  const currentBot = current ? botForGame(current) : null;
  const custom = useMemo(() => buildCustomBot(loadCustom()), [customOpen]);

  const ladder = loadLadder();
  const floor = unlockedUpTo(ladder);
  const totalStars = ladder.stars.reduce((a, b) => a + b, 0);
  const towerDone = ladder.stars[LEVELS.length - 1] > 0;
  const run = loadRun();
  const best = loadBest();
  const bestWins = Math.max(0, ...Object.values(best).map((b) => b?.wins ?? 0));
  const beatenCount = BOTS.filter((b) => beaten[b.id]).length;

  const play = (rec: GameRecord) => {
    startGame(rec);
    setSelected(null);
    setCustomOpen(false);
    nav.go({ name: 'game' });
  };

  return (
    <div class="home">
      <header class="home-header">
        <div>
          <h1>Chess Rivals</h1>
          <p class="sub">Pick an opponent. Every bot has its own style.</p>
        </div>
      </header>

      {current && currentBot && current.result === '*' && (
        <button class="continue-card" onClick={() => nav.go({ name: 'game' })}>
          <Avatar bot={currentBot} size={44} />
          <div class="continue-text">
            <strong>Continue game</strong>
            <span>
              {current.mode?.kind === 'ladder' ? `Tower floor ${current.mode.level + 1} · ` : current.mode?.kind === 'gauntlet' ? `Gauntlet round ${current.mode.round} · ` : ''}
              vs {currentBot.name} · {current.elo} · move {Math.floor(current.san.length / 2) + 1}
            </span>
          </div>
          <span class="chev">›</span>
        </button>
      )}

      <div class="mode-cards">
        <button class="mode-card tower" onClick={() => { tap(); nav.go({ name: 'ladder' }); }}>
          <span class="mode-ico">🗼</span>
          <strong>Rivals Tower</strong>
          <span class="mode-sub">{towerDone ? 'Completed!' : `Floor ${floor + 1} of ${LEVELS.length}`}</span>
          <span class="mode-meta">★ {totalStars}/{LEVELS.length * 3}</span>
          <div class="mode-progress"><i style={{ width: `${((towerDone ? LEVELS.length : floor) / LEVELS.length) * 100}%` }} /></div>
        </button>
        <button class="mode-card gauntlet" onClick={() => { tap(); nav.go({ name: 'gauntlet' }); }}>
          <span class="mode-ico">⚔️</span>
          <strong>Gauntlet</strong>
          <span class="mode-sub">{run && !run.over ? `Run active · ${'❤️'.repeat(run.lives)}` : '3 lives, endless rivals'}</span>
          <span class="mode-meta">{run && !run.over ? `${winsOf(run)} wins so far` : `Best: ${bestWins} wins`}</span>
        </button>
      </div>

      <div class="section-head">
        <h3>Free play</h3>
        <span class="muted">{beatenCount}/{BOTS.length} rivals beaten</span>
      </div>
      <div class="bot-grid">
        {BOTS.map((b) => (
          <BotCard bot={b} beaten={beaten[b.id]} highlight={b.id === lastBot} onClick={() => { tap(); setSelected(b); }} />
        ))}
        <button class="bot-card custom-card" style={{ '--c': custom.color }} onClick={() => { tap(); setCustomOpen(true); }}>
          <Avatar bot={custom} size={52} />
          <div class="bot-card-text">
            <strong>{custom.name}</strong>
            <span class="bot-title">Custom bot · tap to edit</span>
            {beaten.custom && <span class="beaten-tag">✓ Beaten at {beaten.custom.elo}</span>}
          </div>
          <span class="bot-elo">{custom.defaultElo}</span>
        </button>
      </div>

      {selected && (
        <BotSheet
          bot={selected}
          beaten={beaten[selected.id]}
          current={current}
          onClose={() => setSelected(null)}
          onPlay={play}
        />
      )}
      {customOpen && <CustomSheet current={current} beaten={beaten.custom} onClose={() => setCustomOpen(false)} onPlay={play} />}
    </div>
  );
}

function BotCard({ bot, onClick, highlight, beaten }: { bot: BotPersonality; onClick: () => void; highlight?: boolean; beaten?: BeatenEntry }) {
  const elo = loadBotElo()[bot.id] ?? bot.defaultElo;
  return (
    <button class={`bot-card ${highlight ? 'last' : ''} ${beaten ? 'is-beaten' : ''}`} style={{ '--c': bot.color }} onClick={onClick}>
      <Avatar bot={bot} size={52} />
      {beaten && <span class="beaten-check" title="Beaten">✓</span>}
      <div class="bot-card-text">
        <strong>{bot.name}</strong>
        <span class="bot-title">{bot.title}</span>
        {beaten ? <span class="beaten-tag">✓ Beaten at {beaten.elo}</span> : bot.isNew ? <span class="new-tag">NEW</span> : null}
      </div>
      <span class="bot-elo">{elo}</span>
    </button>
  );
}

const STAT_LABELS: [keyof BotPersonality['stats'], string][] = [
  ['attack', 'Attack'],
  ['defense', 'Defense'],
  ['tactics', 'Tactics'],
  ['strategy', 'Strategy'],
  ['risk', 'Risk'],
];

function Stats({ bot }: { bot: BotPersonality }) {
  return (
    <div class="stats">
      {STAT_LABELS.map(([k, label]) => (
        <div class="stat">
          <span>{label}</span>
          <div class="pips">
            {[0, 1, 2, 3, 4].map((i) => (
              <i class={i < bot.stats[k] ? 'on' : ''} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function EloSlider({ elo, setElo, beaten }: { elo: number; setElo: (e: number) => void; beaten?: BeatenEntry }) {
  const pct = (e: number) => `${((e - MIN_ELO) / (MAX_ELO - MIN_ELO)) * 100}%`;
  return (
    <div class="elo-box">
      <div class="elo-head">
        <span>Strength</span>
        <strong>
          {elo} <small>{eloTier(elo)}</small>
        </strong>
      </div>
      <div class="slider-wrap">
        <input
          type="range"
          min={MIN_ELO}
          max={MAX_ELO}
          step={50}
          value={elo}
          onInput={(e) => setElo(parseInt((e.target as HTMLInputElement).value, 10))}
          style={{ '--p': pct(elo) }}
        />
        {beaten && <i class="record-mark" style={{ left: pct(beaten.elo) }} title={`Your record: ${beaten.elo}`} />}
      </div>
      <div class="elo-scale">
        <span>{MIN_ELO}</span>
        <span>1200</span>
        <span>2000</span>
        <span>{MAX_ELO}</span>
      </div>
    </div>
  );
}

function ColorPick({ color, setColor }: { color: 'w' | 'r' | 'b'; setColor: (c: 'w' | 'r' | 'b') => void }) {
  return (
    <div class="color-pick">
      {(['w', 'r', 'b'] as const).map((c) => (
        <button class={`color-opt ${color === c ? 'active' : ''}`} onClick={() => setColor(c)}>
          <span class={`king-ico ${c}`} />
          {c === 'w' ? 'White' : c === 'b' ? 'Black' : 'Random'}
        </button>
      ))}
    </div>
  );
}

function HelpToggles() {
  const settings = useSettings();
  return (
    <div class="opts">
      <Toggle label="Takebacks" checked={settings.allowTakebacks} onChange={(v) => updateSettings({ allowTakebacks: v })} />
      <Toggle label="Hints" checked={settings.allowHints} onChange={(v) => updateSettings({ allowHints: v })} />
    </div>
  );
}

function abandonWarning(current: GameRecord | null) {
  if (!current || current.result !== '*') return null;
  if (current.mode?.kind === 'gauntlet') return 'You have an unfinished Gauntlet game. Starting a new game counts it as a loss (−1 life).';
  return 'Starting a new game will abandon your unfinished game.';
}

function BeatenLine({ beaten }: { beaten?: BeatenEntry }) {
  return beaten ? (
    <div class="beaten-line">
      🏆 Beaten {beaten.wins}× · record win at <strong>{beaten.elo}</strong>
    </div>
  ) : (
    <div class="beaten-line muted">Not beaten yet</div>
  );
}

function BotSheet({ bot, onClose, onPlay, current, beaten }: { bot: BotPersonality; onClose: () => void; onPlay: (r: GameRecord) => void; current: GameRecord | null; beaten?: BeatenEntry }) {
  const [elo, setElo] = useState(loadBotElo()[bot.id] ?? bot.defaultElo);
  const [color, setColor] = useState<'w' | 'r' | 'b'>('r');
  const rec = botRecord(bot.id);
  const warn = abandonWarning(current);

  const start = () => {
    tap(true);
    saveBotElo(bot.id, elo);
    onPlay(createGame({ botId: bot.id, botName: bot.name, elo, color }));
  };

  return (
    <Modal onClose={onClose} sheet>
      <div class="sheet-handle" />
      <div class="bot-sheet" style={{ '--c': bot.color }}>
        <div class="bot-sheet-head">
          <Avatar bot={bot} size={72} />
          <div>
            <h2>{bot.name}</h2>
            <div class="bot-title">{bot.title}</div>
            <div class="record">
              <span class="w">{rec.w}W</span> <span class="d">{rec.d}D</span> <span class="l">{rec.l}L</span>
            </div>
          </div>
        </div>
        <p class="bio">{bot.bio}</p>
        <BeatenLine beaten={beaten} />
        <Stats bot={bot} />
        <EloSlider elo={elo} setElo={setElo} beaten={beaten} />
        <ColorPick color={color} setColor={setColor} />
        <HelpToggles />
        {warn && <p class="warn">{warn}</p>}
        <button class="btn primary big" onClick={start}>
          Play {bot.name}
        </button>
      </div>
    </Modal>
  );
}

function CustomSheet({ onClose, onPlay, current, beaten }: { onClose: () => void; onPlay: (r: GameRecord) => void; current: GameRecord | null; beaten?: BeatenEntry }) {
  const [cfg, setCfgState] = useState<CustomBotConfig>(() => loadCustom());
  const [color, setColor] = useState<'w' | 'r' | 'b'>('r');
  const setCfg = (patch: Partial<CustomBotConfig>) =>
    setCfgState((c) => {
      const n = { ...c, ...patch };
      saveCustom(n);
      return n;
    });
  const bot = buildCustomBot(cfg);
  const warn = abandonWarning(current);

  const start = () => {
    tap(true);
    onPlay(createGame({ botId: 'custom', botName: bot.name, elo: cfg.elo, color, custom: cfg }));
  };

  return (
    <Modal onClose={onClose} sheet>
      <div class="sheet-handle" />
      <div class="bot-sheet custom-sheet" style={{ '--c': cfg.color }}>
        <div class="bot-sheet-head">
          <Avatar bot={bot} size={72} />
          <div class="custom-name">
            <input value={cfg.name} maxLength={18} onInput={(e) => setCfg({ name: (e.target as HTMLInputElement).value })} aria-label="Bot name" />
            <div class="bot-title">Your custom bot</div>
          </div>
        </div>
        <div class="pick-row">
          {CUSTOM_AVATARS.map((a) => (
            <button class={`pick-emoji ${cfg.avatar === a ? 'active' : ''}`} onClick={() => setCfg({ avatar: a })}>
              {a}
            </button>
          ))}
        </div>
        <div class="pick-row">
          {CUSTOM_COLORS.map((c) => (
            <button class={`pick-color ${cfg.color === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setCfg({ color: c })} aria-label={c} />
          ))}
        </div>
        <BeatenLine beaten={beaten} />

        <EloSlider elo={cfg.elo} setElo={(elo) => setCfg({ elo })} beaten={beaten} />

        <div class="style-box">
          <div class="style-head">
            <span>Play style</span>
            <button class="btn small" onClick={() => setCfg({ aggression: 5, safety: 5, tactics: 5, positional: 5, simplify: 5, sacrifices: 5, chaos: 0, openings: 'any' })}>
              Reset
            </button>
          </div>
          {CUSTOM_SLIDERS.map((s) => (
            <div class="style-slider">
              <div class="style-label">
                <span>{s.label}</span>
                <small>{cfg[s.key] <= 3 ? s.lo : cfg[s.key] >= 7 ? s.hi : s.key === 'chaos' && cfg.chaos === 0 ? s.lo : 'Balanced'}</small>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={cfg[s.key]}
                onInput={(e) => setCfg({ [s.key]: parseInt((e.target as HTMLInputElement).value, 10) } as Partial<CustomBotConfig>)}
                style={{ '--p': `${cfg[s.key] * 10}%` }}
              />
            </div>
          ))}
          <div class="style-label">
            <span>Openings</span>
          </div>
          <div class="chips">
            {(['any', 'solid', 'positional', 'sharp', 'gambit', 'offbeat'] as const).map((o) => (
              <button class={`chip-btn ${cfg.openings === o ? 'active' : ''}`} onClick={() => setCfg({ openings: o })}>
                {o[0].toUpperCase() + o.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <Stats bot={bot} />

        <ColorPick color={color} setColor={setColor} />
        <HelpToggles />
        {warn && <p class="warn">{warn}</p>}
        <button class="btn primary big" onClick={start}>
          Play {bot.name}
        </button>
      </div>
    </Modal>
  );
}
