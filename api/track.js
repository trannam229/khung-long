// Receives play statistics from the game (src/telemetry.js).
import { clean, dayOf } from '../server/stats.js';
import { K, connected, pipe } from '../server/store.js';
// ponytail: anyone can post made-up rides; add a rate limit rule in the Vercel Firewall if somebody does.
export async function POST(request) {
  const none = (status) => new Response(null, { status });
  if (!connected() || process.env.VERCEL_ENV === 'preview') return none(204);
  const site = request.headers.get('sec-fetch-site'); if (site && site !== 'same-origin') return none(403);
  const text = await request.text(); if (text.length > 20000) return none(413);
  let body; try { body = JSON.parse(text); } catch { return none(400); }
  const now = Date.now(), r = clean(body, now); if (!r) return none(400);
  const { t, ...ride } = r, day = dayOf(r.at);
  await pipe(t === 'ride' ? [['HSET', K.rides(day), r.id, JSON.stringify(ride)], ['HSETNX', K.players, r.p, day]] : [['RPUSH', K.events(day), JSON.stringify(r)]]);
  return none(204);
}
