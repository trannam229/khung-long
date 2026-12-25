import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, START } from '../src/biomes.js';
import { MOUNTS, AIR, unlocked, owned, zone, mountsFor, mountIn } from '../src/mounts.js';
import { forkChoices } from '../src/game/rules.js';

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
