// Turns a layout into chunk meshes. Everything is a generator so index.js can spread the work over frames.
import * as THREE from 'three';
import { towerRadius, wallFace, plantMask, CHUNK, S0, FAR_U, chunkEnd, cols, MID, FAR } from './layout.js';
import { clamp, mix, sm, n3, fbm } from './noise.js';

class Geo { // growable indexed geometry: position, normal, aMat (4 x unorm8)
  constructor() { this.p = []; this.m = []; this.i = []; this.n = 0; }
  build(normals) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(this.p);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    const m = new Uint8Array(this.m.length); for (let i = 0; i < m.length; i++) m[i] = clamp(this.m[i]) * 255;
    g.setAttribute('aMat', new THREE.BufferAttribute(m, 4, true));
    if (normals) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3)); else g.computeVertexNormals();
    g.computeBoundingSphere(); return g;
  }
  vert(x, y, z, a, b, c, d) { this.p.push(x, y, z); this.m.push(a, b, c, d); return this.n++; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}

// Lateral columns: dense near the path, geometric growth outwards.
const NEAR = cols(0, 60, 0.75, 1.035, 3.5), NEARC = cols(0, 60, 2.2, 1.12, 9);
const both = (a) => [...a.slice(1).reverse().map((v) => -v), ...a];

function* terrainBand(L, G, N, us, s0, s1, ds, skirt, lo, hi) {
  const { terrainY: groundY, cx, splat } = L, nu = us.length, nv = Math.round((s1 - s0) / ds), o = [0, 0, 0], base = G.n, e = 0.6;
  for (let j = 0; j <= nv; j++) {
    const s = s0 + j * ds;
    for (let i = 0; i < nu; i++) {
      const u = us[i]; let x = cx(s) + u, y;
      const coarse = i === 0 ? lo : i === nu - 1 ? hi : 0; // shared border with a coarser band: interpolate its vertices
      if (coarse) { const a = Math.floor((s - s0) / coarse) * coarse + s0, b = Math.min(a + coarse, s1), t = b > a ? (s - a) / (b - a) : 0; const xa = cx(a) + u, xb = cx(b) + u; x = mix(xa, xb, t); y = mix(groundY(xa, -a), groundY(xb, -b), t); }
      else y = groundY(x, -s);
      const w = Math.max(e, ds * 0.5, Math.abs(us[Math.min(i + 1, nu - 1)] - us[Math.max(i - 1, 0)]) * 0.25);
      const gx = (groundY(x + w, -s) - groundY(x - w, -s)) / (2 * w), gz = (groundY(x, -s + w) - groundY(x, -s - w)) / (2 * w), l = 1 / Math.hypot(gx, 1, gz);
      splat(x, -s, y, o); N.push(-gx * l, l, -gz * l);
      // Cheap concavity AO from a wide laplacian.
      const R = 5 + Math.abs(u) * 0.05, lap = (groundY(x + R, -s) + groundY(x - R, -s) + groundY(x, -s + R) + groundY(x, -s - R)) * 0.25 - y;
      G.vert(x, y, -s, o[0], o[1], o[2], clamp(1 - lap / R * 0.9, 0.35, 1));
      if (j && i) { const a = base + j * nu + i; G.quad(a - 1 - nu, a - nu, a, a - 1); }
    }
    yield;
  }
  if (skirt) for (const j of [0, nv]) { // hides hairline gaps between chunk LODs
    const b = G.n;
    for (let i = 0; i < nu; i++) { const a = (base + j * nu + i) * 3; G.p.push(G.p[a], G.p[a + 1] - 2.5, G.p[a + 2]); G.m.push(...G.m.slice((a / 3) * 4, (a / 3) * 4 + 4)); G.n++; N.push(N[a], N[a + 1], N[a + 2]); if (i) { const t = base + j * nu + i; j ? G.quad(t - 1, t, b + i, b + i - 1) : G.quad(b + i - 1, b + i, t, t - 1); } }
  }
}

export function* farTerrain(L) {
  const G = new Geo(), us = [...both(FAR).filter((u) => Math.abs(u) >= FAR_U), ...both(MID)].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  for (const u of [-40, -20, 0, 20, 40]) us.push(u); us.sort((a, b) => a - b);
  const s0 = -900, s1 = L.length + 2600, ds = 20, nv = (s1 - s0) / ds, nu = us.length, o = [0, 0, 0], end = chunkEnd(L);
  for (let j = 0; j <= nv; j++) {
    const s = s0 + j * ds;
    for (let i = 0; i < nu; i++) {
      const x = L.cx(s) + us[i], inside = Math.abs(us[i]) < FAR_U - 1 && s > S0 - 1 && s < end + 1, y = L.terrainY(x, -s) - (inside ? 6 : 0);
      L.splat(x, -s, y, o); G.vert(x, y, -s, o[0], o[1], o[2], 1);
      if (j && i && !(Math.abs(us[i]) <= FAR_U && Math.abs(us[i - 1]) <= FAR_U && s <= end && s - ds >= S0)) { const a = j * nu + i; G.quad(a - 1 - nu, a - nu, a, a - 1); }
    }
    yield;
  }
  return G.build();
}

// Closed parametric rock from a radius function; res in metres.
function* tower(G, t, res) {
  const H = t.y1 - t.y0, nu = clamp(Math.round(t.r * 6.9 / res), 9, 150), nv = clamp(Math.round((H + t.r * (t.flat ? 1 : 0.7)) / res), t.flat ? 12 : 5, 130), R = new Float32Array((nu + 1) * (nv + 1)), base = G.n;
  const cap = t.flat ? Math.max(4, Math.round(t.r / res)) : 0, rows = nv - cap; // flat tops: the last rows run inwards
  const hs = (j) => { if (cap) return Math.min(1, j / rows); const q = j / nv; return q < 0.8 ? q : 0.8 + 0.2 * (1 - Math.pow(1 - (q - 0.8) / 0.2, 1.7)); }; // more rows on the dome
  for (let j = 0; j <= nv; j++) { for (let i = 0; i <= nu; i++) R[j * (nu + 1) + i] = i === nu ? R[j * (nu + 1)] : towerRadius(t, i / nu * Math.PI * 2, hs(j)) * (j > rows && cap ? 1 - (j - rows) / cap : 1); if (!(j % 4)) yield; }
  const k = Math.max(1, Math.round(2.2 / res));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const h = hs(j), a = i / nu * Math.PI * 2, r = R[j * (nu + 1) + i], at = (jj, ii) => R[clamp(jj, 0, nv) * (nu + 1) + ((ii % nu) + nu) % nu];
    const cav = (r - (at(j, i - k) + at(j, i + k) + at(j - k, i) + at(j + k, i)) * 0.25) / (0.12 * t.r + 0.5), top = cap && j >= rows, yy = t.y0 + h * H - (top ? 0.5 * Math.pow(1 - (j - rows) / cap, 6) : 0);
    G.vert(t.x + Math.cos(a) * r, yy, t.z + Math.sin(a) * r, top ? 1 : sm(0.6, 1, h), 0, 0, top ? 0.95 : clamp(0.78 + cav * 0.9, 0.2, 1) * (0.55 + 0.45 * sm(0, Math.min(6, t.h * 0.6), yy - t.y)));
    if (j && i) { const q = base + j * (nu + 1) + i; G.quad(q - 1, q, q - nu - 1, q - nu - 2); }
  }
  weldSeam(G, base, nu, nv);
}
function weldSeam(G, base, nu, nv) { (G.seams ??= []).push([base, nu, nv]); }

function* wall(G, L, w, s0, s1, res) {
  const y0 = (s) => Math.min(L.terrainY(L.cx(s) + w.side * (w.off(s) - 2), -s), L.waterY ?? 1e9) - 3, nu = Math.round((s1 - s0) / res), base = G.n, rec = { cave: 0 };
  let lo = 1e9, hi = -1e9; for (let s = s0; s <= s1; s += 8) { lo = Math.min(lo, y0(s)); hi = Math.max(hi, w.top(s)); }
  const nv = Math.round((hi - lo) / res), back = [1.2, 3.2, w.back], D = new Float32Array((nu + 1) * (nv + 1)), C = new Float32Array(D.length);
  for (let j = 0; j <= nu; j++) { const s = s0 + j * (s1 - s0) / nu, a = lo, b = w.top(s); for (let i = 0; i <= nv; i++) { const y = a + (b - a) * i / nv; D[j * (nv + 1) + i] = wallFace(w, s, y, rec); C[j * (nv + 1) + i] = rec.cave; } yield; }
  const k = Math.max(1, Math.round(2.4 / res)), row = nv + 1 + back.length;
  for (let j = 0; j <= nu; j++) {
    const s = s0 + j * (s1 - s0) / nu, a = lo, b = w.top(s), c = L.cx(s), gy = L.terrainY(c + w.side * (w.off(s) - 2), -s);
    for (let i = 0; i < row; i++) {
      const ii = Math.min(i, nv), q = j * (nv + 1) + ii, y = a + (b - a) * ii / nv, at = (jj, kk) => D[clamp(jj, 0, nu) * (nv + 1) + clamp(kk, 0, nv)];
      let d = D[q], yy = y, top = 0;
      if (i > nv) { const bk = back[i - nv - 1]; d += bk; yy = i === row - 1 ? L.terrainY(c + w.side * d, -s) - 0.6 : b + 0.5 * bk * 0.4 + 0.4 * n3(s / 3, i, 1); top = 1; }
      const cav = ((at(j - k, ii) + at(j + k, ii) + at(j, ii - k) + at(j, ii + k)) * 0.25 - d) / 1.6;
      const up = (at(j, ii + k) - at(j, ii - k)) / (2 * k * (b - a) / nv) * 0.34 - 0.12;
      G.vert(c + w.side * d, yy, -s, Math.max(top, sm(b - 5, b, y), plantMask(c + w.side * d, yy, -s, up) * (1 - C[q]) * sm(3, 9, y - gy)), 0, 0, i > nv ? 1 : clamp(0.8 + cav * 0.55, 0.18, 1) * (1 - 0.93 * C[q]) * (0.5 + 0.5 * sm(-1, 9, y - gy)));
      if (j && i) { const v = base + j * row + i; w.side < 0 ? G.quad(v - row - 1, v - 1, v, v - row) : G.quad(v - row - 1, v - row, v, v - 1); }
    }
    if (!(j % 6)) yield;
  }
}

function* arch(G, a, res) { // displaced tube along a flattened arc, thicker at the feet
  const arc = [0], pt = (t) => [(a.span + a.th * 0.6) * Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 0.72), (a.top - a.y0) * Math.pow(Math.sin(t), 0.62)]; // cumulative length, so rings are evenly spaced
  for (let i = 1, p = pt(0); i <= 600; i++) { const n = pt(Math.min(i / 600 * Math.PI, 3.14159265)); arc.push(arc[i - 1] + Math.hypot(n[0] - p[0], n[1] - p[1])); p = n; }
  const H = a.top - a.y0, len = Math.PI * 0.5 * (a.span + H), nu = Math.round(len / res), nv = Math.round(a.th * 6.4 / res), base = G.n;
  for (let j = 0, m = 0; j <= nu; j++) {
    const want = arc[600] * j / nu; while (m < 599 && arc[m + 1] < want) m++;
    const t = Math.min(3.14159, (m + (want - arc[m]) / (arc[m + 1] - arc[m] || 1)) / 600 * Math.PI), c = Math.cos(t), s = Math.sin(t), px = a.x + (a.span + a.th * 0.6) * Math.sign(c) * Math.pow(Math.abs(c), 0.72), py = a.y0 + H * Math.pow(s, 0.62);
    const e = 0.02, c2 = Math.cos(t + e), s2 = Math.sin(t + e); let tx = (a.span + a.th * 0.6) * Math.sign(c2) * Math.pow(Math.abs(c2), 0.72) + a.x - px, ty = a.y0 + H * Math.pow(Math.max(0, s2), 0.62) - py; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const th = a.th * (1 + 0.7 * Math.pow(Math.abs(c), 3));
    for (let i = 0; i <= nv; i++) {
      const b = (i % nv) / nv * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b), nx = -ty * cb, ny = tx * cb, nz = sb * 1.25;
      const f = (k, q) => n3((px + nx * th) / k + a.seed, (py + ny * th) / q, (nz * th) / k + a.seed);
      const r = th * Math.min(1.22, 0.92 + 0.24 * f(11, 13) + Math.min(0.14, 1 / th) * f(3.5, 2.4) + 0.4 / th * f(1.4, 1.2)) * (1 + 0.8 * Math.max(0, ny) * s);
      G.vert(px + nx * r, py + ny * r, a.z + nz * r, sm(0.35, 0.8, ny), 0, 0, 0.72 + 0.28 * sm(-0.6, 0.4, ny));
      if (j && i) { const q = base + j * (nv + 1) + i; G.quad(q - 1, q - nv - 2, q - nv - 1, q); }
    }
    if (!(j % 4)) yield;
  }
  weldSeam(G, base, nv, nu);
}

const finish = (G) => { // average normals over the closing seam of tubes
  const g = G.build(), n = g.attributes.normal.array;
  for (const [b, nu, nv] of G.seams ?? []) for (let j = 0; j <= nv; j++) { const p = (b + j * (nu + 1)) * 3, q = p + nu * 3; for (let c = 0; c < 3; c++) { const v = n[p + c] + n[q + c]; n[p + c] = n[q + c] = v; } }
  return g;
};

// Yields while working, returns [{ s0, s1, terrain: [lod0, lod1], rocks: [lod0, lod1] | null }]
export function* buildChunks(L, quality) {
  const out = [], q = quality === 'low' ? 1.6 : quality === 'medium' ? 1.25 : 1, end = chunkEnd(L), c = {};
  for (let s0 = S0; s0 < end; s0 += CHUNK) {
    const s1 = s0 + CHUNK, terrain = [], rocks = [];
    for (const lod of [0, 1]) {
      const G = new Geo(), N = [];
      yield* terrainBand(L, G, N, both(lod ? NEARC : NEAR), s0, s1, lod ? 4 : quality === 'low' ? 1.6 : 1, true, 4, 4);
      for (const side of [-1, 1]) yield* terrainBand(L, G, N, side < 0 ? MID.map((v) => -v).reverse() : MID, s0, s1, 4, true, side < 0 ? 20 : 0, side < 0 ? 0 : 20);
      terrain.push(G.build(N)); yield;
      const K = new Geo();
      for (const w of L.walls) { const a = Math.max(s0, w.s0), b = Math.min(s1, w.s1); if (b > a) yield* wall(K, L, w, a, b, (lod ? 3.4 : 0.95) * q); }
      for (const t of L.towers) if ((t.s >= s0 || s0 === S0) && (t.s < s1 || s1 >= end)) { // the end chunks also own the towers beyond them
        const d = Math.max(0, Math.abs(t.x - L.cx(t.s)) - L.corridor(t.s, c).half - t.r) + Math.max(0, t.s - end);
        yield* tower(K, t, clamp((1.1 + d / 30) * (lod ? 2.6 : 1), 1, 9) * q);
      }
      for (const a of L.arches) if (a.s >= s0 && a.s < s1) yield* arch(K, a, (lod ? 2.6 : 0.9) * q);
      if (K.n) rocks.push(finish(K)); yield;
    }
    out.push({ s0, s1, terrain, rocks: rocks.length ? rocks : null });
  }
  return out;
}

const blur3 = (h, nx, nz) => { // hides the 8 m grid in shadow edges
  const { fromHalfFloat: f, toHalfFloat: t } = THREE.DataUtils, a = Float32Array.from(h, f);
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) for (let c = 0; c < 2; c++) { const p = (j * nx + i) * 2 + c, n = nx * 2; h[p] = t(a[p] * 0.25 + (a[p - 2] + a[p + 2] + a[p - n] + a[p + n]) * 0.125 + (a[p - n - 2] + a[p - n + 2] + a[p + n - 2] + a[p + n + 2]) * 0.0625); }
};
// Height below which a point is in the shadow of terrain, walls or towers, swept over a coarse grid. Sampled by shaders and volumetrics.
export function* farShadow(L, sun) {
  const cell = 8, x0 = -640, z0 = -(L.length + 500), nx = 160, nz = Math.ceil((L.length + 700) / cell), H = new Float32Array(nx * nz), out = new Uint16Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) H[j * nx + i] = L.terrainY(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell); yield; }
  for (const t of L.towers) { const R = Math.ceil(t.r / cell); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const i = Math.floor((t.x - x0) / cell) + a, j = Math.floor((t.z - z0) / cell) + b; if (i >= 0 && j >= 0 && i < nx && j < nz && Math.hypot(a, b) * cell < t.r) H[j * nx + i] = Math.max(H[j * nx + i], t.y1 - 4); } }
  for (const w of L.walls) for (let j = 0; j < nz; j++) { const s = -(z0 + (j + 0.5) * cell); if (s < w.s0 || s > w.s1) continue; const u = w.off(s) + 6, top = w.top(s), c = L.cx(s); for (let i = 0; i < nx; i++) { const d = w.side * (x0 + (i + 0.5) * cell - c); if (d > u && d < u + 30) H[j * nx + i] = Math.max(H[j * nx + i], top); } }
  const hl = Math.hypot(sun.x, sun.z) || 1e-3, dx = sun.x / hl, dz = sun.z / hl, tan = sun.y / hl;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      let h = -50, open = 0;
      for (let k = 1; k <= 70; k++) { const a = i + dx * k, b = j + dz * k; if (a < 0 || b < 0 || a >= nx - 1 || b >= nz - 1) break; const ia = a | 0, ib = b | 0, fa = a - ia, fb = b - ib, p = ib * nx + ia; h = Math.max(h, mix(mix(H[p], H[p + 1], fa), mix(H[p + nx], H[p + nx + 1], fa), fb) - k * cell * tan); }
      for (let q = 0; q < 8; q++) { const ca = Math.cos(q * 0.785), sa = Math.sin(q * 0.785); let m = 0; for (const k of [2, 5, 10]) { const a = clamp(Math.round(i + ca * k), 0, nx - 1), b = clamp(Math.round(j + sa * k), 0, nz - 1); m = Math.max(m, (H[b * nx + a] - H[j * nx + i]) / (k * cell)); } open += 1 / (1 + m * m); }
      const p = (j * nx + i) * 2; out[p] = THREE.DataUtils.toHalfFloat(h); out[p + 1] = THREE.DataUtils.toHalfFloat(open / 8);
    }
    yield;
  }
  blur3(out, nx, nz);
  const tex = new THREE.DataTexture(out, nx, nz, THREE.RGFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, box: new THREE.Vector4(x0, z0, nx * cell, nz * cell) };
}

// Strip that follows a lateral offset function: lava channels, waterfalls use their own.
export function* ribbon(L, uAt, width, yAt, s0, s1, ds = 1.5) {
  const n = Math.round((s1 - s0) / ds), W = 6, p = [], uv = [], ix = [];
  for (let j = 0; j <= n; j++) { const s = s0 + j * ds; for (let i = 0; i <= W; i++) { const x = L.cx(s) + uAt(s) + (i / W - 0.5) * width; p.push(x, yAt(x, s), -s); uv.push(i / W, s); if (i && j) { const a = j * (W + 1) + i; ix.push(a - W - 2, a - W - 1, a, a - W - 2, a, a - 1); } } if (!(j % 50)) yield; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
