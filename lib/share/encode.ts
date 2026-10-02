/**
 * Playground share links (SPEC 5.12): files compressed into the URL fragment, so sharing needs
 * no server and no account.
 *
 * Format (DECISIONS.md, "Share links"):  `v1.<base64url(deflate-raw(utf8(JSON)))>`
 *   JSON = { "mode": "console" | "dom" | "canvas", "files": { path: source }, "helpers"?: [...] }
 *
 * The link is `/playground#v1.…`. Compression uses the browser's CompressionStream
 * ("deflate-raw"); without it, a pure-JS fallback writes stored DEFLATE blocks and decodes any
 * raw DEFLATE (lib/share/inflate.ts), so every link opens everywhere.
 */
import { z } from "zod";
import { FilesSchema, RunModeSchema, type Files, type RunMode } from "@/lib/content/schemas";
import { deflateStored, inflateRaw } from "./inflate";

export const SHARE_VERSION = "v1";
/** Refuse to decode anything longer (about 1 MB of fragment). */
export const MAX_SHARE_LENGTH = 1_000_000;

export interface SharePayload {
  mode: RunMode;
  files: Files;
  helpers?: string[];
}

const SharePayloadSchema = z.object({
  mode: RunModeSchema,
  files: FilesSchema,
  helpers: z.array(z.string()).optional(),
});

export class ShareDecodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShareDecodeError";
  }
}

export interface CodecOptions {
  /** Use CompressionStream when available (default true). Tests pass false for the fallback. */
  native?: boolean;
}

const hasNative = () =>
  typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

async function pipe(
  bytes: Uint8Array,
  transform: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const writer = transform.writable.getWriter();
  const written = writer.write(bytes as Uint8Array<ArrayBuffer>).then(() => writer.close());
  const [out] = await Promise.all([readAll(transform.readable), written]);
  return out;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(text))
    throw new ShareDecodeError("the link contains stray characters");
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new ShareDecodeError("the link is not valid base64url");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Compress `bytes` as raw DEFLATE. */
export async function deflate(bytes: Uint8Array, options: CodecOptions = {}): Promise<Uint8Array> {
  if (options.native !== false && hasNative()) {
    return pipe(bytes, new CompressionStream("deflate-raw"));
  }
  return deflateStored(bytes);
}

/** Decompress raw DEFLATE. */
export async function inflate(bytes: Uint8Array, options: CodecOptions = {}): Promise<Uint8Array> {
  if (options.native !== false && hasNative()) {
    try {
      return await pipe(bytes, new DecompressionStream("deflate-raw"));
    } catch {
      throw new ShareDecodeError("the link's data is damaged");
    }
  }
  try {
    return inflateRaw(bytes);
  } catch {
    throw new ShareDecodeError("the link's data is damaged");
  }
}

/** Encode files for a playground link fragment (without the leading `#`). */
export async function encodeShare(
  payload: SharePayload,
  options: CodecOptions = {},
): Promise<string> {
  const clean: SharePayload = { mode: payload.mode, files: payload.files };
  if (payload.helpers && payload.helpers.length > 0) clean.helpers = [...payload.helpers];
  const json = new TextEncoder().encode(JSON.stringify(clean));
  return `${SHARE_VERSION}.${toBase64Url(await deflate(json, options))}`;
}

/** Decode a fragment made by `encodeShare` (a leading `#` is accepted). */
export async function decodeShare(text: string, options: CodecOptions = {}): Promise<SharePayload> {
  const fragment = text.startsWith("#") ? text.slice(1) : text;
  if (fragment.length > MAX_SHARE_LENGTH) throw new ShareDecodeError("the link is too long");
  const dot = fragment.indexOf(".");
  if (dot < 0) throw new ShareDecodeError("this is not a Hoist share link");
  const version = fragment.slice(0, dot);
  if (version !== SHARE_VERSION) {
    throw new ShareDecodeError(`share links of version "${version}" are not supported`);
  }
  const bytes = await inflate(fromBase64Url(fragment.slice(dot + 1)), options);
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ShareDecodeError("the link's data is not readable");
  }
  const parsed = SharePayloadSchema.safeParse(json);
  if (!parsed.success) throw new ShareDecodeError("the link does not describe a playground");
  const payload: SharePayload = { mode: parsed.data.mode, files: parsed.data.files };
  if (parsed.data.helpers) payload.helpers = parsed.data.helpers;
  return payload;
}

/** The playground URL for a payload: `/playground#v1.…`. */
export async function playgroundShareUrl(payload: SharePayload): Promise<string> {
  return `/playground#${await encodeShare(payload)}`;
}
