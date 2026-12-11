import { BOARD_THEMES, updateSettings, useSettings } from '../lib/settings';
import { Toggle } from '../ui/common';
import { clearGames, loadGames } from '../lib/storage';
import { allGamesText, toPgn } from '../lib/pgn';
import { saveTextFile, shareText } from '../lib/platform';

export function SettingsScreen() {
  const s = useSettings();

  const exportAll = () => {
    const games = loadGames().filter((g) => g.san.length > 0);
    if (!games.length) {
      alert('No games to export yet.');
      return;
    }
    shareText('Export all games', games.map(toPgn).join('\n\n'), 'chess-rivals-games.pgn');
  };

  const exportTxt = async () => {
    const games = loadGames().filter((g) => g.san.length > 0);
    if (!games.length) {
      alert('No games to export yet.');
      return;
    }
    const d = new Date();
    const name = `chess-rivals-games-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.txt`;
    alert(await saveTextFile(name, allGamesText(games) + '\n'));
  };

  const wipe = () => {
    if (confirm('Delete all saved games? This cannot be undone.')) clearGames();
  };

  const depthOpts: [number, string][] = [
    [11, 'Fast'],
    [14, 'Normal'],
    [17, 'Deep'],
  ];

  return (
    <div class="settings">
      <header class="page-header">
        <h1>Settings</h1>
      </header>

      <section class="card">
        <h3>Board</h3>
        <div class="theme-grid">
          {BOARD_THEMES.map((t) => (
            <button class={`theme-opt ${s.boardTheme === t.id ? 'active' : ''}`} onClick={() => updateSettings({ boardTheme: t.id })}>
              <span class="theme-swatch" style={{ '--l': t.light, '--d': t.dark }} />
              <span>{t.name}</span>
            </button>
          ))}
        </div>
        <Toggle label="Coordinates" checked={s.coordinates} onChange={(v) => updateSettings({ coordinates: v })} />
        <Toggle label="Show legal moves" checked={s.showLegal} onChange={(v) => updateSettings({ showLegal: v })} />
        <Toggle label="Always promote to queen" checked={s.autoQueen} onChange={(v) => updateSettings({ autoQueen: v })} />
      </section>

      <section class="card">
        <h3>Game</h3>
        <Toggle label="Sound" checked={s.sound} onChange={(v) => updateSettings({ sound: v })} />
        <Toggle label="Vibration" checked={s.haptics} onChange={(v) => updateSettings({ haptics: v })} />
        <Toggle label="Allow takebacks" checked={s.allowTakebacks} onChange={(v) => updateSettings({ allowTakebacks: v })} />
        <Toggle label="Allow hints" checked={s.allowHints} onChange={(v) => updateSettings({ allowHints: v })} />
      </section>

      <section class="card">
        <h3>Analysis</h3>
        <div class="seg">
          {depthOpts.map(([d, label]) => (
            <button class={s.analysisDepth === d ? 'active' : ''} onClick={() => updateSettings({ analysisDepth: d })}>
              {label}
              <small>depth {d}</small>
            </button>
          ))}
        </div>
        <p class="muted">Deeper analysis is more accurate but takes longer. Everything runs offline on your phone.</p>
      </section>

      <section class="card">
        <h3>Data</h3>
        <button class="btn" onClick={exportTxt}>
          Save all games as .txt
        </button>
        <button class="btn" onClick={exportAll}>
          Share all games (PGN)
        </button>
        <p class="muted small">Single games: open the game, tap ⋯ and choose “Copy for chess.com” or “Save game as .txt”.</p>
        <button class="btn danger-outline" onClick={wipe}>
          Delete all games
        </button>
      </section>

      <section class="card about">
        <h3>About</h3>
        <p class="muted">
          Chess Rivals · works fully offline. Engine: Stockfish 19 (lite, WebAssembly build by the stockfish.js project), licensed under GPL-3.0.
          Pieces: Colin M.L. Burnett set via chessground (GPL). Move rating categories are an approximation based on win-probability loss.
        </p>
      </section>
    </div>
  );
}
