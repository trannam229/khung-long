// What the numbers on /admin mean. Pure: no network, no clock of its own. Days are Vietnamese days (UTC+7, no summer time).
import { BIOMES } from '../src/biomes.js';
const H = 3600e3, DAY = 24 * H, TZ = 7 * H;
export const dayOf = (ms) => new Date(ms + TZ).toISOString().slice(0, 10);
export const startOf = (day) => Date.parse(day + 'T00:00:00Z') - TZ;
export const addDays = (day, n) => dayOf(startOf(day) + n * DAY);
export const daysOf = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };

// ---- what a browser may write ----
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, ID = /^[a-z_]{1,40}$/, num = (v, max) => Math.min(max, Math.max(0, Math.round(+v || 0))), one = (v, list) => (list.includes(v) ? v : list[0]);
export function clean(o, now) {
  if (!o || typeof o !== 'object' || !UUID.test(o.p)) return null;
  const base = { p: o.p, touch: !!o.touch };
  if (o.t === 'visit') return { t: 'visit', at: now, ...base };
  if (o.t === 'ready') return { t: 'ready', at: now, ...base, ms: num(o.ms, 600e3) };
  if (o.t === 'unlock') return ['biomes', 'mounts', 'skins'].includes(o.book) && typeof o.id === 'string' && o.id.split('/').length <= 2 && o.id.split('/').every((x) => ID.test(x)) ? { t: 'unlock', at: now, ...base, book: o.book, id: o.id, runs: num(o.runs, 1e6) } : null;
  if (o.t !== 'ride' || !UUID.test(o.id) || !Array.isArray(o.legs) || !Object.hasOwn(BIOMES, o.last)) return null;
  const age = num(o.age, DAY), legs = o.legs.slice(0, 200).filter((l) => l && Object.hasOwn(BIOMES, l.b) && ID.test(l.m)).map((l) => ({ b: l.b, m: l.m, s: num(l.s, age / 1000 + 5), n: num(l.n, 1e4) }));
  if (!legs.length) return null;
  return { t: 'ride', id: o.id, at: now - age, seen: now, ...base, mode: one(o.mode, ['explore', 'endless', 'challenge']), asked: one(o.asked, ['keyboard', 'camera']), control: one(o.control, ['keyboard', 'camera']), seated: !!o.seated, end: one(o.end, ['playing', 'nest', 'over', 'quit', 'left']), last: o.last, legs, secs: Math.min(legs.reduce((a, l) => a + l.s, 0), Math.round(age / 1000) + 5), score: num(o.score, 1e8), coins: num(o.coins, 1e6), hits: num(o.hits, 1e5), fps: num(o.fps, 1000) };
}

// ---- periods ----
// The period around a day, and the one before it cut at the same point: a week that is two days old is compared with two days.
export function period(kind, day, now, first) {
  const today = dayOf(now); if (!(day <= today)) day = today;
  let from = day, to = day, back;
  if (kind === 'week') { from = addDays(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7)); to = addDays(from, 6); }
  else if (kind === 'month') { from = day.slice(0, 7) + '-01'; to = addDays(addDays(from, 31).slice(0, 7) + '-01', -1); }
  else if (kind === 'all') { from = first && first < today ? first : today; to = today; }
  if (kind !== 'all') back = kind === 'month' ? addDays(from, -1).slice(0, 7) + '-01' : addDays(from, kind === 'week' ? -7 : -1);
  const start = startOf(from), end = startOf(addDays(to, 1)), live = now < end;
  return { kind, from, to, start, end, live, prev: back ? { from: back, to: addDays(from, -1), start: startOf(back), end: Math.min(start, live ? startOf(back) + now - start : start) } : null };
}

// ---- totals ----
const sum = (a, f) => a.reduce((n, x) => n + f(x), 0), uniq = (a) => new Set(a.map((x) => x.p)).size, share = (a, b) => (b ? a / b : null);
const median = (a) => { const s = a.filter((x) => x > 0).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const STALE = 10 * 60e3; // a ride reports at every region; one that has been silent for so long is over (crash, dead battery)
const endOf = (r, now) => (r.end === 'playing' && now - r.seen > STALE ? 'left' : r.end);
function group(rows, key, make) { const m = new Map(); for (const r of rows) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m].map(([id, list]) => ({ id, ...make(list) })); }
function heads(rides, players, p) {
  const secs = sum(rides, (r) => r.secs), n = uniq(rides), routed = rides.filter((r) => r.mode !== 'endless' && r.end !== 'playing');
  return { rides: rides.length, players: n, fresh: [...new Set(rides.map((r) => r.p))].filter((id) => players[id] >= p.from).length, secs, perRide: share(secs, rides.length), perPlayer: share(secs, n), ridesPer: share(rides.length, n), nest: share(routed.filter((r) => r.end === 'nest').length, routed.length) };
}
export function summarize({ rides, events, players, now, period: p }) {
  // A ride that started seconds around midnight can sit in two days: the later report wins.
  const byId = new Map(); for (const r of rides) if (!(byId.get(r.id)?.seen > r.seen)) byId.set(r.id, { ...r, end: endOf(r, now) });
  const all = [...byId.values()], within = (a, q) => a.filter((x) => x.at >= q.start && x.at < q.end), R = within(all, p), E = within(events, p);
  const legs = R.flatMap((r) => r.legs.map((l) => ({ ...l, p: r.p, ride: r.id }))), unlocks = E.filter((e) => e.t === 'unlock').sort((a, b) => b.at - a.at);
  const time = (list) => ({ secs: sum(list, (l) => l.s), rides: new Set(list.map((l) => l.ride)).size, players: uniq(list) });
  const over = R.filter((r) => r.end !== 'playing'), quits = over.filter((r) => r.end === 'quit' && r.mode !== 'endless' || r.end === 'left' || r.end === 'over');
  const kinds = (list) => ({ rides: list.length, secs: sum(list, (r) => r.secs), perRide: share(sum(list, (r) => r.secs), list.length), nest: heads(list, players, p).nest });
  const biomes = group(legs, (l) => l.b, time), mounts = group(legs, (l) => l.m, time), bought = unlocks.filter((u) => u.book === 'mounts');
  for (const b of biomes) b.quits = quits.filter((r) => r.last === b.id).length;
  for (const id of new Set(bought.map((u) => u.id))) if (!mounts.some((m) => m.id === id)) mounts.push({ id, secs: 0, rides: 0, players: 0 });
  for (const m of mounts) { const u = bought.filter((x) => x.id === m.id); m.unlocks = u.length; m.after = share(sum(u, (x) => x.runs), u.length); }
  const most = (a) => a.sort((x, y) => y.secs - x.secs || y.rides - x.rides), who = (t) => new Set(E.filter((e) => e.t === t).map((e) => e.p)), riders = new Set(R.map((r) => r.p)), seen = new Set([...who('visit'), ...who('ready'), ...riders]);
  return {
    now, period: p, live: all.filter((r) => r.end === 'playing' && now - r.seen < 3 * 60e3).length,
    head: heads(R, players, p), prev: p.prev && heads(within(all, p.prev), players, p.prev),
    series: series(R, p), hours: Array.from({ length: 24 }, (_, h) => { const l = R.filter((r) => new Date(r.at + TZ).getUTCHours() === h); return { k: h, rides: l.length, secs: sum(l, (r) => r.secs) }; }),
    biomes: most(biomes), mounts: most(mounts),
    control: most(group(R, (r) => (r.control === 'camera' ? 'camera' : r.asked === 'camera' ? 'fallback' : 'keyboard'), kinds)), modes: most(group(R, (r) => r.mode, kinds)),
    ends: ['nest', 'quit', 'left', 'over', 'playing'].map((id) => ({ id, rides: R.filter((r) => r.end === id).length })).filter((e) => e.rides),
    funnel: [['open', seen.size], ['ready', new Set([...who('ready'), ...riders]).size], ['start', riders.size], ['again', group(R, (r) => r.p, (l) => ({ n: l.length })).filter((x) => x.n > 1).length]].map(([id, players]) => ({ id, players })),
    tech: { load: median(E.filter((e) => e.t === 'ready').map((e) => e.ms)), fps: median(R.map((r) => r.fps)), slow: share(R.filter((r) => r.fps > 0 && r.fps < 30).length, R.filter((r) => r.fps > 0).length), touch: share(new Set(R.filter((r) => r.touch).map((r) => r.p)).size, riders.size) },
    unlocks: unlocks.slice(0, 100), recent: R.sort((a, b) => b.at - a.at).slice(0, 50).map(({ legs, ...r }) => ({ ...r, mounts: [...new Set(legs.map((l) => l.m))], lands: sum(legs, (l) => l.n) })),
  };
}
function series(R, p) {
  const days = daysOf(p.from, p.to), step = p.kind === 'day' ? 'hour' : p.kind !== 'all' || days.length <= 45 ? 'day' : days.length <= 190 ? 'week' : 'month';
  const monday = (d) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7)), key = step === 'week' ? monday : step === 'month' ? (d) => d.slice(0, 7) : (d) => d;
  const keys = step === 'hour' ? Array.from({ length: 24 }, (_, h) => h) : [...new Set(days.map(key))], of = (r) => (step === 'hour' ? new Date(r.at + TZ).getUTCHours() : key(dayOf(r.at)));
  const m = new Map(keys.map((k) => [k, []])); for (const r of R) m.get(of(r))?.push(r);
  return { step, list: [...m].map(([k, l]) => ({ k, rides: l.length, secs: sum(l, (r) => r.secs), players: uniq(l) })) };
}
