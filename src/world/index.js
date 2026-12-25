// World module entry: legs (geometry + look), sky, water, post chain. Interface: docs/CONTRACT.md, "world".
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { BIOMES } from '../biomes.js';
import { U, loadLayers, makeNoise } from './gfx.js';
import { makeLayout } from './layout.js';
import { frame } from './garden.js';
import { buildChunks, farTerrain, farShadow, ribbon } from './geometry.js';
import { scatterLeg } from './scatter.js';
import { surfaceMaterial } from './surface.js';
import { LOOKS } from './looks.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createPost } from './post.js';
import { LATE, makeDust, makeFlock, makeFall, makePlume, makeVents, makeFires, makeSchools, makeBubbles, makeFlowers, CURRENT, lavaMaterial } from './effects.js';

export { LATE }; // put transparent effects on this layer to draw them after the water
const WARM = 7; // layer used to upload a leg's buffers off screen

export async function createWorld({ renderer, scene, camera, quality = 'high', flora = null, onProgress }) {
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  makeNoise(renderer);
  const sky = createSky(renderer); sky.load(LOOKS.garden.sky.hdr).catch(() => {}); // the first one needed
  const layers = await loadLayers(renderer, onProgress);
  sky.dome.layers.enable(WARM); scene.add(sky.dome);
  flora = await flora; // it loads at the same time as the ground
  const sun = new SunLight(0xffffff, 1); sun.castShadow = true; sun.layers.enableAll();
  { const n = quality === 'low' ? 1024 : quality === 'medium' ? 1536 : 2048; sun.shadow.mapSize.set(n, n); sun.shadow.camera.far = quality === 'low' ? 120 : 210; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 1.6; }
  scene.add(sun);
  const water = createWater(); scene.add(water);
  const post = createPost(renderer, scene, camera, sun, water, quality);
  const warmRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
  const breeze = { x: 3.2, z: 1.8 };
  let active = null;
  const busy = () => active && !api.eager; // someone is riding: work in small slices

  // Runs a generator in slices so a frame never loses more than 8 ms while the player is riding.
  async function sliced(gen, tick) {
    for (;;) {
      const t = performance.now(), budget = busy() ? 6.5 : 30; let r;
      do { r = gen.next(); } while (!r.done && performance.now() - t < budget);
      if (r.done) return r.value;
      tick?.(); await new Promise((k) => (busy() ? requestAnimationFrame(k) : setTimeout(k)));
    }
  }

  async function loadLeg(biome, seed = 1, onP, last = false) {
    const look = LOOKS[biome], hdr = await sky.load(look.sky.hdr ?? BIOMES[biome].sky), L = makeLayout(biome, seed, last);
    const group = new THREE.Group(); group.name = 'leg:' + biome; group.visible = false;
    const sunDir = sky.sunDir(look, hdr, new THREE.Vector3()); let p = 0; const tick = (top) => () => { p += (top - p) * 0.02; onP?.(p); };
    const ground = surfaceMaterial(look, layers, L.waterY, false), rock = surfaceMaterial(look, layers, L.waterY, true), owned = [ground, rock];
    const mesh = (g, m, o = {}) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; x.receiveShadow = true; Object.assign(x, o); x.updateMatrix(); return x; };
    const shadow = await sliced(farShadow(L, sunDir), tick(0.15));
    const far = mesh(await sliced(farTerrain(L), tick(0.2)), ground); far.frustumCulled = false; group.add(far);
    const chunks = (await sliced(buildChunks(L, quality), tick(0.75))).map((c) => {
      const t = c.terrain.map((g) => mesh(g, ground)), r = c.rocks?.map((g) => mesh(g, rock, { castShadow: true })) ?? null;
      t[1].visible = false; if (r) { r[1] ??= r[0]; r[1].visible = false; } group.add(...t, ...new Set(r ?? [])); return { s0: c.s0, s1: c.s1, t, r };
    });
    if (L.lava) {
      const m = lavaMaterial(false), lm = lavaMaterial(true); owned.push(m, lm);
      for (const side of [-1, 1]) group.add(mesh(await sliced(ribbon(L, (s) => L.lava.u(s, side), 6.4, (x, s) => L.lava.y(s), L.lava.s0, L.lava.s1)), m));
      group.add(mesh(await sliced(ribbon(L, () => 0, 420, () => L.lava.lakeY, L.lava.s1 - 6, L.length + 420, 8)), lm));
      const pl = makePlume(L.crater.x, L.crater.y, L.crater.z); const ve = makeVents(L); group.add(pl, ve); owned.push(pl.material, ve.material);
    }
    if (L.crater && !L.lava) { const pl = makePlume(L.crater.x, L.crater.y, L.crater.z), ve = makeVents(L, 64), fi = makeFires(ve.userData.spots); group.add(pl, ve, fi); owned.push(pl.material, ve.material, fi.material); } // burning land
    for (const f of L.falls) for (const m of makeFall(L, f)) { group.add(m); owned.push(m.material); }
    const dust = makeDust(look.dust), moving = look.sea ? [makeSchools(L, quality === 'low' ? 32 : 64), makeBubbles(L)] : look.snow ? [] : [makeFlock()]; group.add(dust, ...moving); owned.push(dust.material, ...moving.map((o) => o.material));

    if (L.pads) { const fl = makeFlowers(L, quality === 'low' ? 4000 : 9000); group.add(fl); owned.push(fl.material, fl); }
    const plants = new THREE.Group(); plants.visible = false; group.add(plants);
    const placed = await sliced(scatterLeg(L, flora?.kinds, quality), tick(0.9));
    if (flora) for (const [kind, data] of placed) { flora.scatter(plants, kind, data); await new Promise((k) => setTimeout(k)); }
    const env = sky.prepare(look, hdr); if (active) sky.bind(active._.look, active._.hdr); // prepare() borrows the visible dome's uniforms

    const leg = { id: biome, biome: BIOMES[biome] ?? null, seed, length: L.length, cx: L.cx, groundY: L.groundY, waterY: L.waterY, surfaceY: L.surfaceY, current: look.sea ? CURRENT : null, corridor: L.corridor, stages: L.stages, slides: L.slides, pads: L.pads ?? null, overview: L.overview ?? null, frame: L.pads ? frame : null, solids: L.solids, group, _: { L, look, hdr, sunDir, shadow, chunks, plants, placed, env, owned, dust } };
    scene.add(group);
    await warm(leg); onP?.(1); return leg;
  }

  // Compiles shaders and uploads buffers chunk by chunk into a tiny target, invisible to the main camera.
  async function warm(leg) {
    const { plants, env } = leg._; const cam = camera.clone(false); cam.layers.set(WARM); const keepEnv = scene.environment; if (!keepEnv) scene.environment = env.env.texture;
    leg.group.visible = true; const objs = []; leg.group.traverse((o) => { if (o.isMesh || o.isPoints) objs.push([o, o.layers.mask, o.visible, o.frustumCulled]); });
    if (active && !objs.length) return;
    for (const [o] of objs) { o.layers.mask = 0; o.visible = true; o.frustumCulled = false; }
    const pv = plants.visible; plants.visible = true;
    const kick = () => { renderer.setRenderTarget(warmRT); const a = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.render(scene, cam); renderer.shadowMap.autoUpdate = a; renderer.setRenderTarget(null); };
    if (!sun.shadow.map) { renderer.setRenderTarget(warmRT); renderer.shadowMap.autoUpdate = true; renderer.render(scene, camera); renderer.setRenderTarget(null); }
    // Unique materials first, asynchronously; then one buffer batch per frame.
    const seen = new Set(), first = objs.filter(([o]) => !seen.has(o.material) && seen.add(o.material));
    for (const [o] of first) o.layers.set(WARM);
    renderer.setRenderTarget(warmRT); const done = renderer.compileAsync(scene, cam); renderer.setRenderTarget(null); await done;
    for (const [o] of first) o.layers.mask = 0;
    for (let i = 0; i < objs.length; i += 3) { const b = objs.slice(i, i + 3); for (const [o] of b) o.layers.set(WARM); kick(); for (const [o] of b) o.layers.mask = 0; if (busy()) await new Promise((k) => requestAnimationFrame(k)); }
    for (const [o, m, v, f] of objs) { o.layers.mask = m; o.visible = v; o.frustumCulled = f; }
    plants.visible = pv; leg.group.visible = false; scene.environment = keepEnv;
  }

  function activate(leg) {
    if (active && active !== leg) active.group.visible = active._.plants.visible = false;
    active = leg; const { look, hdr, sunDir, shadow, env, plants } = leg._; leg.group.visible = plants.visible = true;
    sky.bind(look, hdr); scene.environment = env.env.texture; scene.environmentIntensity = look.env; U.uSkyLow.value = env.low.texture;
    sun.position.copy(sunDir).multiplyScalar(100); sun.color.setRGB(...look.sun.color); sun.intensity = look.sun.power; sun.updateMatrixWorld();
    U.uSunDir.value.copy(sunDir); U.uSunCol.value.set(...look.sun.color).multiplyScalar(look.sun.power);
    U.uFarSh.value = shadow.tex; U.uFarBox.value.copy(shadow.box); U.uFogH.value.set(...look.fog); U.uFogTint.value.set(...look.fogTint); U.uFogSun.value = look.fogSun;
    U.uAbyss.value.set(leg.surfaceY ?? 0, look.sea?.caustic ?? 0, look.sea?.rays ?? 0, +!!look.sea); U.uSnow.value = look.snow ?? 0;
    const c = leg.corridor(leg.length); U.uGate.value.set(leg.pads ? -1e5 : -(leg.length - 105), c.maxY + 45, c.minY - 20, 0.09);
    flora?.setStone?.(look.stone, look.wood); water.setLook(look.water, leg.waterY); post.setLook(look); sun.shadow.needsUpdate = true;
  }

  function disposeLeg(leg) {
    if (active === leg) active = null; const { shadow, env, plants, owned } = leg._;
    flora?.disposeGroup(plants); plants.removeFromParent(); leg.group.traverse((o) => o.geometry?.dispose()); for (const m of owned) m.dispose(); shadow.tex.dispose(); env.env.dispose(); env.low.dispose(); leg.group.removeFromParent();
  }

  function update(dt, cam = camera) {
    U.uTime.value += dt; if (!active) return;
    const s = -cam.position.z, wind = U.uWind.value; water.position.x = Math.round(cam.position.x / 4) * 4; water.position.z = Math.round(cam.position.z / 4) * 4;
    for (const c of active._.chunks) {
      const d = s < c.s0 ? c.s0 - s : s > c.s1 ? s - c.s1 : 0, near = d < (s > c.s1 ? 30 : quality === 'low' ? 60 : 120), show = d < 1500;
      c.t[0].visible = near; c.t[1].visible = show && !near; if (c.r) { c.r[1].visible = show && !near; c.r[0].visible = near || (c.r[0] === c.r[1] && show); }
    }
    flora?.update(dt, cam, breeze);
  }

  // The skies of the other regions, one after the other while the menu is open: decoding one takes about 0.1 s, never during a ride.
  let skies = null; const loadSkies = () => (skies ??= (async () => { for (const id in LOOKS) { await sky.load(LOOKS[id].sky.hdr ?? BIOMES[id].sky); await new Promise((k) => setTimeout(k, 50)); } })().catch((e) => { skies = null; throw e; }));
  const api = { eager: false, loadSkies, loadLeg, activate, disposeLeg, update, render: post.render, setFx: post.setFx, resize: post.resize, sun, water, post, get active() { return active; } }; // eager: set it behind a loading screen, legs then load at full speed although one is active
  return api;
}
