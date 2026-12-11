// Node adapter that exposes the same search() API as src/engine/stockfish.ts
import { createRequire } from 'node:module';
import { parseInfo, type PvLine, type SearchOptions, type SearchResult } from '../src/engine/stockfish';

const require = createRequire(import.meta.url);

// The WASM build can only be instantiated once per process, so all NodeEngine
// objects share one engine and one request queue.
type Sf = { processCommand: (c: string) => void; terminate: () => void };
let shared: Sf | null = null;
let pending: ((line: string) => void) | null = null;
let queue: Promise<unknown> = Promise.resolve();

export class NodeEngine {
  private get sf(): Sf | null {
    return shared;
  }
  private set pending(fn: ((line: string) => void) | null) {
    pending = fn;
  }

  private ensure() {
    if (shared) return;
    shared = require('stockfish')('lite-single', (line: string) => pending?.(line)) as Sf;
    shared.processCommand('uci');
    shared.processCommand('setoption name Hash value 16');
  }

  search(fen: string, opts: SearchOptions = {}): Promise<SearchResult> {
    const run = () =>
      new Promise<SearchResult>((resolve) => {
        this.ensure();
        const lines = new Map<number, PvLine>();
        const mpv = opts.multipv ?? 1;
        this.pending = (line) => {
          if (line.startsWith('info') && line.includes(' pv ')) {
            const p = parseInfo(line);
            if (p) lines.set(p.multipv, p);
          } else if (line.startsWith('bestmove')) {
            this.pending = null;
            const sorted = [...lines.values()].filter((l) => l.multipv <= mpv).sort((a, b) => a.multipv - b.multipv);
            const bm = line.split(' ')[1];
            resolve({ bestmove: bm && bm !== '(none)' ? bm : null, lines: sorted, depth: sorted[0]?.depth ?? 0 });
          }
        };
        this.sf!.processCommand(`setoption name MultiPV value ${mpv}`);
        this.sf!.processCommand(`position fen ${fen}`);
        const parts = ['go'];
        if (opts.depth) parts.push('depth', String(opts.depth));
        if (opts.movetime) parts.push('movetime', String(opts.movetime));
        if (parts.length === 1) parts.push('depth', '10');
        if (opts.searchmoves?.length) parts.push('searchmoves', ...opts.searchmoves);
        this.sf!.processCommand(parts.join(' '));
      });
    const p = queue.then(run);
    queue = p.catch(() => {});
    return p;
  }
  stop() {}
  newGame() {
    this.ensure();
    this.sf!.processCommand('ucinewgame');
  }
  terminate() {}
}
