import type { Bytes } from "./limits";

/** Repeatable, incompressible bytes for tests. */
export function randomBytes(length: number, seed: number): Bytes {
  let state = seed;
  return Uint8Array.from({ length }, () => {
    state = (Math.imul(state, 1103515245) + 12345) | 0;
    return (state >>> 16) & 0xff;
  });
}
