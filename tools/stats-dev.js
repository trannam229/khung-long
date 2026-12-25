// Runs api/*.js inside `vite dev` and `vite preview`, on made-up numbers in memory. Never part of the site.
import { BIOMES } from '../src/biomes.js';
import { clean, dayOf } from '../server/stats.js';
import { K, memoryStore, useStore } from '../server/store.js';
export const DEV_PASSWORD = 'xem-thu-tren-may';

export async function demo(pipe, now = Date.now(), days = 75) {
  let x = 42; const r = () => ((x = (x * 48271) % 2147483647) / 2147483647), pick = (a) => a[Math.min(a.length - 1, (r() ** 1.6 * a.length) | 0)], hex = (n) => Array.from({ length: n }, () => ((r() * 16) | 0).toString(16)).join(''), uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
  const lands = Object.keys(BIOMES), mounts = ['pteranodon', 'parasaurolophus', 'tropeognathus', 'triceratops', 'velociraptor'], people = [], cmds = [];
  const event = (o, at) => { const e = clean(o, at); cmds.push(['RPUSH', K.events(dayOf(at)), JSON.stringify(e)]); };
  for (let d = days; d >= 0; d--) for (let n = 3 + r() * (6 + (days - d) / 6); n > 0; n--) {
    let at = now - d * 864e5 - r() * 6 * 36e5; if (r() < 0.6 || !people.length) people.push({ p: uuid(), touch: r() < 0.3, owns: ['pteranodon'], runs: 0 }); const who = r() < 0.5 ? people.at(-1) : people[(r() * people.length) | 0], { p, touch } = who;
    event({ t: 'visit', p, touch }, at); if (r() < 0.12) continue; event({ t: 'ready', p, touch, ms: 4000 + r() * 14000 }, at + 9000); if (r() < 0.2) continue;
    for (let k = r() * 3; k > 0 && at < now - 9e5; k--) {
      const asked = r() < 0.7 ? 'camera' : 'keyboard', control = asked === 'camera' && r() < 0.8 ? 'camera' : 'keyboard', mode = pick(['explore', 'endless', 'challenge']), n = 1 + ((r() * 4) | 0), legs = Array.from({ length: n }, () => ({ b: pick(lands), m: pick(who.owns), s: 25 + r() * 60, n: 1 })), secs = legs.reduce((a, l) => a + l.s, 0), end = at + secs * 1100;
      const ride = clean({ t: 'ride', id: uuid(), p, touch, age: end - at, mode, asked, control, end: n === 4 && mode !== 'endless' ? 'nest' : pick(['quit', 'left', mode === 'challenge' ? 'over' : 'quit']), last: legs.at(-1).b, legs, score: secs * 20, coins: secs * 0.6, hits: r() * 9, fps: 35 + r() * 30 - (touch ? 14 : 0) }, end), { t, ...rec } = ride;
      cmds.push(['HSET', K.rides(dayOf(rec.at)), rec.id, JSON.stringify(rec)], ['HSETNX', K.players, p, dayOf(rec.at)]); who.runs++;
      const next = mounts[who.owns.length]; if (next && r() < 0.3) { who.owns.push(next); event({ t: 'unlock', p, touch, book: 'mounts', id: next, runs: who.runs }, end); if (r() < 0.4) event({ t: 'unlock', p, touch, book: 'skins', id: next + '/tiger', runs: who.runs }, end + 5000); }
      at = end + 6e4;
    }
  }
  await pipe(cmds);
}
export function statsDev() {
  const setup = async ({ middlewares }) => {
    process.env.ADMIN_KEY ??= DEV_PASSWORD; const pipe = memoryStore(); useStore(pipe); await demo(pipe);
    const api = { '/api/track': await import('../api/track.js'), '/api/admin': await import('../api/admin.js') };
    middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, 'http://localhost'), fn = api[url.pathname]?.[req.method]; if (!fn) return next();
      try {
        const body = []; for await (const c of req) body.push(c);
        const out = await fn(new Request(url, { method: req.method, headers: Object.entries(req.headers).filter(([k]) => !k.startsWith(':')).map(([k, v]) => [k, String(v)]), body: body.length ? Buffer.concat(body) : undefined }));
        res.statusCode = out.status; out.headers.forEach((v, k) => res.setHeader(k, v)); res.end(Buffer.from(await out.arrayBuffer()));
      } catch (e) { next(e); }
    });
  };
  return { name: 'stats-dev', configureServer: setup, configurePreviewServer: setup };
}
