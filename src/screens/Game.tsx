import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess, type Color, type PieceSymbol } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import type { Nav } from '../app';
import { Board } from '../ui/Board';
import { Avatar, Icon, Modal } from '../ui/common';
import { getBot, type BotPersonality } from '../bots/personalities';
import { acceptsDraw, chooseMove, type BotDecision } from '../bots/brain';
import { CancelledError, getAnalysisEngine, getPlayEngine } from '../engine/stockfish';
import { winProb } from '../engine/score';
import { loadCurrent, saveCurrent, saveGame, newId, type GameRecord, type Result, type Termination } from '../lib/storage';
import { useSettings } from '../lib/settings';
import { play } from '../lib/sound';
import { tap } from '../lib/platform';
import { openingName } from '../bots/openings';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

function replay(rec: GameRecord, upto = rec.uci.length) {
  const c = new Chess(rec.startFen);
  for (const u of rec.uci.slice(0, upto)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
  return c;
}

function moverAt(rec: GameRecord, ply: number): Color {
  const t0 = rec.startFen.split(' ')[1] as Color;
  return ply % 2 === 0 ? t0 : t0 === 'w' ? 'b' : 'w';
}

function detectEnd(c: Chess): { result: Result; termination: Termination } | null {
  if (c.isCheckmate()) return { result: c.turn() === 'w' ? '0-1' : '1-0', termination: 'checkmate' };
  if (c.isStalemate()) return { result: '1/2-1/2', termination: 'stalemate' };
  if (c.isInsufficientMaterial()) return { result: '1/2-1/2', termination: 'insufficient' };
  if (c.isThreefoldRepetition()) return { result: '1/2-1/2', termination: 'repetition' };
  if (c.isDrawByFiftyMoves()) return { result: '1/2-1/2', termination: 'fifty-move' };
  return null;
}

function soundFor(san: string, captured: boolean) {
  if (san.includes('#') || san.includes('+')) return 'check';
  if (san.startsWith('O-O')) return 'castle';
  if (san.includes('=')) return 'promote';
  return captured ? 'capture' : 'move';
}

const START_COUNTS: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function materialInfo(c: Chess) {
  const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
  for (const row of c.board()) for (const p of row) if (p) counts[p.color][p.type]++;
  const captured = (victim: Color) => {
    const out: PieceSymbol[] = [];
    for (const t of ['q', 'r', 'b', 'n', 'p'] as PieceSymbol[]) {
      const n = Math.max(0, START_COUNTS[t] - counts[victim][t]);
      for (let i = 0; i < n; i++) out.push(t);
    }
    return out;
  };
  const score = (col: Color) => (Object.keys(VAL) as PieceSymbol[]).reduce((a, t) => a + VAL[t] * counts[col][t], 0);
  return { capturedByWhite: captured('b'), capturedByBlack: captured('w'), diff: score('w') - score('b') };
}

function resultText(rec: GameRecord) {
  const pc = rec.playerColor;
  if (rec.result === '1/2-1/2') return { title: 'Draw', kind: 'draw' as const };
  const whiteWon = rec.result === '1-0';
  const youWon = (pc === 'w') === whiteWon;
  return { title: youWon ? 'You won!' : 'You lost', kind: youWon ? ('win' as const) : ('lose' as const) };
}

const TERMINATION_TEXT: Record<Termination, string> = {
  checkmate: 'by checkmate',
  resignation: 'by resignation',
  stalemate: 'by stalemate',
  repetition: 'by threefold repetition',
  'fifty-move': 'by the 50-move rule',
  insufficient: 'by insufficient material',
  agreement: 'by agreement',
  abandoned: 'abandoned',
  imported: '',
  ongoing: '',
};

export function GameScreen({ nav }: { nav: Nav }) {
  const settings = useSettings();
  const [rec, setRecState] = useState<GameRecord | null>(() => loadCurrent());
  const recRef = useRef(rec);
  const setRec = (r: GameRecord) => {
    recRef.current = r;
    setRecState(r);
  };
  const [thinking, setThinking] = useState(false);
  const [bubble, setBubble] = useState<{ text: string; id: number } | null>(null);
  const [hint, setHint] = useState<DrawShape[] | null>(null);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [showEnd, setShowEnd] = useState(false);
  const [confirm, setConfirm] = useState<null | 'resign' | 'draw'>(null);
  const gen = useRef(0);
  const prevWin = useRef<number | null>(null);
  const lowCount = useRef(0);
  const said = useRef<Set<string>>(new Set());
  const lastBotWin = useRef<number | null>(null);
  const moveListRef = useRef<HTMLDivElement>(null);

  const bot: BotPersonality | null = rec?.botId ? getBot(rec.botId) : null;
  const chess = useMemo(() => (rec ? replay(rec) : new Chess()), [rec?.id, rec?.uci.length]);

  const say = (text: string) => {
    const id = Date.now();
    setBubble({ text, id });
    setTimeout(() => setBubble((b) => (b && b.id === id ? null : b)), 4200);
  };

  // greet + engine warm up
  useEffect(() => {
    getPlayEngine().init().catch(() => {});
    if (rec && bot && rec.san.length === 0 && rec.result === '*') {
      play('start');
      getPlayEngine().newGame();
      setTimeout(() => say(pick(bot.lines.greet)), 250);
    }
    return () => {
      gen.current++;
      getPlayEngine().stop();
    };
  }, []);

  // scroll move list to the end
  useEffect(() => {
    const el = moveListRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [rec?.uci.length]);

  const finalize = (r: GameRecord, result: Result, termination: Termination) => {
    const done: GameRecord = { ...r, result, termination, opening: r.fromInitial ? openingName(r.san) : r.opening, date: r.date || Date.now() };
    setRec(done);
    saveGame(done);
    saveCurrent(null);
    play('end');
    tap(true);
    if (bot) {
      const { kind } = resultText(done);
      setTimeout(() => say(pick(kind === 'win' ? bot.lines.lose : kind === 'lose' ? bot.lines.win : bot.lines.draw)), 300);
    }
    setTimeout(() => setShowEnd(true), 700);
  };

  const applyMove = (r: GameRecord, uci: string): GameRecord | null => {
    const c = replay(r);
    let m;
    try {
      m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
    } catch {
      return null;
    }
    const next: GameRecord = {
      ...r,
      san: [...r.san, m.san],
      uci: [...r.uci, m.from + m.to + (m.promotion ?? '')],
      opening: r.fromInitial ? openingName([...r.san, m.san]) ?? r.opening : r.opening,
    };
    play(soundFor(m.san, !!m.captured));
    const end = detectEnd(c);
    if (end) finalize(next, end.result, end.termination);
    else {
      setRec(next);
      saveCurrent(next);
    }
    return next;
  };

  // Bot's turn
  useEffect(() => {
    const r = recRef.current;
    if (!r || !bot || r.result !== '*') return;
    if (chess.turn() === r.playerColor) return;
    const myGen = ++gen.current;
    setThinking(true);
    const started = Date.now();
    (async () => {
      try {
        const decision: BotDecision = await chooseMove(getPlayEngine(), chess.fen(), r.fromInitial ? r.san : null, bot, r.elo ?? 1200);
        const minDelay = decision.source === 'book' ? 350 + Math.random() * 450 : 450 + Math.random() * 600;
        await sleep(Math.max(0, minDelay - (Date.now() - started)));
        if (gen.current !== myGen) return;
        const cur = recRef.current!;

        // personality reactions + resignation
        const w = decision.winBefore;
        if (w !== null) {
          lastBotWin.current = w;
          if (bot.resigns && (cur.elo ?? 0) >= 1200 && w < 3) lowCount.current++;
          else lowCount.current = 0;
          if (lowCount.current >= 3) {
            const result: Result = cur.playerColor === 'w' ? '1-0' : '0-1';
            finalize(cur, result, 'resignation');
            return;
          }
        }
        const next = applyMove(cur, decision.uci);
        if (!next || next.result !== '*') return;
        if (w !== null) {
          if (prevWin.current !== null && w - prevWin.current >= 25 && Math.random() < 0.7) say(pick(bot.lines.blunderByPlayer));
          else if (w >= 92 && !said.current.has('win')) {
            said.current.add('win');
            say(pick(bot.lines.winningBig));
          } else if (w <= 8 && !said.current.has('lose')) {
            said.current.add('lose');
            say(pick(bot.lines.losingBadly));
          } else if ((decision.features.sacrifice ?? 0) >= 0.6 && Math.random() < 0.75) say(pick(bot.lines.sacrifice));
          else if (decision.san.includes('+') && Math.random() < 0.25) say(pick(bot.lines.check));
          prevWin.current = w;
        }
      } catch (e) {
        if (!(e instanceof CancelledError)) console.error(e);
      } finally {
        if (gen.current === myGen) setThinking(false);
      }
    })();
  }, [rec?.id, rec?.uci.length, rec?.result]);

  if (!rec || !bot) {
    return (
      <div class="empty-state">
        <p>No game in progress.</p>
        <button class="btn primary" onClick={() => nav.go({ name: 'home' })}>
          Choose an opponent
        </button>
      </div>
    );
  }

  const playerColor = rec.playerColor ?? 'w';
  const live = viewPly === null || viewPly === rec.uci.length;
  const shownChess = live ? chess : replay(rec, viewPly!);
  const shownPly = live ? rec.uci.length : viewPly!;
  const lastUci = shownPly > 0 ? rec.uci[shownPly - 1] : null;
  const orientation = (playerColor === 'w') !== flipped ? 'white' : 'black';
  const isPlayerTurn = chess.turn() === playerColor && rec.result === '*';
  const mat = materialInfo(shownChess);

  const onMove = (from: string, to: string, promotion?: string) => {
    if (!isPlayerTurn || thinking || !live) return;
    setHint(null);
    tap();
    const r = applyMove(rec, from + to + (promotion ?? ''));
    if (!r) play('illegal');
  };

  const takeback = () => {
    if (!settings.allowTakebacks || rec.result !== '*') return;
    let target = -1;
    for (let i = rec.uci.length - 1; i >= 0; i--) {
      if (moverAt(rec, i) === playerColor) {
        target = i;
        break;
      }
    }
    if (target < 0) return;
    gen.current++;
    getPlayEngine().stop();
    setThinking(false);
    setHint(null);
    setViewPly(null);
    const next = { ...rec, san: rec.san.slice(0, target), uci: rec.uci.slice(0, target), takebacks: rec.takebacks + 1 };
    setRec(next);
    saveCurrent(next);
    tap();
  };

  const askHint = async () => {
    if (!isPlayerTurn || thinking) return;
    tap();
    const fen = chess.fen();
    try {
      const res = await getAnalysisEngine().search(fen, { depth: 14, movetime: 1500, multipv: 1 });
      const best = res.lines[0]?.pv[0];
      if (best && recRef.current?.uci.length === rec.uci.length) {
        setHint([{ orig: best.slice(0, 2) as Key, dest: best.slice(2, 4) as Key, brush: 'blue' }]);
        const next = { ...recRef.current!, hintsUsed: recRef.current!.hintsUsed + 1 };
        setRec(next);
        saveCurrent(next);
      }
    } catch {
      /* ignore */
    }
  };

  const offerDraw = async () => {
    setConfirm(null);
    let w = lastBotWin.current;
    if (w === null) {
      try {
        const res = await getAnalysisEngine().search(chess.fen(), { depth: 12, movetime: 1000 });
        const s = res.lines[0]?.score;
        if (s) {
          const stmWin = winProb(s);
          w = chess.turn() === playerColor ? 100 - stmWin : stmWin;
        }
      } catch {
        /* ignore */
      }
    }
    if (acceptsDraw(bot, w ?? 50, rec.uci.length)) {
      say('I accept the draw.');
      finalize(rec, '1/2-1/2', 'agreement');
    } else say(pick(["No thanks, let's play on.", 'I think I can still win this.', 'Not yet!']));
  };

  const resign = () => {
    setConfirm(null);
    finalize(rec, playerColor === 'w' ? '0-1' : '1-0', 'resignation');
  };

  const rematch = () => {
    const pc: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';
    const botName = `${bot.name} (${rec.elo})`;
    const r: GameRecord = {
      ...rec,
      id: newId(),
      date: Date.now(),
      playerColor: pc,
      white: pc === 'w' ? 'You' : botName,
      black: pc === 'b' ? 'You' : botName,
      san: [],
      uci: [],
      result: '*',
      termination: 'ongoing',
      opening: null,
      hintsUsed: 0,
      takebacks: 0,
      analysis: undefined,
    };
    saveCurrent(r);
    setShowEnd(false);
    setViewPly(null);
    prevWin.current = null;
    lastBotWin.current = null;
    lowCount.current = 0;
    said.current.clear();
    setRec(r);
    getPlayEngine().newGame();
    play('start');
    setTimeout(() => say(pick(bot.lines.greet)), 250);
  };

  const shapes: DrawShape[] = live && hint ? hint : [];
  const res = rec.result !== '*' ? resultText(rec) : null;

  const capturedRow = (color: Color) => {
    const list = color === 'w' ? mat.capturedByWhite : mat.capturedByBlack;
    const adv = color === 'w' ? mat.diff : -mat.diff;
    return (
      <div class="captured">
        {list.map((t) => (
          <i class={`pc mini ${color === 'w' ? 'black' : 'white'} ${({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' } as const)[t]}`} />
        ))}
        {adv > 0 && <span class="adv">+{adv}</span>}
      </div>
    );
  };

  const botColor: Color = playerColor === 'w' ? 'b' : 'w';
  const topColor: Color = orientation === 'white' ? 'b' : 'w';
  const topIsBot = topColor === botColor;

  const botRow = (
    <div class="player-row bot">
      <Avatar bot={bot} size={40} />
      <div class="player-info">
        <div class="player-name">
          {bot.name} <span class="elo-tag">{rec.elo}</span>
        </div>
        {capturedRow(botColor)}
      </div>
      {thinking && (
        <div class="thinking">
          <i />
          <i />
          <i />
        </div>
      )}
      {bubble && (
        <div class={`bubble ${topIsBot ? 'below' : 'above'}`} key={bubble.id}>
          {bubble.text}
        </div>
      )}
    </div>
  );
  const youRow = (
    <div class="player-row you">
      <div class="avatar you-avatar" style={{ width: '40px', height: '40px' }}>
        <span class={`king-ico ${playerColor}`} />
      </div>
      <div class="player-info">
        <div class="player-name">You</div>
        {capturedRow(playerColor)}
      </div>
    </div>
  );

  // move list pairs
  const t0 = rec.startFen.split(' ')[1];
  const startMoveNo = parseInt(rec.startFen.split(' ')[5] || '1', 10);

  return (
    <div class="game">
      <div class="topbar">
        <button class="icon-btn" onClick={() => nav.back()} aria-label="Back">
          <Icon name="back" />
        </button>
        <div class="topbar-title">
          <span>{rec.opening ?? 'Casual game'}</span>
        </div>
        <button class="icon-btn" onClick={() => setFlipped((f) => !f)} aria-label="Flip board">
          <Icon name="flip" />
        </button>
      </div>

      <div class="game-body">
        {topIsBot ? botRow : youRow}
        <Board
          fen={shownChess.fen()}
          orientation={orientation}
          movableColor={live && rec.result === '*' && !thinking ? (playerColor === 'w' ? 'white' : 'black') : undefined}
          lastMove={lastUci ? [lastUci.slice(0, 2), lastUci.slice(2, 4)] : null}
          shapes={shapes}
          coordinates={settings.coordinates}
          showLegal={settings.showLegal}
          autoQueen={settings.autoQueen}
          onMove={onMove}
        />
        {topIsBot ? youRow : botRow}

        <div class="move-strip" ref={moveListRef}>
          {rec.san.length === 0 && <span class="muted">{isPlayerTurn ? 'Your move' : `${bot.name} is thinking…`}</span>}
          {rec.san.map((s, i) => {
            const isWhiteMove = (i % 2 === 0) === (t0 === 'w');
            const no = startMoveNo + Math.floor((i + (t0 === 'w' ? 0 : 1)) / 2);
            return (
              <>
                {(isWhiteMove || i === 0) && <span class="mv-no">{no}.{!isWhiteMove ? '..' : ''}</span>}
                <button class={`mv ${shownPly === i + 1 ? 'current' : ''}`} onClick={() => setViewPly(i + 1 === rec.uci.length ? null : i + 1)}>
                  {s}
                </button>
              </>
            );
          })}
        </div>
      </div>

      <div class="actions">
        {rec.result === '*' ? (
          <>
            {settings.allowHints && (
              <button class="act" onClick={askHint} disabled={!isPlayerTurn || thinking || !live}>
                <Icon name="bulb" />
                <span>Hint</span>
              </button>
            )}
            {settings.allowTakebacks && (
              <button class="act" onClick={takeback} disabled={rec.uci.length === 0}>
                <Icon name="undo" />
                <span>Undo</span>
              </button>
            )}
            <button class="act" onClick={() => setConfirm('draw')} disabled={rec.uci.length < 2}>
              <Icon name="handshake" />
              <span>Draw</span>
            </button>
            <button class="act" onClick={() => setConfirm('resign')}>
              <Icon name="flag" />
              <span>Resign</span>
            </button>
          </>
        ) : (
          <>
            <button class="act primary" onClick={() => nav.replace({ name: 'review', id: rec.id, autostart: true })}>
              <Icon name="search" />
              <span>Review</span>
            </button>
            <button class="act" onClick={rematch}>
              <Icon name="undo" />
              <span>Rematch</span>
            </button>
            <button class="act" onClick={() => nav.go({ name: 'home' })}>
              <Icon name="play" />
              <span>New bot</span>
            </button>
          </>
        )}
        <button class="act" onClick={() => setViewPly(Math.max(0, shownPly - 1))} disabled={shownPly === 0}>
          <Icon name="prev" />
        </button>
        <button class="act" onClick={() => setViewPly(shownPly + 1 >= rec.uci.length ? null : shownPly + 1)} disabled={live}>
          <Icon name="next" />
        </button>
      </div>

      {confirm && (
        <Modal onClose={() => setConfirm(null)}>
          <h3>{confirm === 'resign' ? 'Resign this game?' : `Offer ${bot.name} a draw?`}</h3>
          <div class="modal-actions">
            <button class="btn" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button class={`btn ${confirm === 'resign' ? 'danger' : 'primary'}`} onClick={confirm === 'resign' ? resign : offerDraw}>
              {confirm === 'resign' ? 'Resign' : 'Offer draw'}
            </button>
          </div>
        </Modal>
      )}

      {showEnd && res && (
        <Modal onClose={() => setShowEnd(false)}>
          <div class={`end-card ${res.kind}`}>
            <Avatar bot={bot} size={64} />
            <h2>{res.title}</h2>
            <p class="muted">
              {rec.result} {TERMINATION_TEXT[rec.termination]}
            </p>
            {bubble && <p class="end-quote">“{bubble.text}”</p>}
            <button class="btn primary big" onClick={() => nav.replace({ name: 'review', id: rec.id, autostart: true })}>
              Game review
            </button>
            <div class="modal-actions">
              <button class="btn" onClick={rematch}>
                Rematch
              </button>
              <button class="btn" onClick={() => nav.go({ name: 'home' })}>
                New opponent
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
