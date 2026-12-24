"use client";

import { useState } from "react";
import { MAX_GAMES, MAX_RAW_BYTES } from "@/lib/codec/limits";
import { runJob } from "@/lib/runJob";
import { GameViewer } from "./GameViewer";
import { buttonClass, download, DropZone, ErrorNote, formatBytes, GameGrid, ProgressBar, quietButtonClass } from "./ui";
import { useJob } from "./useJob";

interface Encoded {
  name: string;
  size: number;
  games: string[];
}

export function EncodePanel() {
  const { state, start } = useJob<Encoded>();

  const encode = ([file]: File[]) =>
    start(async (onProgress, signal) => {
      if (file.size > MAX_RAW_BYTES) {
        throw new Error(`${file.name} is larger than the ${formatBytes(MAX_RAW_BYTES)} limit.`);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const games = await runJob({ type: "encode", file: { name: file.name, bytes } }, onProgress, signal);
      return { name: file.name, size: file.size, games };
    });

  return (
    <div className="flex flex-col gap-6">
      <DropZone
        title="Drop a file here, or click to choose"
        hint={`Up to ${MAX_GAMES} games per file: about 8 KB after compression, more for plain text`}
        onFiles={encode}
      />
      <div className="flex flex-col gap-6">
        {state.status === "running" && <ProgressBar label="Playing game" done={state.done} total={state.total} />}
        {state.status === "error" && <ErrorNote>{state.message}</ErrorNote>}
        {state.status === "done" && <EncodeResult key={state.result.games[0]} {...state.result} />}
      </div>
    </div>
  );
}

function EncodeResult({ name, size, games }: Encoded) {
  const [copied, setCopied] = useState<ReadonlySet<number>>(new Set());
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState("");

  const copy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(message);
      return true;
    } catch {
      setStatus("The browser blocked copying. Download the PGN instead.");
      return false;
    }
  };

  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-xl font-semibold wrap-anywhere">
        {name} ({formatBytes(size)}) is now {games.length} {games.length === 1 ? "game" : "games"}
      </h2>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={buttonClass}
          onClick={() => download(`${name || "file"}.pgn`, [games.join("\n")], "application/x-chess-pgn")}
        >
          Download PGN
        </button>
        <button type="button" className={quietButtonClass} onClick={() => copy(games.join("\n"), "Copied all games.")}>
          Copy all games
        </button>
      </div>
      <div className="flex flex-col gap-2">
        <p>Choose a game to view it. Copied games are marked with a tick.</p>
        <GameGrid
          total={games.length}
          square={(i, shade) => (
            <button
              type="button"
              aria-label={`View game ${i + 1}${copied.has(i) ? ", copied" : ""}`}
              aria-pressed={selected === i}
              className={`size-full cursor-pointer hover:brightness-95 focus-visible:-outline-offset-2 ${
                selected === i ? "bg-square-ink font-bold text-white" : `${shade} text-square-ink`
              }`}
              onClick={() => setSelected(i)}
            >
              {i + 1}
              {copied.has(i) && "✓"}
            </button>
          )}
        />
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-lg font-semibold">Game {selected + 1}</h3>
        <GameViewer key={selected} pgn={games[selected]} />
        <button
          type="button"
          className={`${quietButtonClass} self-start`}
          onClick={async () => {
            if (await copy(games[selected], `Copied game ${selected + 1}.`)) {
              setCopied((old) => new Set(old).add(selected));
            }
          }}
        >
          Copy game {selected + 1}
        </button>
        <p role="status" className="min-h-6 text-sm text-muted">
          {status}
        </p>
      </div>
      <p className="max-w-prose text-sm text-muted">
        Add the games to a Game Collection on chess.com. You need every game to get the file back, so keep the
        original until you have exported the games and decoded them successfully.
      </p>
    </section>
  );
}
