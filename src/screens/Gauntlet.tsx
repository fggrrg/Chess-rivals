import { useState } from 'preact/hooks';
import type { Nav } from '../app';
import { getBot, eloTier } from '../bots/personalities';
import { Avatar, Icon, Modal } from '../ui/common';
import { tap } from '../lib/platform';
import { loadCurrent } from '../lib/storage';
import { createGame, startGame } from '../lib/newGame';
import {
  BOONS, DIFFICULTIES, MAX_LIVES, bestEloOf, chooseBoon, chooseScouted, giveUp, loadBest, loadRun, newRun, winsOf,
  type DifficultyId, type GauntletRun, type Opponent,
} from '../modes/gauntlet';

export function Hearts({ lives, max = 3 }: { lives: number; max?: number }) {
  return (
    <span class="hearts">
      {Array.from({ length: Math.max(max, lives) }, (_, i) => (
        <i class={i < lives ? 'on' : ''}>♥</i>
      ))}
    </span>
  );
}

export function GauntletScreen({ nav }: { nav: Nav }) {
  const [run, setRun] = useState<GauntletRun | null>(() => loadRun());
  const [diff, setDiff] = useState<DifficultyId>(run?.difficulty ?? 'normal');
  const [confirmQuit, setConfirmQuit] = useState(false);
  const best = loadBest();
  const current = loadCurrent();
  const inGame = !!run && current?.mode?.kind === 'gauntlet' && current.mode.runId === run.id && current.result === '*';

  const fight = () => {
    if (!run) return;
    const o = run.next;
    const bot = getBot(o.botId);
    tap(true);
    startGame(
      createGame({ botId: bot.id, botName: bot.name, elo: o.elo, color: o.color, mode: { kind: 'gauntlet', runId: run.id, round: run.history.length + 1 } }),
    );
    nav.go({ name: 'game' });
  };

  const header = (
    <div class="topbar">
      <button class="icon-btn" onClick={() => nav.back()} aria-label="Back">
        <Icon name="back" />
      </button>
      <div class="topbar-title">
        <span>Gauntlet</span>
        <small>Roguelike · 3 lives</small>
      </div>
      <span style={{ width: '40px' }} />
    </div>
  );

  // ---- no active run ----
  if (!run || run.over) {
    return (
      <div class="gauntlet">
        {header}
        <div class="gauntlet-body">
          {run?.over && <RunSummary run={run} />}
          <div class="story-card">
            <span class="story-ico">⚔️</span>
            <p>
              Face random rivals, one after another. Every win makes the next opponent <strong>100 Elo stronger</strong> and lets you pick a boon. Every loss
              costs a life. Lose all three and the run is over. How far can you get?
            </p>
          </div>
          <h3 class="section-title">Difficulty</h3>
          <div class="diff-grid">
            {DIFFICULTIES.map((d) => (
              <button class={`diff ${diff === d.id ? 'active' : ''}`} onClick={() => setDiff(d.id)}>
                <strong>{d.label}</strong>
                <span>starts at {d.startElo}</span>
                <small>{best[d.id] ? `Best: ${best[d.id]!.wins} wins` : 'No run yet'}</small>
              </button>
            ))}
          </div>
          {current && current.result === '*' && <p class="warn">Starting a run will abandon your unfinished game.</p>}
          <button class="btn primary big" onClick={() => { tap(true); setRun(newRun(diff)); }}>
            Start run
          </button>
        </div>
      </div>
    );
  }

  const wins = winsOf(run);
  return (
    <div class="gauntlet">
      {header}
      <div class="gauntlet-body">
        <div class="run-hud">
          <div>
            <small>Lives</small>
            <Hearts lives={run.lives} max={3} />
          </div>
          <div>
            <small>Wins</small>
            <strong>{wins}</strong>
          </div>
          <div>
            <small>Tokens</small>
            <span class="tokens">
              💡{run.hints} ↩️{run.takebacks}
            </span>
          </div>
        </div>

        {run.boonChoice ? (
          <div class="boon-pick">
            <h3>Victory! Choose a boon</h3>
            {run.boonChoice.map((b) => (
              <button class="boon" onClick={() => { tap(true); setRun(chooseBoon(run, b)); }}>
                <span class="boon-ico">{BOONS[b].icon}</span>
                <div>
                  <strong>{BOONS[b].title}</strong>
                  <span>{b === 'life' && run.lives >= MAX_LIVES ? 'Lives are full.' : BOONS[b].text}</span>
                </div>
              </button>
            ))}
          </div>
        ) : run.scoutChoice ? (
          <div class="boon-pick">
            <h3>Choose your next opponent</h3>
            {run.scoutChoice.map((o) => (
              <OpponentCard o={o} onClick={() => { tap(true); setRun(chooseScouted(run, o)); }} />
            ))}
          </div>
        ) : (
          <>
            <h3 class="section-title">Round {run.history.length + 1}</h3>
            <OpponentCard o={run.next} big />
            {inGame ? (
              <button class="btn primary big" onClick={() => nav.go({ name: 'game' })}>
                Continue game
              </button>
            ) : (
              <>
                {current && current.result === '*' && <p class="warn">Your unfinished game will be abandoned.</p>}
                <button class="btn primary big" onClick={fight}>
                  Fight!
                </button>
              </>
            )}
          </>
        )}

        {run.history.length > 0 && <History run={run} />}
        <button class="btn danger-outline small give-up" onClick={() => setConfirmQuit(true)}>
          End run
        </button>
      </div>
      {confirmQuit && (
        <Modal onClose={() => setConfirmQuit(false)}>
          <h3>End this run?</h3>
          <p class="muted">Your score ({wins} wins) is saved.</p>
          <div class="modal-actions">
            <button class="btn" onClick={() => setConfirmQuit(false)}>
              Cancel
            </button>
            <button class="btn danger" onClick={() => { setConfirmQuit(false); setRun(giveUp(run)); }}>
              End run
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function OpponentCard({ o, big, onClick }: { o: Opponent; big?: boolean; onClick?: () => void }) {
  const bot = getBot(o.botId);
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag class={`opp-card ${big ? 'big' : ''}`} style={{ '--c': bot.color }} onClick={onClick}>
      <Avatar bot={bot} size={big ? 64 : 48} />
      <div class="opp-text">
        <strong>{bot.name}</strong>
        <span class="bot-title">{bot.title}</span>
        <span class="opp-meta">
          {o.elo} · {eloTier(o.elo)} · you play {o.color === 'w' ? 'White' : 'Black'}
        </span>
      </div>
    </Tag>
  );
}

function History({ run }: { run: GauntletRun }) {
  return (
    <div class="run-history">
      <h3 class="section-title">This run</h3>
      {[...run.history].reverse().map((h, i) => {
        const bot = getBot(h.botId);
        return (
          <div class="hist-row">
            <span class="hist-no">{run.history.length - i}</span>
            <Avatar bot={bot} size={28} />
            <span class="hist-name">
              {bot.name} <small>{h.elo}</small>
            </span>
            <span class={`hist-res ${h.result}`}>{h.result === 'w' ? 'Won' : h.result === 'd' ? 'Draw' : 'Lost'}</span>
          </div>
        );
      })}
    </div>
  );
}

function RunSummary({ run }: { run: GauntletRun }) {
  const wins = winsOf(run);
  const best = bestEloOf(run);
  return (
    <div class="run-summary">
      <h2>Run over</h2>
      <div class="run-stats">
        <div>
          <strong>{wins}</strong>
          <small>wins</small>
        </div>
        <div>
          <strong>{best || '–'}</strong>
          <small>best Elo beaten</small>
        </div>
        <div>
          <strong>{run.history.length}</strong>
          <small>games</small>
        </div>
      </div>
      {run.history.length > 0 && <History run={run} />}
    </div>
  );
}
