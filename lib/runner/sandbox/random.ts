/**
 * Seeded Math.random (SPEC 6: "seed Math.random ... during checks so results are repeatable").
 * mulberry32: a tiny 32-bit generator with good spread, plenty for dice and shuffles.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Replace `Math.random` on the given Math object. */
export function installSeededRandom(math: Math, seed: number): void {
  const next = mulberry32(seed);
  Object.defineProperty(math, "random", {
    value: function random() {
      return next();
    },
    writable: true,
    configurable: true,
  });
}
