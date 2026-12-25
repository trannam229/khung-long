// Plays every route of the biome graph from the first leg to the results screen, leaning to the wanted side at each fork, and watches exceptions and GPU memory.
// node tools/chain.mjs [--routes 0,1] [--base http://localhost:5180] [--shots dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { BIOMES, START } from '../src/biomes.js';
const o = { base: 'http://localhost:5180', routes: '', shots: '' }; for (let i = 2; i < process.argv.length; i += 2) o[process.argv[i].slice(2)] = process.argv[i + 1];
const all = []; (function walk(path) { const next = BIOMES[path.at(-1)].next; if (!next.length) all.push(path); for (const n of next) walk([...path, n]); })([START]);
const routes = o.routes ? o.routes.split(',').map((i) => all[+i]) : all; if (o.shots) mkdirSync(o.shots, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 640, height: 360 } });
let bad = 0; const fail = (m) => { bad = 1; console.log('FAIL', m); };
await page.routeWebSocket(/./, () => {}); page.on('pageerror', (e) => fail((e.stack || e).toString().slice(0, 500))); page.on('console', (m) => m.type() === 'error' && fail(m.text().slice(0, 300)));
await page.goto(`${o.base}/?autostart=1&bot=1&nocam=1&mute=1&dpr=0.5&quality=low&seed=5&play=explore`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
const mem = [];
for (const route of routes) {
  const t0 = Date.now(), line = [];
  for (let leg = 0; leg < route.length; leg++) {
    const next = BIOMES[route[leg]].next, dir = next.length ? next.indexOf(route[leg + 1]) * 2 - 1 : 0, last = !next.length;
    const r = await page.evaluate(async ({ dir, last, id }) => {
      const g = __game, wait = () => new Promise((r) => setTimeout(r, 4)); g.manual(true); if (g.stage.id !== id) return { err: `in ${g.stage.id}, wanted ${id}` };
      g.setInput(null); for (const f of [0, 0.3, 0.6]) { g.warp(g.leg.length * f); for (let i = 0; i < 8; i++) { g.tick(15, 1 / 30); await wait(); } }
      g.warp(g.leg.length - 290); g.setInput({ steer: dir }); const m = g.stats(); let n = 0;
      const same = g.stage; while (g.state !== 'results' && g.stage === same && n++ < 3000) { g.tick(4, 1 / 30); await wait(); }
      g.setInput(null); return { m: { g: m.geometries, t: m.textures, p: m.programs }, state: g.state, now: g.stage.id, n };
    }, { dir, last, id: route[leg] });
    if (r.err) { fail(r.err); break; } line.push(`${route[leg]} ${r.m.g}g/${r.m.t}t`); if (last ? r.state !== 'results' : r.now !== route[leg + 1]) { fail(`${route[leg]} -> ${r.now} (${r.state}), wanted ${route[leg + 1] ?? 'results'}`); break; }
  }
  if (o.shots) await page.screenshot({ path: `${o.shots}/results-${routes.indexOf(route)}.jpg`, type: 'jpeg' });
  // Back on the first leg: memory must return to the same level after every route.
  const m = await page.evaluate(async () => { const g = __game; for (let i = 0; i < 4000 && g.stage.id !== 'jungle_river'; i++) await new Promise((r) => setTimeout(r, 10)); await g.begin('jungle_river', 0); for (let i = 0; i < 30; i++) { g.tick(2, 1 / 30); await new Promise((r) => setTimeout(r, 5)); } const m = g.stats(); return { g: m.geometries, t: m.textures, p: m.programs, heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) }; });
  mem.push(m); console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`, line.join(' > '), '| home', JSON.stringify(m));
}
// Assets of a biome stay cached after the first visit, so growth is judged from the point where every biome has been seen.
const seen = new Set(), from = routes.findIndex((r) => (r.forEach((id) => seen.add(id)), seen.size === Object.keys(BIOMES).length));
if (from >= 0 && from < mem.length - 1) { const a = mem[from], z = mem.at(-1); console.log('all biomes seen after route', from + 1, JSON.stringify(a), 'last', JSON.stringify(z)); if (z.g > a.g * 1.05 + 10 || z.t > a.t * 1.05 + 6) fail('memory grows'); }
await browser.close(); console.log(bad ? 'BAD' : 'ok'); process.exit(bad);
