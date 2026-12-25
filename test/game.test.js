import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGS, BIOMES, START } from '../src/biomes.js';
import { createPlayer, place, step, collide, hit, overlaps, clamp, rng, RUN_SPEED, FLY_MIN, FLY_MAX, GRACE } from '../src/game/physics.js';
import { planLeg, createBot, nextRow, signFor, FORK_FROM, passFree, passMoments, passOrder, PASS } from '../src/game/plan.js';
import { MODES, newRun, addSpecies, addPickup, addNear, addHit, endLeg, loadSave, mergeRun, keep, stars, forkChoices, START_LIVES } from '../src/game/rules.js';

import { blockers, makeLane, seats } from '../src/game/lane.js';
import { makeLayout } from '../src/world/layout.js';

// Real terrain layout of the world module (pure).
const envs = new Map(), realEnv = (id, seed) => { const k = id + seed; if (!envs.has(k)) envs.set(k, { ...makeLayout(id, seed), sections: BIOMES[id].sections, cruise: BIOMES[id].cruise }); return envs.get(k); };
// Synthetic leg with the contract's worst allowed bends.
export function fakeEnv(id, seed = 1) {
  const b = BIOMES[id], k = 0.42 / 22, runTo = b.sections[0].mode === 'run' ? b.sections[0].to : 0;
  const cx = (s) => 22 * Math.sin(s * k + seed), ground = (s) => (s < runTo ? 12 + Math.sin(s * 0.03) * 1.2 : -4);
  return { length: b.length, sections: b.sections, waterY: 0, cx, groundY: (x, z) => ground(-z),
    corridor: (s) => { const run = s < runTo, wide = clamp((s - (b.length - 240)) / 120, 0, 1) * 12; return { half: (run ? 5.5 : 12) + wide, minY: run ? ground(s) : 1.5, maxY: run ? ground(s) + 9 : 20 }; } };
}
function ride(id, seed, opts = {}) {
  const env = opts.env ?? fakeEnv(id, seed), plan = planLeg(id, BIOMES[id], seed, env, opts), p = createPlayer(), bot = createBot({ late: opts.late ?? 0.13, noise: opts.noise ?? 0.22, seed });
  place(p, env, 0);
  let i = 0, t = 0; const hits = [], dt = 1 / 60, aim = {};
  while (p.s < env.length - 5 && t < 200) {
    i = nextRow(plan.rows, p, i); const row = plan.rows[i];
    const inp = opts.idle ? { steer: 0, lift: 0 } : bot(p, row, dt);
    if (row) Object.assign(aim, row.gap, { ds: row.s - p.s });
    step(p, inp, env, dt, row ? aim : null, opts.explore ? 1 : 0.5);
    if (collide(p, plan.obstacles, dt) === 'hit') { hits.push(`${id}#${seed}@${Math.round(p.s)} ${p.hitKind} u=${p.u.toFixed(1)}/${row?.gap.u.toFixed(1)} y=${p.y.toFixed(1)}/${row?.gap.y?.toFixed(1)}`); hit(p); }
    assert.ok(Number.isFinite(p.u + p.y + p.vy + p.speed), 'finite state');
    t += dt;
  }
  return { hits, t, p, plan, env };
}

for (const id of Object.keys(BIOMES)) test(`every ${id} leg is passable by a late, noisy bot`, () => {
  const all = []; let rows = 0;
  for (let seed = 1; seed <= 24; seed++) for (const explore of [false, true]) for (const env of [fakeEnv(id, seed), realEnv(id, seed)]) { const r = ride(id, seed, { explore, env }); all.push(...r.hits); rows += r.plan.rows.length; }
  assert.deepEqual(all, [], `${all.length} hits in ${rows} rows`);
});

test('rows are telegraphed and the fork stretch stays free', () => {
  for (const id in BIOMES) for (let seed = 1; seed <= 24; seed++) {
    const { plan, env } = ride(id, seed, { idle: true, env: realEnv(id, seed) });
    assert.ok(plan.rows.length >= 6, `${id} has ${plan.rows.length} rows`);
    for (let i = 1; i < plan.rows.length; i++) assert.ok(plan.rows[i].s - plan.rows[i - 1].o.s1 >= 1.6 * (plan.rows[i].mode === 'run' ? 18 : 24), `${id} spacing ${plan.rows[i].s - plan.rows[i - 1].o.s1}`);
    for (const o of plan.obstacles) assert.ok(o.s1 < env.length - FORK_FROM + 12);
    for (const a of plan.amber) { const c = env.corridor(a.s); assert.ok(Math.abs(a.u) <= c.half && a.y > c.minY && a.y < c.maxY, `${id} amber in corridor`); }
  }
});

test('an idle player is launched at the cliff, never stalls, never leaves the corridor', () => {
  for (const id in BIOMES) {
    const env = fakeEnv(id), p = createPlayer(); place(p, env, 0); let t = 0; const ev = [];
    const inp = { steer: 1, lift: -1 };
    while (p.s < env.length && t < 200) {
      if (t > 30) { inp.steer = -1; inp.lift = 1; }
      step(p, inp, env, 1 / 60, null, 0, (e, v) => ev.push([e, v])); t += 1 / 60;
      const c = env.corridor(p.s);
      assert.ok(Math.abs(p.u) <= c.half + 1e-6);
      if (p.mode === 'fly') { assert.ok(p.speed >= FLY_MIN && p.speed <= FLY_MAX); assert.ok(p.y >= c.minY - 0.3 && (p.y <= c.maxY + 0.01 || p.air < 4), `${id} y=${p.y} s=${p.s}`); }
    }
    assert.equal(ev.filter((e) => e[0] === 'takeoff').length, env.sections.length - 1);
  }
});

test('jump: buffered, early jump floats over, late jump is forgiven', () => {
  const env = { ...fakeEnv('banyan'), groundY: () => 0, corridor: () => ({ half: 5, minY: 0, maxY: 9 }) };
  const jumpAt = (lead) => { // lead = seconds before contact
    const p = createPlayer(); Object.assign(p, { s: 100, mode: 'run', grounded: true, speed: 15, coyote: 0.1 });
    const o = { kind: 'log', late: true, s: 140, s0: 139.4, s1: 140.6, boxes: [{ u0: -6, u1: 6, y0: -1, y1: 1.1, s0: 139.4, s1: 140.6 }] }; let done = false, res = null;
    for (let t = 0; t < 6 && p.s < 150; t += 1 / 60) {
      const ds = o.s0 - p.s, jump = !done && (ds - 0.9) / p.speed <= lead; if (jump) done = true;
      step(p, { steer: 0, lift: 0, jump }, env, 1 / 60, { u: 0, y: null, w: 5, h: 1, ds, over: 2.4 }, 0.5);
      if (collide(p, [o], 1 / 60) === 'hit') res = 'hit';
    }
    return res;
  };
  for (const lead of [1.1, 0.9, 0.6, 0.35, 0.15, 0.02]) assert.equal(jumpAt(lead), null, `jump ${lead}s before contact`);
  assert.equal(jumpAt(-9), 'hit');
  assert.ok(GRACE >= 0.15);
});

test('duck lowers the body volume', () => {
  const p = createPlayer(); Object.assign(p, { mode: 'run', s: 10, y: 0 });
  const b = { u0: -5, u1: 5, y0: 1.75, y1: 4, s0: 9, s1: 11 };
  assert.equal(overlaps(p, b), true); p.ducking = true; assert.equal(overlaps(p, b), false);
});

// The signs alone must be enough: somebody who does only what the sign says, some time after it appears, and never climbs with the arms.
function obey(id, seed, wait, explore) {
  const env = realEnv(id, seed), plan = planLeg(id, BIOMES[id], seed, env, { explore }), p = createPlayer(), dt = 1 / 60, aim = {}, inp = {}, hits = []; place(p, env, 0);
  let i = 0, t = 0, sign = null, since = 0, beat = 0;
  while (p.s < env.length - FORK_FROM && t < 220) {
    t += dt; i = nextRow(plan.rows, p, i); const row = plan.rows[i], edge = env.sections[0].to < env.length ? env.sections[0].to - p.s : 1e9;
    const k = p.mode === 'run' && edge < p.speed * 2.2 ? 'flap' : signFor(p, row, explore ? 2.5 : 2); if (k !== sign) { sign = k; since = t; beat = 0; }
    const act = t - since > wait ? sign : null, d = row && row.s - p.s < 60 ? row.gap.u - p.u - p.vu * 0.4 : 0;
    inp.steer = Math.max(-1, Math.min(1, d / 3)); inp.lift = 0; inp.jump = act === 'jump' && !beat; inp.flap = act === 'flap' && t > beat; inp.duck = act === 'duck'; if (inp.jump) beat = 1; if (inp.flap) beat = t + 0.7;
    if (row) Object.assign(aim, row.gap, { ds: row.s - p.s });
    step(p, inp, env, dt, row ? aim : null, explore ? 1 : 0.5); if (collide(p, plan.obstacles, dt) === 'hit') { hits.push(p.hitKind); hit(p); }
  }
  return { hits, kinds: plan.rows.map((r) => r.kind) };
}
test('doing what the sign says, 0.4 to 0.8 s later, clears logs, roots, cracks and low trunks', () => {
  const own = ['log', 'root', 'lava_crack', 'log_low'];
  for (const explore of [true, false]) for (const wait of [0.4, 0.8]) { let n = 0, bad = 0; for (const id of ['jungle_river', 'banyan', 'savanna', 'volcano']) for (let s = 1; s <= 6; s++) { const r = obey(id, s, wait, explore); n += r.kinds.filter((k) => own.includes(k)).length; bad += r.hits.filter((k) => own.includes(k)).length; } assert.ok(n > 20 && bad <= n * 0.03, `${bad} of ${n} hit, explore ${explore}, ${wait} s`); }
});

test('rules: lives, combo, stars, save round trip', () => {
  const run = newRun('challenge');
  for (let i = 0; i < 12; i++) addPickup(run); addNear(run); addSpecies(run, 'triceratops');
  assert.ok(run.score > 0 && run.combo > 1);
  for (let i = 0; i < START_LIVES; i++) addHit(run);
  assert.equal(run.lives, 0); assert.equal(run.combo, 1); assert.equal(run.over, true);
  const calm = newRun('explore'); for (let i = 0; i < 9; i++) addHit(calm); assert.equal(calm.over, false);
  endLeg(calm, START, 1300); endLeg(calm, 'banyan', 1100);
  const store = new Map(), ls = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const save = loadSave(ls); for (const b of calm.route) keep(save, 'biomes', b, ls); calm.score = 9000; assert.equal(mergeRun(save, calm, ls), false, 'exploring sets no record');
  const again = loadSave(ls); assert.deepEqual(again.biomes, { jungle_river: 1, banyan: 1 }); assert.equal(again.runs, 1); assert.equal(again.best, 0);
  for (const bad of ['{broken', '{"v":1,"biomes":null,"runs":"x","species":{"a":"b"}}']) { ls.setItem('cuoi-khung-long', bad); const s = loadSave(ls); assert.equal(s.runs, 0); assert.deepEqual([s.biomes, s.species], [{}, {}]); }
  assert.equal(stars(calm), 0); calm.finished = true; assert.equal(stars(calm), 1, 'bumps cost no star when exploring'); assert.equal(stars({ ...newRun('challenge'), finished: true, hits: 1, amber: 90 }), 3);
});

test('set pieces stand on stages and leave room to look', () => {
  for (const id in BIOMES) for (let seed = 1; seed <= 12; seed++) {
    const env = realEnv(id, seed), plan = planLeg(id, BIOMES[id], seed, env, { explore: true });
    for (const b of plan.beats) if (b.type === 'brachio_gate' || b.type === 'rex_chase') assert.ok(env.stages.includes(b.stage), `${id} ${b.type} without a stage`);
    for (const r of plan.rows) assert.ok(r.kind && Number.isFinite(r.s), `${id} row without a kind`);
    assert.ok(plan.beats.filter((b) => b.type === 'calm').length >= 1, `${id}#${seed} never pauses`);
  }
});

test('seats stay on the stage; the lane beside the path avoids trees and rocks', () => {
  for (const r of [5, 8, 14]) for (const len of [3, 8.5, 14, 22]) for (let n = 1; n <= 5; n++) for (const q of seats({ r }, n, len)) assert.ok(Math.hypot(q.ds, q.du) <= r + 0.01, `seat off the stage r=${r} len=${len}`);
  const env = realEnv('banyan', 3), wall = []; for (let s = 60; s < 700; s += 11) wall.push({ x: env.cx(s) + env.corridor(s).half + 2 + (s % 3), z: -s, r: 1.2 });
  const hit = blockers(null, null, wall), lane = makeLane(env, hit, 1, 0, 820); let bad = 0, n = 0;
  for (let s = 20; s < 800; s += 2) { const u = lane(s); assert.ok(u > env.corridor(s).half + 0.8); n++; if (hit(env.cx(s) + u, -s, 0.6) > 0) bad++; }
  assert.ok(bad / n < 0.02, `lane blocked ${bad} of ${n}`);
});

test('close passes: clear of rows, far apart, a tyrannosaur first where one lives, never the same twice in a row', () => {
  // Rows per leg before there were passes, over the same 24 seeds: [explore, challenge]. Passes use the gaps, they do not cost obstacles.
  const before = { jungle_river: [9.8, 12.9], banyan: [8.9, 12.3], karst_lagoon: [10.6, 14], red_canyon: [7.8, 10.9], savanna: [10.2, 13.2], cliff_caves: [8.7, 11.9], cloud_valley: [10, 12.7], volcano: [9.3, 11.7] }, rows = {};
  for (const id in BIOMES) for (let seed = 1; seed <= 24; seed++) for (const explore of [true, false]) {
    const env = realEnv(id, seed), plan = planLeg(id, BIOMES[id], seed, env, { explore }), all = passMoments(plan, env, seed), due = all.filter((m) => m.due);
    assert.ok(due.length >= (explore ? 2 : 1) && due.length <= (explore ? 4 : 3), `${id}#${seed} ${due.length} passes`); (rows[id] ??= [0, 0])[explore ? 0 : 1] += plan.rows.length / 24;
    if (BIOMES[id].chase && env.sections[0].mode === 'run') assert.ok(due[0].to <= env.sections[0].to, `${id}#${seed} no stretch on foot for the tyrannosaur`);
    for (const m of due) assert.ok(passFree(plan, env, Math.ceil(m.s), RUN_SPEED), `${id}#${seed} a row is near at ${m.s}`);
    for (let i = 1; i < due.length; i++) assert.ok(due[i].s - due[i - 1].s >= RUN_SPEED * PASS.apart, `${id}#${seed} passes too close`);
  }
  for (const id in before) { assert.ok(rows[id][0] >= before[id][0] * 0.9, `${id} explore ${rows[id][0]} rows`); assert.ok(rows[id][1] >= before[id][1] * 0.95, `${id} challenge ${rows[id][1]} rows`); }
  const options = [['tyrannosaurus', 'over', 1], ['tyrannosaurus', 'lunge', 1], ['triceratops', 'over', 1], ['triceratops', 'stream', 6], ['velociraptor', 'cross', 7]].map(([id, kind, n]) => ({ id, kind, n })), r = rng(5), past = []; let herds = 0;
  for (let i = 0; i < 60; i++) { const o = passOrder(options, past, r, i % 3 === 2)[0], last = past.at(-1); if (!i) assert.equal(o.id, 'tyrannosaurus'); assert.ok(o.id !== last?.id || o.kind !== last?.kind); if (i % 3 === 2 && i < 9) assert.ok(o.n > 1); herds += o.n > 1; past.push(o); }
  assert.ok(herds > 10); assert.equal(new Set(past.map((o) => o.id)).size, 3);
});

test('every fork offers two different regions the ride has not been to, and any can come up', () => {
  const seen = new Set();
  for (const start in BIOMES) for (let n = 0; n < 60; n++) { const been = [start]; while (been.length < LEGS) { const two = forkChoices(been); assert.equal(new Set([...two, ...been]).size, been.length + 2); for (const id of two) assert.ok(BIOMES[id]), seen.add(start + id); been.push(two[n & 1]); } }
  assert.equal(seen.size, 56);
  assert.deepEqual(forkChoices([START], () => 0.999), Object.keys(BIOMES).slice(-2).reverse());
});

test('an endless ride cannot be lost and its forks never run dry', () => {
  assert.deepEqual(MODES.filter((m) => { const r = newRun(m); for (let i = 0; i < 99; i++) addHit(r); return r.over; }), ['challenge']);
  const r = newRun('endless'), seen = new Set(); endLeg(r, START, 1000);
  for (let i = 0; i < 400; i++) { const two = forkChoices(r.route); assert.ok(two[0] && two[1] && two[0] !== two[1]); for (const id of two) assert.ok(!r.route.slice(-LEGS).includes(id)); seen.add(two[i & 1]); endLeg(r, two[i & 1], 1000); }
  assert.equal(seen.size, 8);
  const ls = { getItem: () => null, setItem() {} }, save = loadSave(ls); mergeRun(save, r, ls); assert.deepEqual(save.routes, {}); assert.equal(save.runs, 1);
});
