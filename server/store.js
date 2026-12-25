// Upstash Redis over its REST API. Keys: dino:r:<day> hash ride id -> record, dino:e:<day> list of events, dino:p hash player -> first day.
const env = process.env, URL_ = () => env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL, TOKEN = () => env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
export const K = { rides: (day) => 'dino:r:' + day, events: (day) => 'dino:e:' + day, players: 'dino:p' };
let fake = null;
export const useStore = (pipe) => { fake = pipe; }; // local development and tests
export const connected = () => !!(fake || (URL_() && TOKEN()));
export async function pipe(cmds) {
  if (fake) return fake(cmds);
  const r = await fetch(URL_() + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN() }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).map((x) => { if (x.error) throw new Error('redis ' + x.error); return x.result; });
}
export function memoryStore() {
  const db = new Map(), at = (k, make) => db.get(k) ?? db.set(k, make()).get(k);
  const run = { HSET: (k, f, v) => { at(k, () => new Map()).set(f, v); return 1; }, HSETNX: (k, f, v) => { const h = at(k, () => new Map()); if (h.has(f)) return 0; h.set(f, v); return 1; }, HGETALL: (k) => [...(db.get(k) ?? [])].flat(), RPUSH: (k, v) => at(k, () => []).push(v), LRANGE: (k) => [...(db.get(k) ?? [])] };
  return async (cmds) => cmds.map(([c, ...a]) => run[c](...a));
}
