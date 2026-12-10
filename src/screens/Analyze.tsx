import { useState } from 'preact/hooks';
import type { Nav } from '../app';
import { INITIAL_FEN, parseImport } from '../lib/pgn';
import { newId, saveGame, type GameRecord } from '../lib/storage';
import { openingName } from '../bots/openings';

export function AnalyzeScreen({ nav }: { nav: Nav }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const openBoard = () => {
    const scratch: GameRecord = {
      id: 'scratch-' + newId(),
      date: Date.now(),
      botId: null,
      elo: null,
      playerColor: 'w',
      white: 'White',
      black: 'Black',
      startFen: INITIAL_FEN,
      fromInitial: true,
      san: [],
      uci: [],
      result: '*',
      termination: 'imported',
      opening: null,
      hintsUsed: 0,
      takebacks: 0,
    };
    nav.go({ name: 'review', id: scratch.id, scratch });
  };

  const importGame = () => {
    setError(null);
    try {
      const p = parseImport(text);
      const rec: GameRecord = {
        id: newId(),
        date: Date.now(),
        botId: null,
        elo: null,
        playerColor: 'w',
        white: p.white,
        black: p.black,
        startFen: p.startFen,
        fromInitial: p.fromInitial,
        san: p.san,
        uci: p.uci,
        result: p.result,
        termination: 'imported',
        opening: p.fromInitial ? openingName(p.san) : null,
        hintsUsed: 0,
        takebacks: 0,
      };
      if (rec.san.length === 0) {
        nav.go({ name: 'review', id: 'scratch-' + rec.id, scratch: { ...rec, id: 'scratch-' + rec.id } });
        return;
      }
      saveGame(rec);
      nav.go({ name: 'review', id: rec.id, autostart: true });
    } catch {
      setError("Couldn't read that. Paste a PGN (moves like 1. e4 e5 2. Nf3 …) or a FEN.");
    }
  };

  return (
    <div class="analyze">
      <header class="page-header">
        <h1>Analyze</h1>
      </header>
      <button class="big-card" onClick={openBoard}>
        <span class="big-card-ico">♞</span>
        <div>
          <strong>Analysis board</strong>
          <span>Move pieces freely with live engine lines.</span>
        </div>
      </button>

      <div class="card">
        <h3>Import a game</h3>
        <p class="muted">Paste a PGN (e.g. from another app) or a FEN position. Imported games are saved and get a full review.</p>
        <textarea
          rows={7}
          placeholder={'1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 …\n\nor a FEN like\nrnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'}
          value={text}
          onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
        />
        {error && <p class="error">{error}</p>}
        <button class="btn primary big" disabled={!text.trim()} onClick={importGame}>
          Import & analyze
        </button>
      </div>
    </div>
  );
}
