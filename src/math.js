const tau = Math.PI * 2,
  { sin, cos, abs, min, max, pow, sqrt, hypot, atan2 } = Math;
const sat = (x) => min(1, max(0, x)),
  mix = (a, b, t) => a + (b - a) * t,
  clamp = (x, a, b) => max(a, min(x, b));
function smooth(a, b, x) {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
