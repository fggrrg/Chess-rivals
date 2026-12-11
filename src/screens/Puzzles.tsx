import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import type { Nav } from '../app';
import { Board } from '../ui/Board';
import { BrilliantBurst } from '../ui/Brilliant';
import { Icon } from '../ui/common';
import { useSettings } from '../lib/settings';
import { play } from '../lib/sound';
import { tap } from '../lib/platform';
import { newId, type GameRecord } from '../lib/storage';
import {
  THEME_LABEL, climbTarget, loadPuzzles, loadStats, pickPuzzle, ratePuzzle, ratedTarget, saveStats, uciMove, type Puzzle,
} from '../puzzles/puzzles';

// ---------------------------------------------------------------- hub (tab)

export function PuzzlesHome({ nav }: { nav: Nav }) {
  const stats = useMemo(() => loadStats(), []);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    loadPuzzles().then((p) => setCount(p.length)).catch(() => setCount(0));
  }, []);
  const acc = stats.attempts ? Math.round((stats.solved / stats.attempts) * 100) : null;

  return (
    <div class="puzzles-home">
      <header class="page-header">
        <h1>Puzzles</h1>
        <span class="muted small">{count === null ? '' : `${count} tactics`}</span>
      </header>

      <div class="rating-card">
        <div>
          <small>Puzzle rating</small>
          <strong>{stats.rating}</strong>
        </div>
        <div class="rating-side">
          <span>
            {stats.solved}/{stats.attempts} solved{acc !== null ? ` · ${acc}%` : ''}
          </span>
          <span>Best streak: {stats.bestStreak}</span>
          <div class="recent-dots">
            {stats.recent.slice(-12).map((r) => (
              <i class={r.ok ? 'ok' : 'bad'} title={`${r.delta > 0 ? '+' : ''}${r.delta}`} />
            ))}
          </div>
        </div>
      </div>

      <button class="mode-card puzzle-rated" onClick={() => { tap(); nav.go({ name: 'puzzle', mode: 'rated' }); }}>
        <span class="mode-ico">🧩</span>
        <strong>Rated puzzles</strong>
        <span class="mode-sub">Puzzles adapt to your rating. Solve them and they get harder.</span>
      </button>
      <button class="mode-card puzzle-climb" onClick={() => { tap(); nav.go({ name: 'puzzle', mode: 'climb' }); }}>
        <span class="mode-ico">🧗</span>
        <strong>Puzzle Climb</strong>
        <span class="mode-sub">Starts easy, every puzzle is harder than the last. One mistake and the climb is over.</span>
        <span class="mode-meta">Record: {stats.climbBest} solved{stats.climbBestRating ? ` · up to ${stats.climbBestRating}` : ''}</span>
      </button>
      <p class="muted small puzzle-note">
        Puzzles were generated with Stockfish from thousands of games: each one has exactly one winning move at every step. If several moves mate, any of them counts.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- solving

type Phase = 'intro' | 'solve' | 'opponent' | 'solved' | 'failed';

function sideName(c: 'w' | 'b') {
  return c === 'w' ? 'White' : 'Black';
}

function badgeSvg(kind: 'ok' | 'bad') {
  const color = kind === 'ok' ? '#5cc98a' : '#e03e3e';
  const sym = kind === 'ok' ? '✓' : '✗';
  return `<g transform="translate(78 22)"><circle r="21" fill="${color}" stroke="rgba(0,0,0,.25)" stroke-width="2"/><text y="13" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="36" fill="#fff">${sym}</text></g>`;
}

export function PuzzleScreen({ nav, mode }: { nav: Nav; mode: 'rated' | 'climb' }) {
  const settings = useSettings();
  const [all, setAll] = useState<Puzzle[] | null>(null);
  const [error, setError] = useState(false);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [step, setStep] = useState(0); // number of moves of puzzle.moves already on the board
  const [fen, setFen] = useState<string>('');
  const [phase, setPhase] = useState<Phase>('intro');
  const [mark, setMark] = useState<{ sq: string; kind: 'ok' | 'bad' } | null>(null);
  const [hintSq, setHintSq] = useState<string | null>(null);
  const [failed, setFailed] = useState(false); // a mistake or help was used on this puzzle
  const [delta, setDelta] = useState<number | null>(null);
  const [rating, setRating] = useState(() => loadStats().rating);
  const [climb, setClimb] = useState({ n: 0, over: false });
  const [burst, setBurst] = useState<{ sq: string; id: number } | null>(null);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const runSeen = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  useEffect(() => {
    loadPuzzles()
      .then((p) => {
        setAll(p);
        next(p, 0);
      })
      .catch(() => setError(true));
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const next = (list = all, climbN = climb.n) => {
    if (!list) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const stats = loadStats();
    const p =
      mode === 'rated'
        ? pickPuzzle(list, ratedTarget(stats.rating), stats.seen)
        : pickPuzzle(list, climbTarget(climbN), runSeen.current);
    runSeen.current.add(p.id);
    setPuzzle(p);
    setStep(0);
    setFen(p.fen);
    setPhase('intro');
    setMark(null);
    setHintSq(null);
    setFailed(false);
    setDelta(null);
    setLastMove(null);
    setBurst(null);
    // the opponent plays the move that sets up the tactic
    later(() => {
      const c = new Chess(p.fen);
      const m = uciMove(c, p.moves[0]);
      setFen(c.fen());
      setStep(1);
      setLastMove([m.from, m.to]);
      play(m.captured ? 'capture' : 'move');
      setPhase('solve');
    }, 650);
  };

  if (error) {
    return (
      <div class="empty-state">
        <p>Couldn't load the puzzles.</p>
        <button class="btn" onClick={() => nav.back()}>
          Back
        </button>
      </div>
    );
  }
  if (!puzzle || !all) return <div class="empty-state"><p class="muted">Loading puzzles…</p></div>;

  const solver: 'w' | 'b' = new Chess(puzzle.fen).turn() === 'w' ? 'b' : 'w';
  const orientation = solver === 'w' ? 'white' : 'black';
  const done = phase === 'solved' || phase === 'failed';

  const finish = (ok: boolean) => {
    const stats = loadStats();
    if (mode === 'rated') {
      const d = ratePuzzle(stats, puzzle, ok);
      setDelta(d);
      setRating(stats.rating);
    } else {
      if (ok) {
        const n = climb.n + 1;
        setClimb({ n, over: false });
        if (n > stats.climbBest || (n === stats.climbBest && puzzle.rating > stats.climbBestRating)) {
          stats.climbBest = n;
          stats.climbBestRating = puzzle.rating;
          saveStats(stats);
        }
      } else setClimb((c) => ({ ...c, over: true }));
    }
    setPhase(ok ? 'solved' : 'failed');
    play(ok ? 'victory' : 'defeat');
    tap(true);
  };

  const fail = () => {
    if (!failed) {
      setFailed(true);
      if (mode === 'rated') {
        const stats = loadStats();
        const d = ratePuzzle(stats, puzzle, false);
        setDelta(d);
        setRating(stats.rating);
      }
    }
  };

  const playOpponent = (fromFen: string, at: number) => {
    setPhase('opponent');
    later(() => {
      const c = new Chess(fromFen);
      const m = uciMove(c, puzzle.moves[at]);
      setFen(c.fen());
      setStep(at + 1);
      setLastMove([m.from, m.to]);
      setMark(null);
      play(m.captured ? 'capture' : m.san.includes('+') ? 'check' : 'move');
      setPhase('solve');
    }, 450);
  };

  const onMove = (from: string, to: string, promotion?: string) => {
    if (phase !== 'solve') return;
    const expected = puzzle.moves[step];
    const c = new Chess(fen);
    let m;
    try {
      m = c.move({ from, to, promotion });
    } catch {
      return;
    }
    const uci = m.from + m.to + (m.promotion ?? '');
    const correct = uci === expected || c.isCheckmate();
    setHintSq(null);
    setFen(c.fen());
    setLastMove([m.from, m.to]);
    if (correct) {
      play(m.captured ? 'capture' : m.san.includes('+') ? 'check' : 'move');
      setMark({ sq: m.to, kind: 'ok' });
      const at = step + 1;
      setStep(at);
      if (step === 1 && puzzle.themes.includes('sacrifice') && !failed) {
        setBurst({ sq: m.to, id: Date.now() });
        play('brilliant');
      }
      if (at >= puzzle.moves.length || c.isCheckmate()) {
        if (failed) {
          setPhase('failed');
          if (mode === 'climb') setClimb((x) => ({ ...x, over: true }));
        } else finish(true);
      } else playOpponent(c.fen(), at);
    } else {
      play('illegal');
      tap(true);
      setMark({ sq: m.to, kind: 'bad' });
      if (mode === 'climb') {
        setFailed(true);
        later(() => finish(false), 700);
      } else fail();
      // take the wrong move back
      setPhase('opponent');
      later(() => {
        setFen(fen);
        setMark(null);
        setLastMove(lastMove);
        if (mode === 'rated') setPhase('solve');
      }, 750);
    }
  };

  const hint = () => {
    if (phase !== 'solve') return;
    tap();
    fail();
    setHintSq(puzzle.moves[step].slice(0, 2));
  };

  const showSolution = () => {
    fail();
    if (mode === 'climb') setClimb((x) => ({ ...x, over: true }));
    // play the rest of the line
    let c = new Chess(fen);
    let at = step;
    setPhase('opponent');
    const stepOnce = () => {
      if (at >= puzzle.moves.length) {
        setPhase('failed');
        return;
      }
      const m = uciMove(c, puzzle.moves[at]);
      c = new Chess(c.fen());
      at++;
      setFen(c.fen());
      setStep(at);
      setLastMove([m.from, m.to]);
      play(m.captured ? 'capture' : 'move');
      later(stepOnce, 650);
    };
    later(stepOnce, 200);
  };

  const analyze = () => {
    const c = new Chess(puzzle.fen);
    const san: string[] = [];
    for (const u of puzzle.moves) san.push(uciMove(c, u).san);
    const rec: GameRecord = {
      id: 'scratch-' + newId(),
      date: Date.now(),
      botId: null,
      elo: null,
      playerColor: solver,
      white: 'White',
      black: 'Black',
      startFen: puzzle.fen,
      fromInitial: false,
      san,
      uci: puzzle.moves,
      result: '*',
      termination: 'imported',
      opening: null,
      hintsUsed: 0,
      takebacks: 0,
    };
    nav.go({ name: 'review', id: rec.id, scratch: rec });
  };

  const shapes: DrawShape[] = [];
  if (mark) shapes.push({ orig: mark.sq as Key, customSvg: { html: badgeSvg(mark.kind), center: 'orig' } });
  if (hintSq) shapes.push({ orig: hintSq as Key, brush: 'blue' });
  if (done && step < puzzle.moves.length) {
    const u = puzzle.moves[step];
    shapes.push({ orig: u.slice(0, 2) as Key, dest: u.slice(2, 4) as Key, brush: 'green' });
  }

  const solverMoves = Math.ceil((puzzle.moves.length - 1) / 2);
  const prompt =
    phase === 'intro'
      ? 'Watch the last move…'
      : phase === 'solved'
        ? 'Solved!'
        : phase === 'failed'
          ? mode === 'climb' && climb.over
            ? 'The climb ends here'
            : 'Puzzle failed'
          : failed && mode === 'rated'
            ? 'Not quite. Try again!'
            : step > 1
              ? 'Keep going!'
              : `Find the best move for ${sideName(solver)}`;

  return (
    <div class="puzzle-screen">
      <div class="topbar">
        <button class="icon-btn" onClick={() => nav.back()} aria-label="Back">
          <Icon name="back" />
        </button>
        <div class="topbar-title">
          <span>{mode === 'rated' ? 'Rated puzzles' : `Puzzle Climb · ${climb.n} solved`}</span>
          <small>{mode === 'rated' ? `Your rating: ${rating}` : `Next puzzles get harder`}</small>
        </div>
        <span style={{ width: '40px' }} />
      </div>

      <div class={`puzzle-prompt ${phase} ${failed && phase === 'solve' ? 'retry' : ''}`}>
        <span class={`turn-dot ${solver}`} />
        <div>
          <strong>{prompt}</strong>
          <small>
            {done
              ? `Puzzle rated ${puzzle.rating}${puzzle.themes.length ? ' · ' + puzzle.themes.map((t) => THEME_LABEL[t] ?? t).join(', ') : ''}`
              : `${solverMoves} move${solverMoves > 1 ? 's' : ''} to find`}
          </small>
        </div>
        {delta !== null && <span class={`delta ${delta >= 0 ? 'up' : 'down'}`}>{delta >= 0 ? `+${delta}` : delta}</span>}
      </div>

      <div class="puzzle-board">
        <Board
          fen={fen}
          orientation={orientation}
          movableColor={phase === 'solve' ? orientation : undefined}
          lastMove={lastMove}
          shapes={shapes}
          coordinates={settings.coordinates}
          showLegal={settings.showLegal}
          autoQueen={false}
          onMove={onMove}
          overlay={burst ? <BrilliantBurst key={burst.id} square={burst.sq} orientation={orientation} onDone={() => setBurst(null)} /> : null}
        />
      </div>

      <div class="actions puzzle-actions">
        {!done ? (
          <>
            {mode === 'rated' && (
              <button class="act" onClick={hint} disabled={phase !== 'solve'}>
                <Icon name="bulb" />
                <span>Hint</span>
              </button>
            )}
            <button class="act" onClick={showSolution} disabled={phase !== 'solve'}>
              <Icon name="search" />
              <span>Solution</span>
            </button>
            {mode === 'rated' && (
              <button class="act" onClick={() => { fail(); next(); }} disabled={phase === 'intro'}>
                <Icon name="next" />
                <span>Skip</span>
              </button>
            )}
          </>
        ) : mode === 'climb' && climb.over ? (
          <>
            <button class="act primary" onClick={() => { setClimb({ n: 0, over: false }); runSeen.current.clear(); next(all, 0); }}>
              <Icon name="undo" />
              <span>New climb</span>
            </button>
            <button class="act" onClick={analyze}>
              <Icon name="cpu" />
              <span>Analyze</span>
            </button>
          </>
        ) : (
          <>
            <button class="act primary" onClick={() => next()}>
              <Icon name="next" />
              <span>Next puzzle</span>
            </button>
            <button class="act" onClick={analyze}>
              <Icon name="cpu" />
              <span>Analyze</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
