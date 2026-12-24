import { expect, it } from "vitest";
import { MAX_STREAM_BYTES } from "./blocks";
import { decodePgn, encodeFile } from "./index";
import { randomBytes } from "./testing";

it("restores a file that fills all 100 games", { timeout: 60_000 }, async () => {
  const name = "full.bin";
  const bytes = randomBytes(MAX_STREAM_BYTES - 18 - name.length, 3);
  const start = performance.now();
  const games = await encodeFile({ name, bytes });
  const encoded = performance.now();
  expect(games).toHaveLength(100);
  expect((await decodePgn(games.join("\n"))).file).toEqual({ name, bytes });
  const decoded = performance.now();
  const plies = games.map((g) => g.split("\n\n")[1].split(/\s+/).filter((t) => /^[A-Za-z]/.test(t)).length);
  console.log(
    `encode ${Math.round(encoded - start)} ms, decode ${Math.round(decoded - encoded)} ms, ` +
      `${Math.min(...plies)}-${Math.max(...plies)} plies, ${games.join("\n").length} PGN chars`,
  );
});
