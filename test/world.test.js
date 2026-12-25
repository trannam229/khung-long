// Corridor guarantees for every biome: ground, walls, towers and arches stay out of |u| < half, minY < y < maxY.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES } from '../src/biomes.js';
import { readFileSync } from 'node:fs';
import { makeLayout, towerRadius, wallFace } from '../src/world/layout.js';
import { scatterLeg } from '../src/world/scatter.js';

const kinds = JSON.parse(readFileSync(new URL('../public/models/flora/flora.json', import.meta.url))).kinds;

for (const id of Object.keys(BIOMES)) for (const seed of [1, 2, 7, 42]) test(`${id} #${seed}`, () => {
  const L = makeLayout(id, seed), sec = BIOMES[id].sections, c = {};
  let prev = L.cx(0), slope = 0;
  for (let s = 0; s <= L.length; s += 1.5) {
    const x = L.cx(s); if (s) slope = Math.max(slope, Math.abs(x - prev) / 1.5); prev = x;
    L.corridor(s, c); assert.ok(c.maxY - c.minY > 7 && c.half >= 4.5);
    const run = sec.find((q) => s <= q.to).mode === 'run';
    let last = null;
    for (let u = -c.half; u <= c.half; u += c.half / 8) {
      const g = L.groundY(x + u, -s);
      assert.ok(g <= c.minY + 1e-6, `ground ${g.toFixed(2)} > minY ${c.minY.toFixed(2)} at s=${s} u=${u.toFixed(1)}`);
      if (run) { assert.ok(g > c.minY - 1.6, `run ground too low ${g} vs ${c.minY} at s=${s}`); if (last !== null) assert.ok(Math.abs(g - last) / (c.half / 8) < 0.5, `rough path at s=${s}`); last = g; }
      if (L.waterY !== null && !run) assert.ok(L.waterY < c.minY);
    }
    for (const w of L.walls) if (s >= w.s0 && s <= w.s1) for (let y = c.minY; y <= c.maxY; y += 2) assert.ok(wallFace(w, s, y) > c.half + 1, `wall in corridor s=${s} y=${y}`);
  }
  assert.ok(slope <= 0.45, `slope ${slope}`);
  for (const t of L.towers) for (let h = 0; h <= 1; h += 0.05) for (let a = 0; a < 6.28; a += 0.2) {
    const r = towerRadius(t, a, h), s = t.s - Math.sin(a) * r, x = t.x + Math.cos(a) * r, y = t.y0 + h * (t.y1 - t.y0);
    if (s < 0 || s > L.length) continue; L.corridor(s, c);
    assert.ok(Math.abs(x - L.cx(s)) > c.half || y < c.minY || y > c.maxY, `${t.kind} in corridor at s=${s}`);
  }
  for (const a of L.arches) { L.corridor(a.s, c); assert.ok(a.top - a.th * 1.3 > c.maxY && a.span - a.th * 1.3 > c.half); }
});

// Plants and loose rocks, measured from the real model sizes. A tree may roof the path: then only its trunk counts and half its height must clear the ceiling.
for (const id of Object.keys(BIOMES)) test(`${id} plants`, () => {
  const L = makeLayout(id, 1), c = {}, it = scatterLeg(L, kinds); let r = it.next(), n = 0; while (!r.done) r = it.next();
  for (const [kind, a] of r.value) for (let i = 0; i < a.length; i += 5) {
    const [x, y, z, , k] = a.subarray(i, i + 5), K = kinds[kind], H = K.height * k; n++;
    for (let q = 0; q < 12; q++) {
      const s0 = -z, roof = K.class === 'tree' && y + H * 0.5 > L.corridor(Math.min(Math.max(s0, 0), L.length), c).maxY - 4, R = (roof ? K.trunk : K.radius) * k * 0.98;
      const s = s0 + Math.sin(q * 0.5236) * R, px = x + Math.cos(q * 0.5236) * R; if (s < 0 || s > L.length) continue;
      L.corridor(s, c); if (y + H < c.minY || y > c.maxY) continue;
      assert.ok(Math.abs(px - L.cx(s)) > c.half && (px > L.cx(s)) === (x > L.cx(s0)), `${kind} ${k.toFixed(2)} in corridor at s=${s.toFixed(0)} u=${(px - L.cx(s)).toFixed(1)} half=${c.half} y=${y.toFixed(1)}`);
    }
  }
  assert.ok(n > 500, `only ${n} plants`);
});

// Stages: clearings where the game puts animals. Flat, dry enough, and nothing between them and the rider during the last 110 m.
for (const id of Object.keys(BIOMES)) for (const seed of [1, 2, 3, 7, 42, 1234]) test(`${id} #${seed} stages`, () => {
  const L = makeLayout(id, seed), S = L.stages, R = { S: 5, M: 8, L: 14 }, c = {}, drop = L.drop || -1e9, run = (s) => s < drop;
  assert.deepEqual(S, makeLayout(id, seed).stages, 'deterministic');
  assert.ok(S[0].s >= 60 && S[0].s <= 90, `first at ${S[0].s}`);
  assert.ok(S.length >= (L.length - 200) / 100, `${S.length} stages`);
  S.forEach((t, i) => {
    if (i) { const d = t.s - S[i - 1].s; assert.ok(d >= 70 && d < (drop > S[i - 1].s && drop < t.s ? 190 : 91), `gap ${d}`); assert.equal(t.side, -S[i - 1].side); }
    assert.equal(t.r, R[t.size]); assert.equal(Math.sign(t.u), t.side); assert.ok(t.s < L.length - 130);
    for (const [k, v] of [['x', L.cx(t.s) + t.u], ['z', -t.s]]) assert.ok(Math.abs(t[k] - v) < 1e-6);
    L.corridor(t.s, c); const edge = Math.abs(t.u) - t.r - c.half; assert.ok(edge >= 0 && edge < (t.table ? 9 : 5), `edge ${edge}`);
    if (L.waterY !== null) assert.ok(t.y >= L.waterY - 1.2);
    for (let a = 0; a < 6.28; a += 0.4) for (const q of [0, 0.35, 0.7, 0.98]) {
      const x = t.x + Math.cos(a) * q * t.r, z = t.z + Math.sin(a) * q * t.r, g = L.groundY(x, z), e = 0.5, sl = Math.hypot(L.groundY(x + e, z) - L.groundY(x - e, z), L.groundY(x, z + e) - L.groundY(x, z - e)) / (2 * e);
      assert.ok(Math.abs(g - t.y) < 0.4, `ground ${g} vs ${t.y} at s=${t.s}`); assert.ok(sl < Math.tan(12 * Math.PI / 180), `slope ${sl.toFixed(2)} at s=${t.s.toFixed(0)}`);
      assert.ok(Math.abs(x - L.cx(-z)) > L.corridor(-z, c).half, 'inside the corridor');
    }
    if (t.table) { const m = L.towers.find((w) => w.flat === t.y && w.s === t.s); for (let a = 0; a < 6.28; a += 0.1) { const rr = towerRadius(m, a, 1); assert.ok(Math.hypot(m.x + Math.cos(a) * rr - t.x, m.z + Math.sin(a) * rr - t.z) >= t.r - 0.6, 'rock under the stage'); } }
    // Sight lines: from the rider to a point 1 m above the stage, at its centre and both edges.
    for (let q = Math.max(0, t.s - 110, run(t.s) ? 0 : drop + 28); q <= t.s; q += 10) for (const w of [-0.9, 0, 0.9]) {
      const ex = L.cx(q), l = Math.hypot(t.x - ex, t.s - q), tx = t.x + (t.s - q) / l * w * t.r, ts = t.s - (t.x - ex) / l * w * t.r, cc = L.corridor(q, {}), ey = run(q) ? cc.minY + 3 : cc.minY + (cc.maxY - cc.minY) * 0.45;
      for (let f = 0.04; f < 1; f += 0.04) {
        const x = ex + (tx - ex) * f, s = q + (ts - q) * f, y = ey + (t.y + 1 - ey) * f;
        if (!t.table || f < 0.75) assert.ok(L.terrainY(x, -s) < y, `terrain hides stage s=${t.s.toFixed(0)} from ${q.toFixed(0)}`);
        for (const o of L.towers) if (o.flat !== t.y && !(o.flat && o.flat < y)) assert.ok(Math.hypot(o.x - x, o.z + s) > o.r, `${o.kind} hides stage s=${t.s.toFixed(0)}`);
        for (const o of L.walls) if (s >= o.s0 && s <= o.s1 && Math.sign(x - L.cx(s)) === o.side && y < o.top(s)) assert.ok(Math.abs(x - L.cx(s)) < wallFace(o, s, y), 'wall hides stage');
      }
    }
  });
});
for (const id of Object.keys(BIOMES)) for (const seed of [2, 7]) test(`${id} #${seed} stage plants`, () => {
  const L = makeLayout(id, seed), it = scatterLeg(L, kinds); let r = it.next(), back = new Map(L.stages.map((t) => [t, 0])); while (!r.done) r = it.next();
  for (const [kind, a] of r.value) for (let i = 0; i < a.length; i += 5) {
    const [x, y, z, , k] = a.subarray(i, i + 5), K = kinds[kind], H = K.height * k, s = -z, u = x - L.cx(s);
    for (const t of L.stages) {
      const d = Math.hypot(x - t.x, z - t.z); if (d < t.r + 16 && Math.abs(x - L.cx(t.s)) > Math.abs(t.u) && H > 1.2) back.set(t, back.get(t) + 1);
      if (d < t.r) assert.ok(y + H < t.y + 1.05, `${kind} ${H.toFixed(1)} m on stage s=${t.s.toFixed(0)}`);
    }
    // Trunk or stem of anything taller than 0.6 m stands outside the free view, unless its top stays below the sight line.
    if (H > 0.6 && Math.abs(u) < L.open(s, u) && y + H > L.openY(s, u) + 0.65) assert.fail(`${kind} H=${H.toFixed(1)} in the view at s=${s.toFixed(0)} u=${u.toFixed(1)}`);
  }
  for (const [t, n] of back) assert.ok(t.water || n >= (id === 'volcano' ? 3 : 6), `only ${n} plants behind stage s=${t.s.toFixed(0)} ${t.size}`);
});
