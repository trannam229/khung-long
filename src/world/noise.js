// Deterministic noise helpers, no three imports so the layout can run in node.
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const P = new Uint8Array(1024);
{ const r = rng(20261), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 1024; i++) P[i] = a[i & 255]; }
const GX = new Float64Array(256), GY = new Float64Array(256);
for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i / 256 * Math.PI * 2); GY[i] = Math.sin(i / 256 * Math.PI * 2); }
const q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function n2(x, y) { // gradient noise, about -1..1
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, xi = X & 255, yi = Y & 255;
  const a = P[P[xi] + yi], b = P[P[xi + 1] + yi], c = P[P[xi] + yi + 1], d = P[P[xi + 1] + yi + 1], u = q(fx), v = q(fy);
  const l = GX[a] * fx + GY[a] * fy, m = GX[b] * (fx - 1) + GY[b] * fy, n = GX[c] * fx + GY[c] * (fy - 1), o = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return (l + u * (m - l) + v * (n + u * (o - n) - l - u * (m - l))) * 1.5;
}
export function n3(x, y, z) { // value noise -1..1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = q(x - X), v = q(y - Y), w = q(z - Z), xi = X & 255, yi = Y & 255, zi = Z & 255;
  const A = P[xi] + yi, B = P[xi + 1] + yi, AA = P[A] + zi, AB = P[A + 1] + zi, BA = P[B] + zi, BB = P[B + 1] + zi;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(P[AA], P[BA], u), l(P[AB], P[BB], u), v), l(l(P[AA + 1], P[BA + 1], u), l(P[AB + 1], P[BB + 1], u), v), w) / 127.5 - 1;
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return s; };
export const ridge = (x, y, o = 4) => { let s = 0, a = 0.55, w = 1; for (let i = 0; i < o; i++) { let r = 1 - Math.abs(n2(x, y)); r *= r; s += a * r * w; w = Math.min(1, r * 1.6); x = x * 2.07 + 31.3; y = y * 2.07 + 11.9; a *= 0.5; } return s; };
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
