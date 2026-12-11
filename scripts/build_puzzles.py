#!/usr/bin/env python3
"""Turns generator output (JSONL) into public/puzzles.json for the app.

Dedupes, validates every line with python-chess and balances the rating
distribution so that every 100-point band has a similar number of puzzles.

Usage: python3 scripts/build_puzzles.py OUT.json [--cap N] IN.jsonl [IN2.jsonl ...]
"""
import hashlib
import json
import random
import sys
from collections import defaultdict

import chess

args = sys.argv[1:]
out = args.pop(0)
cap = 160
if args and args[0] == "--cap":
    args.pop(0)
    cap = int(args.pop(0))

seen = set()
bands = defaultdict(list)
for path in args:
    for line in open(path):
        p = json.loads(line)
        moves = p["moves"].split()
        if len(moves) < 2 or len(moves) % 2 != 0:
            continue
        key = (p["fen"].rsplit(" ", 2)[0], moves[0], moves[1])
        if key in seen:
            continue
        b = chess.Board(p["fen"])
        try:
            for u in moves:
                m = chess.Move.from_uci(u)
                if m not in b.legal_moves:
                    raise ValueError(u)
                b.push(m)
        except ValueError:
            continue
        seen.add(key)
        bands[p["rating"] // 100 * 100].append(p)

rng = random.Random(7)
chosen = []
for band in sorted(bands):
    ps = bands[band]
    rng.shuffle(ps)
    # prefer varied themes: puzzles with rarer themes first
    ps.sort(key=lambda p: ("hangingPiece" in p["themes"]) - 0.5 * ("sacrifice" in p["themes"] or "fork" in p["themes"]))
    chosen += ps[:cap]

chosen.sort(key=lambda p: p["rating"])
rows = []
for p in chosen:
    pid = hashlib.sha1((p["fen"] + p["moves"]).encode()).hexdigest()[:8]
    rows.append([pid, p["fen"], p["moves"], p["rating"], " ".join(p["themes"])])
with open(out, "w") as f:
    json.dump({"v": 1, "generated": "Stockfish via scripts/gen_puzzles.py", "puzzles": rows}, f, separators=(",", ":"))
print(len(rows), "puzzles;", {k: min(cap, len(v)) for k, v in sorted(bands.items())})
