// Anonymous play statistics for /admin. Listens on the bus and looks at window.__game; the game itself knows nothing about it.
// One record per ride, sent again whole whenever something changes: the server keeps the latest.
import { on } from './bus.js';
const BOOKS = ['biomes', 'mounts', 'skins']; // parts of the save file in which a new key means "unlocked"

export function createTelemetry({ on, game, send, now, uuid }) {
  let asked = 'keyboard', control = 'keyboard', seated = false, ride = null, known = null, ready = false, last = now();
  const post = (end) => send({
    t: 'ride', id: ride.id, age: Math.round(now() - ride.from), mode: ride.run.mode, asked: ride.asked, control: ride.control, seated: ride.seated, end, last: ride.last,
    legs: Object.values(ride.legs).map((l) => ({ ...l, s: Math.round(l.s) })), score: ride.run.score, coins: ride.run.coins ?? ride.run.amber ?? 0, hits: ride.run.hits, fps: ride.fps,
  });
  const close = () => { const r = ride.run; post(r.finished ? 'nest' : r.over ? 'over' : 'quit'); ride = null; };
  function tick() {
    const g = game(), t = now(), dt = Math.min((t - last) / 1000, 2); last = t; if (!g) return;
    if (ride) {
      // The clock of the ride stands still in a pause, in a hidden tab and while the player is out of the picture: only then is a second not played.
      if (ride.run.time > ride.time) { ride.legs[ride.leg].s += dt; ride.fps = g.stats?.().fps ?? 0; }
      ride.time = ride.run.time; if (g.run !== ride.run) close();
    }
    const has = Object.fromEntries(BOOKS.map((b) => [b, Object.keys(g.save?.[b] ?? {})]));
    if (known) for (const b of BOOKS) for (const id of has[b]) if (!known[b].includes(id)) send({ t: 'unlock', book: b, id, runs: g.save.runs ?? 0 });
    known = has;
  }
  on('ui:start', (o) => { asked = control = o.control === 'camera' ? 'camera' : 'keyboard'; seated = !!o.seated; });
  on('pose:off', () => { control = 'keyboard'; });
  on('ui:screen', ({ name }) => { if (name === 'menu' && !ready) { ready = true; send({ t: 'ready', ms: Math.round(now()) }); } });
  on('game:leg', ({ id }) => {
    tick(); const g = game(); if (!g?.run) return;
    ride ??= { id: uuid(), run: g.run, from: now(), time: g.run.time, asked, control, seated, legs: {}, fps: 0 };
    const m = g.stage?.mount ?? 'pteranodon'; ride.leg = id + ' ' + m; ride.last = id; (ride.legs[ride.leg] ??= { b: id, m, s: 0, n: 0 }).n++; post('playing');
  });
  on('game:results', () => { tick(); if (ride) close(); });
  send({ t: 'visit' });
  return { tick, hide() { tick(); if (ride) post('left'); } }; // a player who comes back is 'playing' again from the next region on
}

export function track() {
  const q = new URLSearchParams(location.search); if (q.has('autostart') || q.has('bot') || navigator.webdriver || navigator.globalPrivacyControl) return;
  const KEY = 'ckl:id'; let p; try { p = localStorage.getItem(KEY); if (!p) localStorage.setItem(KEY, p = crypto.randomUUID()); } catch { p = crypto.randomUUID(); }
  const touch = matchMedia('(pointer: coarse)').matches;
  const send = (data) => fetch('/api/track', { method: 'POST', keepalive: true, priority: 'low', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...data, p, touch }) }).catch(() => {});
  const t = createTelemetry({ on, game: () => window.__game, send, now: () => performance.now(), uuid: () => crypto.randomUUID() });
  setInterval(t.tick, 1000); document.addEventListener('visibilitychange', () => { if (document.hidden) t.hide(); });
}
