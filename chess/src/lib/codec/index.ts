import { type Block, blockToMoves, MAX_STREAM_BYTES, movesToBlock, PAYLOAD_BYTES } from "./blocks";
import { pack, sha256, type StoredFile, trimPadding, unpack } from "./container";
import { type Bytes, CodecError, MAX_GAMES, MAX_PGN_CHARS } from "./limits";
import { readGames, writeGame } from "./pgn";

export { CodecError, MAX_GAMES, MAX_PGN_CHARS, MAX_RAW_BYTES } from "./limits";
export type { StoredFile } from "./container";

export type Progress = (done: number, total: number) => void;

export interface DecodeReport {
  /** The recovered file, or null if games are missing. */
  file: StoredFile | null;
  /** Distinct readable games found. */
  found: number;
  /** Games the file needs; null if none were readable. */
  total: number | null;
  /** Game numbers (from 1) that were not found. */
  missing: number[];
  /** Games that could not be read, by position (from 1) in the text. */
  damaged: { position: number; reason: string }[];
}

async function fileIdOf(container: Bytes): Promise<number> {
  return new DataView((await sha256(container)).buffer).getUint32(0, true);
}

/** Returns one PGN text per game. */
export async function encodeFile(file: StoredFile, onProgress?: Progress): Promise<string[]> {
  const container = await pack(file);
  const total = Math.ceil(container.length / PAYLOAD_BYTES);
  if (total > MAX_GAMES) {
    throw new CodecError(
      `This file needs ${total} games and the limit is ${MAX_GAMES}. ` +
        `After compression it takes ${container.length} bytes; up to ${MAX_STREAM_BYTES} fit.`,
    );
  }
  const fileId = await fileIdOf(container);
  const games: string[] = [];
  for (let index = 0; index < total; index++) {
    const payload = container.slice(index * PAYLOAD_BYTES, (index + 1) * PAYLOAD_BYTES);
    games.push(writeGame(blockToMoves({ fileId, index, total, payload }), file.name, index, total));
    onProgress?.(index + 1, total);
  }
  return games;
}

export async function decodePgn(text: string, onProgress?: Progress): Promise<DecodeReport> {
  if (text.length > MAX_PGN_CHARS) throw new CodecError("The PGN text is larger than 5 MB.");
  const games = readGames(text);
  if (games.length === 0) throw new CodecError("No chess games were found in this text.");

  const blocks: Block[] = [];
  const damaged: DecodeReport["damaged"] = [];
  for (const [i, moves] of games.entries()) {
    try {
      blocks.push(movesToBlock(moves));
    } catch (error) {
      if (!(error instanceof CodecError)) throw error;
      damaged.push({ position: i + 1, reason: error.message });
    }
    onProgress?.(i + 1, games.length);
  }
  if (blocks.length === 0) return { file: null, found: 0, total: null, missing: [], damaged };

  const { fileId, total } = blocks[0];
  if (blocks.some((block) => block.fileId !== fileId || block.total !== total)) {
    throw new CodecError("These games come from more than one file. Decode one file at a time.");
  }
  const byIndex = new Map(blocks.map((block) => [block.index, block]));
  const missing: number[] = [];
  const stream = new Uint8Array(total * PAYLOAD_BYTES);
  for (let index = 0; index < total; index++) {
    const block = byIndex.get(index);
    if (block) stream.set(block.payload, index * PAYLOAD_BYTES);
    else missing.push(index + 1);
  }
  const report = { found: byIndex.size, total, missing, damaged };
  if (missing.length > 0) return { file: null, ...report };

  const container = trimPadding(stream);
  if ((await fileIdOf(container)) !== fileId) {
    throw new CodecError("The recovered data does not match its file id.");
  }
  return { file: await unpack(container), ...report };
}
