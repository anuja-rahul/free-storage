import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { MAX_STREAM_BYTES } from "./blocks";
import { decodePgn, encodeFile } from "./index";
import { randomBytes } from "./testing";

const text = (s: string) => new TextEncoder().encode(s);

describe("round trips", () => {
  it.each([
    ["empty.bin", new Uint8Array(0)],
    ["one.bin", Uint8Array.of(0)],
    ["all-values.bin", Uint8Array.from({ length: 256 }, (_, i) => i)],
    ["héllo ♞ \"q\" {x}.txt", text("Grüße, 世界 ♟️\r\n".repeat(20))],
    ["", text("no name")],
    ["zeros.bin", new Uint8Array(50_000)],
  ])("restores %j", async (name, bytes) => {
    const report = await decodePgn((await encodeFile({ name, bytes })).join("\n"));
    expect(report.file).toEqual({ name, bytes });
    expect(report).toMatchObject({ missing: [], damaged: [], found: report.total });
  });

  it("shortens very long names but keeps the extension", async () => {
    const games = await encodeFile({ name: "♞".repeat(200) + ".txt", bytes: text("x") });
    const { file } = await decodePgn(games.join("\n"));
    expect(file?.name).toMatch(/^♞{80,}\.txt$/);
  });

  it("produces games that chess.js accepts in strict mode and that are not over", async () => {
    for (const pgn of await encodeFile({ name: "r.bin", bytes: randomBytes(1000, 7) })) {
      const chess = new Chess();
      chess.loadPgn(pgn, { strict: true });
      expect(chess.isDraw()).toBe(false);
      expect(chess.history().length).toBeGreaterThan(100);
    }
  });
});

describe("limits", () => {
  it("rejects a file needing more than 100 games", async () => {
    const file = { name: "big.bin", bytes: randomBytes(MAX_STREAM_BYTES, 1) };
    await expect(encodeFile(file)).rejects.toThrow(/needs 101 games and the limit is 100/);
  });

  it("rejects a raw file over 1 MB", async () => {
    const file = { name: "big.bin", bytes: new Uint8Array(1024 * 1024 + 1) };
    await expect(encodeFile(file)).rejects.toThrow(/larger than 1 MB/);
  });
});
