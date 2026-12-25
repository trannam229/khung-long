// Pictures for the map, forks, results and album, taken from the finished game. Run again whenever the look changes.
//   node src/ui/stills.mjs species [id ...]     node src/ui/stills.mjs biomes [id ...]
import { chromium } from 'playwright'; import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { BIOMES, SPECIES } from '../biomes.js';
const [, , what, ...ids] = process.argv, OUT = 'src/ui/stills/', URL_ = process.env.BASE ?? 'http://localhost:5180';
const AT = { jungle_river: 143, banyan: 120, karst_lagoon: 430, red_canyon: 241, savanna: 110, cliff_caves: 164, cloud_valley: 300, volcano: 130, meteor_day: 150, deep_sea: 60, polar_night: 1130, nest: 296 };   // metres into the leg (seed 5) where the view is good
const RIDE = { tropeognathus: 'mount_tropeo', quetzalcoatlus: 'mount_quetzal' };   // only ever ridden: no wild model
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const save = (f, url) => { const d = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(OUT + f, d); console.log(OUT + f, Math.round(d.length / 1024), 'kB'); };
mkdirSync(OUT + 'species', { recursive: true });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.routeWebSocket(/.*/, () => {}); await p.goto(URL_ + '/src/ui/stills.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  if (what === 'species') { for (const id of ids.length ? ids : [...Object.keys(SPECIES), ...Object.keys(RIDE)]) if (existsSync(`public/models/dino/${RIDE[id] ?? id}.glb`)) save(`species/${id}.webp`, await p.evaluate((x) => window.portrait(x), RIDE[id] ?? id)); else console.log('no model yet:', id); } else for (const id of ids.length ? ids : [...Object.keys(BIOMES), 'nest']) {
    const q = await b.newPage({ viewport: { width: 1280, height: 720 } }); await q.routeWebSocket(/.*/, () => {});
    await q.goto(`${URL_}/?autostart=1&biome=${id === 'nest' ? 'cliff_caves' : id}&s=${Math.max(0, AT[id] - 80)}&seed=5&nocam=1&mute=1&bot=1&quality=high&dpr=1`); await q.waitForFunction(() => window.__ready, null, { timeout: 120000 });
    await q.addStyleTag({ content: '#ui{display:none}' });   // no rider, no interface, no coins, no speed blur
    await q.evaluate(() => { const g = window.__game, fx = g.world.setFx; g.rig.holder.visible = false; g.scene.traverse((o) => { if (o.isInstancedMesh && o.material.clearcoat === 1) o.visible = false; }); g.world.setFx = (f) => fx({ ...f, speed: 0 }); });
    await q.waitForFunction((m) => window.__game.player.s >= m, AT[id], { timeout: 30000 }); await q.evaluate(() => window.__game.freeze(true)); await q.waitForTimeout(300);
    if (id === 'nest' || id === 'banyan') { await q.evaluate((id) => {   // nest: the colony on its ledge, seen from the air; banyan: one giant and its aerial roots, seen from the edge of the track
      const g = window.__game, t = g.leg.stages.find((x) => x.s > 300 && !x.water), at = (s, u, y) => new g.THREE.Vector3(g.leg.cx(s) + t.side * u, y, -s), c = g.camera;
      if (id === 'banyan') { const v = c.position.clone(); v.x += 5; v.z -= 8; c.position.copy(v); c.lookAt(v.x + 4.5, v.y + 2.2, v.z - 9); c.fov = 60; }
      else { c.position.copy(at(t.s - 12, Math.abs(t.u) - 14, t.y + 3)); c.lookAt(at(t.s - 1, Math.abs(t.u) - 4, t.y + 1.7)); c.fov = 34; }
      c.updateProjectionMatrix(); c.updateMatrixWorld(); g.world.setFx({ speed: 0, fade: 0, hurt: 0 });
      for (let i = 0; i < 3; i++) { g.stage.herd.update(g.player, 0.016, c); g.world.update(0.016, c); g.world.render(0.016); }
    }, id); await q.waitForTimeout(300); }
    save(id + '.webp', await p.evaluate(([s]) => window.photo(s, 640, 360), [(await q.screenshot({ type: 'jpeg', quality: 95 })).toString('base64')])); await q.close();
  }
} finally { await b.close(); }
