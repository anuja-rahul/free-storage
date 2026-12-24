/** Most games one file may turn into. */
export const MAX_GAMES = 100;
/** Largest file accepted, and the most a decode may decompress to. */
export const MAX_RAW_BYTES = 1024 * 1024;
/** Largest PGN text accepted by the decoder (100 games are about 150 KB). */
export const MAX_PGN_CHARS = 5 * 1024 * 1024;

export type Bytes = Uint8Array<ArrayBuffer>;

/** An expected failure whose message can be shown to the user as is. */
export class CodecError extends Error {
  override name = "CodecError";
}
