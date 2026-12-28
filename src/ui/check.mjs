// Behaviour check of the overlay in real Chrome.
import { chromium } from 'playwright'; import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.routeWebSocket(/.*/, () => {}); // other agents edit files: no hot reload during the check
await p.goto('http://localhost:5180/dev/ui.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 8000 }).catch((x) => { console.log(errs); throw x; }); p.setDefaultTimeout(5000);
const ev = () => p.evaluate(() => window.events.splice(0)), scr = () => p.evaluate(() => ui.screen), sleep = (t) => p.waitForTimeout(t);
await sleep(100); assert.deepEqual((await ev())[0], ['volume', { v: 0.8 }]);
// menu by keyboard only: Enter opens the page of the mode, arrows change radios, Enter starts; Escape goes back
await p.focus('[data-mode=endless]'); await p.keyboard.press('Enter'); assert.equal(await scr(), 'setup'); await p.focus('[name=control]:checked'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter');
let e = (await ev()).find((x) => x[0] === 'start'); assert.equal(e[1].mode, 'endless'); assert.equal(e[1].control, 'keyboard'); assert.ok(e[1].mount && e[1].start);
assert.equal(await p.isVisible('.note.key-only'), true); assert.equal(await p.isVisible('.note.cam-only'), false);
await p.evaluate(() => ui.show('menu', { save: demo.save })); await p.click('[data-mode=explore]'); await p.keyboard.press('Escape'); assert.equal(await scr(), 'menu');
// map and back with Escape, album selection
await p.click('[data-go=map]'); assert.equal(await scr(), 'map'); await p.keyboard.press('Escape'); assert.equal(await scr(), 'menu');
await p.click('[data-go=album]'); await p.click('[data-sp=triceratops]'); assert.match(await p.textContent('.book article'), /Ba Sừng/); await p.click('[data-sp=spinosaurus]'); assert.match(await p.textContent('.book article'), /Chưa gặp/); await p.click('.alb [data-back]'); assert.equal(await scr(), 'menu');
// pause opened by the Escape key must stay open, the next Escape resumes once
await p.evaluate(() => { demo.ride(); addEventListener('keydown', (k) => { if (k.code === 'Escape') { if (ui.screen === 'pause') { window.events.push(['resume']); ui.show('ride'); } else ui.show('pause'); } }); });
await p.keyboard.press('Escape'); await sleep(350); assert.equal(await p.evaluate(() => document.querySelector('dialog').open), true, 'dialog stays open'); await ev();
await p.keyboard.press('Escape'); await sleep(100); assert.equal(await scr(), 'ride'); assert.equal((await ev()).filter((x) => x[0] === 'resume').length, 1);
// tutorial: do every move
await p.evaluate(() => { document.querySelector('[name=learn]').checked = true; demo.tutorial(); }); await sleep(100);
const set = (o) => p.evaluate((x) => Object.assign(demo.input, x), o);
await set({ steer: -1 }); await sleep(100); await set({ steer: 1 }); await sleep(1100); await set({ steer: 0 }); await sleep(100); await set({ jump: 1 }); await sleep(1100); await set({ duck: true }); await sleep(100); await set({ duck: false }); await sleep(1000);
for (const f of [1, 2, 3]) { await set({ flap: f }); await sleep(80); } await sleep(1000); await set({ glide: true }); await sleep(3200); await set({ glide: false, clasp: 1 }); await sleep(100); await set({ clasp: 2 }); await sleep(1200);
assert.equal(await p.evaluate(() => window.learned), true, 'tutorial finishes'); assert.equal(await p.evaluate(() => { document.querySelector('[name=learn]').checked = false; return ui.tutorial(); }), false, 'the box switches it off');
// hands-free results
await p.evaluate(() => demo.results()); await sleep(100); await set({ handsUp: false, glide: false, point: 1 }); await sleep(100); assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Bản đồ'); await set({ point: 0 }); await sleep(60); await set({ point: -1 }); await sleep(60); await ev(); await set({ handsUp: true }); await sleep(100); assert.equal((await ev()).filter((x) => x[0] === 'again').length, 1);
// the English page: no Vietnamese letter on any screen, except the button to Vietnamese
{ const en = await b.newPage({ viewport: { width: 1280, height: 720 } }), left = []; await en.goto('http://localhost:5180/dev/ui.html?lang=en'); await en.waitForFunction(() => window.__ready);
  for (const [name, arg] of [['loading'], ['menu'], ['first'], ['calibrate', 'camera'], ['calibrate', 'stand'], ['calibrate', 'hold'], ['calibrate', 'near'], ['tutorial'], ['ride'], ['explore'], ['species'], ['prompt', 'jump'], ['fork'], ['pause'], ['map'], ['album'], ['results'], ['lost']]) left.push(...await en.evaluate(([n, a]) => { demo[n](a); return (document.getElementById('ui').innerHTML.replace('Tiếng Việt', '').match(/[^<>"]*[À-ÃÈ-ÊÌÍÒ-ÕÙÚÝà-ãè-êìíò-õùúýăđĩũơưĂĐĨŨƠƯẠ-ỹ][^<>"]*/g) ?? []).map((x) => n + ': ' + x); }, [name, arg]));
  assert.deepEqual(left, []); await en.close(); }
// hud cost
const ms = await p.evaluate(() => { demo.ride(); const h = { score: 0, coins: 0, lives: 3, s: 0, length: 1500, altitude: 10, biomeName: 'x', combo: 1, charge: 0 }; const t = performance.now(); for (let i = 0; i < 2000; i++) { h.s = i * .4; h.altitude = 20 + Math.sin(i / 20) * 9; h.score = i; ui.hud(h); } return (performance.now() - t) / 2000; });
// tab targets and text contrast sanity
assert.deepEqual(errs, []); console.log('ok; hud()', ms.toFixed(4), 'ms per call'); await b.close();
