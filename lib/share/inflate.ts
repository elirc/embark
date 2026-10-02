/**
 * Pure-JS raw DEFLATE (RFC 1951) for share links when the browser has no
 * CompressionStream / DecompressionStream:
 *
 * - `inflateRaw` decodes any raw DEFLATE stream (stored, fixed and dynamic Huffman blocks), so a
 *   link made by a browser with native compression opens everywhere.
 * - `deflateStored` writes valid raw DEFLATE using stored (uncompressed) blocks. Links are longer
 *   than compressed ones but every inflater, native or this one, reads them.
 *
 * The decoder follows the structure of zlib's reference "puff" decoder.
 */

const MAX_BITS = 15;

const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
];
const LENGTH_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
  3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const CODE_LENGTH_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

export class InflateError extends Error {
  constructor(message: string) {
    super(`invalid compressed data: ${message}`);
    this.name = "InflateError";
  }
}

interface Huffman {
  counts: Uint16Array;
  symbols: Uint16Array;
}

function buildHuffman(lengths: ArrayLike<number>): Huffman {
  const counts = new Uint16Array(MAX_BITS + 1);
  const symbols = new Uint16Array(lengths.length);
  for (let s = 0; s < lengths.length; s++) counts[lengths[s]!]! += 1;
  const offsets = new Uint16Array(MAX_BITS + 1);
  for (let len = 1; len < MAX_BITS; len++) offsets[len + 1] = offsets[len]! + counts[len]!;
  for (let s = 0; s < lengths.length; s++) {
    const len = lengths[s]!;
    if (len !== 0) symbols[offsets[len]!++] = s;
  }
  return { counts, symbols };
}

class Reader {
  private bitBuf = 0;
  private bitCount = 0;
  pos = 0;
  constructor(private readonly data: Uint8Array) {}

  bits(need: number): number {
    let value = this.bitBuf;
    while (this.bitCount < need) {
      if (this.pos >= this.data.length) throw new InflateError("unexpected end of data");
      value |= this.data[this.pos++]! << this.bitCount;
      this.bitCount += 8;
    }
    this.bitBuf = value >>> need;
    this.bitCount -= need;
    return value & ((1 << need) - 1);
  }

  alignToByte() {
    this.bitBuf = 0;
    this.bitCount = 0;
  }

  byte(): number {
    if (this.pos >= this.data.length) throw new InflateError("unexpected end of data");
    return this.data[this.pos++]!;
  }

  decode(h: Huffman): number {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= MAX_BITS; len++) {
      code |= this.bits(1);
      const count = h.counts[len]!;
      if (code - count < first) return h.symbols[index + (code - first)]!;
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new InflateError("bad Huffman code");
  }
}

class Output {
  buf = new Uint8Array(1024);
  length = 0;
  push(byte: number) {
    if (this.length === this.buf.length) {
      const next = new Uint8Array(this.buf.length * 2);
      next.set(this.buf);
      this.buf = next;
    }
    this.buf[this.length++] = byte;
  }
  result() {
    return this.buf.slice(0, this.length);
  }
}

let fixed: { lit: Huffman; dist: Huffman } | null = null;
function fixedTables() {
  if (fixed) return fixed;
  const lengths = new Uint8Array(288);
  for (let i = 0; i < 144; i++) lengths[i] = 8;
  for (let i = 144; i < 256; i++) lengths[i] = 9;
  for (let i = 256; i < 280; i++) lengths[i] = 7;
  for (let i = 280; i < 288; i++) lengths[i] = 8;
  fixed = { lit: buildHuffman(lengths), dist: buildHuffman(new Uint8Array(30).fill(5)) };
  return fixed;
}

function inflateBlock(r: Reader, out: Output, lit: Huffman, dist: Huffman) {
  for (;;) {
    const sym = r.decode(lit);
    if (sym < 256) out.push(sym);
    else if (sym === 256) return;
    else {
      const li = sym - 257;
      if (li >= 29) throw new InflateError("bad length symbol");
      const length = LENGTH_BASE[li]! + r.bits(LENGTH_EXTRA[li]!);
      const di = r.decode(dist);
      if (di >= 30) throw new InflateError("bad distance symbol");
      const distance = DIST_BASE[di]! + r.bits(DIST_EXTRA[di]!);
      if (distance > out.length) throw new InflateError("distance too far back");
      for (let i = 0; i < length; i++) out.push(out.buf[out.length - distance]!);
    }
  }
}

function dynamicTables(r: Reader) {
  const nlen = r.bits(5) + 257;
  const ndist = r.bits(5) + 1;
  const ncode = r.bits(4) + 4;
  if (nlen > 286 || ndist > 30) throw new InflateError("bad table counts");
  const codeLengths = new Uint8Array(19);
  for (let i = 0; i < ncode; i++) codeLengths[CODE_LENGTH_ORDER[i]!] = r.bits(3);
  const lencode = buildHuffman(codeLengths);
  const lengths = new Uint8Array(nlen + ndist);
  let index = 0;
  while (index < nlen + ndist) {
    let sym = r.decode(lencode);
    if (sym < 16) {
      lengths[index++] = sym;
      continue;
    }
    let len = 0;
    if (sym === 16) {
      if (index === 0) throw new InflateError("repeat with no previous length");
      len = lengths[index - 1]!;
      sym = 3 + r.bits(2);
    } else if (sym === 17) sym = 3 + r.bits(3);
    else sym = 11 + r.bits(7);
    if (index + sym > nlen + ndist) throw new InflateError("too many lengths");
    while (sym--) lengths[index++] = len;
  }
  if (lengths[256] === 0) throw new InflateError("no end-of-block code");
  return {
    lit: buildHuffman(lengths.subarray(0, nlen)),
    dist: buildHuffman(lengths.subarray(nlen)),
  };
}

/** Decode a raw DEFLATE stream. Throws `InflateError` on malformed input. */
export function inflateRaw(data: Uint8Array): Uint8Array {
  const r = new Reader(data);
  const out = new Output();
  let last = 0;
  do {
    last = r.bits(1);
    const type = r.bits(2);
    if (type === 0) {
      r.alignToByte();
      const len = r.byte() | (r.byte() << 8);
      const nlen = r.byte() | (r.byte() << 8);
      if (len !== (~nlen & 0xffff)) throw new InflateError("stored block length mismatch");
      for (let i = 0; i < len; i++) out.push(r.byte());
    } else if (type === 1) {
      const t = fixedTables();
      inflateBlock(r, out, t.lit, t.dist);
    } else if (type === 2) {
      const t = dynamicTables(r);
      inflateBlock(r, out, t.lit, t.dist);
    } else throw new InflateError("reserved block type");
  } while (!last);
  return out.result();
}

/** Encode bytes as raw DEFLATE stored blocks (no compression, always valid). */
export function deflateStored(data: Uint8Array): Uint8Array {
  const blocks = Math.max(1, Math.ceil(data.length / 0xffff));
  const out = new Uint8Array(data.length + blocks * 5);
  let o = 0;
  for (let b = 0; b < blocks; b++) {
    const start = b * 0xffff;
    const chunk = data.subarray(start, Math.min(data.length, start + 0xffff));
    out[o++] = b === blocks - 1 ? 1 : 0; // BFINAL, BTYPE 00, padding
    out[o++] = chunk.length & 0xff;
    out[o++] = chunk.length >>> 8;
    out[o++] = ~chunk.length & 0xff;
    out[o++] = (~chunk.length >>> 8) & 0xff;
    out.set(chunk, o);
    o += chunk.length;
  }
  return out;
}
