import { bytesToMoves, movesToBytes } from "./game";
import { type Bytes, CodecError, MAX_GAMES } from "./limits";

// Block layout (100 bytes, little-endian), one block per game:
//   0 salt | 1 version | 2-5 file id | 6-7 index | 8-9 total | 10-95 payload | 96-99 CRC32
// Bytes after the salt are XORed with a keystream seeded by the salt, so a block
// whose game ends too early can be retried with another salt.
const BLOCK_BYTES = 100;
const PAYLOAD_START = 10;
const CRC_START = 96;
const VERSION = 1;
export const PAYLOAD_BYTES = CRC_START - PAYLOAD_START;
export const MAX_STREAM_BYTES = PAYLOAD_BYTES * MAX_GAMES;

export interface Block {
  fileId: number;
  index: number;
  total: number;
  payload: Bytes;
}

function crc32(bytes: Bytes): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

/** XORs everything after the salt with a mulberry32 stream. Its own inverse. */
function mask(block: Bytes): Bytes {
  const out = block.slice();
  let state = block[0];
  for (let i = 1; i < out.length; i++) {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    out[i] ^= (t ^ (t >>> 14)) & 0xff;
  }
  return out;
}

export function blockToMoves(block: Block): string[] {
  const bytes = new Uint8Array(BLOCK_BYTES);
  const view = new DataView(bytes.buffer);
  bytes[1] = VERSION;
  view.setUint32(2, block.fileId, true);
  view.setUint16(6, block.index, true);
  view.setUint16(8, block.total, true);
  bytes.set(block.payload, PAYLOAD_START);
  for (let attempt = 0; attempt < 256; attempt++) {
    // Start at a different salt per game so openings vary.
    bytes[0] = block.index * 37 + attempt;
    view.setUint32(CRC_START, crc32(bytes.subarray(0, CRC_START)), true);
    const moves = bytesToMoves(mask(bytes));
    if (moves) return moves;
  }
  throw new CodecError(`Could not fit part ${block.index + 1} into a chess game.`);
}

export function movesToBlock(moves: string[]): Block {
  const bytes = mask(movesToBytes(moves, BLOCK_BYTES));
  const view = new DataView(bytes.buffer);
  if (view.getUint32(CRC_START, true) !== crc32(bytes.subarray(0, CRC_START))) {
    throw new CodecError("its checksum does not match");
  }
  if (bytes[1] !== VERSION) throw new CodecError(`it uses unknown format version ${bytes[1]}`);
  const block = {
    fileId: view.getUint32(2, true),
    index: view.getUint16(6, true),
    total: view.getUint16(8, true),
    payload: bytes.slice(PAYLOAD_START, CRC_START),
  };
  if (block.total < 1 || block.total > MAX_GAMES || block.index >= block.total) {
    throw new CodecError("its game number is out of range");
  }
  return block;
}
