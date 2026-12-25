// Screenshot/inspect a page of the dev server in real Chrome with GPU.
// node tools/shot.mjs <path-or-url> <outPrefix> [--wait ms] [--size 1280x720] [--eval "js"]... [--shots n] [--every ms] [--camera file.mjpeg] [--timeout ms]
// Waits for window.__ready === true (up to --timeout, default 45000), then for each --eval: runs it, waits --wait, shoots.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const [, , target, out, ...rest] = process.argv;
const o = { wait: 800, size: '1280x720', eval: [], shots: 1, every: 1000, timeout: 45000 };
for (let i = 0; i < rest.length; i += 2) { const k = rest[i].slice(2), v = rest[i + 1]; if (k === 'eval') o.eval.push(v); else o[k] = isNaN(v) ? v : +v; }
const [width, height] = o.size.split('x').map(Number);
const args = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
if (o.camera) args.push('--use-file-for-fake-video-capture=' + o.camera);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width, height } });
  const seen = new Map();
  const note = (m) => { const n = (seen.get(m) || 0) + 1; seen.set(m, n); if (n === 1) console.log(m); };
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) note(`[${m.type()}] ${m.text().slice(0, 600)}`); else if (m.text().startsWith('#')) console.log(m.text()); });
  page.on('pageerror', (e) => { failed = true; note('[pageerror] ' + (e.stack || e).toString().slice(0, 900)); });
  page.on('requestfailed', (r) => note('[requestfailed] ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) note(`[${r.status()}] ${r.url()}`); });
  await page.goto(target.startsWith('http') ? target : 'http://localhost:5180' + target);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: o.timeout }).catch(() => { failed = true; console.log('[timeout] window.__ready never true'); });
  mkdirSync(dirname(out), { recursive: true });
  let n = 0;
  for (const js of o.eval.length ? o.eval : ['']) {
    if (js) console.log('eval ->', JSON.stringify(await page.evaluate(js)));
    for (let i = 0; i < o.shots; i++) {
      await page.waitForTimeout(i ? o.every : o.wait);
      const f = `${out}-${String(n++).padStart(2, '0')}.jpg`;
      await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); console.log(f);
    }
  }
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); (function f() { n++; const d = performance.now() - t; d < 1500 ? requestAnimationFrame(f) : r(Math.round(n / d * 1000)); })(); }));
  console.log('fps', fps, 'renderer', await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'none'; }));
} finally { await browser.close(); }
process.exit(failed ? 1 : 0);
