// A compact opening book. Used for:
//  - giving every bot a repertoire that fits its personality
//  - naming the opening of a game
//  - marking "Book" moves in the game review
//
// Tags: solid, sharp, aggressive, gambit, positional, dynamic, quiet, offbeat

export interface OpeningLine {
  name: string;
  moves: string; // SAN, space separated, from the initial position
  tags: string[];
}

export const OPENINGS: OpeningLine[] = [
  // Family names (used when a game leaves the specific lines below)
  { name: "King's Pawn Opening", moves: 'e4', tags: [] },
  { name: "Queen's Pawn Opening", moves: 'd4', tags: [] },
  { name: 'English Opening', moves: 'c4', tags: [] },
  { name: 'Zukertort Opening', moves: 'Nf3', tags: [] },
  { name: 'Italian Game', moves: 'e4 e5 Nf3 Nc6 Bc4', tags: [] },
  { name: 'Two Knights Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6', tags: [] },
  { name: 'Ruy Lopez', moves: 'e4 e5 Nf3 Nc6 Bb5', tags: [] },
  { name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4', tags: [] },
  { name: 'Petrov Defense', moves: 'e4 e5 Nf3 Nf6', tags: [] },
  { name: 'Vienna Game', moves: 'e4 e5 Nc3', tags: [] },
  { name: "King's Gambit", moves: 'e4 e5 f4', tags: [] },
  { name: 'Sicilian Defense', moves: 'e4 c5', tags: [] },
  { name: 'Sicilian Defense: Open', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4', tags: [] },
  { name: 'French Defense', moves: 'e4 e6', tags: [] },
  { name: 'Caro-Kann Defense', moves: 'e4 c6', tags: [] },
  { name: 'Pirc Defense', moves: 'e4 d6', tags: [] },
  { name: "Queen's Gambit", moves: 'd4 d5 c4', tags: [] },
  { name: 'Indian Defense', moves: 'd4 Nf6', tags: [] },
  { name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6', tags: [] },
  { name: 'Dutch Defense', moves: 'd4 f5', tags: [] },
  // 1.e4 e5
  { name: "King's Pawn Game", moves: 'e4 e5', tags: ['quiet'] },
  { name: 'Italian Game: Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', tags: ['positional', 'solid'] },
  { name: 'Italian Game: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 O-O', tags: ['quiet', 'solid'] },
  { name: 'Italian Game: Evans Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O', tags: ['gambit', 'aggressive', 'sharp'] },
  { name: 'Two Knights Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6', tags: ['quiet'] },
  { name: 'Two Knights Defense: Fried Liver Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3', tags: ['gambit', 'aggressive', 'sharp', 'offbeat'] },
  { name: 'Two Knights Defense: Traxler Counterattack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Nxf7 Bxf2+ Kxf2 Nxe4+', tags: ['gambit', 'sharp', 'offbeat', 'aggressive'] },
  { name: 'Ruy Lopez: Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', tags: ['positional', 'solid'] },
  { name: 'Ruy Lopez: Berlin Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8', tags: ['solid', 'quiet'] },
  { name: 'Ruy Lopez: Exchange Variation', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4', tags: ['positional', 'quiet'] },
  { name: 'Ruy Lopez: Marshall Attack', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6', tags: ['gambit', 'aggressive', 'dynamic'] },
  { name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5', tags: ['dynamic'] },
  { name: 'Scotch Gambit', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 d5 Bb5 Ne4', tags: ['gambit', 'aggressive'] },
  { name: 'Petrov Defense', moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7', tags: ['solid', 'quiet'] },
  { name: 'Four Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6', tags: ['solid', 'quiet'] },
  { name: "King's Gambit Accepted", moves: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6', tags: ['gambit', 'aggressive', 'sharp'] },
  { name: "King's Gambit: Falkbeer Countergambit", moves: 'e4 e5 f4 d5 exd5 e4 d3 Nf6', tags: ['gambit', 'sharp'] },
  { name: 'Vienna Game: Vienna Gambit', moves: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7', tags: ['gambit', 'aggressive'] },
  { name: 'Danish Gambit', moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5 Bxd5 Nf6', tags: ['gambit', 'aggressive', 'offbeat'] },
  { name: "Philidor Defense", moves: 'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O', tags: ['solid', 'quiet'] },
  { name: 'Latvian Gambit', moves: 'e4 e5 Nf3 f5 Nxe5 Qf6 d4 d6 Nc4 fxe4', tags: ['gambit', 'offbeat', 'sharp'] },
  { name: "Bongcloud Attack", moves: 'e4 e5 Ke2 Nc6 Ke1', tags: ['offbeat'] },
  // Sicilian
  { name: 'Sicilian Defense: Najdorf', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3', tags: ['sharp', 'dynamic'] },
  { name: 'Sicilian Defense: Dragon', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4', tags: ['sharp', 'aggressive'] },
  { name: 'Sicilian Defense: Sveshnikov', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5', tags: ['dynamic', 'sharp'] },
  { name: 'Sicilian Defense: Taimanov', moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be2 a6 O-O Nf6', tags: ['positional', 'dynamic'] },
  { name: 'Sicilian Defense: Alapin', moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6', tags: ['solid', 'positional'] },
  { name: 'Sicilian Defense: Smith-Morra Gambit', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O Nf6', tags: ['gambit', 'aggressive'] },
  { name: 'Sicilian Defense: Grand Prix Attack', moves: 'e4 c5 Nc3 Nc6 f4 g6 Nf3 Bg7 Bc4 e6 f5', tags: ['aggressive'] },
  { name: 'Sicilian Defense: Closed', moves: 'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 f4 e6 Nf3 Nge7 O-O O-O', tags: ['positional', 'quiet'] },
  // French / Caro / others vs e4
  { name: 'French Defense: Winawer', moves: 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4', tags: ['sharp', 'dynamic'] },
  { name: 'French Defense: Advance', moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4', tags: ['positional'] },
  { name: 'French Defense: Tarrasch', moves: 'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2', tags: ['positional', 'solid'] },
  { name: 'French Defense: Exchange', moves: 'e4 e6 d4 d5 exd5 exd5 Bd3 Bd6 Nf3 Nf6 O-O O-O', tags: ['quiet', 'solid'] },
  { name: 'Caro-Kann Defense: Classical', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7', tags: ['solid', 'positional'] },
  { name: 'Caro-Kann Defense: Advance', moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3', tags: ['solid', 'positional'] },
  { name: 'Caro-Kann Defense: Exchange', moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4', tags: ['solid', 'quiet'] },
  { name: 'Scandinavian Defense', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6', tags: ['solid'] },
  { name: 'Pirc Defense: Austrian Attack', moves: 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3 Na6', tags: ['dynamic', 'aggressive'] },
  { name: 'Modern Defense', moves: 'e4 g6 d4 Bg7 Nc3 d6 Be3 a6 Qd2 b5', tags: ['dynamic', 'offbeat'] },
  { name: "Alekhine's Defense", moves: 'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7', tags: ['dynamic', 'offbeat'] },
  { name: 'Owen Defense', moves: 'e4 b6 d4 Bb7 Bd3 e6 Nf3 c5 c3', tags: ['offbeat'] },
  { name: "Nimzowitsch Defense", moves: 'e4 Nc6 d4 d5 e5 Bf5 Nf3 e6', tags: ['offbeat'] },
  { name: 'Hedgehog-style Defense', moves: 'e4 a6 d4 b5 Nf3 Bb7 Bd3 e6 O-O c5 c3 Nf6', tags: ['offbeat', 'quiet'] },
  // 1.d4
  { name: "Queen's Gambit Declined", moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6', tags: ['positional', 'solid'] },
  { name: "Queen's Gambit Accepted", moves: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6', tags: ['positional', 'dynamic'] },
  { name: 'Slav Defense', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O', tags: ['solid', 'positional'] },
  { name: 'Semi-Slav Defense: Meran', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3', tags: ['dynamic', 'sharp'] },
  { name: 'Albin Countergambit', moves: 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Be6', tags: ['gambit', 'sharp', 'offbeat'] },
  { name: 'London System', moves: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3', tags: ['solid', 'quiet'] },
  { name: 'London System vs King\'s Indian', moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3', tags: ['solid', 'quiet'] },
  { name: 'Colle System', moves: 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 Nbd2 Bd6 O-O O-O', tags: ['solid', 'quiet'] },
  { name: 'Stonewall Attack', moves: 'd4 d5 e3 Nf6 Bd3 e6 f4 c5 c3 Nc6 Nf3 Bd6 O-O O-O', tags: ['aggressive', 'solid'] },
  { name: 'Blackmar-Diemer Gambit', moves: 'd4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 Bg4 h3 Bxf3 Qxf3', tags: ['gambit', 'aggressive', 'offbeat'] },
  { name: "King's Indian Defense: Classical", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7', tags: ['dynamic', 'sharp', 'aggressive'] },
  { name: "King's Indian Defense: Sämisch", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5 d5 Nh5', tags: ['sharp', 'aggressive'] },
  { name: 'Grünfeld Defense', moves: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Be3', tags: ['dynamic', 'sharp'] },
  { name: 'Nimzo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O', tags: ['positional', 'solid'] },
  { name: "Queen's Indian Defense", moves: 'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+ Bd2 Be7', tags: ['positional', 'solid'] },
  { name: 'Catalan Opening', moves: 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6', tags: ['positional'] },
  { name: 'Benoni Defense: Modern', moves: 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7 Be2 O-O', tags: ['dynamic', 'sharp'] },
  { name: 'Benko Gambit', moves: 'd4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6 Nc3 d6 e4 Bxf1 Kxf1', tags: ['gambit', 'dynamic'] },
  { name: 'Budapest Gambit', moves: 'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+', tags: ['gambit', 'offbeat'] },
  { name: 'Dutch Defense: Leningrad', moves: 'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6', tags: ['dynamic', 'aggressive'] },
  { name: 'Dutch Defense: Stonewall', moves: 'd4 f5 c4 Nf6 g3 e6 Bg2 d5 Nf3 c6 O-O Bd6', tags: ['solid', 'positional'] },
  { name: 'Staunton Gambit', moves: 'd4 f5 e4 fxe4 Nc3 Nf6 Bg5 Nc6 d5 Ne5', tags: ['gambit', 'aggressive'] },
  { name: 'Trompowsky Attack', moves: 'd4 Nf6 Bg5 Ne4 Bf4 c5 f3 Qa5+ c3 Nf6', tags: ['offbeat', 'dynamic'] },
  { name: 'Englund Gambit', moves: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Qd5 f6', tags: ['gambit', 'offbeat'] },
  // Flank openings
  { name: 'English Opening: Symmetrical', moves: 'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6 O-O O-O', tags: ['positional', 'quiet'] },
  { name: 'English Opening: Reversed Sicilian', moves: 'c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6 Nf3 Nc6', tags: ['positional', 'dynamic'] },
  { name: 'Réti Opening', moves: 'Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4 c4 e6', tags: ['positional', 'quiet'] },
  { name: "King's Indian Attack", moves: 'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O Nbd2 c5 e4', tags: ['solid', 'quiet'] },
  { name: "Bird's Opening", moves: 'f4 d5 Nf3 Nf6 e3 g6 Be2 Bg7 O-O O-O d3 c5', tags: ['offbeat', 'aggressive'] },
  { name: "From's Gambit", moves: 'f4 e5 fxe5 d6 exd6 Bxd6 Nf3 g5', tags: ['gambit', 'offbeat', 'sharp'] },
  { name: "Larsen's Opening", moves: 'b3 e5 Bb2 Nc6 e3 d5 Bb5 Bd6', tags: ['offbeat', 'positional'] },
  { name: 'Polish Opening', moves: 'b4 e5 Bb2 Bxb4 Bxe5 Nf6 c4 O-O', tags: ['offbeat', 'gambit'] },
  { name: 'Grob Opening', moves: 'g4 d5 Bg2 Bxg4 c4 c6 cxd5 cxd5 Qb3', tags: ['offbeat', 'gambit'] },
  { name: 'Hippopotamus Defense', moves: 'e4 g6 d4 Bg7 Nc3 d6 Be3 e6 Qd2 Ne7 Nf3 b6 Bd3 Bb7', tags: ['offbeat', 'quiet', 'solid'] },
];

export interface ParsedOpening extends OpeningLine {
  sans: string[];
}

export const PARSED_OPENINGS: ParsedOpening[] = OPENINGS.map((o) => ({ ...o, sans: o.moves.split(' ') }));

function prefixMatches(line: string[], history: string[]) {
  if (history.length > line.length) return false;
  for (let i = 0; i < history.length; i++) if (line[i] !== history[i]) return false;
  return true;
}

/** Returns true if the move sequence (SAN from start) is still inside the book. */
export function isBookSequence(history: string[]): boolean {
  if (history.length === 0) return true;
  return PARSED_OPENINGS.some((o) => prefixMatches(o.sans, history));
}

/**
 * The most specific opening name for a game: the longest book line that the
 * game either fully contains, or is still following (at least 4 plies deep).
 */
export function openingName(history: string[]): string | null {
  let best: ParsedOpening | null = null;
  let bestLen = 0;
  for (const o of PARSED_OPENINGS) {
    let n = 0;
    while (n < o.sans.length && n < history.length && o.sans[n] === history[n]) n++;
    const contained = n === o.sans.length;
    const following = n === history.length && n >= 4;
    if (!contained && !following && n < 8) continue;
    if (n > bestLen || (n === bestLen && best && o.sans.length < best.sans.length)) {
      best = o;
      bestLen = n;
    }
  }
  return best ? best.name : null;
}

/** Candidate book moves for the next ply, weighted by tag affinity. */
export function bookCandidates(history: string[], affinity: Record<string, number>) {
  const out = new Map<string, number>();
  for (const o of PARSED_OPENINGS) {
    if (o.sans.length <= history.length) continue;
    if (!prefixMatches(o.sans, history)) continue;
    const next = o.sans[history.length];
    let w = 1;
    for (const t of o.tags) w += affinity[t] ?? 0;
    w = Math.max(0, w);
    out.set(next, (out.get(next) ?? 0) + w);
  }
  return out;
}
