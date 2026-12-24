"use client";

import { Chess } from "chess.js";
import { useEffect, useMemo, useState } from "react";
import { readGames } from "@/lib/codec/pgn";
import { quietButtonClass } from "./ui";

// U+FE0E asks for the text glyph, since some systems draw the pawn as an emoji.
const GLYPHS = { k: "♚\uFE0E", q: "♛\uFE0E", r: "♜\uFE0E", b: "♝\uFE0E", n: "♞\uFE0E", p: "♟\uFE0E" };
const PLAY_INTERVAL_MS = 500;

function replay(pgn: string) {
  const chess = new Chess();
  const positions = [{ board: chess.board(), label: "Starting position", from: "", to: "" }];
  for (const [i, san] of readGames(pgn)[0].entries()) {
    const move = chess.move(san);
    const label = `${Math.floor(i / 2) + 1}${i % 2 ? "..." : "."} ${move.san}`;
    positions.push({ board: chess.board(), label, from: move.from, to: move.to });
  }
  return positions;
}

/** Give this a key per game so it starts from move 0 when the game changes. */
export function GameViewer({ pgn }: { pgn: string }) {
  const positions = useMemo(() => replay(pgn), [pgn]);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = positions.length - 1;
  const running = playing && ply < last;
  const { board, label, from, to } = positions[ply];

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setPly((p) => Math.min(p + 1, last)), PLAY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [running, last]);

  const goTo = (next: number) => {
    setPlaying(false);
    setPly(next);
  };
  const togglePlay = () => {
    if (!running && ply === last) setPly(0);
    setPlaying(!running);
  };

  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <div
        role="img"
        aria-label={`Chessboard. ${label}`}
        className="@container grid aspect-square w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-md select-none"
      >
        {board.flatMap((row, r) =>
          row.map((piece, f) => {
            const square = "abcdefgh"[f] + (8 - r);
            const moved = square === from || square === to;
            const shade = (r + f) % 2 ? "bg-square-dark" : "bg-square-light";
            return (
              <span
                key={square}
                className={`flex items-center justify-center text-[10cqw] leading-none ${moved ? "bg-square-moved" : shade} ${
                  piece?.color === "w" ? "piece-white" : "piece-black"
                }`}
              >
                {piece && GLYPHS[piece.type]}
              </span>
            );
          }),
        )}
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-muted tabular-nums">
          {ply} of {last}
        </span>
      </div>
      <input
        type="range"
        aria-label="Position in game"
        aria-valuetext={label}
        className="w-full accent-accent"
        min={0}
        max={last}
        value={ply}
        onChange={(event) => goTo(Number(event.target.value))}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={quietButtonClass} disabled={ply === 0} onClick={() => goTo(ply - 1)}>
          Back
        </button>
        <button type="button" className={quietButtonClass} onClick={togglePlay}>
          {running ? "Pause" : "Play"}
        </button>
        <button type="button" className={quietButtonClass} disabled={ply === last} onClick={() => goTo(ply + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
