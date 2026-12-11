import { useMemo, useState } from 'preact/hooks';
import type { Nav } from '../app';
import { loadGames, type GameRecord } from '../lib/storage';
import { botById, botForGame } from '../bots/custom';
import { Avatar } from '../ui/common';

function outcome(g: GameRecord): 'win' | 'loss' | 'draw' | 'none' {
  if (g.result === '*' || !g.playerColor) return 'none';
  if (g.result === '1/2-1/2') return 'draw';
  return (g.result === '1-0') === (g.playerColor === 'w') ? 'win' : 'loss';
}

function fmtDate(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

export function GamesScreen({ nav }: { nav: Nav }) {
  const games = useMemo(() => loadGames(), []);
  const [filter, setFilter] = useState<string>('all');
  const shown = games.filter((g) => filter === 'all' || (filter === 'imported' ? !g.botId : g.botId === filter));
  const botIds = [...new Set(games.map((g) => g.botId).filter(Boolean))] as string[];

  const totals = games.reduce(
    (a, g) => {
      const o = outcome(g);
      if (o !== 'none') a[o]++;
      return a;
    },
    { win: 0, loss: 0, draw: 0 },
  );

  return (
    <div class="games">
      <header class="page-header">
        <h1>Games</h1>
        <div class="totals">
          <span class="w">{totals.win} W</span>
          <span class="d">{totals.draw} D</span>
          <span class="l">{totals.loss} L</span>
        </div>
      </header>

      {games.length > 0 && (
        <div class="filters">
          <button class={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            All
          </button>
          {botIds.map((id) => (
            <button class={filter === id ? 'active' : ''} onClick={() => setFilter(id)}>
              {botById(id).avatar} {botById(id).name}
            </button>
          ))}
          {games.some((g) => !g.botId) && (
            <button class={filter === 'imported' ? 'active' : ''} onClick={() => setFilter('imported')}>
              Imported
            </button>
          )}
        </div>
      )}

      {shown.length === 0 && (
        <div class="empty-state">
          <p>No games yet.</p>
          <p class="muted">Finished games are saved here automatically so you can replay and analyze them.</p>
          <button class="btn primary" onClick={() => nav.go({ name: 'home' })}>
            Play a game
          </button>
        </div>
      )}

      <div class="game-list">
        {shown.map((g) => {
          const bot = botForGame(g);
          const o = outcome(g);
          const acc = g.analysis && g.playerColor ? g.analysis.accuracy[g.playerColor] : null;
          return (
            <button class="game-item" onClick={() => nav.go({ name: 'review', id: g.id })}>
              {bot ? <Avatar bot={bot} size={42} /> : <div class="avatar" style={{ width: '42px', height: '42px', '--c': '#56627a', fontSize: '20px' }}>📄</div>}
              <div class="gi-main">
                <div class="gi-title">
                  {bot ? (
                    <>
                      {bot.name} <span class="elo-tag">{g.elo}</span>
                    </>
                  ) : (
                    `${g.white} – ${g.black}`
                  )}
                </div>
                <div class="gi-sub">
                  {g.mode && <span class="mode-tag">{g.mode.kind === 'ladder' ? `🗼 Floor ${g.mode.level + 1}` : `⚔️ Round ${g.mode.round}`}</span>}
                  {g.opening ?? (g.fromInitial ? 'Unknown opening' : 'Custom position')} · {Math.ceil(g.san.length / 2)} moves
                </div>
              </div>
              <div class="gi-side">
                <span class={`res ${o}`}>{o === 'win' ? 'Won' : o === 'loss' ? 'Lost' : o === 'draw' ? 'Draw' : g.result === '*' ? (g.termination === 'abandoned' ? 'Abandoned' : '—') : g.result}</span>
                {acc !== null && acc !== undefined ? <span class="gi-acc">{acc.toFixed(0)}%</span> : <span class="gi-date">{fmtDate(g.date)}</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
