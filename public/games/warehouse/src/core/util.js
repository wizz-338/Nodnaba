export const { sin, cos, PI, abs, min, max, round, floor, ceil, sqrt, hypot, exp } = Math
export const limit = (a, l, h) => max(l, min(h, a))
export const mix = (a, b, t) => a + (b - a) * t
export const ease = (t) => t * t * (3 - 2 * t)
export function seeded(seed) {             // mulberry32: the same delivery again from the same number
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
