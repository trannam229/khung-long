import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, dayOf, period, startOf, summarize } from '../server/stats.js';
import { K, memoryStore, useStore } from '../server/store.js';
import { createTelemetry } from '../src/telemetry.js';
import * as track from '../api/track.js';
import * as admin from '../api/admin.js';

const P = '00000000-0000-4000-8000-00000000000', now = Date.parse('2026-12-23T10:00:00+07:00'); // a Wednesday
const ride = (n, o = {}, at = now) => clean({ t: 'ride', id: P + n, p: P + (o.who ?? 1), age: 100e3, mode: 'explore', asked: 'camera', control: 'camera', end: 'nest', last: 'banyan', legs: [{ b: 'jungle_river', m: 'pteranodon', s: 60, n: 1 }, { b: 'banyan', m: 'triceratops', s: 30, n: 1 }], fps: 60, ...o }, at);

test('days are Vietnamese days', () => { assert.equal(dayOf(Date.parse('2026-12-22T17:00:00Z')), '2026-12-23'); assert.equal(dayOf(startOf('2026-12-23') - 1), '2026-12-22'); });
test('periods, and the part of the one before that is as old', () => {
  const w = period('week', '2026-12-23', now), m = period('month', '2026-03-31', now), a = period('all', '2026-12-23', now, '2026-11-02');
  assert.deepEqual([w.from, w.to, w.prev.from, w.live], ['2026-12-21', '2026-12-27', '2026-12-14', true]); assert.equal(w.prev.end - w.prev.start, now - w.start);
  assert.deepEqual([m.from, m.to, m.prev.from, m.prev.to, m.live], ['2026-03-01', '2026-03-31', '2026-02-01', '2026-02-28', false]); assert.equal(m.prev.end, m.start);
  assert.deepEqual([a.from, a.to, a.prev], ['2026-11-02', '2026-12-23', null]); assert.equal(period('day', '2030-01-01', now).from, '2026-12-23');
});
test('only well-formed records are kept, and no ride is longer than it can be', () => {
  assert.equal(clean(null, now), null); assert.equal(ride(1, { last: '__proto__' }), null); assert.equal(ride(1, { p: 'x' }), null); assert.equal(ride(1, { legs: [{ b: '<b>', m: 'x' }] }), null);
  assert.equal(clean({ t: 'unlock', p: P + 1, book: 'mounts', id: '<img>' }, now), null); assert.equal(clean({ t: 'unlock', p: P + 1, book: 'skins', id: 'triceratops/tiger' }, now).id, 'triceratops/tiger');
  assert.equal(ride(1, { legs: [{ b: 'banyan', m: 'pteranodon', s: 1e9 }] }).secs, 105);
});
test('totals', () => {
  const at = now - 200e3, rides = [ride(1), ride(1, { end: 'quit' }, now - 1e3), ride(2, { who: 2, control: 'keyboard', end: 'left' }), ride(3, { who: 2, asked: 'keyboard', control: 'keyboard', mode: 'endless', end: 'quit' }), ride(4, { end: 'playing' }, now - 36e5), ride(5, {}, now - 864e5)];
  const events = [{ t: 'visit', at, p: P + 1 }, { t: 'visit', at, p: P + 9 }, { t: 'ready', at, p: P + 1, ms: 5000 }, { t: 'unlock', at, p: P + 1, book: 'mounts', id: 'triceratops', runs: 4 }];
  const s = summarize({ rides, events, players: { [P + 1]: '2026-12-22', [P + 2]: '2026-12-23' }, now, period: period('day', '2026-12-23', now) });
  assert.deepEqual([s.head.rides, s.head.players, s.head.fresh, s.head.secs, s.head.perRide, s.prev.rides], [4, 2, 1, 360, 90, 1]);
  assert.equal(s.head.nest, 1 / 3); // endless has no nest; the ride silent for an hour counts as left
  assert.deepEqual(s.biomes.map((b) => [b.id, b.secs, b.quits]), [['jungle_river', 240, 0], ['banyan', 120, 2]]);
  assert.deepEqual(s.mounts.map((m) => [m.id, m.secs, m.unlocks, m.after]), [['pteranodon', 240, 0, null], ['triceratops', 120, 1, 4]]);
  assert.deepEqual(Object.fromEntries(s.control.map((c) => [c.id, c.rides])), { camera: 2, fallback: 1, keyboard: 1 });
  assert.deepEqual(s.funnel.map((f) => f.players), [3, 2, 2, 2]); assert.equal(s.series.list.reduce((n, x) => n + x.rides, 0), 4);
});
test('the recorder counts seconds of play only, and one ride once', () => {
  const heard = {}, out = []; let t = 0, id = 0; const g = { save: { runs: 0, biomes: {}, mounts: {} }, run: null, stage: { mount: undefined }, stats: () => ({ fps: 60 }) }, fire = (e, d) => heard[e]?.(d);
  const tel = createTelemetry({ on: (e, f) => { heard[e] = f; }, game: () => g, send: (x) => out.push(structuredClone(x)), now: () => t, uuid: () => 'ride' + ++id });
  const play = (n, moving = true) => { for (let i = 0; i < n; i++) { t += 1000; if (moving) g.run.time += 1; tel.tick(); } };
  tel.tick(); fire('ui:screen', { name: 'menu' }); fire('ui:screen', { name: 'menu' }); fire('ui:start', { control: 'camera' }); fire('pose:off', {});
  const run = g.run = { mode: 'explore', time: 0, score: 5, amber: 3, hits: 0, finished: false, over: false }; fire('game:leg', { id: 'banyan' }); play(10); play(30, false); play(5);
  g.stage.mount = 'triceratops'; g.save.mounts.triceratops = 1; fire('game:leg', { id: 'savanna' }); play(7); tel.hide(); run.finished = true; fire('game:results', {}); g.run = null; play(0); tel.tick();
  g.run = { mode: 'endless', time: 0, score: 0, coins: 9, hits: 0 }; fire('game:leg', { id: 'banyan' }); play(3); g.run = null; tel.tick(); tel.hide();
  const rides = out.filter((x) => x.t === 'ride');
  assert.deepEqual(rides.map((r) => [r.id, r.end]), [['ride1', 'playing'], ['ride1', 'playing'], ['ride1', 'left'], ['ride1', 'nest'], ['ride2', 'playing'], ['ride2', 'quit']]);
  assert.deepEqual(rides[3].legs, [{ b: 'banyan', m: 'pteranodon', s: 15, n: 1 }, { b: 'savanna', m: 'triceratops', s: 7, n: 1 }]); assert.deepEqual([rides[3].asked, rides[3].control, rides[3].coins, rides[5].coins], ['camera', 'keyboard', 3, 9]);
  assert.deepEqual(out.filter((x) => x.t !== 'ride').map((x) => x.t), ['visit', 'ready', 'unlock']);
});
test('api: nothing without the password, and what the game sends comes out', async () => {
  const U = 'http://localhost/api/', post = (path, body, headers = {}) => new Request(U + path, { method: 'POST', body: JSON.stringify(body), headers }), get = (cookie) => admin.GET(new Request(U + 'admin?kind=all', { headers: cookie ? { cookie } : {} }));
  delete process.env.ADMIN_KEY; assert.equal((await get()).status, 503); process.env.ADMIN_KEY = 'short'; assert.equal((await get()).status, 503); process.env.ADMIN_KEY = 'a long enough password';
  const store = memoryStore(); useStore(store); assert.equal((await get()).status, 401); assert.equal((await get('dino_admin=' + '0'.repeat(64))).status, 401); assert.equal((await admin.POST(post('admin', { password: 'wrong' }))).status, 401);
  const body = { t: 'ride', id: P + 1, p: P + 1, age: 60e3, end: 'nest', last: 'banyan', legs: [{ b: 'banyan', m: 'pteranodon', s: 50, n: 1 }] };
  assert.equal((await track.POST(post('track', body))).status, 204); assert.equal((await track.POST(post('track', body))).status, 204); assert.equal((await track.POST(post('track', { t: 'visit', p: P + 1 }))).status, 204);
  assert.equal((await track.POST(post('track', { t: 'ride' }))).status, 400); assert.equal((await track.POST(post('track', body, { 'sec-fetch-site': 'cross-site' }))).status, 403);
  const ok = await admin.POST(post('admin', { password: 'a long enough password' })), data = await (await get(ok.headers.get('set-cookie').split(';')[0])).json();
  assert.match(ok.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/); assert.deepEqual([data.head.rides, data.head.secs, data.funnel[0].players, data.recent[0].t], [1, 50, 1, undefined]);
  assert.equal((await store([['HGETALL', K.players]]))[0].length, 2);
});
