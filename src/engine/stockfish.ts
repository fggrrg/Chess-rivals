// Thin, promise-based wrapper around the Stockfish WASM web worker (UCI protocol).
// Requests are queued so that one engine instance only ever runs one search.

export type Score = { cp?: number; mate?: number };

export interface PvLine {
  multipv: number;
  depth: number;
  score: Score; // from the side to move's point of view
  pv: string[]; // UCI moves
}

export interface SearchResult {
  bestmove: string | null;
  lines: PvLine[]; // sorted by multipv (1 = best)
  depth: number;
}

export interface SearchOptions {
  depth?: number;
  movetime?: number;
  multipv?: number;
  nodes?: number;
  /** restrict the search to these UCI moves */
  searchmoves?: string[];
  onInfo?: (lines: PvLine[]) => void;
}

interface Job {
  fen: string;
  opts: SearchOptions;
  resolve: (r: SearchResult) => void;
  reject: (e: unknown) => void;
  cancelled?: boolean;
}

const ENGINE_URL = './engine/stockfish-19-lite-single.js';

export class Engine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private queue: Job[] = [];
  private current: Job | null = null;
  private lines = new Map<number, PvLine>();
  private currentMultiPv = 1;
  private readyResolve: (() => void) | null = null;
  private listeners: ((line: string) => void)[] = [];

  init(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = new Promise<void>((resolve, reject) => {
      try {
        this.worker = new Worker(ENGINE_URL);
      } catch (e) {
        reject(e);
        return;
      }
      this.worker.onmessage = (ev) => this.onLine(String(ev.data));
      this.worker.onerror = (ev) => reject(ev);
      this.readyResolve = resolve;
      this.send('uci');
      this.send('setoption name Hash value 32');
      this.send('setoption name UCI_ShowWDL value false');
      this.send('isready');
    });
    return this.ready;
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd);
  }

  private onLine(line: string) {
    for (const l of this.listeners) l(line);
    if (line === 'readyok' && this.readyResolve) {
      const r = this.readyResolve;
      this.readyResolve = null;
      r();
      return;
    }
    if (!this.current) return;
    if (line.startsWith('info') && line.includes(' pv ')) {
      const parsed = parseInfo(line);
      if (parsed) {
        this.lines.set(parsed.multipv, parsed);
        this.current.opts.onInfo?.(this.sortedLines());
      }
    } else if (line.startsWith('bestmove')) {
      const job = this.current;
      this.current = null;
      const best = line.split(' ')[1];
      const lines = this.sortedLines();
      const result: SearchResult = {
        bestmove: best && best !== '(none)' ? best : null,
        lines,
        depth: lines[0]?.depth ?? 0,
      };
      if (job.cancelled) job.reject(new CancelledError());
      else job.resolve(result);
      this.pump();
    }
  }

  private sortedLines(): PvLine[] {
    // Only keep lines from the deepest completed iteration for each multipv slot.
    return [...this.lines.values()]
      .filter((l) => l.multipv <= this.currentMultiPv)
      .sort((a, b) => a.multipv - b.multipv);
  }

  search(fen: string, opts: SearchOptions = {}): Promise<SearchResult> {
    return new Promise<SearchResult>((resolve, reject) => {
      this.queue.push({ fen, opts, resolve, reject });
      this.init().then(() => this.pump(), reject);
    });
  }

  /** Cancel everything queued and stop the running search. */
  stop() {
    for (const j of this.queue) j.reject(new CancelledError());
    this.queue = [];
    if (this.current) {
      this.current.cancelled = true;
      this.send('stop');
    }
  }

  newGame() {
    if (!this.worker) return;
    this.send('ucinewgame');
  }

  private pump() {
    if (this.current || this.queue.length === 0 || this.readyResolve) return;
    const job = this.queue.shift()!;
    this.current = job;
    this.lines.clear();
    const mpv = Math.max(1, job.opts.multipv ?? 1);
    this.currentMultiPv = mpv;
    this.send(`setoption name MultiPV value ${mpv}`);
    this.send(`position fen ${job.fen}`);
    const parts = ['go'];
    if (job.opts.depth) parts.push('depth', String(job.opts.depth));
    if (job.opts.movetime) parts.push('movetime', String(job.opts.movetime));
    if (job.opts.nodes) parts.push('nodes', String(job.opts.nodes));
    if (parts.length === 1) parts.push('depth', '12');
    if (job.opts.searchmoves?.length) parts.push('searchmoves', ...job.opts.searchmoves);
    this.send(parts.join(' '));
  }

  terminate() {
    this.stop();
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}

export class CancelledError extends Error {
  constructor() {
    super('cancelled');
  }
}

export function parseInfo(line: string): PvLine | null {
  const tok = line.split(' ');
  let depth = 0;
  let multipv = 1;
  let score: Score | null = null;
  let pv: string[] = [];
  for (let i = 0; i < tok.length; i++) {
    const t = tok[i];
    if (t === 'depth') depth = parseInt(tok[++i], 10);
    else if (t === 'multipv') multipv = parseInt(tok[++i], 10);
    else if (t === 'score') {
      const kind = tok[++i];
      const val = parseInt(tok[++i], 10);
      score = kind === 'mate' ? { mate: val } : { cp: val };
      // skip lowerbound / upperbound markers
      if (tok[i + 1] === 'lowerbound' || tok[i + 1] === 'upperbound') return null;
    } else if (t === 'pv') {
      pv = tok.slice(i + 1);
      break;
    }
  }
  if (!score || pv.length === 0) return null;
  return { depth, multipv, score, pv };
}

// Shared engine instances: one for the bots, one for analysis/hints.
let playEngine: Engine | null = null;
let analysisEngine: Engine | null = null;
export function getPlayEngine() {
  return (playEngine ??= new Engine());
}
export function getAnalysisEngine() {
  return (analysisEngine ??= new Engine());
}
