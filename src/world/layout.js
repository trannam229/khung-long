// Pure geometry description of a leg: centre line, ground height, corridor, rock features. No three imports: tested in node.
import { BIOMES } from '../biomes.js';
import { rng, n2, n3, fbm, ridge, clamp, mix, sm } from './noise.js';
import { GARDEN, LENGTH, plantGarden } from './garden.js';

const smin = (a, b, k) => { const h = clamp(0.5 + (b - a) / (2 * k)); return mix(b, a, h) - k * h * (1 - h); };

// Grid of the terrain meshes, shared with geometry.js: chunks along s, lateral columns of the middle and far bands.
export const CHUNK = 80, S0 = -80, FAR_U = 230;
export const chunkEnd = (L) => S0 + Math.ceil((L.length + 300 - S0) / CHUNK) * CHUNK;
export const cols = (from, to, step, grow, max = 1e9) => { const a = [from]; let x = from, d = step; while (x < to - 1e-3) { x += d; d = Math.min(d * grow, max); a.push(x > to - d * 0.5 ? to : x); if (a.at(-1) === to) break; } return a; };
export const MID = cols(60, FAR_U, 4.5, 1.1, 16), FAR = cols(FAR_U, 3400, 18, 1.16, 260);
const WIDE = [...MID, ...FAR.slice(1)];

// Per biome: base(s) gives { y: path/water reference height, half, minY, maxY } and height(s,u,r,x,z,c) the raw ground.
// The raw ground is carved afterwards so the corridor holds by construction.
const DEF = {
  jungle_river: {
    bend: 1, waterY: 0,
    cor: (s, L) => ({ half: 8, minY: 1.4, maxY: 15 }),
    ground(s, u, r, x, z, k) {
      const w = 13.5 + 3.5 * n2(s / 70 + k, 3.3) + (u > 0 ? 2 : -2) * n2(s / 38, k + 9);
      const bank = sm(w - 7, w + 1, r) * 2.4 + sm(w, w + 9, r) * 2.2;
      const bed = -2.4 + 0.5 * n2(x / 6, z / 6);
      const floor = sm(w + 4, w + 40, r) * (3 + 3 * fbm(x / 40, z / 40)) + 0.5 * n2(x / 7, z / 7) * sm(w, w + 6, r);
      const hills = sm(50, 330, r) * (35 + 130 * ridge(x / 420 + k, z / 420, 5)) + sm(300, 1500, r) * 240 * ridge(x / 1500, z / 1500 + k, 4);
      return bed + bank + floor + hills;
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(-0.2, 0.35, fbm(x / 17, z / 17, 3)); o[1] = 1 - sm(0.3, 2.2, y + 0.5 * n2(x / 5, z / 5)); o[2] = sm(34, 90, r + 14 * n2(x / 13, z / 13)); },
  },
  banyan: {
    bend: 0.8, waterY: 0, drop: 1840,
    path: (s, k) => 25 + 1.6 * n2(s / 90, k) + 0.5 * n2(s / 34, k + 5),
    cor: (s, L, p) => (s <= 1840 ? { half: 4.6, minY: p + 0.4, maxY: p + 9 } : { half: 9, minY: mix(p + 1.5, 3.2, sm(1863, 1950, s)), maxY: mix(p + 13, 26, sm(1860, 1920, s)) }),
    ground(s, u, r, x, z, k, p) {
      const e = 1844 + 7 * n2(x / 18, k) + sm(8, 40, r) * 14 * n2(x / 45, k + 4);
      const forest = p + 0.13 * n2(x / 2.2, z / 2.2) + sm(4.5, 9, r) * (0.7 + 1.0 * fbm(x / 9, z / 9)) + sm(10, 40, r) * (2.5 + 5 * fbm(x / 45, z / 45)) + sm(60, 300, r) * (20 + 80 * ridge(x / 380, z / 380 + k)) + sm(300, 1500, r) * 220 * ridge(x / 1500 + k, z / 1500);
      if (s < e - 2) return forest;
      const w = 12 + 3 * n2(s / 50, k);
      const valley = -2 + sm(w - 5, w + 5, r) * 4 + sm(w + 5, w + 60, r) * (12 + 14 * fbm(x / 60, z / 60)) + sm(60, 300, r) * (25 + 90 * ridge(x / 380, z / 380 + k)) + sm(300, 1500, r) * 220 * ridge(x / 1500 + k, z / 1500);
      return mix(forest, valley, sm(e, e + 13, s));
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(-0.2, 0.3, fbm(x / 6, z / 6, 3) + sm(3, 14, r) * 0.3); o[1] = s > 1850 ? 1 - sm(0.3, 2, y) : (1 - sm(0.9, 2.6, r + 1.3 * n2(x / 3, z / 3) + 0.6 * n2(x / 0.9, z / 0.9))) * 0.9; o[2] = sm(90, 150, r); },
  },
  karst_lagoon: {
    bend: 1, waterY: 0,
    cor: () => ({ half: 17, minY: 2.2, maxY: 42 }),
    ground(s, u, r, x, z, k, p, L) {
      let h = -7.5 + 6.5 * fbm(x / 130 + k, z / 130, 3) + 0.35 * n2(x / 9, z / 9);
      h = smin(h, -1.1, 1.5);
      h += sm(1500, 2600, r) * (30 + 260 * ridge(x / 900, z / 900 + k));
      for (const t of L.near(x, z)) { const d = Math.hypot(x - t.x, z - t.z) - t.r; if (d < 34) h = Math.max(h, mix(t.beach, h, sm(-4, 26 + 6 * n2(x / 16, z / 16), d))); }
      return h;
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(1.4, 2.6, y + 0.6 * n2(x / 6, z / 6)); o[1] = 0; o[2] = sm(1400, 1600, r); },
  },
  red_canyon: {
    bend: 0.9, waterY: 2, drop: 1560,
    path: (s, k) => 46 + 1.5 * n2(s / 110, k),
    cor: (s, L, p) => (s <= 1560 ? { half: 5, minY: p + 0.45, maxY: p + 10 } : { half: 9.5, minY: mix(p + 1.5, 7, sm(1584, 1690, s)), maxY: mix(p + 15, 38, sm(1580, 1710, s)) }),
    wallOff: (s, side, k) => 17.5 + 4.5 * n2(s / 62, k + side * 7) + 2 * n2(s / 23, k - side * 3) + 9 * sm(1550, 1660, s) + 10 * sm(1820, 1910, s),
    wallTop: (s, side, k) => 98 + 9 * n2(s / 95, k + side) + 5 * Math.round(2 * n2(s / 40, k - side)),
    ground(s, u, r, x, z, k, p, L) {
      const side = Math.sign(u) || 1, off = L.wallOff(s, side);
      const e = 1563 + sm(6, 16, r) * 5 * n2(x / 6, k);
      const w = 5.5 + 2 * n2(s / 30, k);
      const low = 0.6 + sm(w - 3, w + 4, r) * 3.4 + 0.5 * n2(x / 5, z / 5) + sm(12, 28, r) * 4;
      const hi = p + 0.14 * n2(x / 2.6, z / 2.6) + sm(5, 12, r) * (0.4 + 0.8 * fbm(x / 7, z / 7)) + sm(off - 8, off + 1, r) * 3.5;
      const floor = mix(hi, low, sm(e, e + 11, s));
      const top = DEF.red_canyon.wallTop(s, side, k);
      const plat = top + 4 * fbm(x / 60, z / 60) + mesa(x, z, k) * sm(off + 50, off + 160, r);
      return mix(floor, plat, sm(off + 3.5, off + 7, r));
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(0.05, 0.4, fbm(x / 11, z / 11, 3)); o[1] = (1 - sm(2.5, 6, r + 1.5 * n2(x / 4, z / 4))) * (s < 1565 ? 1 : 0) + (s > 1565 ? 1 - sm(2.2, 3.4, y) : 0); o[2] = 0; },
    walls: [{ side: -1, s0: -60, s1: 2730 }, { side: 1, s0: -60, s1: 2730 }],
  },
  savanna: {
    bend: 0.8, waterY: 1, drop: 1900,
    path: (s, k) => 24 + 1.8 * n2(s / 130, k) + 0.5 * n2(s / 40, k + 5),
    cor: (s, L, p) => (s <= 1900 ? { half: 6, minY: p + 0.4, maxY: p + 11 } : { half: 14, minY: mix(p + 1.5, 5, sm(1925, 2020, s)), maxY: mix(p + 16, 34, sm(1920, 2000, s)) }),
    ground(s, u, r, x, z, k, p) {
      const e = 1904 + sm(8, 60, r) * 26 * n2(x / 70, k) + 5 * n2(x / 14, k + 2);
      const far = sm(240, 900, r) * (14 + 60 * ridge(x / 700, z / 700 + k, 4)) + sm(900, 2400, r) * 210 * ridge(x / 1700, z / 1700 + k, 5);
      const hi = p + 0.12 * n2(x / 3, z / 3) + sm(7, 22, r) * 1.2 * fbm(x / 22, z / 22) + sm(20, 90, r) * 5 * fbm(x / 110, z / 110);
      const pool = sm(0.0, 0.55, n2(x / 75 + k, z / 95 + 3) + 0.25 * (1 - sm(20, 80, r)));
      const low = 3.2 - 4.4 * pool + 0.4 * n2(x / 9, z / 9) + sm(60, 220, r) * 5 * (0.5 + fbm(x / 90, z / 90));
      return mix(hi, low, sm(e, e + 16, s)) + far;
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(0.1, 0.5, fbm(x / 24, z / 24, 3) + 0.12); o[1] = (1 - sm(2.0, 5, r + 1.5 * n2(x / 4, z / 4))) * (s < 1902 ? 0.9 : 0) + (s > 1902 ? 1 - sm(1.2, 2.2, y) : 0); o[2] = 0; },
  },
  cliff_caves: {
    bend: 0.8, waterY: 0,
    cor: () => ({ half: 13, minY: 4, maxY: 54 }),
    wallOff: (s, side, k) => (side < 0 ? 30 + 9 * sm(1800, 1930, s) + 9 * n2(s / 80, k) + 4 * n2(s / 27, k + 3) : 36 + 9 * n2(s / 70, k + 8) + 70 * (1 - sm(730, 840, s)) + 70 * sm(1560, 1680, s)),
    wallTop: (s, side, k) => (side < 0 ? 88 + 14 * n2(s / 120, k) + 5 * n2(s / 30, k) : 70 + 10 * n2(s / 60, k + 4)),
    ground(s, u, r, x, z, k, p, L) {
      const sea = -13 + 4 * fbm(x / 60, z / 60);
      let h = sea;
      const at = (side) => {
        const off = L.wallOff(s, side), top = DEF.cliff_caves.wallTop(s, side, k), d = side * u - off;
        const foot = mix(sea, 1.2 + 2.2 * n2(x / 9, z / 9), sm(-16, 2, d));
        const plat = top + 5 * fbm(x / 50, z / 50) + sm(40, 260, d) * 60 * ridge(x / 300, z / 300 + k) + sm(300, 1400, d) * 260 * ridge(x / 1200, z / 1200 + k);
        return mix(foot, plat, sm(24, 30, d)); // the wall mesh roofs the first 30 m, so caves have room
      };
      if (u < 0) h = at(-1);
      else { const g = sm(705, 740, s) * (1 - sm(1660, 1700, s)); if (g > 0) { const d = u - L.wallOff(s, 1); h = mix(sea, mix(at(1), sea, sm(70, 110, d)), g); } }
      return h;
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(-0.1, 0.4, fbm(x / 19, z / 19, 3)); o[1] = 1 - sm(4, 8, y); o[2] = sm(120, 200, r); },
    walls: [{ side: -1, s0: -80, s1: 2930, caves: 24 }, { side: 1, s0: 740, s1: 1660, caves: 10 }],
  },
  cloud_valley: {
    bend: 1.1, waterY: 0,
    cor: (s) => ({ half: 11, minY: 104 + 22 * n2(s / 420, 4.4), maxY: 172 + 22 * n2(s / 420, 4.4) }),
    // High meadow between two reaches of the cloud sea: a shallow bowl, so that the herds on its sides graze 8 to 14 m below the rider and show above the wings.
    mead: (s, r, x, z) => sm(900, 932, s + 14 * n2(x / 40, 3)) * (1 - sm(1500, 1534, s + 14 * n2(x / 40, 9))) * (1 - sm(125, 160, r + 25 * n2(z / 60, 5))),
    ground(s, u, r, x, z, k) {
      const m = u - 60 * n2(s / 210, k), w = 9 + 4 * n2(s / 60, k);
      const river = sm(w - 5, w + 6, Math.abs(m));
      const floor = -2 + river * (3.4 + 3 * (0.5 + fbm(x / 70, z / 70))) + sm(60, 190, r) * 18 * (0.6 + fbm(x / 90, z / 90));
      const wob = r + 55 * fbm(x / 160, z / 160 + k, 3);
      const rid = sm(110, 330, wob) * (95 + 210 * ridge(x / 330 + k, z / 330, 5)) + sm(330, 1300, r) * 330 * ridge(x / 1100, z / 1100 + k, 5);
      const h = floor + rid, hi = DEF.cloud_valley.mead(s, r, x, z);
      return hi > 0 ? Math.max(h, mix(h, DEF.cloud_valley.cor(s).minY - 3.2 + 15 * sm(9, 52, r) + 1.4 * fbm(x / 70, z / 70), hi)) : h;
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(-0.15, 0.4, fbm(x / 60, z / 60, 3)); o[1] = 1 - sm(0.4, 1.8, y); o[2] = sm(0.05, 0.35, fbm(x / 120 + 7, z / 120, 3) + sm(8, 60, y) * 0.5 - 0.1) * (1 - DEF.cloud_valley.mead(s, r, x, z)); },
  },
  volcano: {
    bend: 0.8, waterY: null, drop: 1500,
    path: (s, k) => 36 + 1.4 * n2(s / 80, k) + 0.4 * n2(s / 30, k + 5),
    cor: (s, L, p) => (s <= 1500 ? { half: 5, minY: p + 0.4, maxY: p + 10 } : { half: 13, minY: mix(p + 1.5, 9, sm(1526, 1620, s)), maxY: mix(p + 16, 46, sm(1520, 1620, s)) }),
    lavaU: (s, side, k) => 15 + 4 * n2(s / 55, k + side * 5) + 1.5 * n2(s / 17, k - side),
    ground(s, u, r, x, z, k, p, L) {
      const side = Math.sign(u) || 1, e = 1504 + 6 * n2(x / 15, k) + sm(10, 60, r) * 16 * n2(x / 50, k + 4);
      const lu = L.lavaU(s, side), ch = 1 - sm(1.8, 4.6, Math.abs(r - lu));
      const rough = sm(6, 11, r) * (0.5 + 1.6 * Math.max(0, ridge(x / 13, z / 13, 3) - 0.35)) + sm(20, 70, r) * 10 * ridge(x / 60, z / 60 + k, 4);
      const far = sm(120, 700, r) * (20 + 110 * ridge(x / 420 + k, z / 420, 5)) + sm(700, 2000, r) * 200 * ridge(x / 1300, z / 1300 + k, 4);
      const hi = p + 0.13 * n2(x / 2.4, z / 2.4) + rough * (1 - ch) - 1.7 * ch;
      const low = -3 + 9 * sm(0.1, 0.5, n2(x / 26, z / 26) + sm(24, 60, r) - 0.25) + 0.9 * ridge(x / 9, z / 9, 3) + sm(45, 110, r) * (26 + 22 * ridge(x / 70, z / 70 + k));
      return mix(hi, low, sm(e, e + 13, s)) + far + DEF.volcano.cone(s, x, k);
    },
    cone(s, x, k) { const d = Math.hypot(s - 3750, x + 60), a = Math.atan2(x + 60, s - 3750); return d > 1150 ? 0 : 640 * Math.pow(1 - sm(60, 1150, d), 1.7) * (1 + 0.09 * n2(a * 5, k)) - 130 * (1 - sm(40, 95, d)); },
    splat(s, u, r, x, z, y, o, k, L) {
      o[0] = sm(-0.1, 0.35, fbm(x / 12, z / 12, 3)); o[1] = (1 - sm(2.4, 5, r + 1.4 * n2(x / 4, z / 4))) * (s < 1504 ? 1 : 0);
      const lu = L.lavaU(s, Math.sign(u) || 1);
      o[2] = s < 1512 ? 1 - sm(1.5, 7, Math.abs(r - lu)) : (1 - sm(1.4, 5.5, y)) * (1 - sm(300, 500, r));
      if (s > 3000) { const d = Math.hypot(s - 3750, x + 60), a = Math.atan2(x + 60, s - 3750); o[2] = Math.max(o[2], (1 - sm(90, 620, d)) * sm(0.35, 0.6, n2(a * 6 + 0.4 * n2(d / 60, 3), 7) + 0.25 * (1 - sm(80, 260, d)))); }
    },
  },
  // Sea floor. The surface lies far above the corridor (surfaceY); waterY stays null because nothing in the game may treat it as a level to skim.
  deep_sea: {
    bend: 1, waterY: null, surfaceY: 76,
    cor: () => ({ half: 15, minY: 3, maxY: 34 }),
    ground(s, u, r, x, z, k) {
      const q = n2(s / 270, k + 3) * (u < 0 ? -1 : 1), edge = r + 13 * n2(x / 34, z / 34) + 6 * n2(x / 12, z / 12);
      const sand = 0.5 + 1.3 * fbm(x / 46, z / 46) + 0.28 * n2(x / 8, z / 8) + sm(20, 90, r) * 5 * fbm(x / 80, z / 80);
      const reef = sm(17, 30, r) * 3.6 * sm(0.52, 0.72, ridge(x / 44 + k, z / 44, 4) + 0.12 * n2(x / 7, z / 7)) * (0.7 + 0.5 * n2(x / 19, z / 19));
      const rise = sm(-0.04, 0.24, -q) * sm(46, 210, r) * (12 + 34 * ridge(x / 170, z / 170 + k, 4)), fall = sm(0.03, 0.2, q) * (14 * sm(36, 47, edge) + 44 * sm(56, 104, edge));
      return Math.min(sand + reef + rise - fall + sm(300, 900, r) * 26 * fbm(x / 300, z / 300), 60);
    },
    splat(s, u, r, x, z, y, o) { o[0] = sm(0.02, 0.4, fbm(x / 13, z / 13, 3) + 0.1 * sm(16, 40, r)); o[1] = sm(0.12, 0.42, fbm(x / 21 + 9, z / 21, 3) + 0.25 * sm(1.6, 4, y)); o[2] = 0; },
  },
  // Winter forest beside a frozen river, then a fjord between glacier fronts with drift ice on black water.
  polar_night: {
    bend: 0.8, waterY: 0, drop: 1860,
    slides: [{ s0: 235, s1: 385, h: 30 }, { s0: 800, s1: 958, h: 33 }, { s0: 1480, s1: 1640, h: 32 }], // falls of the path, h metres each: a chute of polished ice between banks of snow
    on: (s) => { let m = 0; for (const d of DEF.polar_night.slides) m = Math.max(m, sm(d.s0 - 9, d.s0 + 7, s) * (1 - sm(d.s1 - 5, d.s1 + 9, s))); return m; },
    path(s, k) { let h = 26; for (const d of DEF.polar_night.slides) h += d.h * (1 - sm(d.s0, d.s1, s)); return h + 1.7 * n2(s / 110, k) + 0.5 * n2(s / 36, k + 5) * (1 - DEF.polar_night.on(s)); },
    cor: (s, L, p) => (s <= 1860 ? { half: 5.5, minY: p + 0.4, maxY: p + 11 } : { half: 13, minY: mix(p + 1.5, 4, sm(1886, 1980, s)), maxY: mix(p + 16, 40, sm(1880, 1970, s)) }),
    wallOff: (s, side, k) => 27 + 6 * n2(s / 66, k + side * 5) + 3 * n2(s / 24, k - side * 3) + 30 * (1 - sm(1876, 1980, s)) + 14 * sm(2110, 2200, s),
    wallTop: (s, side, k) => mix(18, 60 + 9 * n2(s / 85, k + side) + 4 * n2(s / 19, k - side), sm(1858, 1942, s)),
    river: (s, k) => 25 + 7 * n2(s / 95, k + 6), // centre of the frozen river, metres right of the path
    ground(s, u, r, x, z, k, p, L) {
      const side = Math.sign(u) || 1, e = 1864 + sm(8, 60, r) * 16 * n2(x / 55, k) + 4 * n2(x / 13, k + 2);
      const far = sm(110, 700, r) * (14 + 150 * ridge(x / 560 + k, z / 560, 5)) + sm(700, 2200, r) * 300 * ridge(x / 1500, z / 1500 + k, 5);
      const drift = 0.55 + 0.9 * fbm(x / 15, z / 11) + 0.5 * n2((x + z * 0.6) / 5, z / 17);
      const m = DEF.polar_night.on(s), bank = m * (1.5 + 0.5 * n2(x / 5, z / 9)) * sm(5.7, 8.6, r) * (1 - 0.6 * sm(9.5, 17, r));
      const land = p + (0.09 * n2(x / 2.6, z / 2.6) + 0.12 * sm(2.4, 5, r)) * (1 - m) + bank + sm(5.5, 12, r) * drift + sm(20, 110, r) * 7 * fbm(x / 80, z / 80), rv = Math.abs(u - DEF.polar_night.river(s, k)) + 30 * m;
      const hi = mix(p - 1.5 + 0.03 * n2(x / 4, z / 4), land, sm(9, 14 + 2 * n2(x / 7, z / 7), rv));
      const fl = sm(0.04, 0.12, n2(x / 21 + k, z / 26) + 0.3 * n2(x / 7, z / 7) - 0.16 + 0.3 * sm(16, 26, r)), off = L.wallOff(s, side);
      const low = mix(-7, 0.55 + 0.3 * n2(x / 6, z / 6) + 0.4 * Math.max(0, n2(x / 3, z / 3)), fl) + sm(off - 7, off + 2, r) * 4, q = sm(e, e + 13, s);
      return mix(mix(hi, low, q), DEF.polar_night.wallTop(s, side, k) + 5 * fbm(x / 60, z / 60) + sm(off, off + 260, r) * 26, sm(off + 3.5, off + 7, r) * q) + far;
    },
    splat(s, u, r, x, z, y, o, k) {
      const m = DEF.polar_night.on(s), p = DEF.polar_night.path(Math.min(s, 1890), k);
      o[0] = sm(-0.1, 0.4, fbm(x / 13, z / 13, 3)); o[1] = s < 1866 ? (1 - sm(1.5, 3.4, r + 1.1 * n2(x / 3, z / 3) + 0.4 * n2(x / 0.8, z / 0.8))) * 0.85 : 0;
      o[2] = s < 1876 ? (1 - sm(p - 1.42, p - 1.1, y)) * (1 - sm(10, 15, Math.abs(u - DEF.polar_night.river(s, k)) + 30 * m)) : 0;
      if (m > 0) { const i = m * (1 - sm(5.1, 6.3, r + 0.7 * n2(x / 1.7, z / 4) + 0.3 * n2(x / 0.6, z / 1.4))); o[2] = Math.max(o[2], i); o[1] = mix(o[1] * (1 - m), 1, i); if (r < 12) o[0] = clamp(u / 24 + 0.5); } // ice and path together = the polished chute
    },
    walls: [{ side: -1, s0: 1856, s1: 2830 }, { side: 1, s0: 1856, s1: 2830 }],
  },
  // A plain under fire: fresh craters beside the way, then broken land with glowing rifts.
  meteor_day: {
    bend: 0.9, waterY: null, drop: 1950,
    path: (s, k) => 32 + 1.7 * n2(s / 115, k) + 0.4 * n2(s / 34, k + 5),
    cor: (s, L, p) => (s <= 1950 ? { half: 6.5, minY: p + 0.4, maxY: p + 11 } : { half: 14, minY: mix(p + 1.5, 9, sm(1975, 2070, s)), maxY: mix(p + 16, 44, sm(1970, 2060, s)) }),
    // One crater per 70 m cell: [distance / radius, radius].
    crater(x, z, k) { const i = Math.floor(x / 70), j = Math.floor(z / 70), h = Math.abs(Math.sin(i * 127.1 + j * 311.7 + k) * 43758.5) % 1, g = (h * 97) % 1, R = 6 + 13 * g * g; return [Math.hypot(x - (i + 0.5 + (h - 0.5) * 0.25) * 70, z - (j + 0.5 + (g - 0.5) * 0.25) * 70) / R, R]; },
    rift: (x, z, k) => Math.abs(n2(x / 62 + k, z / 78) + 0.22 * n2(x / 17, z / 17)),
    ground(s, u, r, x, z, k, p) {
      const e = 1954 + 6 * n2(x / 15, k) + sm(10, 60, r) * 20 * n2(x / 55, k + 4), [d, R] = DEF.meteor_day.crater(x, z, k);
      const pit = R * (0.3 * (d < 1 ? d * d - 1 : 0) + 0.17 * Math.exp(-Math.pow((d - 1.02) * (d < 1 ? 7 : 3.2), 2))) * sm(12, 26, r);
      const far = sm(220, 900, r) * (12 + 70 * ridge(x / 620 + k, z / 620, 4)) + sm(900, 2400, r) * 190 * ridge(x / 1500, z / 1500 + k, 5);
      const hi = p + 0.13 * n2(x / 2.6, z / 2.6) + sm(6.5, 16, r) * 1.1 * fbm(x / 14, z / 14) + sm(18, 80, r) * 6 * fbm(x / 90, z / 90);
      const low = 7 - 11 * (1 - sm(0.02, 0.17, DEF.meteor_day.rift(x, z, k))) + 0.9 * ridge(x / 9, z / 9, 3) + sm(45, 130, r) * (8 + 12 * ridge(x / 80, z / 80 + k));
      return mix(hi, low, sm(e, e + 12, s)) + pit + far;
    },
    splat(s, u, r, x, z, y, o, k) {
      const [d, R] = DEF.meteor_day.crater(x, z, k), pit = sm(12, 26, r) * (R > 8 ? 1 : 0.6); o[0] = sm(-0.05, 0.4, fbm(x / 15, z / 15, 3) + pit * (1 - sm(0.8, 2.2, d)));
      o[1] = (1 - sm(3, 6.5, r + 1.6 * n2(x / 4, z / 4))) * (s < 1954 ? 1 : 0); o[2] = Math.max(pit * 0.95 * (1 - sm(0.15, 0.85, d + 0.25 * n2(x / 3, z / 3))), s > 1958 ? 1 - sm(0.5, 5, y) : 0) * (1 - sm(500, 800, r));
    },
  },
};
// Clearings for animals along the way, see makeStages. L/M/S = radius, ^ = flat-topped rock at flight height, ~ = shallow open water; y = level from corridor c, path height p, random q.
const STAGES = {
  jungle_river: ['L', 'M', 'L', 'M'], banyan: ['M', 'S', 'M', 'M'], red_canyon: ['M', 'L', 'S', 'M'], savanna: ['M', 'L', 'S', 'L'], volcano: ['M', 'L', 'M', 'S'], meteor_day: ['L', 'M', 'L', 'M'],
  karst_lagoon: ['~L', '^M', 'L', '^S'], cliff_caves: ['^M', '^S', '~L', '^M'], cloud_valley: ['^M', '^L', '^S', '^L'],
  deep_sea: ['L', 'M', 'L', 'S'], polar_night: ['L', 'M', 'S', 'L'], garden: [],
};
DEF.garden = GARDEN;
const RADIUS = { S: 5, M: 8, L: 14 }, SIGHT = 110;
// Flat-topped buttes behind the canyon rim.
const mesa = (x, z, k) => { const m = n2(x / 170 + k, z / 170); return 34 * sm(0.12, 0.2, m) + 26 * sm(0.34, 0.4, m); };

export function makeLayout(id, seed = 1, last = false) {
  const D = DEF[id], length = BIOMES[id]?.length ?? LENGTH, R = rng(seed * 7919 + id.length * 104729), k = R() * 90 + 5;
  // Centre line: two sines, eased in at the start, scaled so the slope never exceeds 0.4.
  const p1 = R() * 6.28, p2 = R() * 6.28, raw = (s) => sm(0, 260, s) * (24 * Math.sin(s / 150 + p1) + 8 * Math.sin(s / 58 + p2));
  let slope = 0; for (let s = 0; s < length + 200; s += 4) slope = Math.max(slope, Math.abs(raw(s + 1) - raw(s)));
  const amp = Math.min(D.bend, 0.4 / slope), cx = (s) => amp * raw(s);
  const wide0 = length - 260, wide1 = length - 160;
  const corridor = (s, out = {}) => {
    const c = D.cor(s, length, D.path ? D.path(Math.min(s, D.drop), k) : 0), w = sm(wide0, wide1, s);
    out.half = c.half * (1 + 0.7 * w); out.minY = c.minY; out.maxY = c.maxY; return out;
  };
  const L = { id, seed, k, length, cx, corridor, waterY: D.waterY, surfaceY: D.surfaceY ?? null, drop: D.drop ?? 0, slides: D.slides ?? [], towers: [], arches: [], walls: [], falls: [], solids: [], pools: [], stages: [], blocks: () => false };

  L.meadow = D.mead ? (x, z) => D.mead(-z, Math.abs(x - cx(-z)), x, z) : null;
  L.wallOff = (s, side) => Math.max(D.wallOff(s, side, k), L.push(s, side)); L.lavaU = (s, side) => Math.max(D.lavaU(s, side, k), L.push(s, side));

  // Towers are indexed on a coarse hash grid because ground() asks for the neighbours of every vertex.
  const cell = 80, grid = new Map(), none = [];
  L.near = (x, z) => grid.get(Math.floor(x / cell) * 4096 + Math.floor(z / cell)) ?? none;
  const tmp = {};
  // Ground without the rock tables; groundY adds their flat tops.
  const terrainY = (x, z) => {
    const s = -z, u = x - cx(s), r = Math.abs(u), p = D.path ? D.path(Math.min(s, D.drop + 30), k) : 0;
    let h = D.ground(s, u, r, x, z, k, p, L);
    if ((L.stages.length || L.pads) && s > -40 && s < length + 60) {
      const o = L.open(s, u), c = L.openY(s, u); if (o > 0 && r < o + (D.walls ? 5 : 90)) h = Math.min(h, c + Math.max(0, r - o) * 0.9 + Math.max(0, 5 - r) * 0.45);
      for (const t of L.around(s)) { const d = Math.hypot(t.x - x, t.s - s) - t.r; if (d < t.blend) h = mix(t.y + (t.water ? 0.04 : 0.13) * n2(x / 6, z / 6), h, sm(0.8, t.blend, d)); }
    }
    for (const f of L.pools) if (u * f.side > 0 && Math.abs(s - f.s) < f.w * 2.2 && r < f.u + 9) h = Math.min(h, D.waterY - 1.2 + sm(f.w * 0.8, f.w * 2.2, Math.abs(s - f.s)) * 9 + sm(f.u, f.u + 9, r) * 9); // plunge pool that opens to the river
    // Carve: ground stays under the corridor floor inside it and rises no faster than 1.3:1 next to it.
    corridor(s, tmp);
    if (r < tmp.half + 60 && s > -30 && s < length + 150) h = Math.min(h, tmp.minY - (D.drop && s <= D.drop ? 0 : 1.2) + Math.max(0, r - tmp.half - 0.6) * 1.6);
    return h;
  };
  // Height of the mesh that is drawn: past 60 m from the path its cells are up to 34 x 20 m, and ridges between the vertices are cut off by as much as 40 m.
  L.drawnY = (x, z) => {
    const s = -z, r0 = Math.abs(x - cx(s)); if (r0 < 62 || r0 > 3300) return terrainY(x, z);
    const ds = r0 > FAR_U || s < S0 || s > chunkEnd(L) ? 20 : 4, a = Math.floor((s - S0) / ds) * ds + S0, t = (s - a) / ds, ca = cx(a), cb = cx(a + ds), u = x - mix(ca, cb, t), side = Math.sign(u);
    let i = 1; while (WIDE[i] < Math.abs(u)) i++;
    const at = (c, v, q) => { if (ds === 20 || Math.abs(v) !== FAR_U) return terrainY(c + v, -q); const b = Math.floor((q - S0) / 20) * 20 + S0; return mix(terrainY(cx(b) + v, -b), terrainY(cx(b + 20) + v, -b - 20), (q - b) / 20); }; // the seam follows the coarser band
    const lo = side < 0 ? -WIDE[i] : WIDE[i - 1], hi = side < 0 ? -WIDE[i - 1] : WIDE[i], f = (u - lo) / (hi - lo), y0 = at(ca, lo, a), y1 = at(cb, hi, a + ds); // both triangles share the diagonal y0..y1
    if (f > t) { const m = at(ca, hi, a); return y0 + f * (m - y0) + t * (y1 - m); }
    const m = at(cb, lo, a + ds); return y0 + t * (m - y0) + f * (y1 - m);
  };
  const groundY = (x, z) => { for (const t of L.tables(-z)) if (Math.hypot(t.x - x, t.z - z) < t.r + 1) return t.y; return L.drawnY(x, z); };
  L.groundY = groundY; L.terrainY = terrainY;
  L.splat = (x, z, y, out) => { const s = -z, u = x - cx(s); D.splat(s, u, Math.abs(u), x, z, y, out, k, L); return out; };

  // True if a vertical cylinder (x, s, radius) keeps `m` metres from the corridor.
  L.clear = (x, s, rad, m = 1.5) => {
    for (let d = -rad - 1; d <= rad + 1; d += Math.max(1.5, rad / 6)) {
      const q = s + d; if (q < -40 || q > length + 40) continue;
      const c = Math.sqrt(Math.max(0, rad * rad - d * d));
      if (Math.abs(x - cx(q)) - c < corridor(q, tmp).half + m || L.blocks(x, q, c, Infinity)) return false;
    }
    return true;
  };
  makeStages(L, D, R); if (id === 'garden') plantGarden(L, R);
  const addTower = (t) => {
    if (!L.clear(t.x, t.s, t.r * 1.32 + Math.abs(t.lean ?? 0), 2)) return false;
    if (L.towers.some((o) => Math.hypot(o.x - t.x, o.s - t.s) < (o.r + t.r) * 0.85)) return false;
    t.z = -t.s; t.seed = R() * 100; t.beach ??= -4; t.green = { karst_lagoon: 0.24, jungle_river: 0.14, banyan: 0.08, cloud_valley: 0, deep_sea: 0.2 }[id] ?? -0.08; L.towers.push(t); return true;
  };
  const put = (n, f) => { for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) if (addTower(f(R, i))) i++; };
  const at = (s, side, gap, r) => { corridor(s, tmp); return cx(s) + side * (tmp.half + gap + r * 1.32); };
  const search = (s, side, f) => { for (let i = 0; i < 24; i++) if (f(s + (i >> 1) * 7 * (i & 2 ? 1 : -1), i & 1 ? -side : side)) return; };
  const sgn = () => (R() < 0.5 ? -1 : 1);
  // A rock prow past the end splits the way in two, visible while the corridor widens.
  if (!last && !L.pads) L.towers.push({ x: cx(length + 62), s: length + 62, z: -(length + 62), r: 13, h: L.corridor(length).maxY + 34, seed: R() * 100, beach: -4, green: 0, kind: { red_canyon: 'mesa', volcano: 'basalt', meteor_day: 'basalt', cloud_valley: 'pillar', polar_night: 'ice' }[id] ?? 'karst' });

  if (id === 'karst_lagoon') {
    put(46, (R, i) => { const s = 60 + i * (length + 60) / 46 + R() * 30, r = 15 + R() * 17; return { s, r, x: at(s, i & 1 ? 1 : -1, 3 + R() * R() * 34, r), h: r * (1.9 + R() * 1.6), kind: 'karst', beach: R() < 0.6 ? 1.6 + R() : -1.5 }; });
    put(74, () => { const s = -120 + R() * (length + 1300), r = 22 + R() * 44; return { s, r, x: at(s, sgn(), 60 + R() * 620, r), h: r * (1.3 + R() * 1.5), kind: 'karst', beach: R() < 0.4 ? 1.5 : -2 }; });
  } else if (id === 'jungle_river') {
    for (const [s, side] of [[230, 1], [610, -1], [980, 1], [1290, -1], [1660, 1], [2040, -1], [2430, 1]]) search(s, side, (q, d) => addTower({ s: q, r: 17, x: at(q, d, 7, 17), h: 40 + R() * 12, kind: 'karst', fall: 7 }));
    put(28, (R, i) => { const s = 90 + i * 95 + R() * 40, r = 8 + R() * 9; return { s, r, x: at(s, i & 1 ? 1 : -1, 6 + R() * 12, r), h: 20 + R() * 34, kind: 'karst' }; });
    put(25, () => { const s = R() * (length + 500), r = 16 + R() * 20; return { s, r, x: at(s, sgn(), 50 + R() * 160, r), h: 50 + R() * 80, kind: 'karst' }; });
  } else if (id === 'banyan') {
    put(14, () => { const s = 1870 + R() * 540, r = 8 + R() * 10; return { s, r, x: at(s, sgn(), 8 + R() * 40, r), h: 30 + R() * 40, kind: 'karst' }; });
  } else if (id === 'red_canyon') {
    put(14, () => { const s = 100 + R() * (length + 700), r = 16 + R() * 26; return { s, r, x: at(s, sgn(), 70 + R() * 330, r), h: 60 + R() * 70, kind: 'mesa' }; });
  } else if (id === 'savanna') {
    put(10, () => { const s = 150 + R() * (length + 900), r = 26 + R() * 40; return { s, r, x: at(s, sgn(), 230 + R() * 420, r), h: 35 + R() * 45, kind: 'mesa' }; });
  } else if (id === 'cliff_caves') {
    put(14, () => { const s = 40 + R() * 680, r = 7 + R() * 11; return { s, r, x: at(s, 1, 12 + R() * 90, r), h: 30 + R() * 55, kind: 'karst' }; });
    put(18, () => { const s = 1720 + R() * 1200, r = 7 + R() * 12; return { s, r, x: at(s, 1, 10 + R() * 90, r), h: 30 + R() * 60, kind: 'karst' }; });
    put(20, () => { const s = R() * (length + 900), r = 14 + R() * 24; return { s, r, x: at(s, 1, 170 + R() * 500, r), h: 40 + R() * 75, kind: 'karst' }; });
  } else if (id === 'cloud_valley') {
    for (const [s, side] of [[330, -1], [760, 1], [1600, -1], [2050, 1], [2520, -1]]) search(s, side, (q, d) => addTower({ s: q, r: 24, x: at(q, d, 14, 24), h: 178, kind: 'pillar', fall: 9 }));
    put(50, (R, i) => { const s = 50 + i * 62 + R() * 30, r = 11 + R() * 9; return { s, r, x: at(s, i & 1 ? 1 : -1, 6 + R() * 60, r), h: 118 + R() * 85, kind: 'pillar' }; });
    put(38, () => { const s = -60 + R() * (length + 700), r = 13 + R() * 15; return { s, r, x: at(s, sgn(), 70 + R() * 240, r), h: 130 + R() * 100, kind: 'pillar' }; });
  } else if (id === 'deep_sea') {
    const tall = (r, m) => Math.min(66, r * (1.5 + m * R()));
    put(43, (R, i) => { const s = 40 + i * (length + 80) / 43 + R() * 30, r = 8 + R() * 13; return { s, r, x: at(s, i & 1 ? 1 : -1, 3 + R() * R() * 26, r), h: tall(r, 3), kind: 'karst' }; });
    put(78, () => { const s = -100 + R() * (length + 460), r = 13 + R() * 24; return { s, r, x: at(s, sgn(), 40 + R() * 190, r), h: tall(r, 2), kind: 'karst' }; });
  } else if (id === 'polar_night') {
    put(40, () => { const s = 1930 + R() * 1010, r = 4 + R() * 7; return { s, r, x: at(s, sgn(), 3 + R() * 14, r), h: r * (1.6 + R() * 3.4), kind: 'ice' }; });
  } else if (id === 'volcano') {
    put(50, () => { const s = 1540 + R() * 1370, r = 5 + R() * 9; return { s, r, x: at(s, sgn(), 5 + R() * 70, r), h: 26 + R() * 46, kind: 'basalt' }; });
  } else if (id === 'meteor_day') {
    put(28, () => { const s = 1990 + R() * 1020, r = 6 + R() * 10; return { s, r, x: at(s, sgn(), 6 + R() * 80, r), h: 20 + R() * 34, kind: 'basalt' }; });
  }
  for (const t of L.towers) {
    if (t.flat) { t.y = terrainY(t.x, t.z); t.y0 = Math.min(t.y, D.waterY ?? t.y) - 5; t.y1 = t.flat; t.h = t.y1 - t.y; L.solids.push({ x: t.x, z: t.z, r: t.r * 1.1, y0: t.y0, y1: t.y1 }); continue; }
    const y = D.ground(-t.z, t.x - cx(t.s), Math.abs(t.x - cx(t.s)), t.x, t.z, k, D.path ? D.path(Math.min(t.s, D.drop + 30), k) : 0, L);
    if (t.kind === 'pillar') t.h = Math.max(36, t.h - Math.max(0, y)); // heads at one level, also on high ground
    t.y0 = Math.min(y, D.waterY ?? y) - 5; t.y1 = Math.max(y, D.waterY ?? y) + t.h; t.y = y; if (D.surfaceY) { t.y1 = Math.min(t.y1, D.surfaceY - 8); t.h = t.y1 - y; } // reefs never break the surface
    L.solids.push({ x: t.x, z: t.z, r: t.r * 1.15, y0: t.y0, y1: t.y1 });
  }
  for (const t of L.towers) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const key = (Math.floor(t.x / cell) + i) * 4096 + Math.floor(t.z / cell) + j; grid.get(key)?.push(t) ?? grid.set(key, [t]); }

  for (const w of D.walls ?? []) {
    const caves = [];
    for (let i = 0; i < (w.caves ?? 0); i++) { const rx = 8 + R() * 8; caves.push({ s: w.s0 + 90 + (i + 0.2 + R() * 0.6) * (w.s1 - w.s0 - 130) / w.caves, y: 5 + R() * R() * 46, rx, ry: rx * (0.6 + R() * 0.35), d: 13 + R() * 7 }); }
    L.walls.push({ ...w, caves, off: (s) => L.wallOff(s, w.side), top: (s) => D.wallTop(s, w.side, k), kind: { red_canyon: 'strata', polar_night: 'ice' }[id] ?? 'lime', back: id === 'cliff_caves' || L.pads ? 32 : 7 });
  }
  // Arches span the corridor above its ceiling: { s, half span, clear height, thickness }.
  const arch = (s0, span, th) => { let s = s0, best = 1e9; const need = (q) => { let m = 0; for (let d = -th * 1.4; d <= th * 1.4; d += 2) for (const e of [-1, 1]) m = Math.max(m, L.open(q + d, e)); return m + 1.8 * th; }; for (let d = 0; d <= 60; d += 3) for (const e of [-1, 1]) { const n = need(s0 + e * d); if (n < best - 1) { best = n; s = s0 + e * d; } } span = Math.max(span, best); corridor(s, tmp); const c = { ...tmp }; L.arches.push({ s, x: cx(s), z: -s, span: Math.max(span, c.half + th + 5), y0: Math.min(terrainY(cx(s) - span, -s), terrainY(cx(s) + span, -s)) - 4, top: c.maxY + th + 4, th, seed: R() * 99 }); };
  if (id === 'red_canyon') { arch(330, 21, 5); arch(960, 21, 5); arch(1765, 30, 7); arch(2180, 32, 7); }
  if (id === 'cliff_caves') { arch(300, 40, 12); arch(1000, 44, 13); arch(1800, 42, 12); arch(2340, 44, 13); }
  if (id === 'karst_lagoon') { arch(560, 38, 13); arch(1270, 40, 12); arch(1930, 38, 13); arch(2500, 40, 12); }
  if (id === 'volcano') { arch(1790, 32, 9); arch(2300, 32, 9); };
  if (id === 'deep_sea') { arch(395, 36, 9); arch(985, 38, 11); arch(1390, 36, 9); arch(1900, 38, 11); arch(2380, 36, 9); }
  if (id === 'polar_night') { arch(2020, 30, 7); arch(2400, 32, 8); }
  if (id === 'jungle_river') for (const t of L.towers) if (t.fall) L.pools.push({ s: t.s, side: Math.sign(t.x - cx(t.s)), w: t.fall, u: Math.abs(t.x - cx(t.s)) - t.r * 0.95 });
  // Waterfalls hug a tower or wall face from `top` to `base`.
  for (const t of L.towers) if (t.fall) L.falls.push({ s: t.s, side: Math.sign(t.x - cx(t.s)), w: t.fall, tower: t, top: t.y0 + (t.y1 - t.y0) * 0.86, base: (id === 'jungle_river' ? D.waterY : Math.max(t.y, D.waterY ?? -1e9)) - 0.5 });
  if (id === 'cliff_caves') for (const s of [250, 640, 1130, 1600, 2050, 2500]) L.falls.push({ s, side: -1, w: 5 + R() * 3, wall: L.walls[0], top: L.walls[0].top(s) - 1, base: -0.5 });
  if (L.pads) L.falls.push({ s: 160, side: 1, w: 8, wall: L.walls[0], top: L.walls[0].top(160) - 0.6, base: -0.5 });
  if (id === 'volcano') { L.lava = { u: (s, side) => side * L.lavaU(s, side), y: (s) => D.path(Math.min(s, D.drop + 30), k) - 1.05, s0: -80, s1: D.drop + 4, lakeY: 1.2 }; L.crater = { x: -60, y: 520, z: -3750 }; }
  if (id === 'meteor_day') L.crater = { x: cx(length) - 260, y: 8, z: -4000 }; // where the great one came down: its column of smoke
  return L;
}

// Stages: places where an animal can be seen. Fills L.stages plus lookups by s and side: open = lateral reach of the free view, openY = level that nothing in it may exceed.
function makeStages(L, D, R) {
  const { id, length, cx, k } = L, N = length + 260, ix = (s) => clamp(Math.round(s) + 130, 0, N - 1), T = [0, 1].map(() => ({ o: new Float32Array(N), y: new Float32Array(N).fill(1e9), p: new Float32Array(N) }));
  const of = (u) => T[u > 0 ? 1 : 0], c = {}, list = STAGES[id], first = Math.floor(R() * list.length);
  const near = Array.from({ length: Math.ceil(N / 16) + 1 }, () => []), flat = near.map(() => []), no = [], cellOf = (s) => (s + 130) >> 4; // stages by 16 m of s
  L.around = (s) => near[cellOf(s)] ?? no; L.tables = (s) => flat[cellOf(s)] ?? no;
  L.open = (s, u) => of(u).o[ix(s)]; L.openY = (s, u) => of(u).y[ix(s)]; L.push = (s, u) => of(u).p[ix(s)];
  // Would something at (x, s) with half width w and its top at y hide a stage?
  L.blocks = (x, s, w, y) => { const u = x - cx(s), t = of(u), i = ix(s); return Math.abs(u) - w < t.o[i] && y > t.y[i] + 0.6; };
  const plain = L.clear, sts = [];
  let side = R() < 0.5 ? -1 : 1;
  for (let s = list.length ? 62 + R() * 26 : 1e9, i = first; s < length - 135; s += 71 + R() * 17, i++, side = -side) {
    const spec = list[i % list.length], size = spec.at(-1), r = RADIUS[size], table = spec[0] === '^', water = spec[0] === '~';
    if (D.drop && s > D.drop - r - 14 && s < D.drop + 70) s = D.drop + 70 + R() * 6;
    for (const d of L.slides) if (s > d.s0 - r - 16 && s < d.s1 + r + 14) s = d.s1 + r + 14 + R() * 4;
    if (s > length - 135) break;
    const run = D.drop && s < D.drop, p = D.path ? D.path(s, k) : 0; L.corridor(s, c);
    const q = R(), high = D.mead?.(s, 40, cx(s) + side * 40, -s) > 0.9, y = high ? c.minY + 6 : table ? mix(c.minY, c.maxY, id === 'cloud_valley' ? 0.15 + 0.05 * q : 0.16 + 0.12 * q) : water ? D.waterY - 1.1 : run ? p + 0.05 : id === 'volcano' || id === 'meteor_day' ? 7.7 : id === 'red_canyon' ? 5.7 : id === 'deep_sea' ? 0.7 : D.waterY + 0.55 + 0.25 * R();
    const rock = r * 1.4 + 2, off = table ? 0.3 * r + 1 : 0, need = table ? rock * 1.1 : r; let u = c.half + r;
    while (!plain(cx(s) + side * (u + off), s, need, table ? 0.7 : 1.5)) u += 0.4;
    const st = { s, side, u: side * u, y, r, size, table, water, x: cx(s) + side * u, z: -s, blend: 6 };
    sts.push(st); if (table) L.towers.push({ s, x: st.x + side * off, z: -s, r: rock, h: 1, flat: y, beach: -4, green: 0.12, seed: R() * 100, kind: 'table' });
  }
  for (const t of sts) {
    const { o, y } = of(t.side), from = Math.max(0, t.s - SIGHT, D.drop && t.s > D.drop ? D.drop + 26 : 0, ...L.slides.map((d) => (t.s > d.s1 ? d.s1 - 40 : 0))), reach = (s, x) => { const i = ix(s), v = t.side * (x - cx(s)) + 0.6; if (v > o[i]) o[i] = v; };
    for (let a = 0; a <= 180; a += 3) { const e = a * Math.PI / 180; reach(t.s + Math.cos(e) * (t.r + 1), t.x + t.side * Math.sin(e) * (t.r + 1)); }
    for (let q = from; q <= t.s; q += 5) { // sight lines past the far edge
      const ex = cx(q), dx = t.x - ex, ds = t.s - q, l = Math.hypot(dx, ds), a = Math.asin(Math.min(1, (t.r + 1) / l)) * t.side, vx = dx / l * Math.cos(a) + ds / l * Math.sin(a), vs = ds / l * Math.cos(a) - dx / l * Math.sin(a), m = Math.sqrt(Math.max(0, l * l - (t.r + 1) ** 2));
      for (let d = 0; d <= m; d += 0.7) reach(q + vs * d, ex + vx * d);
    }
    for (let i = ix(from); i <= ix(t.s + t.r + 1); i++) if (o[i] > 0) { const s = i - 130; L.corridor(s, c); y[i] = Math.min(y[i], t.table ? c.minY : Math.max(t.y, D.path && s < D.drop ? D.path(s, k) : -1e9) + 0.35); }
  }
  // Walls and lava keep clear of the views: the push falls off at a slope of 0.8 to either side.
  for (const { o, p } of T) { for (let i = 0; i < N; i++) p[i] = Math.max(o[i] > 0 ? o[i] + 6.5 : 0, i ? p[i - 1] - 0.8 : 0); for (let i = N - 2; i >= 0; i--) p[i] = Math.max(p[i], p[i + 1] - 0.8); }
  L.stages = sts; for (const t of sts) if (!t.table) t.blend = Math.min(18, 6 + Math.abs(D.ground(t.s, t.u, Math.abs(t.u), t.x, t.z, k, D.path ? D.path(Math.min(t.s, D.drop + 30), k) : 0, L) - t.y) * 1.1);
  for (const t of sts) { const e = t.table ? t.r + 1 : t.r + t.blend; for (let i = cellOf(t.s - e); i <= cellOf(t.s + e); i++) (t.table ? flat : near)[i]?.push(t); }
}

// Bedded, fractured rock: horizontal ledges of random hardness and vertical joints. Metres, positive = recessed.
function beds(y, along, q, thick) {
  const b = y / thick + 0.5 * n3(along / 17, y / 31, q) + 0.9 * n3(q, y / 19, along / 60), i = Math.floor(b), f = b - i, hard = 0.5 + 0.5 * n3(i * 1.7, q, along / 11);
  const j = along / 5.5 + 0.8 * n3(y / 14, along / 9, q), cell = Math.floor(j), jf = Math.abs(j - cell - 0.5) * 2;
  return 1.9 * hard * (0.35 + 0.65 * sm(0, 0.3, f)) * (1 - 0.8 * sm(0.72, 1, f)) + 1.5 * Math.pow(jf, 9) + 1.1 * (0.5 + 0.5 * n3(cell * 3.1, i * 0.9, q)) + 0.45 * n3(along / 2.1, y / 1.7, q);
}
// Rounded polygon cross-section, 0.8..1.1: joints make rock columns angular, not round.
const facet = (a, q, n) => { const w = Math.PI * 2 / n, b = a + q + 0.35 * Math.sin(a + q * 3), m = ((b % w) + w) % w - w / 2; return Math.min(1.12, 0.86 / Math.cos(m)); };
// Tower surface radius at angle a and relative height h (0..1). Never exceeds 1.32 r.
export function towerRadius(t, a, h) {
  if (t.kind === 'table') { const q = t.seed, y = h * t.h, along = Math.abs(a - Math.PI) * t.r, s = Math.sin(a), c = Math.cos(a); const rim = sm(6, 0, t.h - y), low = 0.9 * t.r - (t.h - y) * 0.7; return Math.max(Math.min(t.r * 1.1, t.r * (0.72 + 0.3 * facet(a, q, 5) + 0.16 * n3(c * 1.6 + q, y / 21, s * 1.6) + 0.08 * n3(c * 4 + q, y / 8, s * 4) + 0.06 * rim) - (0.9 * beds(y + q, along + q * 9, q, 6) - 1.1)), low, t.r * 0.66); }
  const ca = Math.cos(a), sa = Math.sin(a), q = t.seed, r = t.r, y = h * t.h, H = t.h / r;
  let p, lob, det;
  const along = Math.abs(a - Math.PI) * r; // mirrored so the seam closes
  if (t.kind === 'mesa') { p = (1.12 - 0.22 * h) * (1 - 0.10 * sm(0.42, 0.46, h) - 0.1 * sm(0.74, 0.77, h)) * Math.sqrt(1 - Math.pow(h, 22)) + 0.2 * (1 - sm(0, 0.25, h)); lob = 0.2; det = 1; }
  else if (t.kind === 'basalt') { p = (1.05 - 0.3 * h) * facet(a, q, 6) * Math.sqrt(1 - Math.pow(h, 30)); lob = 0.3; det = 0; }
  else if (t.kind === 'ice') { p = (1.12 - 0.42 * h) * facet(a, q, 5) * (1 + 0.42 * h * Math.cos(a - q)) * (0.86 + 0.14 * Math.cos(3 * a + q + 5 * Math.floor(h * 2.6 + 0.3 * Math.cos(2 * a + q)))) * Math.sqrt(1 - Math.pow(h, 26)); lob = 0.32; det = 0.75; }
  else if (t.kind === 'pillar') { p = (1.2 - 0.3 * h) * facet(a, q, 5) * Math.sqrt(1 - Math.pow(Math.min(1, h * (1 + 0.05 * n3(ca * 2, q, sa * 2))), 40)); lob = 0.26; det = 1.15; }
  else { p = (1.16 - 0.3 * h) * (0.4 + 0.6 * facet(a, q, 4)) * Math.pow(1 - Math.pow(h, 3), 0.55) - 0.12 * Math.exp(-Math.pow((y - 6) / 2.2, 2)); lob = 0.36; det = 1; }
  const big = n3(ca * 1.25 + q, h * H * 0.62, sa * 1.25 + q) + 0.45 * n3(ca * 2.9 + q, h * H * 1.5 + 9, sa * 2.9 - q);
  let R = p * (1 + lob * big);
  if (det) R -= (det * (t.kind === 'karst' ? 0.55 : 1) * beds(y + q, along + q * 9, q, 6.5) - 1.6) / r * (0.35 + 0.65 * sm(0, 0.1, 1 - h));
  else { const c = a * Math.round(r * 2.8) / (Math.PI * 2), k = Math.floor(c), f = Math.abs(c - k - 0.5); const n = ((k % Math.round(r * 2.8)) + 7) * 1.37; R -= 0.10 * sm(0.28, 0.5, f) + (0.5 + 0.5 * n3(n, q, 0)) * 0.22 + 0.1 * sm(-0.02, 0.02, n3(n * 3, y / 9, q)); }
  return r * clamp(R, 0, 1.3);
}
// Where plants hold on: ledges, gentle shoulders, crowns. Shared by the rock vertex data and the scatter.
export const plantMask = (x, y, z, up) => sm(0.42, 0.62, 0.5 + 0.5 * n3(x / 11, y / 8, z / 11) + 0.22 * n3(x / 4, y / 3, z / 4) + up);
// Lateral position of the wall face (distance from the centre line) at s, y. Caves push it outward. rec returns cave depth 0..1.
export function wallFace(w, s, y, rec) {
  const off = w.off(s), top = w.top(s), h = clamp((y - 2) / (top - 2)), q = w.side * 13;
  let d;
  if (w.kind === 'strata') d = h * 5.5 + 1.7 * n3(s / 9, y / 26, q) + beds(y, s, q, 7.5) - 1.2 + 2.6 * Math.pow(1 - Math.abs(n3(s / 6.5, y / 60, q + 7)), 7);
  else if (w.kind === 'ice') { // seracs: blocks that lean out at different heights, vertical crevasses between them
    const c = s / 7.5 + 0.7 * n3(y / 38, s / 30, q), i = Math.floor(c), f = Math.abs(c - i - 0.5) * 2, j = Math.floor(y / 19 + 0.5 * n3(i * 2.3, q, 1));
    d = h * h * 7 + 3.6 * n3(s / 30, y / 70, q) + 3 * (0.5 + 0.5 * n3(i * 3.1, j * 1.7, q)) + 3.4 * Math.pow(f, 7) + 0.9 * n3(s / 3.4, y / 9, q + 3) + 0.35 * n3(s / 1.5, y / 1.9, q) - 2.2 + 2.2 * Math.exp(-Math.pow((y - 1.5) / 1.6, 2));
  } else d = h * h * 8 + 4.5 * n3(s / 34, y / 60, q) + 2.2 * n3(s / 13, y / 30, q + 3) + 1.5 * beds(y, s, q, 9) - 1.5 + 3.2 * Math.pow(1 - Math.abs(n3(s / 11, y / 90, q + 5)), 6) + 2.4 * Math.exp(-Math.pow((y - 6) / 2.6, 2));
  let cave = 0;
  for (const c of w.caves) {
    const dx = (s - c.s) / c.rx, dy = (y - c.y) / c.ry; if (Math.abs(dx) > 1.6 || Math.abs(dy) > 1.6) continue;
    const e = Math.sqrt(dx * dx + dy * dy * (dy < 0 ? 1.5 : 1)) + 0.2 * n3(s / 3, y / 3, c.s); const m = 1 - sm(0.62, 1.02, e); cave = Math.max(cave, m); d += c.d * m;
  }
  if (rec) rec.cave = cave;
  return Math.max(off + d, off - 5);
}
export { DEF };
