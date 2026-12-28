// Pure obstacle / pickup layout of a leg. Every row keeps one "fair line" (gap) that is reachable from the previous row.
// env = { length, sections, cx, groundY, corridor, waterY }. Boxes are { u0,u1,y0,y1,s0,s1 }: u, s in leg space, y absolute.
import { clamp, lerp, rng, sectionAt, pace, RUN_SPEED, FLY_SPEED, FLOAT } from './physics.js';

export const FORK_FROM = 245, FORK_LOCK = 125;   // metres before the end of the leg
const INTRO = 130;
const RUN_FAR = 45, FLY_FAR = 140;               // clear metres around the take-off edge
const HUNT = [90, 205];                          // metres before and after the start of a hunt that belong to it alone
// Animals dash past the rider's face: seconds until one has left the picture (or a herd has), seconds of calm before the next row (its sign comes later in an adventure), seconds between two passes.
export const PASS = { secs: 2, herd: 2.8, calm: { easy: 2.6, full: 2.3 }, apart: 9 };

// Scripted spectacle, `at` = share of the leg length. Consumed by herd.js; rows keep `clear` metres free around it.
export const BEATS = {
  jungle_river: [{ type: 'brachio_gate', at: 0.24, clear: 70 }, { type: 'brachio_gate', at: 0.66, clear: 70 }],
  banyan: [{ type: 'stampede', at: 0.2, clear: 0 }, { type: 'stampede', at: 0.52, clear: 0 }],
  karst_lagoon: [{ type: 'surface', at: 0.19, clear: 40 }, { type: 'surface', at: 0.5, clear: 40 }, { type: 'surface', at: 0.8, clear: 30 }],
  red_canyon: [{ type: 'rex_chase', at: 0.14, clear: 50 }, { type: 'stampede', at: 0.3, clear: 0 }, { type: 'rex_chase', at: 0.41, clear: 45 }],
  savanna: [{ type: 'stampede', at: 0.1, clear: 0 }, { type: 'rex_chase', at: 0.2, clear: 40 }, { type: 'stampede', at: 0.36, clear: 0 }, { type: 'rex_chase', at: 0.5, clear: 40 }],
  cliff_caves: [{ type: 'surface', at: 0.34, clear: 30 }, { type: 'surface', at: 0.7, clear: 30 }],
  cloud_valley: [],
  volcano: [{ type: 'stampede', at: 0.07, clear: 0 }, { type: 'rex_chase', at: 0.15, clear: 40 }, { type: 'stampede', at: 0.28, clear: 0 }, { type: 'rex_chase', at: 0.39, clear: 40 }],
  polar_night: [{ type: 'rex_chase', at: 0.19, clear: 45 }, { type: 'stampede', at: 0.36, clear: 0 }, { type: 'rex_chase', at: 0.41, clear: 45 }],
};

const RUN_KINDS = { log: 'jump', root: 'jump', lava_crack: 'jump', chasm: 'jump', branch_low: 'duck', rock: 'steer', stump: 'steer', vine: 'steer', rockfall: 'steer', lava_bomb: 'steer', meteor: 'steer', dino_crossing: 'steer' };
// Dangers of an adventure: every third row or so. hunter: a big one lunges across half of the way; treefall: a tree comes down; geyser: steam bursts from the ground; twister: a whirl of wind or water wanders over the way.
const DANGERS = {
  run: { banyan: ['treefall', 'treefall'], red_canyon: ['hunter', 'treefall'], savanna: ['hunter', 'treefall'], volcano: ['hunter', 'geyser'], polar_night: ['hunter', 'geyser'], meteor_day: ['hunter', 'treefall'] },
  fly: { jungle_river: ['hunter', 'twister'], banyan: ['hunter', 'twister'], karst_lagoon: ['twister', 'hunter'], red_canyon: ['twister', 'hunter'], savanna: ['twister', 'hunter'], cliff_caves: ['hunter', 'twister'], cloud_valley: ['twister', 'hunter'], volcano: ['hunter', 'twister'], deep_sea: ['hunter', 'twister'], polar_night: ['twister', 'hunter'], meteor_day: ['hunter', 'twister'] },
};
const DANGER_ACT = { hunter: 'steer', treefall: 'jump', geyser: 'steer', twister: 'steer' };
// In front of a wall of wood, stone or ice: hands together within this many seconds and the mount rams it. Nothing else opens one: who runs into it is thrown back and stands there until it is told to (physics.js).
export const RAM = 2.6;
export function ram(row, p) { if (row?.act !== 'ram' || (p.wall !== row.o && (row.s - p.s) / p.speed > RAM)) return false; return row.o.ready = true; }
export const LOW = new Set(['deinosuchus']); // lies flat across the way: a good jump clears it as well
const FLY_KINDS = { log_low: 'up', branch_high: 'down', rock_pillar: 'steer', vine: 'steer', arch: 'through', flock: 'steer', stalactite: 'down' };

// easy: an endless ride, fewer rows, wide lanes and no hunters. Otherwise an adventure.
export function planLeg(biomeId, biome, seed, env, { easy = false } = {}) {
  const L = env.length, end = L - FORK_FROM - 10;
  const flyFrom = env.sections.find((x) => x.mode === 'fly' && x !== env.sections[0]) ? env.sections[0].to : -1e9;
  const stages = env.stages ?? [], beats = (BEATS[biomeId] ?? []).map((b) => ({ ...b, s: Math.round(b.at * L) }));
  // Set pieces with an animal in them happen where the world has cleared the view for one.
  for (const b of beats) if (b.type === 'brachio_gate' || b.type === 'rex_chase') {
    const st = stages.filter((q) => q.s < (flyFrom > 0 ? flyFrom - 170 : end - 60) && q.s > INTRO + 40 && !beats.some((x) => x.stage === q)).sort((p, q) => Math.abs(p.s - b.s) + (q.size === 'S') * 20 - Math.abs(q.s - b.s) - (p.size === 'S') * 20)[0];
    if (st) { b.stage = st; b.s = Math.round(st.s) - (b.type === 'rex_chase' ? 14 : 0); }
  }
  // Over the high meadow: down to the ground at its first obstacle, then a long free stretch to fly along with a running herd.
  let m0 = 0; if (env.meadow) { while (m0 < end && !(env.meadow(env.cx(m0), -m0) > 0.9)) m0 += 5; if (m0 < end) beats.push({ type: 'herd', s: m0 + 150, clear: 62 }); }
  // Breathers: a few stages are passed without obstacles, so that there is time to look and to read the name card.
  let calm = INTRO + 60; for (const q of stages) if (q.s > calm && q.s < end - 60 && !beats.some((b) => Math.abs(b.s - q.s) < b.clear + 60) && !(q.s > flyFrom - 80 && q.s < flyFrom + FLY_FAR)) { beats.push({ type: 'calm', s: Math.round(q.s) - 24, clear: 30 }); calm = q.s + (easy ? 260 : 380); }
  // Close passes need wider gaps between rows. That time is taken from the other gaps, so that a leg keeps as many rows as it has without passes.
  const rb = rng(seed ^ 0x6b43), hunts = beats.filter((b) => b.type === 'rex_chase'), hunt = hunts[0], drop = Math.max(flyFrom, 0), from = 5 * RUN_SPEED, wide = PASS.secs + PASS.calm[easy ? 'easy' : 'full'] + (biome.obstacles.includes('log_low') ? 1.3 : 1.1), spots = [];
  const inHunt = (s) => hunts.find((h) => s > h.s - HUNT[0] - 10 && s < h.s + HUNT[1]), taken = (s) => inHunt(s) || (drop && s > drop - wide * 17 && s < drop + 45); // the hunt and the take-off are no places for it
  for (let i = 0, n = (easy || rb() < 0.5 ? 5 : 4) + (biome.panic ? 1 : 0); i < 300 && spots.length < n; i++) { const s = lerp(from, end - 60, rb()); if (!taken(s) && (spots.length || !hunt || s < drop) && spots.every((q) => Math.abs(q - s) > (Math.min(q, s) < drop ? 230 : 290))) spots.push(s); } // the first one of a leg with a tyrannosaur is his, on foot
  spots.sort((p, q) => p - q); const troop = hunt ? Math.max(1, Math.floor(rb() * 3)) : Math.floor(rb() * spots.length); // this one is wide enough for a herd
  const want = lay([], 0, 0).rows.length; let out; // the widest gaps that cost no row
  search: for (const more of [1.2, 0.8, 0.4, 0]) for (const tight of [0.3, 0.65, 1]) { out = lay(spots.slice(), tight, more); if (out.rows.length >= want) break search; }
  return { ...out, beats, easy, panic: !!biome.panic };

  // tight 0..1: how much of the time between two rows that is not needed is given away. more: seconds added to the gaps for passes, to try longer.
  function lay(spots, tight, more) {
  const r = rng(seed ^ 0x9e37), R = (a, b) => lerp(a, b, r()), rows = [], obstacles = [], coins = [], rings = [], updrafts = [], food = [];
  let last = null, last2 = null, arches = 0, n = 0, beasts = 0, g = { u: 0, y: null, w: 2, h: 1.5 };

  let s = INTRO;
  while (s < end) {
    const mode = sectionAt(env.sections, s).mode, prog = clamp((s - INTRO) / (end - INTRO), 0, 1);
    if (s > flyFrom - RUN_FAR && s < flyFrom + FLY_FAR) { s = flyFrom + FLY_FAR; const c = env.corridor(s); g = { ...g, u: 0, y: lerp(c.minY, c.maxY, 0.72) }; continue; } // still high after the cliff
    if (m0 && s > m0 - 60 && s < m0 + 12) s = m0 + 12;
    const beat = beats.find((b) => b.clear && Math.abs(s - b.s) < b.clear);
    if (beat) {
      if (beat.type === 'brachio_gate') {
        const row = brachioGate(env, beat.s, beat.stage?.side ?? 1); rows.push(row); obstacles.push(row.o); g = row.gap;
      }
      s = beat.s + beat.clear + 1; continue;
    }
    const v = mode === 'run' ? pace(env, s) : FLY_SPEED + 2;
    if (s > spots[0]) { spots.shift(); let free = Math.max(rows.at(-1)?.o.s1 ?? 0, from); if (taken(free)) free = inHunt(free) ? inHunt(free).s + HUNT[1] : drop + 45; free += v * (wide + more + (n++ === troop ? PASS.herd - PASS.secs : 0)); if (s < free) { s = free; continue; } }
    const slide = env.slides?.find((q) => s > q.s0 - 50 && s < q.s1 + 30);
    if (slide) { // nothing in the way at that speed, but a wall of ice at the foot
      const row = make('barrier', 'ram', slide.s1 - 14, g, env, R, r, mode, prog, easy); rows.push(row); obstacles.push(row.o); g = row.gap; s = slide.s1 + 45; continue;
    }
    const table = mode === 'run' ? RUN_KINDS : FLY_KINDS, k = rows.length, wall = k % (easy ? 5 : 4) === 2, danger = !easy && !wall && k > 0 && (k % 4 === 0 || (k % 4 === 3 && prog > 0.4)) ? DANGERS[mode][biomeId].filter((k) => k !== 'hunter' || rows.filter((q) => q.o.kind === k).length < 4) : null; // four hunters a leg: more would be no surprise
    const pool = biome.obstacles.filter((k) => table[k] && !(k === last && (k === last2 || k === 'arch')) && !(k === 'arch' && arches > 4)); // a rock arch is an event: five a leg, never two in a row
    let kind = (pool.length ? pool : biome.obstacles.filter((k) => table[k]))[Math.floor(r() * (pool.length || 1))];
    if (env.giant && table[kind] === 'jump' && last && RUN_KINDS[last] === 'jump') kind = 'branch_low'; // no jumps for it: now and then the long neck has to go down instead
    let act = table[kind]; if (wall) [kind, act] = ['barrier', 'ram']; else if (danger?.length) { kind = danger[((k >> 2) + (k % 4 === 3)) % danger.length]; act = DANGER_ACT[kind]; }
    const row = make(kind, act, s, g, env, R, r, mode, prog, easy), guards = wall && biome.block?.[mode];
    if (guards && beasts++ % 2 === 0) { const o = row.o; o.beast = guards[(beasts >> 1) % guards.length]; if (LOW.has(o.beast)) { const b = o.boxes[0]; b.y1 = b.y0 + 2.4; o.s0 = b.s0 = s - 1.5; o.s1 = b.s1 = s + 1.5; } } // every second wall is alive: big animals that only the skill drives away
    rows.push(row); obstacles.push(row.o); g = row.gap; last2 = last; last = kind; if (kind === 'arch') arches++;
    const wave = !easy && rows.length > 6 && rows.length % 8 < 3; // three in quick succession
    const secs = wave ? (mode === 'run' ? 1.75 : 2.1) : lerp(3.2, 2, Math.pow(prog, 0.8)) * (easy ? 1.5 : 1.04) * R(0.92, 1.12), least = easy ? 3 : mode === 'run' ? 1.9 : 2.02;
    s = row.o.s1 + Math.max(mode === 'run' ? Math.max(34, v * 1.7) : 31, v * (secs - Math.max(0, secs - least) * tight));
  }
  pickups(rows, env, coins, rings, updrafts, food, r, R, flyFrom, end);
  return { rows, obstacles, coins, rings, updrafts, food };
  }
}

function make(kind, act, s, prev, env, R, r, mode, prog, easy) {
  const c = env.corridor(s), fly = mode === 'fly', H = Math.min(c.half, fly ? 15 : 6.5), gy = env.groundY(env.cx(s), -s);
  const lo = c.minY + 1.6, hi = c.maxY - 2, tall = hi - lo > 26;
  // Drift up and down through tall corridors so that a leg is not flown at one height.
  const low = env.meadow?.(env.cx(s), -s) > 0.5, rest = low ? lo : lerp(lo, hi, env.cruise ?? 0.4); // over a meadow it goes down to the eyes of the herds
  const mid = clamp(lerp(prev.y ?? rest, rest, low ? 0.9 : 0.45) + (fly ? R(-1, 1) * Math.min(low ? 1.5 : 6, (hi - lo) * 0.18) : 0), lo, hi);
  const o = { kind, s, seed: Math.floor(r() * 1e9), boxes: [], items: [], done: false };
  const gap = { u: 0, y: null, w: 1.5, h: 1.5 };
  const box = (u0, u1, y0, y1, s0, s1, extra) => o.boxes.push({ u0, u1, y0, y1, s0, s1, ...extra });
  // New gap centre: far enough from the last one to be interesting, never unreachable.
  const shift = (amount, limit) => { const d = R(0.45, 1) * amount * (r() < 0.5 ? -1 : 1); let u = prev.u + d; if (Math.abs(u) > limit) u = prev.u - d; return clamp(u, -limit, limit); };
  let prompt = null;

  const side = prev.u >= 0 ? 1 : -1;
  if (act === 'ram') { // a wall across the whole way: only the mount's strength opens it
    const top = fly ? c.maxY + 3 : gy + 5.5 + (env.tall ?? 0) * (env.giant ? 0.4 : 0.8); /* a giant is stopped at the chest, and its rider looks over it */ box(-c.half - 2, c.half + 2, (fly ? c.minY - 6 : gy - 1), top, s - 0.7, s + 0.7);
    o.items.push({ u: 0, w: 2 * c.half + 6, y: fly ? c.minY - 3 : gy, top }); gap.u = prev.u * 0.6; gap.w = H; gap.h = 30; if (fly) gap.y = mid; prompt = 'skill';
  } else if (kind === 'hunter') { // stands or shoots out beside the way and snaps at whoever passes on its side
    const in0 = fly ? 0.8 : -0.4; gap.u = -side * Math.min(H - 1.2, fly ? 7 : 3.4); gap.w = fly ? 2.6 : 1.3; if (fly) { gap.y = mid; gap.h = 4; }
    box(side > 0 ? in0 : -H - 3, side > 0 ? H + 3 : -in0, fly ? mid - 5 : gy, fly ? mid + 5 : gy + 6 + (env.tall ?? 0), s - 1.4, s + 1.4); o.items.push({ u: side * (in0 + 1), side, y: fly ? mid : gy });
  } else if (kind === 'geyser' || kind === 'twister') {
    const tw = kind === 'twister', free = tw ? 5.4 : 2.2, rad = tw ? 3.2 : 1.25; gap.u = tw ? -side * Math.min(H - 1.5, 6) : shift(4.5, H - free); gap.w = tw ? 2.6 : 1.1; if (fly) { gap.y = mid; gap.h = 4; }
    if (tw) { const uc = gap.u + side * (free + rad); box(uc - rad, uc + rad, c.minY - 8, c.maxY + 8, s - 1.5, s + 1.5); o.items.push({ u: uc, r: rad, side, y: c.minY - 2 }); }
    else for (const e of [-1, 1]) for (let u = gap.u + e * (free + rad * 0.8), n = 0; e * u < H + 0.5 && n < 3; u += e * R(2.6, 3.4), n++) { const ds = R(-1, 1), y = env.groundY(env.cx(s + ds) + u, -s - ds); box(u - rad * 0.8, u + rad * 0.8, y - 1, y + 7 + (env.tall ?? 0), s + ds - 0.9, s + ds + 0.9); o.items.push({ u, y, ds, r: rad, delay: R(0, 14) }); }
  } else if (act === 'jump') {
    const deep = kind === 'chasm' ? R(3.6, 5) : kind === 'lava_crack' ? R(3, 4.5) : kind === 'root' ? R(1.4, 2) : R(0.9, 1.3), h = kind === 'lava_crack' || kind === 'chasm' ? 0.5 : kind === 'root' ? R(0.7, 0.95) : R(0.85, 1.15);
    box(-c.half - 1, c.half + 1, gy - 2, gy + h, s - deep / 2, s + deep / 2);
    o.items.push({ u: 0, w: 2 * c.half + 3, h, deep }); o.late = true; gap.u = prev.u * 0.6; gap.w = H; gap.jump = !env.giant; o.step = !!env.giant; prompt = env.giant ? null : 'jump';
  } else if (act === 'duck') {
    const low = gy + 1.75 + (env.tall ?? 0); box(-c.half - 1, c.half + 1, low, low + 2.25, s - 0.5, s + 0.5);
    o.items.push({ u: 0, w: 2 * c.half + 4, y: low + 0.45 }); o.late = true; gap.u = prev.u * 0.6; gap.w = H; gap.duck = true; prompt = 'duck';
  } else if (!fly && kind === 'dino_crossing') {
    // Walks across; meets the path exactly when the player gets there, so the way out is behind its tail.
    const dir = prev.u >= 0 ? 1 : -1, uc = dir * H * 0.5, half = 3.2; // body along u
    gap.u = clamp(uc - dir * (half + 2.6), -H + 1, H - 1); gap.w = 1.6;
    box(uc - half, uc + half, gy, gy + 3, s - 1, s + 1);
    o.move = (b, d, t) => { const k = -dir * clamp(d, -40, 60) * 0.16; t.u0 = b.u0 + k; t.u1 = b.u1 + k; t.y0 = b.y0; t.y1 = b.y1; t.s0 = b.s0; t.s1 = b.s1; return t; };
    o.items.push({ u: uc, dir, y: gy });
  } else if (!fly) {
    const wide = kind === 'vine' ? 1.9 : easy ? 2.6 : lerp(2.4, 1.9, prog);  // half width of the free lane
    gap.u = shift(4.5, H - wide); gap.w = wide * 0.55;
    const falling = kind === 'rockfall' || kind === 'lava_bomb' || kind === 'meteor';
    for (const side of [-1, 1]) {
      let u = gap.u + side * wide;
      while (side * u < H - 0.4) {
        const rad = kind === 'stump' ? R(0.75, 1.05) : kind === 'vine' ? 0.95 : R(0.8, 1.35), us = u + side * rad, ds = R(-1.2, 1.2) * (kind === 'vine' ? 0.4 : 1);
        const y = env.groundY(env.cx(s + ds) + us, -s - ds);
        if (kind === 'vine') box(us - rad * 0.8, us + rad * 0.8, y + 0.7, y + 7 + (env.tall ?? 0), s + ds - 0.4, s + ds + 0.4);
        else box(us - rad * 0.8, us + rad * 0.8, y - 1, y + rad * (kind === 'stump' ? 1.2 : 1.35), s + ds - rad * 0.8, s + ds + rad * 0.8);
        o.items.push({ u: us, y, ds, r: rad, delay: R(8, 24) });
        u = us + side * (rad + (kind === 'vine' ? 0.1 : R(0.3, 1.6)));
        if (o.items.length > 9) break;
      }
    }
    if (falling) o.move = (b, d, t) => { t.u0 = b.u0; t.u1 = b.u1; t.s0 = b.s0; t.s1 = b.s1; const k = fallHeight(d); t.y0 = b.y0 + k; t.y1 = b.y1 + k; return t; };
  } else if (act === 'up') {
    const y = lo + R(0.4, 1.2);  // trunk centre line
    box(-c.half - 3, c.half + 3, c.minY - 6, y + 0.9, s - 0.9, s + 0.9);
    o.items.push({ u: 0, w: 2 * c.half + 26, y, r: 1.05 }); gap.u = prev.u * 0.7; gap.w = H; gap.h = 1.6; gap.y = clamp(Math.max(mid, y + 4), lo, hi); prompt = 'flap';
  } else if (kind === 'branch_high') {
    const y = clamp(lo + R(4.6, 6.5), lo + 4.2, hi + 1);
    box(-c.half - 3, c.half + 3, y - 0.8, y + 1.8, s - 1, s + 1);
    o.items.push({ u: 0, w: 2 * c.half + 26, y, r: 0.9 }); gap.u = prev.u * 0.7; gap.w = H; gap.h = 1.4; gap.y = Math.max(lo + 0.4, y - 4); prompt = 'duck';
  } else if (kind === 'stalactite') {
    const roof = Math.max(lo + 7.5, mid + R(1.5, 3.5)), n = 5; gap.y = roof - 6.6; gap.h = 1.4; gap.u = shift(5, H - 4); gap.w = 2.6;
    for (let i = 0; i < n; i++) {
      const u = lerp(-H, H, (i + 0.5) / n) + R(-1.5, 1.5), free = Math.abs(u - gap.u) < 3.6, len = free ? R(1.2, 2) : R(3.6, 5.2), rad = R(0.9, 1.4), ds = R(-1.5, 1.5);
      box(u - rad * 0.6, u + rad * 0.6, roof - len, roof + 3, s + ds - rad * 0.6, s + ds + rad * 0.6); o.items.push({ u, y: roof, len, r: rad, ds });
    }
    box(-c.half - 3, c.half + 3, roof, roof + 3.5, s - 2.5, s + 2.5); o.roof = roof; prompt = 'duck';
  } else if (kind === 'arch') {
    const w = (easy ? 6.6 : lerp(6.4, 5.4, prog)) + (tall ? 1.6 : 0), h = tall ? 12 : 9.5, top = tall ? R(5, 7) : R(3, 4), leg = tall ? R(6, 8.5) : R(3.4, 4.6);
    gap.u = shift(7, Math.max(0, H - w - 1)); gap.y = clamp(mid + R(-3, 3) * (low ? 0.2 : 1), lo + 1.5, Math.max(lo + 1.5, hi - 3)); gap.w = w * 0.5; gap.h = 2.2;
    const y1 = gap.y + h * 0.5;
    box(gap.u - w - leg, gap.u - w, c.minY - 20, y1 + top, s - 1.8, s + 1.8); box(gap.u + w, gap.u + w + leg, c.minY - 20, y1 + top, s - 1.8, s + 1.8);
    box(gap.u - w, gap.u + w, y1, y1 + top, s - 1.5, s + 1.5);
    o.items.push({ u: gap.u, w, y1, top, leg });
  } else if (kind === 'flock') {
    // Comes head-on in a loose band; the free side is telegraphed by the band itself.
    const side = prev.u > 0 ? 1 : -1; gap.u = clamp(-side * R(5, 8), -H + 2, H - 2); gap.w = 2.6; gap.y = mid; gap.h = 3;
    for (let i = 0; i < 7; i++) {
      const u = gap.u + side * (6.5 + (i % 3) * 4.4 + R(-0.6, 0.6)), y = clamp(mid + R(-3.5, 3.5), lo, hi), ds = i * 2.6 + R(-1, 1);
      box(u - 1.5, u + 1.5, y - 0.6, y + 0.6, s + ds - 1, s + ds + 1); o.items.push({ u, y, ds, ph: r() });
    }
    o.move = (b, d, t) => { const k = clamp(d, -60, 200) * 0.45; t.u0 = b.u0; t.u1 = b.u1; t.y0 = b.y0; t.y1 = b.y1; t.s0 = b.s0 + k; t.s1 = b.s1 + k; return t; };
    o.approach = 0.45;
  } else { // rock_pillar, vine
    const vine = kind === 'vine', wide = vine ? 4.2 : easy ? 6 : lerp(5.6, 4.6, prog);
    gap.u = shift(vine ? 6 : 9, Math.max(0, H - wide)); gap.w = wide * 0.5; gap.y = mid; gap.h = 3;
    for (const side of [-1, 1]) {
      let u = gap.u + side * wide, n = 0;
      while (side * u < H + 1 && n++ < (vine ? 5 : 2)) {
        const rad = vine ? 1.3 : tall ? R(4.6, 8) : R(2.1, 3.3), us = u + side * rad, ds = vine ? R(-0.7, 0.7) : R(-3, 3), low = !vine && r() < (tall ? 0.6 : 0.35);
        const y1 = vine ? hi + 6 : low ? lerp(mid, hi, 0.45) + 3 : hi + R(6, 16), y0 = vine ? lerp(lo, hi, R(0.05, 0.3)) : c.minY - 20;
        box(us - rad * 0.75, us + rad * 0.75, y0, y1, s + ds - rad * 0.75, s + ds + rad * 0.75);
        o.items.push({ u: us, r: rad, y0, y1, ds }); u = us + side * (rad + (vine ? 0.2 : R(5, 9)));
      }
    }
  }
  if (gap.y == null && fly) gap.y = mid;
  o.s0 = Math.min(...o.boxes.map((b) => b.s0), s); o.s1 = Math.max(...o.boxes.map((b) => b.s1), s);
  if (!prompt) { const d = gap.u - prev.u; prompt = Math.abs(d) < 0.8 ? null : d < 0 ? 'left' : 'right'; }
  gap.over = gap.jump ? o.s1 - o.s0 + 1.2 : 0;
  return { s: o.s0, kind, act, gap, prompt, o, mode };
}

// Height above rest of a falling rock / lava bomb as the player closes in, a free fall from 34 m: rests 20 m before contact so that the lane is readable.
export const FALL_FROM = 58, FALL_TO = 20;
export const fallHeight = (d, from = 34) => { const t = clamp((FALL_FROM - d) / (FALL_FROM - FALL_TO), 0, 1); return from * (1 - t * t); };

// A wading Brachiosaurus fills most of the river, tail towards its stage: pass in front of its chest, under the neck. Sizes from the model at scale k.
function brachioGate(env, s, side) {
  const c = env.corridor(s), k = 1.2, uo = 2.5, water = env.waterY ?? 0, gy = clamp(Math.min(env.groundY(env.cx(s) + side * 6, -s), env.groundY(env.cx(s) - side * 1.5, -s)), water - 2.5, water - 1.6), lo = c.minY + 1.6;
  const box = (a, b, y0, y1, w) => ({ u0: Math.min(side * a, side * b), u1: Math.max(side * a, side * b), y0, y1, s0: s - w, s1: s + w });
  const o = { kind: 'brachio_gate', s, seed: 1, items: [{ u: side * uo, y: gy, scale: k, side }], done: false, s0: s - 2, s1: s + 2, boxes: [
    box(uo - 3.6 * k, c.half + 2, gy, gy + 8.6 * k, 2), box(uo - 5.5 * k, uo - 3.6 * k, gy + 6.6 * k, gy + 15 * k, 1), box(uo - 7.4 * k, uo - 5.5 * k, gy + 9.8 * k, gy + 15 * k, 1)] };
  return { s: o.s0, kind: o.kind, act: 'through', gap: { u: -side * 5.2, y: Math.max(lo + 0.3, 3.4), w: 1.2, h: 1.2, over: 0 }, prompt: side > 0 ? 'left' : 'right', o, mode: 'fly' };
}

function pickups(rows, env, coins, rings, updrafts, food, r, R, flyFrom, end) {
  let a = { s: 40, gap: { u: 0, y: null } }, flyN = 0, k = 0; const up = env.giant ? env.tall : 0; // the head of a giant picks things up where it is
  for (const q of env.slides ?? []) for (let s = q.s0 + 4; s < q.s1 - 22; s += 4.2) { const u = Math.sin((s - q.s0) * 0.055) * (env.corridor(s).half - 1.8); coins.push({ s, u, y: env.groundY(env.cx(s) + u, -s) + 1.4 + up }); }
  const yAt = (s, gap) => { const c = env.corridor(s); return gap.y ?? lerp(c.minY + 1.6, c.maxY - 2, env.cruise ?? 0.4); };
  for (const b of [...rows, { s: end + 60, gap: { u: 0, y: null } }]) {
    const from = a.s + 14, to = b.s - (b.gap.jump ? 9 : 5), span = to - from;
    if (span > 16) {
      const n = Math.min(6, Math.floor(span / 4.5)), start = from + r() * (span - n * 3.4);
      const fly = sectionAt(env.sections, start).mode === 'fly';
      const special = fly && ++flyN % 3 === 0;
      if (!special && k++ % 3 === 1) { // something to eat, a little beside the straight line
        const s = from + span * 0.5, c = env.corridor(s), air = sectionAt(env.sections, s).mode === 'fly', u = clamp(lerp(a.gap.u, b.gap.u, 0.5) + R(-2, 2), 2 - c.half, c.half - 2); if (air === fly && !(s > flyFrom - 12 && s < flyFrom + FLY_FAR - 15)) food.push({ s, u, kind: food.length % 2 ? 'fruit' : 'meat', y: fly ? clamp(lerp(yAt(s, a.gap), yAt(s, b.gap), 0.5), c.minY + 1.5, c.maxY - 1.5) : env.groundY(env.cx(s) + u, -s) + 1.6 + up });
      }
      if (special && flyN % 6 === 0 && span > 40) { // updraft: a warm column that lifts to a high line of coins
        const s = from + 8, u = lerp(a.gap.u, b.gap.u, 0.3), c = env.corridor(s);
        updrafts.push({ s, u, r: 4.5, y0: c.minY - 3, y1: c.maxY });
        for (let i = 0; i < 6; i++) coins.push({ s: s + 9 + i * 3.4, u: lerp(u, b.gap.u, i / 8), y: lerp(yAt(s, a.gap), c.maxY - 3, Math.min(1, 0.45 + i * 0.1)) });
      } else if (special) {
        const s = (from + to) / 2;
        rings.push({ s, u: clamp(lerp(a.gap.u, b.gap.u, 0.5), -env.corridor(s).half + 4, env.corridor(s).half - 4), y: lerp(yAt(s, a.gap), yAt(s, b.gap), 0.5), r: 3.6 });
      } else for (let i = 0; i < n; i++) {
        const s = start + i * 3.4, t = clamp((s - a.s) / (b.s - a.s), 0, 1), e = t * t * (3 - 2 * t);
        if ((s > flyFrom - 12 && s < flyFrom + FLY_FAR - 15) || env.slides?.some((q) => s > q.s0 - 4 && s < q.s1)) continue;
        const u = lerp(a.gap.u, b.gap.u, e), run = sectionAt(env.sections, s).mode === 'run', c = env.corridor(s);
        coins.push({ s, u, y: run ? env.groundY(env.cx(s) + u, -s) + 1.5 + up : clamp(lerp(yAt(s, a.gap), yAt(s, b.gap), e), c.minY + 1, c.maxY - 1) });
      }
      if (b.gap.jump) for (let i = -1; i <= 1; i++) { const s = b.s + b.gap.over / 2 + i * 2.4; coins.push({ s, u: b.gap.u, y: env.groundY(env.cx(s) + b.gap.u, -s) + 3.3 - Math.abs(i) * 0.35 }); }
    }
    a = b;
  }
  coins.sort((x, y) => x.s - y.s); food.sort((x, y) => x.s - y.s);
}

// Bot used by ?bot=1, by the menu backdrop and by the solver test. `late` seconds of delay and `noise` imitate pose input.
export function createBot({ late = 0, noise = 0, seed = 1 } = {}) {
  const r = rng(seed), q = [], out = { steer: 0, lift: 0, jump: false, duck: false, flap: false, glide: false, skill: false };
  let nz = 0, jumped = null;
  return (p, row, dt, fork = 0) => {
    const c = { steer: 0, lift: 0, jump: false, duck: false, flap: false, glide: false, skill: false, at: p.time = (p.time || 0) + dt };
    nz += ((r() * 2 - 1) * noise * 3 - nz) * Math.min(1, dt * 5);
    if (row) {
      const ds = row.s - p.s, t = ds / p.speed;
      if (p.wall === row.o) c.skill = true;
      else if (t < 2.6) {
        c.steer = clamp((row.gap.u - p.u - p.vu * 0.3) / 2.5, -1, 1);
        if (p.mode === 'fly' && row.gap.y != null) c.lift = clamp((row.gap.y - p.y - p.vy * 0.35) / 2.2, -1, 1);
        if (row.gap.jump && t < 0.38 + late && jumped !== row) { c.jump = true; jumped = row; }
        if (row.act === 'ram' && !row.o.ready && t < 1.6) c.skill = true;
        if (row.gap.duck && t < 0.45 + late && t > -0.3) c.duck = true;
      }
    }
    if (fork) c.steer = fork;
    c.steer = clamp(c.steer + nz, -1, 1); c.lift = clamp(c.lift + nz * 0.7, -1, 1);
    q.push(c);
    out.jump = out.flap = out.skill = false;
    while (q.length && q[0].at <= p.time - late) { const n = q.shift(); out.steer = n.steer; out.lift = n.lift; out.duck = n.duck; out.jump ||= n.jump; out.skill ||= n.skill; }
    return out;
  };
}
// The sign the player sees for the next row: 'jump' | 'duck' | 'flap' | 'left' | 'right' | 'skill' | null. lead: seconds ahead (longer for small children).
// A jump is asked for late enough that doing it at once still carries the mount over (physics floats for FLOAT seconds).
export function signFor(p, row, lead) {
  if (!row) return null; if (p.wall === row.o) return row.o.ready ? null : 'skill';
  const t = (row.s - p.s) / p.speed, k = row.prompt; if (t <= 0 || t >= (k === 'jump' ? Math.min(lead, FLOAT - 0.2) : k === 'flap' && p.mode === 'fly' ? lead + 0.6 : lead)) return null;
  if (k === 'skill') return row.o.ready ? null : k;
  if (k === 'left' || k === 'right' || (!k && Math.abs(row.gap.u - p.u) > row.gap.w)) { const d = row.gap.u - p.u - p.vu * 0.3; return Math.abs(d) < row.gap.w ? null : d < 0 ? 'left' : 'right'; }
  return p.mode === 'fly' && row.gap.y != null && (k === 'flap' || k === 'duck') && Math.abs(row.gap.y - p.y) < row.gap.h ? null : k;
}
// May a close pass begin at s, at v m/s? Not in the first seconds, at the take-off, near the fork, nor when a row (or its sign) is due before the animals are gone.
export function passFree({ rows, easy }, env, s, v, secs = PASS.secs, first = 5) {
  const drop = env.sections[0].mode === 'run' ? env.sections[0].to : 0, gone = s + v * secs, clear = gone + v * PASS.calm[easy ? 'easy' : 'full'];
  if (s < first * v || gone > env.length - FORK_FROM || (s < drop ? clear > drop : s < drop + 45)) return false;
  return !rows.some((q) => q.o.s1 > s - 5 && q.s < clear + (q.prompt === 'flap' ? 0.6 * v : 0)); // the sign to climb comes earlier
}
// Every stretch [s, to] of a leg where one may begin, s at a random place in it. `herd`: long enough for a group. `due`: the 3 to 6 of this ride (2 to 5 in an adventure), at least PASS.apart seconds from each other; the others stand in for one that fell through.
export function passMoments(plan, env, seed) {
  const r = rng(seed ^ 0x2c7e), drop = env.sections[0].mode === 'run' ? env.sections[0].to : 0, at = (s) => (s < drop ? pace(env, s) : FLY_SPEED + 1), all = [], hunts = plan.beats.filter((b) => b.type === 'rex_chase'), hunt = hunts[0];
  let w = null; for (let s = 0; s < env.length; s++) if (passFree(plan, env, s, at(s)) && !hunts.some((h) => s > h.s - HUNT[0] && s < h.s + HUNT[1])) { if (!w) all.push(w = { s, to: s, due: false }); w.to = s; } else w = null; // nobody dares to come near while the tyrannosaur hunts
  for (let i = all.length - 1; i >= 0; i--) if (all[i].to - all[i].s < 6) all.splice(i, 1); // too short to try twice
  for (const m of all) { m.herd = passFree(plan, env, Math.ceil(m.s) + 8, at(m.s), PASS.herd); m.s += (m.to - m.s) * 0.4 * r(); }
  const due = []; for (const m of all.slice(!hunt && all.length > 3 && r() < 0.5 ? 1 : 0)) { const from = due.length ? due.at(-1).s + (PASS.apart + PASS.secs + 0.5) * at(m.s) : 0; if (m.to - from > 6) { m.s = Math.max(m.s, from); due.push(m); } }
  for (const n = (plan.easy ? 5 : 4) + (r() < 0.4) + (plan.panic ? 2 : 0), from = hunt ? 1 : 0; due.length > n;) due.splice(from + Math.floor(r() * (due.length - from)), 1); // the first one of a leg with a tyrannosaur is his
  for (const m of due) m.due = true;
  return all;
}
export const HUNTERS = new Set(['tyrannosaurus', 'nanuqsaurus']); // the one that hunts the player in its region: his passes come first
// Who comes next: options [{ id, kind, n }] (n > 1: a herd), best first. A tyrannosaur that has not been there yet, then species seen least in this ride (all alike, however many ways they have), never the same species in the same way twice in a row if there is a choice. herd: it is the turn of a group.
export function passOrder(options, past, r, herd) {
  const last = past.at(-1), luck = {}, seen = (id) => past.filter((q) => q.id === id).length, mark = (o) => (HUNTERS.has(o.id) && !seen(o.id) ? 9 : 0) + ((o.n > 1) === herd) * 2 - seen(o.id) - (o.id === last?.id) * (o.kind === last?.kind ? 20 : 1) + (luck[o.id] ??= r()) + r() * 0.3;
  return options.map((o) => [mark(o), o]).sort((a, b) => b[0] - a[0]).map((q) => q[1]);
}
// Next row whose end is still ahead of the player.
export function nextRow(rows, p, i) { while (i < rows.length && rows[i].o.s1 + 1.5 < p.s) i++; return i; }
