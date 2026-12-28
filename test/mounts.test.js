import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, START } from '../src/biomes.js';
import { MOUNTS, AIR, unlocked, owned, zone, mountsFor, mountIn } from '../src/mounts.js';
import { forkChoices } from '../src/game/rules.js';
import { MOVES } from '../src/dino/strikes.js';

const blank = () => ({ biomes: {}, mounts: {} }), all = { biomes: {}, mounts: Object.fromEntries(Object.keys(MOUNTS).map((m) => [m, 1])) };

test('every region can be ridden from the first day, and by more than one animal later', () => {
  const s = blank(); assert.equal(MOUNTS[AIR].price, 0);
  for (const b in BIOMES) { const can = mountsFor(b); assert.ok(can.length >= 2, b); assert.ok(can.some((m) => owned(s, m)), b + ' has no free mount'); for (const m of can) assert.ok(MOUNTS[m].go.includes(zone(b))); }
  assert.ok(mountsFor('savanna').includes('brachiosaurus') && mountsFor('savanna').includes('velociraptor') && !mountsFor('savanna').includes('mosasaurus')); assert.ok(mountsFor('deep_sea').includes('mosasaurus') && !mountsFor('deep_sea').includes(AIR));
  for (const [id, m] of Object.entries(MOUNTS)) { assert.ok(Number.isInteger(m.price) && BIOMES[m.home] && m.go.includes(zone(m.home)), id); for (const k of ['name', 'latin', 'skill', 'does', 'move', 'voice', 'how']) assert.ok(m[k], id + ' ' + k); assert.ok(m.secs > 0 && (m.clear || m.touch), id); }
});

test('only bought animals carry the player; one that cannot move somewhere is replaced', () => {
  const s = blank(); assert.equal(mountIn('savanna', 'tyrannosaurus', s), AIR, 'not bought'); assert.equal(mountIn('savanna', 'tyrannosaurus', all), 'tyrannosaurus'); assert.equal(mountIn('deep_sea', 'tyrannosaurus', { biomes: {}, mounts: { mosasaurus: 1 } }), 'mosasaurus');
  for (const save of [s, all]) for (const b in BIOMES) for (const m in MOUNTS) { const got = mountIn(b, m, save); assert.ok(MOUNTS[got].go.includes(zone(b)) && owned(save, got), b + ' ' + m); }
});

test('regions open in adventures: a fork leads to a locked one while there are any', () => {
  const s = blank(), been = [START]; assert.deepEqual(Object.keys(BIOMES).filter((b) => unlocked(s, b)), [START]);
  for (let i = 0; i < 10; i++) { const two = forkChoices(been, Math.random, s), k = two.findIndex((b) => !unlocked(s, b)); assert.ok(k >= 0 && two[0] !== two[1]); s.biomes[two[k]] = 1; been.push(two[k]); }
  assert.ok(Object.keys(BIOMES).every((b) => unlocked(s, b)));
});

test('every mount strikes in its own way, and each blow starts and ends in the pose of the clip', () => {
  const kinds = Object.values(MOUNTS).map((m) => m.move); assert.equal(new Set(kinds).size, kinds.length, 'two mounts share a move'); for (const k of kinds) assert.ok(MOVES[k], k);
  const pose = (fn) => { let most = 0; const add = (...v) => { for (const x of v) most = Math.max(most, Math.abs(x ?? 0)); }; fn({ grip: true, sink: add, turn: (part, x, y, z) => add(x, y, z), body: (x, y, z, ...turns) => { add(x, y, z); for (const r of turns) add(((r % 360) + 540) % 360 - 180); } }); return most; };
  for (const [k, m] of Object.entries(MOVES)) {
    assert.ok(m.secs > 0.5 && m.hit > 0 && m.hit < 1, k);
    for (const side of [1, -1]) { for (const u of [0, 1]) assert.ok(pose((P) => m.strike(u, P, side)) < 0.5, `${k} jumps at ${u}`); assert.ok(pose((P) => m.strike(m.hit * 0.7, P, side)) > 15, k + ' is hardly visible'); }
    for (let t = 0; t < 3; t += 0.37) assert.ok(pose((P) => m.hold?.(0, t, P, 2)) < 0.01, k + ' does not let go');
  }
});
