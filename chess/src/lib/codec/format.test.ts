import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { decodePgn } from "./index";

// Do not regenerate this fixture. If this test fails, games people have already
// saved can no longer be decoded: fix the code, or add a new format version.
it("still decodes games written by format version 1", async () => {
  const pgn = readFileSync(new URL("./fixtures/v1-hello.pgn", import.meta.url), "utf8");
  const { file } = await decodePgn(pgn);
  expect(file?.name).toBe("hello.txt");
  const lines = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}: ${(i + 1) ** 5}\n`);
  expect(new TextDecoder().decode(file?.bytes)).toBe(
    "Hello from free_storage!\nThis text was stored as chess games. ♞\n" + lines.join(""),
  );
});
