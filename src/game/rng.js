// Seeded randomness. A seed is any text; the same text always gives the same stream of numbers, on every
// device, because the arithmetic below is integers only. This is what makes a hole "the same for everyone".

// FNV-1a: text to a 32-bit number.
export function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || "puttlandia");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Mulberry32: a stream of numbers in [0, 1) from a seed.
export function createSeededRng(seedStr) {
  let a = hashString(seedStr);
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
