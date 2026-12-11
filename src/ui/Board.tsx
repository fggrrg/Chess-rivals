import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Config } from 'chessground/config';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { Chess, type Square } from 'chess.js';

export interface BoardProps {
  fen: string;
  orientation: 'white' | 'black';
  /** which color may move pieces; undefined = view only */
  movableColor?: 'white' | 'black' | 'both';
  lastMove?: [string, string] | null;
  shapes?: DrawShape[];
  coordinates?: boolean;
  showLegal?: boolean;
  autoQueen?: boolean;
  onMove?: (from: string, to: string, promotion?: string) => void;
  /** drawn on top of the board (e.g. celebrations) */
  overlay?: ComponentChildren;
}

function destsFor(fen: string): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  const c = new Chess(fen);
  for (const m of c.moves({ verbose: true })) {
    const arr = dests.get(m.from as Key) ?? [];
    arr.push(m.to as Key);
    dests.set(m.from as Key, arr);
  }
  return dests;
}

function isPromotion(fen: string, from: string, to: string) {
  const c = new Chess(fen);
  const p = c.get(from as Square);
  if (!p || p.type !== 'p') return false;
  return (p.color === 'w' && to[1] === '8') || (p.color === 'b' && to[1] === '1');
}

export function Board(props: BoardProps) {
  const el = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [promo, setPromo] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);

  const config = (): Config => {
    const p = propsRef.current;
    const chess = new Chess(p.fen);
    const turn = chess.turn() === 'w' ? 'white' : 'black';
    const canMove = p.movableColor === 'both' || p.movableColor === turn;
    return {
      fen: p.fen,
      orientation: p.orientation,
      turnColor: turn,
      lastMove: (p.lastMove ?? undefined) as Key[] | undefined,
      check: chess.inCheck() ? turn : false,
      coordinates: p.coordinates ?? true,
      // viewOnly is only read when chessground binds its events, so a board that
      // starts view-only would never become playable; movable.color guards input instead
      viewOnly: false,
      movable: {
        free: false,
        color: canMove ? turn : undefined,
        dests: canMove ? destsFor(p.fen) : new Map(),
        showDests: p.showLegal ?? true,
      },
      premovable: { enabled: false },
      draggable: { enabled: true, showGhost: true },
      animation: { enabled: true, duration: 180 },
      highlight: { lastMove: true, check: true },
      drawable: { enabled: true, visible: true, autoShapes: p.shapes ?? [], eraseOnClick: true },
    };
  };

  useEffect(() => {
    if (!el.current) return;
    api.current = Chessground(el.current, {
      ...config(),
      events: {
        move: (orig, dest) => {
          const p = propsRef.current;
          if (isPromotion(p.fen, orig, dest)) {
            if (p.autoQueen) p.onMove?.(orig, dest, 'q');
            else setPromo({ from: orig, to: dest, color: new Chess(p.fen).turn() });
          } else p.onMove?.(orig, dest);
        },
      },
    });
    return () => api.current?.destroy();
  }, []);

  useEffect(() => {
    api.current?.set(config());
  }, [props.fen, props.orientation, props.movableColor, props.lastMove?.[0], props.lastMove?.[1], props.coordinates, props.showLegal]);

  useEffect(() => {
    api.current?.setAutoShapes(props.shapes ?? []);
  }, [props.shapes]);

  const pickPromo = (piece: string | null) => {
    const pr = promo;
    setPromo(null);
    if (pr && piece) props.onMove?.(pr.from, pr.to, piece);
    else api.current?.set(config()); // cancelled: snap back
  };

  return (
    <div class="board-wrap">
      <div ref={el} class="cg-host" />
      {props.overlay}
      {promo && (
        <div class="promo-overlay" onClick={() => pickPromo(null)}>
          <div class="promo-box" onClick={(e) => e.stopPropagation()}>
            {(['q', 'r', 'b', 'n'] as const).map((p) => (
              <button class={`promo-piece pc ${promo.color === 'w' ? 'white' : 'black'} ${pieceName(p)}`} onClick={() => pickPromo(p)} aria-label={pieceName(p)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function pieceName(p: string) {
  return { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[p] ?? 'queen';
}
