// @vitest-environment node
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  decodeShare,
  encodeShare,
  fromBase64Url,
  playgroundShareUrl,
  ShareDecodeError,
  toBase64Url,
  type SharePayload,
} from "@/lib/share/encode";
import { deflateStored, inflateRaw, InflateError } from "@/lib/share/inflate";

const payload: SharePayload = {
  mode: "canvas",
  files: {
    "main.js":
      'import { move, turn } from "hoist/pen";\n\nmove(40); // ünïcödé ✓\nturn(144);\n'.repeat(20),
    "util.js": "export const x = 1;\n",
  },
  helpers: ["hoist/pen"],
};

describe("share links", () => {
  it("round-trips with native compression", async () => {
    const encoded = await encodeShare(payload);
    expect(encoded).toMatch(/^v1\.[A-Za-z0-9_-]+$/);
    expect(await decodeShare(encoded)).toEqual(payload);
    expect(await decodeShare(`#${encoded}`)).toEqual(payload);
    // Repetitive code compresses well below its JSON size.
    expect(encoded.length).toBeLessThan(JSON.stringify(payload).length / 2);
  });

  it("round-trips with the pure-JS fallback, and both decoders read each other", async () => {
    const fallback = await encodeShare(payload, { native: false });
    expect(await decodeShare(fallback, { native: false })).toEqual(payload);
    expect(await decodeShare(fallback)).toEqual(payload);
    const native = await encodeShare(payload);
    expect(await decodeShare(native, { native: false })).toEqual(payload);
  });

  it("omits empty helpers and builds the playground URL", async () => {
    const encoded = await encodeShare({ mode: "console", files: { "main.js": "1" }, helpers: [] });
    expect(await decodeShare(encoded)).toEqual({ mode: "console", files: { "main.js": "1" } });
    expect(await playgroundShareUrl({ mode: "console", files: {} })).toMatch(/^\/playground#v1\./);
  });

  it("rejects malformed links with a ShareDecodeError", async () => {
    await expect(decodeShare("nonsense")).rejects.toBeInstanceOf(ShareDecodeError);
    await expect(decodeShare("v9.abc")).rejects.toThrow(/version "v9"/);
    await expect(decodeShare("v1.@@@")).rejects.toThrow(/stray characters/);
    await expect(decodeShare("v1.AAAA", { native: false })).rejects.toBeInstanceOf(
      ShareDecodeError,
    );
    const notPlayground = `v1.${toBase64Url(deflateStored(new TextEncoder().encode('{"mode":"nope"}')))}`;
    await expect(decodeShare(notPlayground)).rejects.toThrow(/does not describe a playground/);
    const notJson = `v1.${toBase64Url(deflateStored(new TextEncoder().encode("{")))}`;
    await expect(decodeShare(notJson)).rejects.toThrow(/not readable/);
  });

  it("base64url round-trips every byte value", () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes);
    expect(toBase64Url(bytes)).not.toMatch(/[+/=]/);
  });
});

describe("pure-JS DEFLATE", () => {
  const samples = [
    new Uint8Array(0),
    new TextEncoder().encode("a"),
    new TextEncoder().encode("hello hello hello hello hello".repeat(50)),
    Uint8Array.from({ length: 70_000 }, (_, i) => (i * 7919) % 251),
  ];

  it("inflates zlib's fixed, dynamic and stored output", () => {
    for (const sample of samples) {
      for (const level of [0, 1, 9]) {
        expect(inflateRaw(new Uint8Array(deflateRawSync(sample, { level })))).toEqual(sample);
      }
    }
  });

  it("writes stored blocks zlib can read, split at 65,535 bytes", () => {
    for (const sample of samples) {
      const stored = deflateStored(sample);
      expect(new Uint8Array(inflateRawSync(stored))).toEqual(sample);
      expect(inflateRaw(stored)).toEqual(sample);
    }
    expect(deflateStored(new Uint8Array(70_000)).length).toBe(70_000 + 10);
  });

  it("rejects corrupt data", () => {
    expect(() => inflateRaw(new Uint8Array([0x07]))).toThrow(InflateError);
    expect(() => inflateRaw(new Uint8Array([0x01, 0x05, 0x00, 0x00, 0x00]))).toThrow(
      /length mismatch/,
    );
    expect(() => inflateRaw(new Uint8Array([0x01, 0x05, 0x00, 0xfa, 0xff, 0x61]))).toThrow(
      /end of data/,
    );
  });
});
