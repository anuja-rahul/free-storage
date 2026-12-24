import { type Bytes, CodecError, MAX_RAW_BYTES } from "./limits";

// Container layout (little-endian):
//   flags u8 (1 = deflate-raw) | name length u8 | name (UTF-8) | raw length u32
//   | data length u32 | first 8 bytes of SHA-256(raw) | data
// The data length is stored because the last block pads the stream with zeros.
const FLAG_DEFLATE = 1;
const HASH_BYTES = 8;
const FIXED_AFTER_NAME = 8 + HASH_BYTES;

export interface StoredFile {
  name: string;
  bytes: Bytes;
}

export async function sha256(bytes: Bytes): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

/** Pipes bytes through a stream; returns null once the output exceeds max. */
async function pipe(
  bytes: Bytes,
  transform: CompressionStream | DecompressionStream,
  max: number,
): Promise<Bytes | null> {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const chunks: BlobPart[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value as Bytes);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

/** Shortens a name to 255 UTF-8 bytes, keeping a short extension. */
function encodeName(name: string): Bytes {
  const encoder = new TextEncoder();
  let out = encoder.encode(name);
  if (out.length <= 255) return out;
  const ext = /\.[^.]{1,10}$/.exec(name)?.[0] ?? "";
  const stem = Array.from(name.slice(0, name.length - ext.length));
  while (out.length > 255) {
    stem.pop();
    out = encoder.encode(stem.join("") + ext);
  }
  return out;
}

export async function pack(file: StoredFile): Promise<Bytes> {
  const raw = file.bytes;
  if (raw.length > MAX_RAW_BYTES) throw new CodecError("The file is larger than 1 MB.");
  const name = encodeName(file.name);
  const deflated = await pipe(raw, new CompressionStream("deflate-raw"), Infinity);
  const useDeflate = deflated !== null && deflated.length < raw.length;
  const data = useDeflate ? deflated : raw;

  const at = 2 + name.length;
  const out = new Uint8Array(at + FIXED_AFTER_NAME + data.length);
  const view = new DataView(out.buffer);
  out[0] = useDeflate ? FLAG_DEFLATE : 0;
  out[1] = name.length;
  out.set(name, 2);
  view.setUint32(at, raw.length, true);
  view.setUint32(at + 4, data.length, true);
  out.set((await sha256(raw)).subarray(0, HASH_BYTES), at + 8);
  out.set(data, at + FIXED_AFTER_NAME);
  return out;
}

/** Drops the zero padding after the container. */
export function trimPadding(stream: Bytes): Bytes {
  const at = 2 + stream[1];
  const dataStart = at + FIXED_AFTER_NAME;
  const damaged = "The stored file header is damaged.";
  if (dataStart > stream.length) throw new CodecError(damaged);
  const end = dataStart + new DataView(stream.buffer).getUint32(at + 4, true);
  if (end > stream.length) throw new CodecError(damaged);
  return stream.slice(0, end);
}

/** Reads a container that has already been through trimPadding. */
export async function unpack(container: Bytes): Promise<StoredFile> {
  const at = 2 + container[1];
  const rawLength = new DataView(container.buffer).getUint32(at, true);
  if (rawLength > MAX_RAW_BYTES) throw new CodecError("The stored file is larger than 1 MB.");
  let bytes: Bytes | null = container.slice(at + FIXED_AFTER_NAME);
  if (container[0] & FLAG_DEFLATE) {
    try {
      bytes = await pipe(bytes, new DecompressionStream("deflate-raw"), rawLength);
    } catch {
      throw new CodecError("The stored data could not be decompressed.");
    }
    if (!bytes) throw new CodecError("The stored data decompresses to more than its stated size.");
  }
  const expected = container.subarray(at + 8, at + FIXED_AFTER_NAME);
  const actual = await sha256(bytes);
  if (bytes.length !== rawLength || expected.some((b, i) => b !== actual[i])) {
    throw new CodecError("The recovered file does not match its checksum.");
  }
  return { name: new TextDecoder().decode(container.subarray(2, at)), bytes };
}
