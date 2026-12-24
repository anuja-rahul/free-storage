import { beforeAll, describe, expect, it } from "vitest";
import { trimPadding, unpack, pack } from "./container";
import { decodePgn, encodeFile } from "./index";
import { readGames } from "./pgn";
import { randomBytes } from "./testing";

const file = { name: "notes.bin", bytes: randomBytes(400, 42) };
let games: string[];
beforeAll(async () => {
  games = await encodeFile(file);
});

const movetext = (pgn: string) => pgn.split("\n\n")[1];

describe("tolerates changes a chess site may make", () => {
  it.each<[string, () => string]>([
    ["reordered and duplicated games", () => [...games].reverse().concat(games[0]).join("\n")],
    ["no headers", () => games.map(movetext).join("\n")],
    ["no headers and no result tokens", () => games.map((g) => movetext(g).replace("*", "")).join("\n")],
    ["CRLF line endings", () => games.join("\n").replace(/\n/g, "\r\n")],
    ["everything on one line", () => games.join("\n").replace(/\s+/g, " ")],
    ["no space after move numbers", () => games.join("\n").replace(/(\d\.) /g, "$1")],
    [
      "clock comments, continuation numbers, NAGs and variations",
      () =>
        games
          .map((g) =>
            g.replace(
              /(\d+)\. (\S+)\s+([A-Za-z]\S*)/g,
              "$1. $2 {[%clk 0:09:59] 1. e4 (hi)} $1... $3!? $14 (1. d4 (1. c4) d5) {[%clk 0:01]}",
            ),
          )
          .join("\n"),
    ],
    ["a different result", () => games.join("\n").replace(/\*/g, "1/2-1/2")],
  ])("%s", async (_, build) => {
    const report = await decodePgn(build());
    expect(report.damaged).toEqual([]);
    expect(report.file).toEqual(file);
  });

  it("reads zero-style castling", () => {
    expect(readGames("1. 0-0 0-0-0 1-0")).toEqual([["O-O", "O-O-O"]]);
  });
});

describe("reports problems", () => {
  it("lists missing games", async () => {
    const report = await decodePgn(games.filter((_, i) => i !== 1).join("\n"));
    expect(report).toMatchObject({ file: null, missing: [2], total: games.length, damaged: [] });
  });

  it("never accepts a game with one move changed or removed", async () => {
    const [moves] = readGames(games[0]);
    const variants = [
      moves.slice(0, -1),
      [...moves, "a3"],
      moves.with(0, moves[0] === "a3" ? "a4" : "a3"),
      moves.with(moves.length - 1, "zz9"),
    ];
    for (const variant of variants) {
      const report = await decodePgn([variant.join(" "), ...games.slice(1)].join("\n*\n"));
      expect(report.file).toBeNull();
      expect(report.missing).toEqual([1]);
      expect(report.damaged).toMatchObject([{ position: 1 }]);
    }
  });

  it("still restores the file when a damaged game has an intact copy", async () => {
    const report = await decodePgn(["1. e4 e5 *", ...games].join("\n"));
    expect(report.file).toEqual(file);
    expect(report.damaged).toEqual([{ position: 1, reason: "it ends too early" }]);
  });

  it("refuses games from two files", async () => {
    const other = await encodeFile({ name: "other", bytes: randomBytes(10, 1) });
    await expect(decodePgn([...games, ...other].join("\n"))).rejects.toThrow(/more than one file/);
  });

  it("refuses text without games", async () => {
    await expect(decodePgn("hello there, 2024.")).rejects.toThrow(/No chess games/);
  });

  it("stops decompression at the stated size", async () => {
    const container = await pack({ name: "z", bytes: new Uint8Array(100_000) });
    new DataView(container.buffer).setUint32(3, 10, true);
    await expect(unpack(container)).rejects.toThrow(/more than its stated size/);
    new DataView(container.buffer).setUint32(3, 2 ** 31, true);
    await expect(unpack(container)).rejects.toThrow(/larger than 1 MB/);
  });

  it("refuses a damaged container header", () => {
    expect(() => trimPadding(new Uint8Array(86).fill(255))).toThrow(/header is damaged/);
  });
});
