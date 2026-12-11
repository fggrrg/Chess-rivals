import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import { Chess } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import type { Nav } from '../app';
import { Board } from '../ui/Board';
import { Avatar, ClassBadge, CLASS_INFO, Icon, Modal, classBadgeSvg } from '../ui/common';
import { analyzeGame, CLASS_ORDER, pvToSan, type Classification, type GameAnalysis } from '../analysis/analyze';
import { CancelledError, getAnalysisEngine, type PvLine } from '../engine/stockfish';
import { formatScore, negate, winProb } from '../engine/score';
import { deleteGame, getGame, saveGame, type GameRecord } from '../lib/storage';
import { useSettings } from '../lib/settings';
import { exportFileName, toPgn } from '../lib/pgn';
import { copyText, saveTextFile, shareText, tap } from '../lib/platform';
import { BrilliantBurst } from '../ui/Brilliant';
import { play } from '../lib/sound';
import { botForGame } from '../bots/custom';
import type { BotPersonality } from '../bots/personalities';
import { openingName } from '../bots/openings';
import { EvalBar, EvalGraph } from '../ui/EvalViews';

interface Variation {
  basePly: number;
  uci: string[];
  san: string[];
}

function fensOf(startFen: string, uci: string[]) {
  const c = new Chess(startFen);
  const out = [c.fen()];
  for (const u of uci) {
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
    out.push(c.fen());
  }
  return out;
}

export function ReviewScreen({ nav, id, autostart, scratch }: { nav: Nav; id: string; autostart?: boolean; scratch?: GameRecord }) {
  const settings = useSettings();
  const [rec, setRec] = useState<GameRecord | null>(() => scratch ?? getGame(id) ?? null);
  const [ply, setPly] = useState(0);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [tab, setTab] = useState<'summary' | 'moves'>(rec?.analysis ? 'summary' : 'moves');
  const [variation, setVariation] = useState<Variation | null>(null);
  const [engineOn, setEngineOn] = useState(!!scratch);
  const [live, setLive] = useState<{ fen: string; lines: PvLine[] } | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [burst, setBurst] = useState<{ square: string; id: number } | null>(null);
  const [howTo, setHowTo] = useState(false);
  const cancelled = useRef(false);
  const moveListRef = useRef<HTMLDivElement>(null);
  const isScratch = !!scratch;

  const fens = useMemo(() => (rec ? fensOf(rec.startFen, rec.uci) : []), [rec?.id, rec?.uci.length]);
  const analysis: GameAnalysis | undefined = rec?.analysis;

  const showToast = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 1800);
  };

  const runAnalysis = async (depth = settings.analysisDepth) => {
    if (!rec || progress) return;
    cancelled.current = false;
    setEngineOn(false);
    setLive(null);
    getAnalysisEngine().stop();
    setProgress({ done: 0, total: rec.uci.length + 1 });
    try {
      const a = await analyzeGame(
        getAnalysisEngine(),
        { startFen: rec.startFen, uci: rec.uci, fromInitial: rec.fromInitial },
        depth,
        (done, total) => setProgress({ done, total }),
        () => cancelled.current,
      );
      const next = { ...rec, analysis: a };
      setRec(next);
      if (!isScratch) saveGame(next);
      setTab('summary');
      play('start');
    } catch (e) {
      if (!(e instanceof CancelledError)) console.error(e);
    } finally {
      setProgress(null);
    }
  };

  useEffect(() => {
    if (autostart && rec && !rec.analysis && rec.uci.length > 0) runAnalysis();
    return () => {
      cancelled.current = true;
      getAnalysisEngine().stop();
    };
  }, []);

  // ---- current position ----
  const varFens = useMemo(() => (variation && rec ? fensOf(fens[variation.basePly], variation.uci) : null), [variation, fens]);
  const fen = varFens ? varFens[varFens.length - 1] : fens[ply] ?? new Chess().fen();
  const lastMoveUci = variation ? variation.uci[variation.uci.length - 1] ?? (variation.basePly > 0 ? rec!.uci[variation.basePly - 1] : null) : ply > 0 ? rec?.uci[ply - 1] : null;

  // ---- live engine ----
  const wantLive = (engineOn || !!variation) && !progress;
  useEffect(() => {
    if (!wantLive) {
      setLive(null);
      return;
    }
    const eng = getAnalysisEngine();
    eng.stop();
    let stale = false;
    const t = setTimeout(() => {
      eng
        .search(fen, {
          depth: 22,
          movetime: 6000,
          multipv: 3,
          onInfo: (lines) => {
            if (!stale) setLive({ fen, lines });
          },
        })
        .then((r) => !stale && setLive({ fen, lines: r.lines }))
        .catch(() => {});
    }, 120);
    return () => {
      stale = true;
      clearTimeout(t);
      eng.stop();
    };
  }, [fen, wantLive]);

  // keyboard navigation (desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goto(ply - 1);
      if (e.key === 'ArrowRight') goto(ply + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // celebrate brilliant moves when you step onto them
  useEffect(() => {
    const m = !variation && analysis && ply > 0 ? analysis.moves[ply - 1] : null;
    if (m?.cls === 'brilliant') {
      setBurst({ square: m.uci.slice(2, 4), id: Date.now() });
      play('brilliant');
      tap(true);
    } else setBurst(null);
  }, [ply, !!analysis]);

  useEffect(() => {
    const el = moveListRef.current?.querySelector('.current') as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [ply, tab]);

  if (!rec) {
    return (
      <div class="empty-state">
        <p>Game not found.</p>
        <button class="btn" onClick={() => nav.back()}>
          Back
        </button>
      </div>
    );
  }

  const n = rec.uci.length;
  const goto = (p: number) => {
    if (variation) {
      if (p === ply - 1) {
        // step back inside the variation
        const v = { ...variation, uci: variation.uci.slice(0, -1), san: variation.san.slice(0, -1) };
        setVariation(v.uci.length ? v : null);
        return;
      }
      setVariation(null);
      if (p === ply + 1) return;
    }
    const np = Math.max(0, Math.min(n, p));
    if (np !== ply) {
      const san = rec.san[np - 1];
      if (np > ply && san) play(san.includes('x') ? 'capture' : 'move');
    }
    setPly(np);
  };

  const onBoardMove = (from: string, to: string, promotion?: string) => {
    const c = new Chess(fen);
    let m;
    try {
      m = c.move({ from, to, promotion });
    } catch {
      return;
    }
    tap();
    play(m.captured ? 'capture' : 'move');
    const u = m.from + m.to + (m.promotion ?? '');
    if (isScratch && !variation) {
      // analysis board: moves extend the main line
      const uci = [...rec.uci.slice(0, ply), u];
      const san = [...rec.san.slice(0, ply), m.san];
      setRec({ ...rec, uci, san, analysis: undefined, opening: openingName(san) });
      setPly(ply + 1);
      return;
    }
    if (!variation && rec.uci[ply] === u) {
      setPly(ply + 1); // played the game move
      return;
    }
    if (variation) setVariation({ ...variation, uci: [...variation.uci, u], san: [...variation.san, m.san] });
    else setVariation({ basePly: ply, uci: [u], san: [m.san] });
  };

  // ---- annotations ----
  const mr = !variation && analysis && ply > 0 ? analysis.moves[ply - 1] : null;
  const posBefore = !variation && analysis && ply > 0 ? analysis.positions[ply - 1] : null;
  const posNow = !variation && analysis ? analysis.positions[ply] : null;

  const shapes: DrawShape[] = [];
  if (mr && lastMoveUci) {
    shapes.push({ orig: lastMoveUci.slice(2, 4) as Key, customSvg: { html: classBadgeSvg(mr.cls), center: 'orig' } });
    if (posBefore?.bestUci && posBefore.bestUci !== mr.uci && !['best', 'great', 'brilliant', 'book'].includes(mr.cls)) {
      shapes.push({ orig: posBefore.bestUci.slice(0, 2) as Key, dest: posBefore.bestUci.slice(2, 4) as Key, brush: 'green' });
    }
  }
  const liveLines = live && live.fen === fen ? live.lines : null;
  if (liveLines?.[0]?.pv[0]) {
    const b = liveLines[0].pv[0];
    shapes.push({ orig: b.slice(0, 2) as Key, dest: b.slice(2, 4) as Key, brush: 'blue' });
  }

  // eval for the bar
  const turn = fen.split(' ')[1];
  let barScore = posNow?.score ?? null;
  let barWin = posNow?.winWhite ?? null;
  if (liveLines?.[0]) {
    const s = liveLines[0].score;
    barScore = turn === 'w' ? s : negate(s);
    barWin = winProb(barScore);
  }
  const terminal = posNow?.terminal;

  const orientation = ((rec.playerColor ?? 'w') === 'w') !== flipped ? 'white' : 'black';
  const bot = botForGame(rec);

  const saveTxt = async () => {
    setMenu(false);
    showToast(await saveTextFile(exportFileName(rec), toPgn(rec) + '\n'));
  };
  const copyForChessCom = async () => {
    setMenu(false);
    const ok = await copyText(toPgn(rec));
    if (ok) setHowTo(true);
    else showToast('Copy failed');
  };
  const exportPgn = async () => {
    setMenu(false);
    await shareText('Export PGN', toPgn(rec), `chess-rivals-${rec.id}.pgn`);
  };
  const copyPgn = async () => {
    setMenu(false);
    showToast((await copyText(toPgn(rec))) ? 'PGN copied' : 'Copy failed');
  };
  const copyFen = async () => {
    setMenu(false);
    showToast((await copyText(fen)) ? 'FEN copied' : 'Copy failed');
  };
  const remove = () => {
    setMenu(false);
    if (confirm('Delete this game?')) {
      deleteGame(rec.id);
      nav.back();
    }
  };

  return (
    <div class="review">
      <div class="topbar">
        <button class="icon-btn" onClick={() => nav.back()} aria-label="Back">
          <Icon name="back" />
        </button>
        <div class="topbar-title">
          <span>{isScratch ? 'Analysis board' : 'Game review'}</span>
          {rec.opening && <small>{rec.opening}</small>}
        </div>
        <button class="icon-btn" onClick={() => setMenu(true)} aria-label="More">
          <Icon name="more" />
        </button>
      </div>

      <div class="review-board">
        <EvalBar score={barScore} win={barWin} orientation={orientation} terminal={terminal} result={ply === n ? rec.result : '*'} />
        <Board
          fen={fen}
          orientation={orientation}
          movableColor="both"
          lastMove={lastMoveUci ? [lastMoveUci.slice(0, 2), lastMoveUci.slice(2, 4)] : null}
          shapes={shapes}
          coordinates={settings.coordinates}
          showLegal={settings.showLegal}
          autoQueen={settings.autoQueen}
          onMove={onBoardMove}
          overlay={burst ? <BrilliantBurst key={burst.id} square={burst.square} orientation={orientation} onDone={() => setBurst(null)} /> : null}
        />
      </div>

      {analysis && n > 0 && <EvalGraph analysis={analysis} ply={variation ? variation.basePly : ply} onSelect={(p) => goto(p)} />}

      <div class="review-panel">
        {progress ? (
          <div class="progress-card">
            <div class="progress-head">
              <span>Analyzing… {Math.round((progress.done / progress.total) * 100)}%</span>
              <button class="btn small" onClick={() => { cancelled.current = true; getAnalysisEngine().stop(); }}>
                Cancel
              </button>
            </div>
            <div class="progress">
              <div style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
            <small class="muted">Stockfish runs on your device · depth {settings.analysisDepth}</small>
          </div>
        ) : !analysis && n > 0 && !isScratch ? (
          <button class="btn primary big" onClick={() => runAnalysis()}>
            <Icon name="search" /> Analyze game
          </button>
        ) : null}

        <Comment
          rec={rec}
          ply={ply}
          variation={variation}
          analysis={analysis}
          mr={mr}
          posBefore={posBefore}
          posNow={posNow}
          liveLines={liveLines}
          fen={fen}
          onExitVariation={() => setVariation(null)}
        />

        {analysis && (
          <div class="seg">
            <button class={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}>
              Summary
            </button>
            <button class={tab === 'moves' ? 'active' : ''} onClick={() => setTab('moves')}>
              Moves
            </button>
          </div>
        )}

        {analysis && tab === 'summary' ? (
          <Summary rec={rec} analysis={analysis} botAvatar={bot} />
        ) : rec.san.length === 0 ? null : (
          <MoveList rec={rec} analysis={analysis} ply={variation ? -1 : ply} onSelect={(p) => { setVariation(null); setPly(p); }} listRef={moveListRef} />
        )}
        {isScratch && n === 0 && <p class="muted center">Move pieces to explore. The engine shows the best lines.</p>}
      </div>

      <div class="review-nav">
        <button class="act" onClick={() => goto(0)}>
          <Icon name="first" />
        </button>
        <button class="act" onClick={() => goto(ply - 1)}>
          <Icon name="prev" />
        </button>
        <button class={`act ${engineOn ? 'on' : ''}`} onClick={() => setEngineOn(!engineOn)} disabled={!!progress}>
          <Icon name="cpu" />
          <span>Engine</span>
        </button>
        <button class="act" onClick={() => setFlipped(!flipped)}>
          <Icon name="flip" />
        </button>
        <button class="act" onClick={() => goto(ply + 1)}>
          <Icon name="next" />
        </button>
        <button class="act" onClick={() => goto(n)}>
          <Icon name="last" />
        </button>
      </div>

      {menu && (
        <Modal onClose={() => setMenu(false)} sheet>
          <div class="sheet-handle" />
          <div class="menu-list">
            {n > 0 && (
              <button onClick={copyForChessCom}>
                <Icon name="copy" /> Copy for chess.com
              </button>
            )}
            {n > 0 && (
              <button onClick={saveTxt}>
                <Icon name="download" /> Save game as .txt
              </button>
            )}
            {n > 0 && (
              <button onClick={exportPgn}>
                <Icon name="share" /> Share / export PGN
              </button>
            )}
            {n > 0 && (
              <button onClick={copyPgn}>
                <Icon name="copy" /> Copy PGN
              </button>
            )}
            <button onClick={copyFen}>
              <Icon name="copy" /> Copy FEN of this position
            </button>
            {n > 0 && (
              <button onClick={() => { setMenu(false); runAnalysis(Math.min(22, settings.analysisDepth + 4)); }} disabled={!!progress}>
                <Icon name="search" /> {analysis ? 'Re-analyze deeper' : 'Deep analysis'} (depth {Math.min(22, settings.analysisDepth + 4)})
              </button>
            )}
            {!isScratch && (
              <button class="danger" onClick={remove}>
                <Icon name="trash" /> Delete game
              </button>
            )}
          </div>
        </Modal>
      )}
      {howTo && (
        <Modal onClose={() => setHowTo(false)}>
          <h3>Copied! Now paste it into chess.com</h3>
          <ol class="howto">
            <li>
              Open <strong>chess.com/analysis</strong> in your browser (or in the app: <em>More → Analysis</em>).
            </li>
            <li>
              Tap <strong>Load PGN / FEN</strong> (on the website: the <em>“Paste PGN or FEN”</em> box).
            </li>
            <li>Paste and confirm. You can then run chess.com's own Game Review on it.</li>
          </ol>
          <p class="muted small">The text is standard PGN, so it also works on lichess.org/paste and in any chess program.</p>
          <div class="modal-actions">
            <button class="btn primary" onClick={() => setHowTo(false)}>
              Got it
            </button>
          </div>
        </Modal>
      )}
      {toast && <div class="toast">{toast}</div>}
    </div>
  );
}

const EXPLAIN: Partial<Record<Classification, string>> = {
  brilliant: 'A sound sacrifice! Giving up material here is correct.',
  great: 'The only move that keeps your position together.',
  best: 'The strongest move in the position.',
  excellent: 'Almost as good as the best move.',
  good: 'A decent move, but there was something better.',
  book: 'A known opening move.',
  inaccuracy: 'Not a disaster, but a better move was available.',
  mistake: 'A clear error that noticeably worsens your position.',
  miss: 'You had a winning chance here and missed it.',
  blunder: 'A serious error that changes the evaluation a lot.',
};

function Comment(p: {
  rec: GameRecord;
  ply: number;
  variation: Variation | null;
  analysis?: GameAnalysis;
  mr: GameAnalysis['moves'][number] | null;
  posBefore: GameAnalysis['positions'][number] | null;
  posNow: GameAnalysis['positions'][number] | null;
  liveLines: PvLine[] | null;
  fen: string;
  onExitVariation: () => void;
}) {
  const { mr, posBefore, posNow } = p;
  const turn = p.fen.split(' ')[1];
  const lines = p.liveLines?.slice(0, 3) ?? [];

  return (
    <div class="comment">
      {p.variation ? (
        <div class="comment-head">
          <span class="chip">Variation</span>
          <span class="var-moves">{p.variation.san.join(' ')}</span>
          <button class="btn small" onClick={p.onExitVariation}>
            Back to game
          </button>
        </div>
      ) : mr ? (
        <>
          <div class="comment-head">
            <ClassBadge cls={mr.cls} size={26} />
            <div>
              <strong>
                {moveLabel(p.rec, p.ply)} {mr.san}
              </strong>{' '}
              is {CLASS_INFO[mr.cls].text}
            </div>
            {posNow && <span class="eval-chip">{posNow.terminal === 'checkmate' ? '#' : formatScore(posNow.score)}</span>}
          </div>
          <p class="explain">
            {EXPLAIN[mr.cls]}
            {threatText(mr.cls, mr.color, posNow)}
          </p>
          {posBefore?.bestSan && posBefore.bestUci !== mr.uci && mr.cls !== 'book' && (
            <div class="best-line">
              <ClassBadge cls="best" size={18} />
              <span>
                Best was <strong>{posBefore.bestSan}</strong>
              </span>
              <span class="pv">{posBefore.pvSan.slice(1, 6).join(' ')}</span>
            </div>
          )}
        </>
      ) : (
        <div class="comment-head">
          <strong>{p.ply === 0 ? 'Starting position' : `${moveLabel(p.rec, p.ply)} ${p.rec.san[p.ply - 1]}`}</strong>
          {!p.analysis && p.rec.uci.length > 0 && <span class="muted"> · not analyzed yet</span>}
        </div>
      )}
      {lines.length > 0 && (
        <div class="engine-lines">
          {lines.map((l) => {
            const white = turn === 'w' ? l.score : negate(l.score);
            return (
              <div class="eline">
                <span class={`escore ${winProb(white) >= 50 ? 'pos' : 'neg'}`}>{formatScore(white)}</span>
                <span class="epv">{pvToSan(p.fen, l.pv, 8).join(' ')}</span>
              </div>
            );
          })}
          <small class="muted">depth {lines[0].depth}</small>
        </div>
      )}
    </div>
  );
}

function threatText(cls: Classification, mover: 'w' | 'b', posNow: GameAnalysis['positions'][number] | null) {
  if (!posNow || !['blunder', 'mistake', 'inaccuracy', 'miss'].includes(cls)) return '';
  const reply = posNow.bestSan;
  if (!reply) return '';
  const m = posNow.score.mate;
  if (m !== undefined && m !== 0 && m > 0 === (mover === 'b')) {
    // score is from White's POV: the opponent of the mover now has a forced mate
    return ` It allows ${reply} with mate in ${Math.abs(m)}.`;
  }
  return ` The opponent can answer with ${reply}.`;
}

function moveLabel(rec: GameRecord, ply: number) {
  const t0 = rec.startFen.split(' ')[1];
  const startNo = parseInt(rec.startFen.split(' ')[5] || '1', 10);
  const idx = ply - 1;
  const white = (idx % 2 === 0) === (t0 === 'w');
  const no = startNo + Math.floor((idx + (t0 === 'w' ? 0 : 1)) / 2);
  return white ? `${no}.` : `${no}...`;
}

function MoveList({ rec, analysis, ply, onSelect, listRef }: { rec: GameRecord; analysis?: GameAnalysis; ply: number; onSelect: (p: number) => void; listRef: RefObject<HTMLDivElement | null> }) {
  const t0 = rec.startFen.split(' ')[1];
  const startNo = parseInt(rec.startFen.split(' ')[5] || '1', 10);
  const rows: { no: number; w?: number; b?: number }[] = [];
  rec.san.forEach((_, i) => {
    const white = (i % 2 === 0) === (t0 === 'w');
    const no = startNo + Math.floor((i + (t0 === 'w' ? 0 : 1)) / 2);
    if (white || rows.length === 0) rows.push({ no });
    rows[rows.length - 1][white ? 'w' : 'b'] = i;
  });
  const cell = (i?: number) =>
    i === undefined ? (
      <span class="ml-cell empty">…</span>
    ) : (
      <button class={`ml-cell ${ply === i + 1 ? 'current' : ''}`} onClick={() => onSelect(i + 1)}>
        {analysis && <ClassBadge cls={analysis.moves[i].cls} size={16} />}
        <span>{rec.san[i]}</span>
      </button>
    );
  return (
    <div class="move-list" ref={listRef}>
      {rows.map((r) => (
        <div class="ml-row">
          <span class="ml-no">{r.no}.</span>
          {cell(r.w)}
          {cell(r.b)}
        </div>
      ))}
      {rec.san.length > 0 && rec.result !== '*' && <div class="ml-result">{rec.result}</div>}
    </div>
  );
}

function Summary({ rec, analysis, botAvatar }: { rec: GameRecord; analysis: GameAnalysis; botAvatar: BotPersonality | null }) {
  const sideHead = (color: 'w' | 'b') => {
    const name = color === 'w' ? rec.white : rec.black;
    const isBot = botAvatar && rec.playerColor !== color;
    const acc = analysis.accuracy[color];
    return (
      <div class="sum-side">
        {isBot ? <Avatar bot={botAvatar!} size={40} /> : <div class="avatar you-avatar" style={{ width: '40px', height: '40px' }}><span class={`king-ico ${color}`} /></div>}
        <div class="sum-name">{name}</div>
        <div class="acc">{acc === null ? '–' : acc.toFixed(1)}</div>
        <small class="muted">Accuracy</small>
      </div>
    );
  };
  return (
    <div class="summary">
      <div class="sum-head">
        {sideHead('w')}
        <div class="sum-vs">vs</div>
        {sideHead('b')}
      </div>
      <div class="sum-table">
        {CLASS_ORDER.map((c) => (
          <div class="sum-row">
            <span class="sum-count" style={{ color: CLASS_INFO[c].color }}>
              {analysis.counts.w[c]}
            </span>
            <span class="sum-label">
              <ClassBadge cls={c} size={20} /> {CLASS_INFO[c].label}
            </span>
            <span class="sum-count" style={{ color: CLASS_INFO[c].color }}>
              {analysis.counts.b[c]}
            </span>
          </div>
        ))}
      </div>
      <small class="muted center">Analysis depth {analysis.depth} · on-device Stockfish</small>
    </div>
  );
}
