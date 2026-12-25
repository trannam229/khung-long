// Numbers for /admin, behind one password (environment variable ADMIN_KEY).
import { createHmac, timingSafeEqual } from 'node:crypto';
import { daysOf, dayOf, period, summarize } from '../server/stats.js';
import { K, connected, pipe } from '../server/store.js';

const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });
const sign = (word) => createHmac('sha256', word).update('go-dino admin').digest('hex'), same = (a, b) => timingSafeEqual(Buffer.from(sign(a)), Buffer.from(sign(b)));
const cookie = (request, value, age) => ({ 'set-cookie': `dino_admin=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}` });
const word = () => { const w = process.env.ADMIN_KEY ?? ''; return w.length >= 12 ? w : null; };
const setup = () => json({ error: 'setup', password: !!word(), database: connected() }, 503);

export async function POST(request) {
  if (!word()) return setup();
  const { password } = await request.json().catch(() => ({}));
  // ponytail: a pause instead of a lockout; a long password carries the rest.
  if (typeof password !== 'string' || !same(password, word())) { await new Promise((r) => setTimeout(r, 800)); return json({ error: 'password' }, 401); }
  return json({ ok: true }, 200, cookie(request, sign(word()), 30 * 86400));
}
export const DELETE = (request) => json({ ok: true }, 200, cookie(request, '', 0));

const table = (flat) => Object.fromEntries(Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]));
export async function GET(request) {
  if (!word()) return setup();
  const mine = /(?:^|;\s*)dino_admin=([0-9a-f]{64})/.exec(request.headers.get('cookie') ?? '')?.[1]; if (!mine || !same(mine, sign(word()))) return json({ error: 'login' }, 401);
  if (!connected()) return setup();
  const q = new URL(request.url).searchParams, kind = ['day', 'week', 'month', 'all'].includes(q.get('kind')) ? q.get('kind') : 'day', now = Date.now(), date = q.get('date') ?? '';
  const day = /^20\d\d-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : dayOf(now), players = table((await pipe([['HGETALL', K.players]]))[0]), first = Object.values(players).sort()[0];
  const p = period(kind, day, now, first), days = daysOf(p.prev?.from ?? p.from, p.live ? dayOf(now) : p.to), parts = [];
  // ponytail: raw records are read and added up on every view; store daily totals once "all time" gets slow (tens of thousands of rides).
  for (let i = 0; i < days.length; i += 10) parts.push(pipe(days.slice(i, i + 10).flatMap((d) => [['HGETALL', K.rides(d)], ['LRANGE', K.events(d), 0, -1]])));
  const got = (await Promise.all(parts)).flat(), rides = [], events = [];
  got.forEach((x, i) => { if (i % 2) for (const e of x) events.push(JSON.parse(e)); else for (const r of Object.values(table(x))) rides.push(JSON.parse(r)); });
  return json({ ...summarize({ rides, events, players, now, period: p }), first: first ?? null });
}
