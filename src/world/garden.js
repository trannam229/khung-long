// The mount garden: a round valley with a lake in the middle. Land pads stand in a half ring on the near shore and are seen from outside, over the animal to the water; sea pads lie in the lake and are seen from its centre; perches flank the waterfall.
// Pure geometry like layout.js, which owns the rest: no three imports. x = lateral, Y = s - MID_S, a = angle around the lake (0 = the side of the overview, +90 = farther along s, 180 = the waterfall).
import { n2, fbm, ridge, clamp, mix, sm } from './noise.js';

export const LENGTH = 320; const MID_S = 160, RING = 76, LAKE = 51, DEG = Math.PI / 180;
const polar = (a, R) => [-Math.cos(a * DEG) * R, Math.sin(a * DEG) * R], wallOff = (Y) => 78 + 0.0016 * Y * Y, wallTop = (Y, k) => 3 + (29 + 3 * n2(Y / 30, k)) * (1 - sm(30, 68, Math.abs(Y))) + 1.2 * n2(Y / 11, k + 4);

// The camera of a pad for an animal of height h and length len: it fills half of the picture height (a long one: about half of the width) and stands right of the middle, because the camera aims h / 2 to its left.
// (ox, oz) = direction from the pad to the camera, dist = farthest place of the camera, on the way along all pads.
export function frame(p, h = p.h, len = 0, d = Math.min(p.dist, Math.max(2.2 * h, 0.79 * len, 0.55 * len + 2.5))) {
  const H = Math.max(h, 0.36 * len), side = 0.48 * H, lx = -p.oz, lz = p.ox; // (lx, lz) = left in the picture
  return { x: p.x + p.ox * d, y: p.y + (p.kind === 'sea' ? 1.2 + 0.09 * d : p.kind === 'air' ? 0.5 : 0.42 * h + 0.5), z: p.z + p.oz * d, tx: p.x + lx * side, ty: p.y + (p.kind === 'sea' ? 0.3 : 0.5) * h, tz: p.z + lz * side, fov: 2 * Math.atan(H / d) / DEG };
}
// h, len = the animal a pad is made for. yaw = rotation.y of a model that looks along +z, as those of dino/index.js do: it looks past the camera to the left.
function pad(kind, x, Y, y, r, h, len, dist, ox, oY) {
  const p = { kind, x, y, z: -(Y + MID_S), r, h, dist, ox, oz: -oY }; p.yaw = Math.atan2(0.55 * p.ox - 0.83 * p.oz, 0.55 * p.oz + 0.83 * p.ox); p.cam = frame(p, h, len, dist); return p;
}
const LAND = [[9, 4.6], [7, 3.4], [7, 3.4], [6, 2.4], [6, 2.4], [7, 3.4], [8, 4], [10, 5.2], [13, 12.5]]; // [r, h]
export function makePads() {
  const out = [], arc = LAND.map(([r, h]) => { const d = Math.min(24, Math.max(2.2 * h, r + 2.5)); return { r, h, d, R: RING - d }; }); let a = -92;
  arc.forEach((p, i) => { if (i) { const q = arc[i - 1]; a += (p.r + q.r + 7) / ((p.R + q.R) / 2) / DEG; } const [x, Y] = polar(a, p.R), [ox, oY] = polar(a, 1); out.push(pad('land', x, Y, 1.4, p.r, p.h, 0, p.d, ox, oY)); });
  for (const [x, Y, y] of [[36, 62, 13], [60, 47, 17], [60, -47, 17], [36, -62, 13]]) out.push(pad('air', x, Y, y, 4, 3, 0, 11, 0, -Math.sign(Y)));
  for (const b of [-93, -25, 41, 120, 197]) { const [x, Y] = polar(b, 30), [ox, oY] = polar(b, -1); out.push(pad('sea', x, Y, 0, 8, 2.4, 13, 17, ox, oY)); }
  return out;
}
const PADS = makePads(), SHORE = PADS.filter((p) => p.kind === 'land').map((p) => [p.x, -p.z - MID_S, p.r + 4]);
export const OVERVIEW = { x: -118, y: 31, z: -MID_S, tx: 4, ty: 1, tz: -MID_S, fov: 50 };

export const GARDEN = {
  bend: 0, waterY: 0, cor: () => ({ half: 1, minY: 1e5, maxY: 1e5 }), // nobody rides here
  wallOff: (s) => wallOff(s - MID_S), wallTop: (s, side, k) => wallTop(s - MID_S, k),
  ground(s, u, r, x, z, k) {
    const Y = s - MID_S, R = Math.hypot(x, Y); let sd = LAKE - R; if (x > 20) sd = Math.max(sd, Math.min(17 - Math.abs(Y), wallOff(Y) + 6 - x)); // the lake reaches the foot of the fall
    if (R < 100) for (const [px, pY, pr] of SHORE) sd = Math.min(sd, Math.hypot(x - px, Y - pY) - pr);
    sd += 2 * n2(x / 13, z / 13) + 0.7 * n2(x / 4, z / 4);
    const meadow = 1.5 + 0.5 * n2(x / 26, z / 26) + 0.08 * n2(x / 3, z / 3) + sm(82, 150, R) * (4 + 4 * fbm(x / 45, z / 45)), bed = -6.6 + 0.5 * n2(x / 9, z / 9);
    let h = mix(meadow, bed, sm(-6, 11, sd)) + sm(140, 460, R) * (24 + 90 * ridge(x / 330 + k, z / 330)) + sm(420, 1800, R) * 420 * ridge(x / 1300, z / 1300 + k, 5);
    const d = x - wallOff(Y); if (d > 0) h = Math.max(h, mix(h, wallTop(Y, k) + 1.5 * n2(x / 14, z / 14), sm(24, 30, d)));
    return h;
  },
  splat(s, u, r, x, z, y, o) { const R = Math.hypot(x, s - MID_S); o[0] = sm(-0.1, 0.5, fbm(x / 15, z / 15, 3)); o[1] = R < 100 ? 1 - sm(0.25, 1.0, y + 0.3 * n2(x / 3, z / 3)) : 0; o[2] = sm(150, 230, R + 20 * n2(x / 30, z / 30)); },
  walls: [{ side: 1, s0: MID_S - 72, s1: MID_S + 72, caves: 0 }],
};

// Fills the layout: pads, perches, the fall, groves between the pads, and what must stay free.
export function plantGarden(L, R) {
  const land = PADS.filter((p) => p.kind === 'land').map((p) => ({ ...p, s: -p.z, blend: 5 })), air = PADS.filter((p) => p.kind === 'air').map((p) => ({ ...p, s: -p.z }));
  L.pads = makePads(); L.overview = { ...OVERVIEW }; L.around = () => land; L.tables = () => air;
  for (const p of air) L.towers.push({ x: p.x, s: p.s, z: p.z, r: 5.6, h: 1, flat: p.y, kind: 'table', seed: R() * 100, beach: -4, green: 0.12 });
  for (const [a, D, r, h] of [[133, 78, 6, 11], [-139, 80, 7, 12], [112, 96, 8, 10], [-112, 97, 9, 12]]) { const [x, Y] = polar(a, D); L.towers.push({ x, s: Y + MID_S, z: -(Y + MID_S), r, h, kind: 'karst', seed: R() * 100, beach: -4, green: 0.15 }); }
  L.groves = land.slice(1).map((p, i) => { const q = land[i], w = q.r / (p.r + q.r); return { x: mix(q.x, p.x, w), s: mix(q.s, p.s, w), big: 0 }; });
  for (const [a, D] of [[-52, 108], [52, 108], [-84, 106], [86, 108], [-122, 116], [120, 116]]) { const [x, Y] = polar(a, D); L.groves.push({ x, s: Y + MID_S, big: 1 }); }
  // May a plant with radius w and height h stand at (x, s)? big = an old tree set by hand.
  L.free = (x, s, w, h, big) => {
    if (h < 0.3) return true;
    for (const p of land) if (Math.hypot(x - p.x, s - p.s) < p.r * 0.55) return false; // short grass under the animals
    if (h < 0.55) return true;
    const Y = s - MID_S, D = Math.hypot(x, Y);
    for (const p of land) { if (Math.hypot(x - p.x, s - p.s) < p.r - 0.4 + Math.min(w, 3)) return false; if (Math.hypot(x - p.cam.x, s + p.cam.z) < 3 + w) return false; }
    for (const p of air) if (Math.hypot(x - p.x, s - p.s) < 7 + w || Math.hypot(x - p.cam.x, s + p.cam.z) < 9 + w) return false;
    if (h > 1.2 && Math.abs(D - RING) < 3 + w && x < 25) return false; // way of the camera
    if (h > 3 && D < 90 + w * 0.5 && !big) return x > wallOff(Y) && Math.abs(Y) < 60; // the meadow is open
    if (h > 3 && x < -40 && Math.abs(Y) < 10 + w + Math.max(0, x + 118) * 0.86) return false; // view of the overview camera
    return true;
  };
}
