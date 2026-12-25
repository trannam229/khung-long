// Rides legs of the real game with the bot, step by step, and logs what is visible of the dinosaurs once per 0.5 s of game time.
// node tools/visibility.mjs [biome,biome|all] [--seed 3] [--mode explore|challenge] [--shots dir] [--base http://localhost:5180] [--verbose 1]
// Contract: outside the mist some dinosaur covers >= 12 % of the screen height nearly always, and one covers >= 25 % about every 8 s. Exit code 1 when a leg misses it.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { BIOMES, SPECIES } from '../src/biomes.js';
const [, , which = 'all', ...rest] = process.argv, o = { seed: 3, mode: 'explore', base: 'http://localhost:5180', shots: '', verbose: 0 };
for (let i = 0; i < rest.length; i += 2) o[rest[i].slice(2)] = rest[i + 1]; o.verbose = +o.verbose;
const ids = which === 'all' ? Object.keys(BIOMES) : which.split(',');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const id of ids) try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.routeWebSocket(/./, () => {}); // no hot reload while riding
  page.on('pageerror', (e) => { bad = 1; console.log('[pageerror]', (e.stack || e).toString().slice(0, 600)); });
  page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 300)); });
  await page.goto(`${o.base}/?autostart=1&bot=1&nocam=1&mute=1&dpr=1&biome=${id}&seed=${o.seed}&play=${o.mode}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  if (o.shots) mkdirSync(o.shots, { recursive: true });
  await page.evaluate(() => { __game.manual(true); __game.warp(0); });
  const log = []; let js = 0;
  for (let i = 0; i < 260; i++) {
    const r = await page.evaluate(async () => {
      const g = __game, t0 = performance.now(); g.tick(15, 1 / 30); const ms = (performance.now() - t0) / 15, seen = (await g.look()) ?? [];
      const ok = seen.filter((v) => v.clear > 0.35 && v.height > 0).sort((a, b) => b.height - a.height)[0], card = document.querySelector('.species:not([hidden]) .n')?.textContent, prompt = document.querySelector('.prompt:not([hidden]) b')?.textContent;
      const st = g.stats(), mark = (v) => Math.sqrt(v.height * v.width) * v.clear * (1 - 0.45 * Math.abs(v.x)), top = seen.slice().sort((a, b) => mark(b) - mark(a))[0];
      return { s: g.player.s, top: top?.id, y: g.player.y, L: g.leg.length, state: g.state, ms, h: ok?.height ?? 0, w: ok?.width ?? 0, id: ok?.id, all: Object.fromEntries(seen.map((v) => [v.id, 0]).concat(seen.sort((a, b) => a.height - b.height).map((v) => [v.id, v.clear > 0.2 ? v.height : 0]))), card, prompt, n: seen.length, calls: st.calls, tris: st.triangles, hits: g.run?.hits, species: g.run?.species.length };
    });
    if (r.state !== 'ride') break;
    log.push(r); js += r.ms;
    if (o.verbose) console.log(`${id} s=${r.s.toFixed(0)} y=${r.y.toFixed(1)} ${(r.h * 100).toFixed(0)}% w${(r.w * 100).toFixed(0)}% ${r.id ?? '-'} n=${r.n}${r.card ? ' CARD ' + r.card : ''}${r.prompt ? ' >' + r.prompt : ''} calls=${r.calls} tris=${(r.tris / 1e6).toFixed(2)}M`);
    if (o.shots && i % 6 === 3) await page.screenshot({ path: `${o.shots}/${id}-${String(Math.round(r.s)).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 80 });
  }
  let big = 0, gap = 0, worst = 0, up = false, dark = 0, darkest = 0;
  for (const r of log) { if (r.h >= 0.25) { if (!up) big++; up = true; gap = 0; } else { if (r.h < 0.2) up = false; gap += 0.5; worst = Math.max(worst, gap); } if (r.h < 0.12) { dark += 0.5; darkest = Math.max(darkest, dark); } else dark = 0; }
  // A card must name an animal in full view for as long as it shows: the median of its height, and it is the most striking one when the card comes up.
  let shown = 0, first = 0; const cards = {}; for (const r of log) if (r.card) { const sp = Object.keys(SPECIES).find((k) => SPECIES[k].name === r.card); (cards[sp] ??= []).push(r.all[sp] ?? 0); if (cards[sp].length === 1) { shown++; if (r.top === sp) first++; } } for (const k in cards) cards[k] = cards[k].sort((a, b) => a - b)[cards[k].length >> 1]; const lie = Object.values(cards).some((h) => h < 0.1);
  const share = log.filter((r) => r.h >= 0.12).length / log.length, clash = log.filter((r) => r.card && r.prompt).length, ok = share >= 0.75 && worst <= 11 && !clash && !lie; if (!ok) bad = 1;
  console.log(`${ok ? 'ok  ' : 'MISS'} ${id.padEnd(13)} ${(log.length / 2).toFixed(0)} s: >=12% ${(share * 100).toFixed(0)}% of the time (longest without ${darkest} s), >=25% ${big} moments (longest without ${worst} s), cards ${Object.entries(cards).map(([k, h]) => `${k} ${(h * 100).toFixed(0)}%`).join(' ')} (most striking animal in ${first} of ${shown}), clashes ${clash}, hits ${log.at(-1)?.hits}, game JS ${(js / log.length).toFixed(2)} ms/step, calls max ${Math.max(...log.map((r) => r.calls))}, tris max ${(Math.max(...log.map((r) => r.tris)) / 1e6).toFixed(2)} M`);
  await page.close();
} catch (e) { bad = 1; console.log('FAIL', id, String(e.message).slice(0, 500)); }
await browser.close(); process.exit(bad);
