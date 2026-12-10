import { useMemo, useState } from 'preact/hooks';
import type { Nav } from '../app';
import { BOTS, eloTier, MAX_ELO, MIN_ELO, type BotPersonality } from '../bots/personalities';
import { Avatar, Modal, Toggle } from '../ui/common';
import {
  botRecord, loadBotElo, loadCurrent, loadLastBot, newId, saveBotElo, saveCurrent, saveGame, saveLastBot, type GameRecord,
} from '../lib/storage';
import { updateSettings, useSettings } from '../lib/settings';
import { INITIAL_FEN } from '../lib/pgn';
import { tap } from '../lib/platform';

export function HomeScreen({ nav }: { nav: Nav }) {
  const [selected, setSelected] = useState<BotPersonality | null>(null);
  const current = useMemo(() => loadCurrent(), []);
  const lastBot = loadLastBot();
  const currentBot = current ? BOTS.find((b) => b.id === current.botId) : null;

  return (
    <div class="home">
      <header class="home-header">
        <div>
          <h1>Chess Rivals</h1>
          <p class="sub">Pick an opponent. Every bot has its own style.</p>
        </div>
      </header>

      {current && currentBot && (
        <button class="continue-card" onClick={() => nav.go({ name: 'game' })}>
          <Avatar bot={currentBot} size={44} />
          <div class="continue-text">
            <strong>Continue game</strong>
            <span>
              vs {currentBot.name} · {current.elo} · move {Math.floor(current.san.length / 2) + 1}
            </span>
          </div>
          <span class="chev">›</span>
        </button>
      )}

      <div class="bot-grid">
        {BOTS.map((b) => (
          <BotCard bot={b} highlight={b.id === lastBot} onClick={() => { tap(); setSelected(b); }} />
        ))}
      </div>

      {selected && (
        <BotSheet
          bot={selected}
          hasCurrent={!!current}
          onClose={() => setSelected(null)}
          onPlay={(rec) => {
            if (current && current.san.length >= 2) saveGame({ ...current, termination: 'abandoned' });
            saveCurrent(rec);
            saveLastBot(rec.botId!);
            setSelected(null);
            nav.go({ name: 'game' });
          }}
        />
      )}
    </div>
  );
}

function BotCard({ bot, onClick, highlight }: { bot: BotPersonality; onClick: () => void; highlight?: boolean }) {
  const elo = loadBotElo()[bot.id] ?? bot.defaultElo;
  return (
    <button class={`bot-card ${highlight ? 'last' : ''}`} style={{ '--c': bot.color }} onClick={onClick}>
      <Avatar bot={bot} size={52} />
      <div class="bot-card-text">
        <strong>{bot.name}</strong>
        <span class="bot-title">{bot.title}</span>
        <span class="bot-elo">{elo}</span>
      </div>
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

function BotSheet({ bot, onClose, onPlay, hasCurrent }: { bot: BotPersonality; onClose: () => void; onPlay: (r: GameRecord) => void; hasCurrent: boolean }) {
  const [elo, setElo] = useState(loadBotElo()[bot.id] ?? bot.defaultElo);
  const [color, setColor] = useState<'w' | 'r' | 'b'>('r');
  const settings = useSettings();
  const rec = botRecord(bot.id);

  const start = () => {
    tap(true);
    saveBotElo(bot.id, elo);
    const pc: 'w' | 'b' = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    const botName = `${bot.name} (${elo})`;
    const record: GameRecord = {
      id: newId(),
      date: Date.now(),
      botId: bot.id,
      elo,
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
    };
    onPlay(record);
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

        <div class="elo-box">
          <div class="elo-head">
            <span>Strength</span>
            <strong>
              {elo} <small>{eloTier(elo)}</small>
            </strong>
          </div>
          <input
            type="range"
            min={MIN_ELO}
            max={MAX_ELO}
            step={50}
            value={elo}
            onInput={(e) => setElo(parseInt((e.target as HTMLInputElement).value, 10))}
            style={{ '--p': `${((elo - MIN_ELO) / (MAX_ELO - MIN_ELO)) * 100}%` }}
          />
          <div class="elo-scale">
            <span>{MIN_ELO}</span>
            <span>1200</span>
            <span>2000</span>
            <span>{MAX_ELO}</span>
          </div>
        </div>

        <div class="color-pick">
          {(['w', 'r', 'b'] as const).map((c) => (
            <button class={`color-opt ${color === c ? 'active' : ''}`} onClick={() => setColor(c)}>
              <span class={`king-ico ${c}`} />
              {c === 'w' ? 'White' : c === 'b' ? 'Black' : 'Random'}
            </button>
          ))}
        </div>

        <div class="opts">
          <Toggle label="Takebacks" checked={settings.allowTakebacks} onChange={(v) => updateSettings({ allowTakebacks: v })} />
          <Toggle label="Hints" checked={settings.allowHints} onChange={(v) => updateSettings({ allowHints: v })} />
        </div>

        {hasCurrent && <p class="warn">Starting a new game will abandon your unfinished game.</p>}
        <button class="btn primary big" onClick={start}>
          Play {bot.name}
        </button>
      </div>
    </Modal>
  );
}
