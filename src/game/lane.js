// Pure helpers for animals that run beside the path: what stands in the way, and the clearest line past it.
import { clamp, lerp } from './physics.js';

const SKIP = /^(vine|grass|fern|broadleaf|shrub)/;
// Everything solid near the path, from the world's plant list { kind -> [x, y, z, rot, scale]* } and its rocks. Returns hit(x, z, r) -> overlap in metres.
export function blockers(placed, kinds, solids = [], rows = [], env = null) {
  const grid = new Map(), put = (x, z, r) => { for (let i = Math.floor((x - r - 3) / 8); i <= Math.floor((x + r + 3) / 8); i++) for (let j = Math.floor((z - r - 3) / 8); j <= Math.floor((z + r + 3) / 8); j++) { const k = i * 65536 + j; grid.get(k)?.push(x, z, r) ?? grid.set(k, [x, z, r]); } };
  for (const [kind, a] of placed ?? []) { const K = kinds?.[kind]; if (!K || SKIP.test(kind)) continue; for (let i = 0; i < a.length; i += 5) if (K.height * a[i + 4] > 0.45) put(a[i], a[i + 2], (K.class === 'tree' ? K.trunk * 0.6 : K.radius * 0.8) * a[i + 4]); }
  for (const q of solids) put(q.x, q.z, q.r);
  // Trees that lean over the path are rooted on either side of it.
  if (env) for (const { o } of rows) if (o.kind === 'branch_low' || (o.kind === 'vine' && env.corridor(o.s).half < 8)) { const c = env.corridor(o.s).half + 5; for (const side of [-1, 1]) put(env.cx(o.s) + side * c, -o.s, 1.1); }
  return (x, z, r) => { let m = 0; const l = grid.get(Math.floor(x / 8) * 65536 + Math.floor(z / 8)); if (l) for (let i = 0; i < l.length; i += 3) m = Math.max(m, l[i + 2] + r - Math.hypot(l[i] - x, l[i + 1] - z)); return m; };
}

const STEP = 3, BINS = 13, GAP = 0.75;
// Lateral line u(s) for one side of the path: near the edge, around trees and rocks, over smooth and dry ground. Dynamic programming, once per leg.
export function makeLane(env, hit, side, s0, s1, w = 1.2) {
  const n = Math.max(2, Math.ceil((s1 - s0) / STEP) + 1), cost = new Float32Array(n * BINS), from = new Int8Array(n * BINS), out = new Float32Array(n);
  const at = (i, j) => side * (env.corridor(s0 + i * STEP).half + 1.6 + j * GAP), prev = new Float32Array(BINS), y = new Float32Array(BINS);
  for (let i = 0; i < n; i++) for (let j = 0; j < BINS; j++) {
    const s = s0 + i * STEP, x = env.cx(s) + at(i, j), g = env.groundY(x, -s), path = env.groundY(env.cx(s), -s);
    let c = 0.22 * Math.abs(j - 1.5) + 14 * Math.min(2, hit(x, -s, w)) + 1.2 * Math.max(0, Math.abs(g - path) - 1.6) + (env.waterY == null ? 0 : 6 * Math.max(0, env.waterY - 1 - g));
    let best = 0, bv = i ? 1e9 : 0;
    if (i) for (let q = Math.max(0, j - 2); q <= Math.min(BINS - 1, j + 2); q++) { const v = cost[(i - 1) * BINS + q] + 0.7 * (q - j) * (q - j) + 2.5 * Math.max(0, Math.abs(g - prev[q]) - 0.8); if (v < bv) { bv = v; best = q; } }
    cost[i * BINS + j] = c + bv; from[i * BINS + j] = best; y[j] = g; if (j === BINS - 1) prev.set(y);
  }
  let j = 0; for (let q = 1; q < BINS; q++) if (cost[(n - 1) * BINS + q] < cost[(n - 1) * BINS + j]) j = q;
  for (let i = n - 1; i >= 0; i--) { out[i] = at(i, j); j = from[i * BINS + j]; }
  return (s) => { const k = clamp((s - s0) / STEP, 0, n - 1.001), i = Math.floor(k); return lerp(out[i], out[i + 1], k - i); };
}

// Places for n animals of length len on a stage: near its edge at the path, side by side, whole body on the clear ground. Offsets: ds along the path, du outwards.
export function seats(st, n, len) {
  const out = [], tall = len > 15, room = Math.max(0, st.r - 1 - len * 0.2);
  for (let i = 0; i < n; i++) {
    const k = i - (n - 1) / 2, ds = clamp(k * Math.min(len * 0.85, n > 1 ? 2 * room / (n - 1) : 0), -room, room);
    const lim = Math.sqrt(Math.max(0, st.r * st.r - ds * ds)), front = -(lim - len * (tall ? 0.24 : 0.5) - (st.table ? 1.2 : 0));
    out.push({ ds, du: Math.min(lim - len * 0.3, front + (i % 2) * Math.min(len * 0.55, 5)) });
  }
  return out;
}
