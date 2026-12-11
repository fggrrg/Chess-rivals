#!/usr/bin/env python3
"""Tactics puzzle generator for Chess Rivals.

Plays many engine games with injected human-like mistakes, then looks for
positions right after a mistake where exactly one move wins. The solution is
extended while every further move for the solver stays the only winning move.
Difficulty is estimated from how deep Stockfish must search to find the
solution, the solution length and whether it starts with a quiet move or a
sacrifice.

Usage:  python3 scripts/gen_puzzles.py OUT.jsonl MINUTES [WORKERS]
Needs:  pip install chess ; a native stockfish binary (STOCKFISH env or /usr/games/stockfish)
"""
import json
import math
import multiprocessing as mp
import os
import random
import sys
import time

import chess
import chess.engine

SF = os.environ.get("STOCKFISH", "/usr/games/stockfish")
VAL = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 0}


def win(score: chess.engine.PovScore, color: chess.Color) -> float:
    """win % (0..100) for `color`, lichess formula"""
    s = score.pov(color)
    if s.is_mate():
        m = s.mate()
        return 100.0 if m > 0 else 0.0
    cp = s.score()
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)


def material(board: chess.Board, color: chess.Color) -> int:
    return sum(VAL[p.piece_type] for p in board.piece_map().values() if p.color == color)


def analyse(engine, board, depth, multipv=1):
    res = engine.analyse(board, chess.engine.Limit(depth=depth), multipv=multipv)
    return res if isinstance(res, list) else [res]


def unique_winning(engine, board, depth):
    """Returns the only winning move for the side to move, or None."""
    me = board.turn
    lines = analyse(engine, board, depth, multipv=2)
    if not lines or "pv" not in lines[0]:
        return None, None
    best = lines[0]
    bmove = best["pv"][0]
    bwin = win(best["score"], me)
    bs = best["score"].pov(me)
    if len(lines) == 1:
        # only one legal move: not a puzzle move
        return None, None
    second = lines[1]
    swin = win(second["score"], me)
    ss = second["score"].pov(me)
    if bs.is_mate():
        m = bs.mate()
        if m <= 0:
            return None, None
        if m == 1:
            return bmove, best  # any mate in one is accepted by the app
        if ss.is_mate() and 0 < ss.mate() <= m + 1:
            return None, None
        if swin > 70:
            return None, None
        return bmove, best
    cp = bs.score()
    if cp < 280 or bwin - swin < 30 or swin > 62:
        return None, None
    return bmove, best


def found_depth(engine, board, move, max_depth=13):
    """Difficulty proxy: first depth at which Stockfish (fresh hash) plays `move`,
    plus half a point for every deeper iteration where it changes its mind."""
    first = None
    misses = 0
    for d in range(1, max_depth + 1):
        # a new "game" makes python-chess send ucinewgame, which clears the hash
        r = engine.analyse(board, chess.engine.Limit(depth=d), game=object())
        hit = bool(r.get("pv")) and r["pv"][0] == move
        if hit and first is None:
            first = d
        elif not hit and first is not None:
            misses += 1
    if first is None:
        return max_depth + 2
    return min(max_depth + 2, first + misses // 2)


def themes_for(board: chess.Board, line: list, mate_len):
    tags = []
    me = board.turn
    b = board.copy()
    first = line[0]
    piece = b.piece_at(first.from_square)
    captured = b.piece_at(first.to_square)
    before_diff = material(b, me) - material(b, not me)
    if mate_len:
        tags.append(f"mateIn{min(mate_len, 4)}")
    if first.promotion:
        tags.append("promotion")
    gives_check = b.gives_check(first)
    b.push(first)
    # fork: the moved piece attacks two or more valuable enemy pieces (or king + piece)
    targets = 0
    for sq in b.attacks(first.to_square):
        p = b.piece_at(sq)
        if p and p.color != me and (p.piece_type == chess.KING or VAL[p.piece_type] > VAL[piece.piece_type] or not b.is_attacked_by(not me, sq)):
            if p.piece_type != chess.PAWN:
                targets += 1
    if targets >= 2 and not mate_len:
        tags.append("fork")
    if captured and not board.is_attacked_by(not me, first.to_square) and VAL[captured.piece_type] >= 3:
        tags.append("hangingPiece")
    # sacrifice: material goes down for the solver after the opponent's reply
    if len(line) >= 2:
        b.push(line[1])
        if material(b, me) - material(b, not me) <= before_diff - 2:
            tags.append("sacrifice")
    if len(board.piece_map()) <= 9:
        tags.append("endgame")
    if gives_check and not mate_len:
        tags.append("check")
    quiet = not captured and not gives_check and not first.promotion
    if quiet:
        tags.append("quietMove")
    return tags, quiet


def rating_for(depth_found, solver_moves, quiet, sac, mate_len, rng):
    r = 420 + 135 * (depth_found - 1) + 210 * (solver_moves - 1)
    if quiet:
        r += 170
    if sac:
        r += 190
    if mate_len == 1:
        r -= 60
    r += rng.gauss(0, 45)
    return int(max(400, min(2900, round(r / 10) * 10)))


def trap_move(engine, board, rng):
    """A move that looks fine at shallow depth but loses to a deeper tactic."""
    me = board.turn
    shallow = engine.analyse(board, chess.engine.Limit(depth=rng.choice([2, 3, 4, 5])), multipv=8, game=object())
    cands = [l["pv"][0] for l in shallow if l.get("pv")]
    if len(cands) < 3:
        return None
    sbest = win(shallow[0]["score"], me)
    near = [l["pv"][0] for l in shallow if l.get("pv") and sbest - win(l["score"], me) < 8]
    if len(near) < 2:
        return None
    # only the moves that look fine at a glance are checked deeply
    deep = engine.analyse(board, chess.engine.Limit(depth=10), multipv=len(near), root_moves=near)
    deep = deep if isinstance(deep, list) else [deep]
    dbest = max(win(l["score"], me) for l in deep if l.get("pv"))
    if dbest < 30:
        return None
    traps = [l["pv"][0] for l in deep if l.get("pv") and l["pv"][0] in near and dbest - win(l["score"], me) >= 30]
    return rng.choice(traps) if traps else None


def pick_move(engine, board, rng, blunder_rate, temp, trap_rate=0.0):
    legal = list(board.legal_moves)
    if len(legal) == 1:
        return legal[0], False
    if board.ply() >= 8 and rng.random() < trap_rate:
        t = trap_move(engine, board, rng)
        if t:
            return t, True
    if board.ply() >= 6 and rng.random() < blunder_rate:
        # a natural-looking mistake: captures, checks and forward moves are tempting
        weights = []
        for m in legal:
            w = 1.0
            if board.is_capture(m):
                w += 2.5
            if board.gives_check(m):
                w += 1.5
            weights.append(w)
        return rng.choices(legal, weights)[0], True
    lines = analyse(engine, board, 6 if board.ply() > 8 else 4, multipv=4 if board.ply() > 8 else 6)
    cands = [(l["pv"][0], win(l["score"], board.turn)) for l in lines if l.get("pv")]
    if not cands:
        return rng.choice(legal), False
    t = temp * (3 if board.ply() < 8 else 1)
    mx = max(w for _, w in cands)
    ws = [math.exp((w - mx) / t) for _, w in cands]
    return rng.choices([m for m, _ in cands], ws)[0], False


def find_puzzles_in_game(engine, rng):
    board = chess.Board()
    # some games are full of plain blunders (easy puzzles), most hide deeper tactics
    if rng.random() < 0.25:
        blunder_rate, trap_rate = rng.uniform(0.04, 0.15), 0.05
    else:
        blunder_rate, trap_rate = rng.uniform(0.0, 0.02), rng.uniform(0.25, 0.5)
    temp = rng.uniform(1.5, 6)
    out = []
    last_puzzle_ply = -10
    cached = None  # evaluation of the current position (from the previous ply)
    while not board.is_game_over() and board.ply() < 110:
        mover = board.turn
        move, _ = pick_move(engine, board, rng, blunder_rate, temp, trap_rate)
        # evaluation before the move, from the opponent's (future solver's) view
        before = cached or analyse(engine, board, 7)[0]
        solver_before = win(before["score"], not mover)
        fen_before = board.fen()
        board.push(move)
        if board.is_game_over():
            break
        quick = analyse(engine, board, 7)[0]
        cached = quick
        if board.ply() - last_puzzle_ply < 4 or board.ply() < 8:
            continue
        solver_after = win(quick["score"], board.turn)
        # the last move must have turned things around: solver was not already winning
        if solver_after < 80 or solver_before > 60:
            continue
        p = build_puzzle(engine, board, move, fen_before, rng)
        if p:
            out.append(p)
            last_puzzle_ply = board.ply()
    return out


def build_puzzle(engine, board, blunder, fen_before, rng):
    b = board.copy()
    solver = b.turn
    line = []
    mate_len = None
    first_info = None
    for i in range(5):
        mv, info = unique_winning(engine, b, 15)
        if mv is None:
            break
        sc = info["score"].pov(solver)
        if i == 0:
            first_info = info
            if sc.is_mate():
                mate_len = sc.mate()
        line.append(mv)
        b.push(mv)
        if b.is_checkmate():
            break
        if b.is_game_over():
            line.pop()
            break
        reply = analyse(engine, b, 12)[0]
        if not reply.get("pv"):
            break
        # stop once the win is "cashed in" (big material lead and no mate around)
        if not sc.is_mate() and i >= 1 and material(b, solver) - material(b, not solver) >= 4:
            break
        b.push(reply["pv"][0])
        line.append(reply["pv"][0])
    # must end with a solver move
    if len(line) % 2 == 0:
        line = line[:-1]
    if not line:
        return None
    if mate_len:
        # mate puzzles must actually end in mate
        t = board.copy()
        for m in line:
            t.push(m)
        if not t.is_checkmate():
            mate_len = None
    solver_moves = (len(line) + 1) // 2
    tags, quiet = themes_for(board, line, mate_len)
    depth = found_depth(engine, board, line[0])
    rating = rating_for(depth, solver_moves, quiet, "sacrifice" in tags, mate_len, rng)
    return {
        "fen": fen_before,  # position before the opponent's mistake
        "moves": " ".join([blunder.uci()] + [m.uci() for m in line]),
        "rating": rating,
        "themes": tags,
        "depth": depth,
    }


def worker(args):
    out_path, seconds, seed = args
    rng = random.Random(seed)
    engine = chess.engine.SimpleEngine.popen_uci(SF)
    engine.configure({"Threads": 1, "Hash": 32})
    end = time.time() + seconds
    n = 0
    while time.time() < end:
        try:
            ps = find_puzzles_in_game(engine, rng)
        except Exception as e:  # keep going on engine hiccups
            print("game failed:", e, file=sys.stderr)
            continue
        with open(out_path, "a") as f:
            for p in ps:
                f.write(json.dumps(p) + "\n")
        n += len(ps)
    engine.quit()
    return n


if __name__ == "__main__":
    out = sys.argv[1]
    minutes = float(sys.argv[2])
    workers = int(sys.argv[3]) if len(sys.argv) > 3 else max(1, os.cpu_count() or 1)
    with mp.Pool(workers) as pool:
        counts = pool.map(worker, [(out, minutes * 60, 1000 + i * 7919 + int(time.time())) for i in range(workers)])
    print("puzzles:", sum(counts))
