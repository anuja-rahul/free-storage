import { Chess } from "chess.js";
import { type Bytes, CodecError } from "./limits";

// A block is one big number written in a mixed radix: with n legal moves in a
// position, the move played is a base-n digit (least significant digit first).

const stripCheck = (san: string) => san.replace(/[+#]+$/, "");

/** Legal moves in the format's canonical order. Changing this breaks old files. */
function orderedMoves(chess: Chess) {
  return chess
    .moves()
    .map((san) => ({ san, key: stripCheck(san) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

function toBigInt(bytes: Bytes): bigint {
  let hex = "";
  for (let i = bytes.length - 1; i >= 0; i--) hex += bytes[i].toString(16).padStart(2, "0");
  return BigInt("0x" + hex);
}

function fromBigInt(value: bigint, length: number): Bytes {
  const hex = value.toString(16).padStart(length * 2, "0");
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    out[length - 1 - i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Returns the SAN moves, or null if the game ended before all bytes fit. */
export function bytesToMoves(bytes: Bytes): string[] | null {
  const limit = BigInt(1) << BigInt(bytes.length * 8);
  const chess = new Chess();
  const played: string[] = [];
  let rest = toBigInt(bytes);
  let capacity = BigInt(1);
  while (capacity < limit) {
    // Stalemate and mate show up below as "no moves", so skip the slower isDraw().
    if (chess.isInsufficientMaterial() || chess.isDrawByFiftyMoves() || chess.isThreefoldRepetition()) return null;
    const moves = orderedMoves(chess);
    if (moves.length === 0) return null;
    const n = BigInt(moves.length);
    const { san } = moves[Number(rest % n)];
    rest /= n;
    capacity *= n;
    chess.move(san);
    played.push(san);
  }
  return played;
}

/** Inverse of bytesToMoves. Throws CodecError if the moves cannot be a block. */
export function movesToBytes(sans: string[], length: number): Bytes {
  const limit = BigInt(1) << BigInt(length * 8);
  const chess = new Chess();
  let value = BigInt(0);
  let capacity = BigInt(1);
  for (const [ply, raw] of sans.entries()) {
    if (capacity >= limit) throw new CodecError("it has extra moves at the end");
    const moves = orderedMoves(chess);
    const key = stripCheck(raw);
    const digit = moves.findIndex((m) => m.key === key);
    if (digit < 0) {
      const number = `${Math.floor(ply / 2) + 1}${ply % 2 ? "..." : "."}`;
      throw new CodecError(`move ${number} ${raw.slice(0, 12)} is not legal`);
    }
    value += BigInt(digit) * capacity;
    capacity *= BigInt(moves.length);
    chess.move(moves[digit].san);
  }
  if (capacity < limit) throw new CodecError("it ends too early");
  if (value >= limit) throw new CodecError("its moves do not hold valid data");
  return fromBigInt(value, length);
}
