"use client";

import { useState } from "react";
import type { DecodeReport } from "@/lib/codec";
import { MAX_PGN_CHARS } from "@/lib/codec/limits";
import { runJob } from "@/lib/runJob";
import { buttonClass, download, DropZone, ErrorNote, formatBytes, GameGrid, ProgressBar } from "./ui";
import { useJob } from "./useJob";

export function DecodePanel() {
  const { state, start } = useJob<DecodeReport>();
  const [text, setText] = useState("");

  const decodeFiles = (files: File[]) =>
    start(async (onProgress, signal) => {
      if (files.reduce((sum, file) => sum + file.size, 0) > MAX_PGN_CHARS) {
        throw new Error(`These files are too large. The limit is ${formatBytes(MAX_PGN_CHARS)} of PGN.`);
      }
      const texts = await Promise.all(files.map((file) => file.text()));
      return runJob({ type: "decode", text: texts.join("\n\n*\n\n") }, onProgress, signal);
    });

  return (
    <div className="flex flex-col gap-6">
      <DropZone
        title="Drop PGN files here, or click to choose"
        hint="Several files are fine, and the games can be in any order"
        accept=".pgn,.txt"
        multiple
        onFiles={decodeFiles}
      />
      <form
        className="flex flex-col items-start gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          start((onProgress, signal) => runJob({ type: "decode", text }, onProgress, signal));
        }}
      >
        <label htmlFor="pgn-text" className="font-medium">
          Or paste PGN text
        </label>
        <textarea
          id="pgn-text"
          rows={6}
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="w-full rounded-md border border-line bg-panel p-3 font-mono text-sm"
        />
        <button type="submit" className={buttonClass} disabled={!text.trim()}>
          Decode text
        </button>
      </form>
      <div aria-live="polite" className="flex flex-col gap-6">
        {state.status === "running" && <ProgressBar label="Reading game" done={state.done} total={state.total} />}
        {state.status === "error" && <ErrorNote>{state.message}</ErrorNote>}
        {state.status === "done" && <DecodeResult {...state.result} />}
      </div>
    </div>
  );
}

function DecodeResult({ file, found, total, missing, damaged }: DecodeReport) {
  const missingSet = new Set(missing);
  return (
    <section className="flex flex-col gap-5">
      {file ? (
        <>
          <h2 className="text-xl font-semibold wrap-anywhere">
            Recovered {file.name || "file"} ({formatBytes(file.bytes.length)})
          </h2>
          <p>The checksum matches, so this is an exact copy.</p>
          <button
            type="button"
            className={`${buttonClass} self-start`}
            onClick={() => download(file.name || "file", [file.bytes], "application/octet-stream")}
          >
            Download file
          </button>
        </>
      ) : (
        <ErrorNote>
          {total === null
            ? "None of these games hold readable data from this app."
            : `Found ${found} of ${total} games. Add the missing ones and decode again.`}
        </ErrorNote>
      )}
      {total !== null && missing.length > 0 && (
        <>
          <p>Missing games: {missing.join(", ")}</p>
          <GameGrid
            total={total}
            square={(i, shade) => (
              <span
                className={`flex size-full items-center justify-center ${
                  missingSet.has(i + 1) ? "border border-danger text-danger" : `${shade} text-square-ink`
                }`}
              >
                {i + 1}
              </span>
            )}
          />
        </>
      )}
      {damaged.length > 0 && (
        <div>
          <p className="font-medium">
            {damaged.length} {damaged.length === 1 ? "game" : "games"} could not be read:
          </p>
          <ul className="list-disc pl-5 text-sm">
            {damaged.slice(0, 20).map(({ position, reason }) => (
              <li key={position}>
                Game {position} in your input: {reason}
              </li>
            ))}
          </ul>
          {damaged.length > 20 && <p className="text-sm">And {damaged.length - 20} more.</p>}
        </div>
      )}
    </section>
  );
}
