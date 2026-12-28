// State machine and frame loop: boot -> menu -> calibrate -> ride -> fork -> transition -> ... -> results.
import * as THREE from 'three';
import { BIOMES, LEGS, START } from '../biomes.js';
import { emit, on } from '../bus.js';
import { createPlayer, place, step, collide, hit, clamp, damp, lerp, smooth } from './physics.js';
import { planLeg, createBot, nextRow, signFor, ram, FORK_FROM, FORK_LOCK } from './plan.js';
import { buildObstacles, disposeObstacles, tickLava, doomRock } from './obstacles.js';
import { createDoom } from './doom.js';
import { createFx, createPickups } from './fx.js';
import { createHerd, legSpecies, LENGTH } from './herd.js';
import { createRig } from './rig.js';
import { createSight } from './sight.js';
import { createSkill } from './skill.js';
import { MOUNTS, AIR, unlocked, owned, mountIn, zone } from '../mounts.js';
import * as rules from './rules.js';
import { createGarden } from './garden.js';
import { SKINS } from '../skins.js';
import { tr } from '../lang.js';
const FLYERS = new Set(Object.values(BIOMES).map((b) => b.flyer ?? 'pteranodon'));

const DUST = { jungle_river: '#6f6a4c', banyan: '#6b5a40', karst_lagoon: '#b9ad8c', red_canyon: '#b8683f', savanna: '#b98f5a', cliff_caves: '#a39c88', cloud_valley: '#9a957f', volcano: '#4a4340', meteor_day: '#6b5240', deep_sea: '#c8b78e', polar_night: '#dfe8f2' };
const MIST = { red_canyon: '#e9d3bd', savanna: '#f0cfa2', volcano: '#7a5a4e', meteor_day: '#8a5a44', deep_sea: '#2b6d78', polar_night: '#b9cbe0' };
const NEXT_TIME = { jump: tr('Jump over it next time', 'Lần sau nhảy qua nhé'), duck: tr('Duck lower next time', 'Lần sau cúi thấp nhé'), flap: tr('Flap your wings next time', 'Lần sau đập cánh nhé'), left: tr('Dodge left next time', 'Lần sau né sang trái nhé'), right: tr('Dodge right next time', 'Lần sau né sang phải nhé') };
const EYE = 2.4; // height of the rider's eyes on the Pteranodon, to which `tall` of the other mounts is added
const idle = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });

export async function startGame(mods, { canvas, uiRoot, video, fatal }) {
  const q = new URLSearchParams(location.search), auto = q.has('autostart');
  const ui = mods.createUI(uiRoot), audio = mods.createAudio();
  on('ui:volume', ({ v }) => audio.setVolume(q.has('mute') ? 0 : v)); // registered before the first await: the UI sends the stored volume at once
  let storage = null; try { storage = localStorage; } catch { storage = { getItem: () => null, setItem() {} }; }
  const gift = q.has('voigau'); if (gift) storage = rules.apart(storage);
  const save = rules.loadSave(storage); if (gift) rules.openAll(save);

  // Real progress: every loader reports into its own share.
  const share = { world: [0.2, 0], flora: [0.3, 0], dinos: [0.2, 0], leg: [0.3, 0] };
  let label = tr('Waking up the prehistoric world', 'Đánh thức thế giới tiền sử'), shown = -1;
  const progress = (k, v, text) => { share[k][1] = Math.max(share[k][1], clamp(v || 0, 0, 1)); if (text) label = text; const p = Object.values(share).reduce((a, [w, x]) => a + w * x, 0); if ((auto || wish) && (p - shown > 0.004 || p === 1)) { shown = p; ui.show('loading', { progress: p, label }); } };

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { console.error(e); fatal(tr('This browser cannot show 3D graphics (WebGL 2). Turn on hardware acceleration or use a recent Chrome, Edge or Safari.', 'Trình duyệt này không mở được đồ hoạ 3D (WebGL 2). Hãy bật tăng tốc phần cứng hoặc dùng Chrome, Edge, Safari bản mới.')); return; }
  renderer.info.autoReset = false;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; audio.pause(true); fatal(tr('The graphics card was disconnected. Reload the page to play on, your progress is saved.', 'Card đồ hoạ vừa ngắt kết nối. Tải lại trang để chơi tiếp, tiến trình của bạn đã được lưu.')); bank(); });

  const quality = q.get('quality') ?? ((navigator.hardwareConcurrency ?? 8) < 6 ? 'medium' : 'high');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.12, 6000);
  scene.add(camera);

  // ---- resolution scaling ----
  const res = { max: Math.min(devicePixelRatio || 1, quality === 'low' ? 1 : 1.5), min: 0.6, dpr: 1, cap: 9, avg: 16.7, hold: 3, good: 0, from: 0, was: 0, tick: 99, fails: 0 }; // tick = shortest time between two pictures seen so far: the refresh interval of the display
  res.dpr = Math.min(res.max, 1.15);
  // Reallocating the canvas blocks for 120-420 ms, so only a new window size does that. Adaptive steps change the targets inside world.resize(); its last pass scales the picture to the canvas.
  const setRatio = renderer.setPixelRatio, setSize = renderer.setSize; renderer.setPixelRatio = renderer.setSize = () => {};
  function scale() { world.resize(innerWidth, innerHeight, res.dpr); dirty = true; }
  function fit() { const r = Math.max(res.dpr, res.max); if (canvas.width === Math.floor(innerWidth * r) && canvas.height === Math.floor(innerHeight * r)) return; setRatio.call(renderer, r); setSize.call(renderer, innerWidth, innerHeight, false); }
  function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); fit(); scale(); }
  function adapt(ms, dt) {
    if (state === 'transition' || state === 'boot' || q.has('dpr')) return;
    if (ms > 6) res.tick = Math.min(res.tick, ms);
    res.avg += (Math.min(ms, 60) - res.avg) * 0.04; res.hold -= dt; if (res.hold > 0) return;
    const goal = Math.max(16.7, Math.min(res.tick, 40)); let to = res.dpr, hold = 2.5; // a 50 Hz display or a browser saving power at 30 is not slow
    if (res.avg > goal * 1.15) {
      // A smaller picture that did not help means something else is slow: go back to the sharp one and leave it for a while.
      if (res.from && res.avg > res.was * 0.93) { to = res.from; res.from = 0; hold = 15 * 2 ** Math.min(res.fails++, 4); } else { res.from = res.dpr; res.was = res.avg; to = Math.max(res.min, res.dpr * (res.avg > goal * 1.55 ? 0.8 : 0.9)); }
    } else { res.from = 0; if (res.avg < goal * 1.036 && (res.good += dt) > 6) to = Math.min(res.max, res.cap, res.dpr * 1.08); }
    if (to === res.dpr) return;
    if (to < res.dpr) res.cap = res.dpr * 0.97; else res.cap = Math.max(res.cap, to); // a size that did not hold 60 fps is not tried again
    res.dpr = to; res.hold = hold; res.good = 0; res.avg = goal * 1.05; scale();
  }

  let state = 'boot', stage = null, run = null, mode = 'explore', dirty = true, control = 'keyboard';
  const player = createPlayer(), wp = new THREE.Vector3(), rt = new THREE.Vector3();
  const sound = (name, obj, gain = 1, more) => { let pan = 0, distance = 0; if (obj) { obj.getWorldPosition(wp).sub(camera.position); rt.set(1, 0, 0).applyQuaternion(camera.quaternion); distance = wp.length(); pan = clamp(wp.dot(rt) / Math.max(distance, 1), -1, 1); } audio.play(name, { pan, gain, distance, ...more }); };

  // The menu opens at once over a still picture of the garden; the 3D garden loads behind it. `up` = it stands.
  let garden = null, up = auto, view = null, wish = null; // view: what the page wants to see. wish: a start pressed too early, it follows as soon as it can
  on('ui:look', (o) => { view = o; if (up) garden?.look(o).then(() => emit('game:look', o), (e) => { console.warn(e); if (o.tour) emit('game:look', {}); else ui.toast(tr('This animal could not be loaded. Check your connection.', 'Không tải được con này. Hãy kiểm tra mạng.')); }); });
  on('ui:buy', ({ mount, skin }) => { const ok = rules.buy(save, skin ? mount + '/' + skin : mount, skin ? SKINS[skin].price : MOUNTS[mount].price, storage); if (ok && skin) rules.wear(save, mount, skin, storage); if (ok) garden?.refresh(); sound(ok ? 'coins' : 'hit_soft'); });
  on('ui:wear', ({ mount, skin }) => rules.wear(save, mount, skin, storage));
  on('ui:start', (o) => { if (up) return start(o); wish = o; shown = -1; progress('world', 0); });
  if (auto) progress('world', 0); else { ui.show('menu', { save }); await new Promise((r) => setTimeout(r, 30)); } // let it be painted

  fit(); // now, while the graphics card has nothing to do: later it would have to finish all its work first
  const plants = mods.loadFlora(renderer, (v) => progress('flora', v, tr('Planting the ancient forest', 'Trồng rừng cổ đại'))); plants.catch(() => {}); // createWorld waits for them
  const world = await mods.createWorld({ renderer, scene, camera, quality, flora: plants, onProgress: (v) => progress('world', v) }), flora = await plants; progress('flora', 1); progress('world', 1, tr('Calling the dinosaurs', 'Gọi khủng long về'));
  const startId = BIOMES[q.get('biome')] && (auto || unlocked(save, q.get('biome'))) ? q.get('biome') : START;
  // Species are loaded per leg and dropped when no longer needed: 2048 px skins of all ten would not fit the texture budget.
  const packs = new Map(), dinos = { spawn: (id) => packs.get(id).spawn(id) }, riders = new Map(); // pack -> the saddled animal
  const needs = (id, m) => [...new Set([...legSpecies(BIOMES[id]), MOUNTS[m].pack, MOUNTS[m].prey ?? MOUNTS[m].pack])];
  let want = MOUNTS[q.get('mount')] ? q.get('mount') : AIR; const pick = (id) => (auto && q.has('mount') ? want : mountIn(id, want, save)); // want: the animal the player has chosen; it rides wherever it can
  async function needSpecies(ids, onP) { let n = 0; await Promise.all(ids.filter((id) => !packs.has(id)).map(async (id, i, all) => { try { packs.set(id, await mods.loadDinos(renderer, [id])); } catch (e) { if (!/^(ride|mount)_/.test(id)) throw e; console.warn('no ' + id + ', the Pteranodon stands in', e); } onP?.(++n / all.length); })); }
  const dropSpecies = (keep) => { for (const [id, k] of packs) if (id !== 'mount' && !keep.includes(id)) { const m = riders.get(id); if (m) { m.object.removeFromParent(); m.mixer.stopAllAction(); rig.drop(m); riders.delete(id); } k.dispose?.(); for (const s of Object.values(k.kinds ?? {})) { s.scene.traverse((o) => o.geometry?.dispose()); s.lod1?.geometry.dispose(); for (const d of s.pool) d.skeleton.dispose(); } packs.delete(id); } };
  // The saddled animal of a region, built once and drawn once off screen.
  async function saddle(id) { const m = MOUNTS[id]; if (riders.has(m.pack)) return; if (!packs.has(m.pack)) return riders.set(m.pack, riders.get('mount')); const r = packs.get(m.pack).mount(m.pack); r.object.scale.setScalar(m.scale ?? 1); riders.set(m.pack, r); const g = new THREE.Group(); g.add(r.object); scene.add(g); await warm(g); g.removeFromParent(); }
  const fx = createFx(scene, sound, mods.LATE ?? 0), rig = createRig(scene, camera, world.sun), skill = createSkill(scene, mods.LATE ?? 0);
  fx.whoosh = (...a) => audio.whoosh?.(...a); fx.shake = (a, at) => rig.shake(at ? a * clamp(1.2 - at.distanceTo(camera.position) / 45, 0, 1) : a);
  res.dpr = +(q.get('dpr') ?? res.dpr); resize(); const sight = createSight(renderer, camera, () => world.post.target().depthTexture);
  addEventListener('resize', () => { resize(); garden?.refresh(); });

  if (!auto) garden = createGarden({ mods, renderer, scene, camera, world, save, warm, sound });

  // ---- stage = one leg with everything the game adds to it ----
  function makeEnv(leg, biome, { tall = 0, quick = 0, giant = false }) {
    const ring = Array.from({ length: 64 }, () => ({})); let i = 0;
    // Metres by which a giant lowers its neck at s for the sake of the rider, rise: metres it is going up in a jump. Under an arch of rock it takes out the jump and a metre more, under the leaves of a forest most of the jump, under the sky nothing.
    const arches = leg._?.L?.arches ?? [], cover = (s, rise) => !giant || !biome.roof ? 0 : arches.length ? (rise + 1) * arches.reduce((m, a) => Math.max(m, clamp((a.th + 16 - Math.abs(a.s - s)) / 10, 0, 1)), 0) : rise * 0.75;
    return { length: leg.length, sections: biome.sections, waterY: leg.waterY, solids: leg.solids ?? leg.layout?.solids ?? [], stages: leg.stages ?? leg._?.L?.stages ?? [], slides: leg.slides ?? leg._?.L?.slides ?? [], cruise: biome.cruise, swim: !!biome.swim, tall: giant ? Math.min(tall, (biome.roof ?? 99) - EYE) : tall, quick, giant, cover, meadow: leg.meadow ?? leg._?.L?.meadow, crosser: 'triceratops', cx: (s) => leg.cx(s), groundY: (x, z) => leg.groundY(x, z), corridor: (s) => leg.corridor(clamp(s, 0, leg.length), ring[i = (i + 1) & 63]) };
  }
  async function populate(st, seed) {
    const biome = BIOMES[st.id], easy = mode === 'endless', root = new THREE.Group();
    let t0 = performance.now(); const slice = async () => { if (performance.now() - t0 > 7) { await idle(); t0 = performance.now(); } };
    st.root = root; root.visible = false; scene.add(root);
    st.plan = planLeg(st.id, biome, seed, st.env, { easy });
    if (biome.panic) { const [rockGeo, rockMat] = doomRock(); st.doom = createDoom(root, st.env, fx, seed, { rockGeo, rockMat, layer: mods.LATE ?? 0, panic: true }); }
    st.obstacles = await buildObstacles(st.plan, st.env, st.id, { flora, dinos, root, slice, leg: st.leg, doom: st.doom });
    st.pickups = createPickups(st.plan, st.env, root, mods.LATE ?? 0); await slice();
    st.herd = await createHerd(st.id, biome, st.plan, st.env, seed, { dinos, root, fx, flora, placed: st.leg._?.placed, slice }); await slice();
    st.cast = [...st.herd.bodies.map((b) => ({ id: b.id, body: b, object: b.object, len: LENGTH[b.id], waterY: st.env.waterY })), ...st.obstacles.flatMap((x) => x.o.items.filter((i) => i.d).map((i) => ({ id: i.d.id ?? st.env.crosser, object: i.d.object, group: x.group, len: LENGTH[i.d.id] ?? 9, waterY: st.env.waterY })))];
    const { prey } = MOUNTS[st.mount]; if (prey) { st.prey = dinos.spawn(prey); st.prey.object.visible = false; root.add(st.prey.object); }
    st.uproot = (a, b, on) => flora.uproot?.(root, a, b, on); await saddle(AIR); await saddle(st.mount); await warm(root);
    st.row = 0; st.from = 0;
  }
  // Compile shaders and upload buffers off screen, in a target of the same type as the world's scene pass.
  const warmRT = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  async function warm(root) {
    root.visible = true; const objs = []; root.traverse((o) => { if (o.isMesh || o.isPoints || o.isGroup) { objs.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } });
    const cam = camera.clone(false); cam.layers.enableAll(); const auto = renderer.shadowMap.autoUpdate;
    renderer.setRenderTarget(warmRT); const ready = renderer.compileAsync(root, cam, scene); renderer.setRenderTarget(null); await ready;
    const kids = root.children.slice(); for (const k of kids) k.visible = false;
    for (let i = 0; i < kids.length; i += 4) {
      for (let j = i; j < Math.min(i + 4, kids.length); j++) kids[j].visible = true;
      const hidden = scene.children.filter((c) => c !== root && !c.isLight && c.visible); for (const c of hidden) c.visible = false;
      renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(warmRT); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto;
      for (const c of hidden) c.visible = true;
      for (let j = i; j < Math.min(i + 4, kids.length); j++) kids[j].visible = false;
      root.visible = false; if (stage) await new Promise(requestAnimationFrame); root.visible = true;
    }
    for (const [o, v, f] of objs) { o.visible = v; o.frustumCulled = f; } root.visible = false;
  }
  function clear(st) { if (!st?.root) return; st.prey?.release(); st.prey = null; st.herd.dispose(); st.doom?.dispose(); st.doom = null; disposeObstacles(st.obstacles); st.pickups.dispose(); flora.disposeGroup?.(st.root); st.root.removeFromParent(); st.root = null; }
  let loading = null;
  // On foot and in regions with a flying mount: the animal of the region. Beyond the edge of a cliff the Pteranodon takes over from one that cannot fly.
  function saddleUp(swoop) { const own = MOUNTS[stage.mount], m = player.mode === 'fly' && !own.go.includes('air') && zone(stage.id) === 'land' ? MOUNTS[AIR] : own; player.tall = m === own ? stage.env.tall : 0; if (skill.mount === m && rig.mount) return; skill.stop(); skill.set(m); const it = riders.get(m.pack); it.skin?.(save.wear[m === own ? stage.mount : AIR] ?? 'natural'); rig.seat(it, swoop, m); if (swoop) sound('screech', null, 0.8); }
  const HOOKS = { slow(secs, k) { slow = secs; pace = k; }, score(n) { if (run) run.score += n; }, fed };
  // Something good for the rider: half a heart or coins. One use of the skill heals once, however much it knocks over.
  const DONE = { food: tr('Yummy!', 'Ngon quá!'), eat: tr('Caught it!', 'Ăn mồi!'), ram: tr('Smashed!', 'Húc đổ!'), drive: tr('Out of the way!', 'Dẹp đường!'), ring: tr('Wind ring!', 'Vòng gió!') }; let healed = 0;
  function fed(kind) {
    if (!run || run.over) return; if (skill.active && healed && run.lives < rules.START_LIVES) { run.coins += 3; ui.toast(DONE[kind] + tr(' +3 coins', ' +3 xu')); return; }
    const got = rules.feed(run, kind); if (skill.active && got === 'heart') healed = 1; ui.toast(DONE[kind] + (got === 'heart' ? tr(' +½ heart', ' +½ tim') : ` +${got} ${tr('coins', 'xu')}`)); sound(got === 'heart' ? 'ring' : 'coins', null, got === 'heart' ? 0.6 : 0.5); emit('game:fed', { kind, got });
  }
  async function loadStage(id, seed, onProgress, last) { // last: no fork at its end
    const mount = pick(id), skins = needSpecies(['mount', ...needs(id, mount)], (v) => { if (auto) progress('dinos', v); }), leg = await world.loadLeg(id, seed, (v) => onProgress?.(v * 0.8), last); await skins; onProgress?.(0.88);
    const st = { id, leg, mount, wet: !!BIOMES[id].swim, env: makeEnv(leg, BIOMES[id], MOUNTS[mount]) }; if (!stage) world.activate(leg); await populate(st, seed); onProgress?.(1); return st;
  }
  function activate(st, s = 0) {
    const old = stage; stage = st; world.activate(st.leg); st.root.visible = true;
    if (old && old !== st) { clear(old); world.disposeLeg(old.leg); }
    fx.dustColor.set(DUST[st.id]); place(player, st.env, s); st.herd.reset(); st.doom?.reset(); skill.stage(st, HOOKS); skill.tint(DUST[st.id]); saddleUp(false); if (old && old !== st) dropSpecies(needs(st.id, st.mount)); rig.snap(); audio.setBiome(st.id); if (world.sun) fx.uniforms.uLight.value.copy(world.sun.color).multiplyScalar(world.sun.intensity * 0.12); forkLean = 0; chosen = null; reveal = 1.5; bot = newBot(); hints = hintT = missed = 0; hintIn = 5;
  }

  // ---- species discovery: the name belongs to an animal the player plainly sees: the largest clear one near the middle that has no name yet in this ride.
  // It appears while no instruction is due and only if the animal stays in view long enough to read it; it goes when the animal does.
  const CARD = 2.6, READ = 1.8, card = uiRoot.querySelector('.species');
  let cardFor = 0, cardOf = null, gone = 0, slow = 0, pace = 0.42, clock = 0, lookIn = 0; const onScreen = [];
  // Distance ahead and closing speed of everything in the cast: animals that run or fly along stay, standing ones are passed.
  function follow(dt) { for (const c of stage.cast) { if (!c.object.visible) { c.ahead = null; continue; } const d = -c.object.getWorldPosition(wp).z - player.s; c.closing = c.ahead == null ? player.speed : c.closing + ((c.ahead - d) / dt - c.closing) * damp(6, dt); c.ahead = d; c.side = Math.abs(wp.x - camera.position.x); c.below = Math.max(0, camera.position.y - wp.y - c.len * c.object.scale.x * 0.5); } }
  const stays = (c) => (c.ahead + c.len * 0.25 - Math.max(c.side * 0.75, c.below * 2.5)) / Math.max(c.closing, 1); // seconds until its front half leaves the picture at the side or behind the mount below; discovery slows time, so the player sees it for longer
  const inView = () => { onScreen.length = 0; for (const c of stage.cast) if (c.object.visible && (c.group?.visible ?? true)) { c.long = !!stage.wet; onScreen.push(c); } return onScreen; };
  function discover(dt, row) {
    follow(dt);
    if (cardFor > 0) { // the UI fades it out over the rest
      cardFor -= dt; const o = cardOf.object; o.getWorldPosition(wp).project(camera); gone = !o.visible || Math.abs(wp.z) > 1 || Math.abs(wp.x) > 1.05 || wp.y > 1.05 || stays(cardOf) < 0 ? gone + dt : 0;
      if (cardFor < 0.4 || gone > 0.2) { if (card) card.hidden = true; cardFor = Math.min(cardFor, 0.4); } return;
    }
    if ((lookIn -= dt) > 0 || state !== 'ride' || prompt || stage.herd.passing || player.s > stage.env.length - FORK_FROM - 60) return; lookIn = 0.25;
    // The next instruction may start 1.6 s before its row at the latest: what is left until then is for the card, and it must be long enough to read a name.
    const room = row && row.s > player.s - 4 && (row.prompt || row.act === 'steer') ? (row.s - player.s) / player.speed - (row.prompt === 'flap' ? 3.2 : 1.6) : CARD; if (room < READ) return;
    { const edge = stage.env.sections[0].to - player.s; if (player.mode === 'run' && edge < player.speed * (CARD + 2.4)) return; }
    const list = inView().filter((c) => c.ahead > 0 && c.ahead < 26 * c.len); if (!list.some((c) => !run.species.includes(c.id) && stays(c) > 1.2)) return; tempted = clock;
    const st = stage; sight.look(list).then((seen) => {
      for (const v of seen) v.mark = Math.sqrt(v.height * v.width) * v.clear * (1 - 0.45 * Math.abs(v.x)) * (FLYERS.has(v.id) ? 0.3 : 1); // pterosaurs fly along and can wait, the others are passed
      // Only species without a name yet compete: the pterosaurs that fly along would otherwise keep the first place for good.
      const best = seen.filter((v) => !run?.species.includes(v.id) && v.height >= (FLYERS.has(v.id) ? 0.16 : 0.12) && v.clear > 0.42 && v.inside > 0.6 && Math.abs(v.x) < 0.7 && !v.of.body?.leaves).sort((a, b) => b.mark - a.mark)[0];
      if (best && stays(best.of) > 1.2 && st === stage && state === 'ride' && !prompt && cardFor <= 0 && !st.herd.passing) onSpecies(best.id, best.of, Math.min(CARD, room - 0.1));
    }, () => {});
  }
  function onSpecies(id, of, secs) {
    const first = !save.species[id]; if (!rules.addSpecies(run, id)) return; rules.keep(save, 'species', id, storage);
    cardFor = secs; cardOf = of; gone = 0; ui.species(id); sound('discover'); emit('game:species', { id, first }); slow = first ? 1.3 : 0.6; pace = 0.42;
  }

  // ---- input: camera and keyboard work side by side ----
  const kb = mods.createKeyboard(); kb.start(); let pose = null, poseReady = null, forced = null, missing = 0, here = 1, returning = false;
  const inp = { steer: 0, lift: 0, jump: false, flap: false, power: 0.4, duck: false, glide: false, skill: false }, seen = { k: [0, 0, 0], p: [0, 0, 0] };
  let pressed = false; on('ui:skill', () => { pressed = true; }); // the button on the screen
  const heard = (src, last) => { last[0] = src.jump; last[1] = src.flap; last[2] = src.clasp; }; // what happened before now is not an order
  const newBot = () => createBot({ late: 0.12, noise: 0.16, seed: 7 }); let bot = newBot();
  function readInput(dt, row, autopilot) {
    if (autopilot || q.has('bot')) { Object.assign(inp, bot(player, row, dt, chosen ? chosen.dir * 0.8 : 0)); }
    else { inp.steer = inp.lift = 0; inp.jump = inp.flap = inp.duck = inp.glide = false; }
    inp.skill = pressed || (autopilot || q.has('bot') ? !!inp.skill : false); pressed = false;
    if (autopilot) return;
    for (const [src, last, cam] of [[kb.input, seen.k, false], [control === 'camera' ? pose?.input : null, seen.p, true]]) {
      if (!src) continue;
      inp.steer = clamp(inp.steer + src.steer, -1, 1); inp.lift = clamp(inp.lift + src.lift, -1, 1);
      if (src.flap !== last[1]) inp.power = cam ? src.flapPower : 0.4; inp.jump ||= src.jump !== last[0]; inp.flap ||= src.flap !== last[1] || (player.mode === 'fly' && src.jump !== last[0]); inp.skill ||= src.clasp !== last[2]; heard(src, last);
      inp.duck ||= src.duck || (!cam && player.mode === 'run' && src.lift < -0.5); inp.glide ||= src.glide;
    }
    if (forced) { Object.assign(inp, forced); delete forced.jump; delete forced.flap; delete forced.skill; }
  }

  // ---- ride ----
  const hud = { score: 0, coins: 0, lives: 3, skill: null, charge: 0, busy: false, mode, s: 0, length: 1, speed: 0, altitude: 0, biomeName: '', combo: 1 }, aim = { u: 0, y: null, w: 1, h: 1, ds: 0, over: 0 };
  let prompt = null, forkLean = 0, chosen = null, reveal = 0, hurt = 0, fade = 1, dustT = 0, iceDust = 0, lastStep = 0, endHold = 0, dying = 0, missed = 0, missedSign = null, hintT = 0, hintIn = 0, hints = 0, shownNote = null, tempted = -9;
  const fadeColor = new THREE.Color('#dfe6e6');
  // The ring around a jump or duck sign closes when it is time to move.
  const setPrompt = (k, note, secs) => { if (k !== prompt) { prompt = k; ui.prompt(k, { note, secs }); } };
  function onPlayer(type, v) {
    if (state === 'menu') return;
    if (type === 'jump') { sound('jump'); emit('game:jump'); rig.kick(-1.6); fx.dustAt(wx(), player.y, -player.s + 0.5, 6, 0.7); }
    else if (type === 'land') { sound('land', null, 0.5 + v * 0.5); emit('game:land'); rig.kick(2.2 + v * 3.4); rig.shake(0.12 + v * 0.2); fx.dustAt(wx(), player.y, -player.s - 1, 14, 0.9, 2.6); }
    else if (type === 'takeoff') { sound('flap'); if (v) { sound('ring', null, 0.6); run.score += 100; ui.toast(tr('Perfect takeoff! +100', 'Cất cánh hoàn hảo! +100')); } rig.kick(-2.5); emit('game:flap'); }
    else if (type === 'flap') { if (BIOMES[stage.id].swim) for (let i = 0; i < 26; i++) fx.bubble(wx() + (i % 2 ? 1 : -1) * (1.5 + Math.random() * 2), player.y - 0.5, -player.s - 3 - Math.random() * 3, 0.04 + Math.random() * 0.1, 1.5); sound('flap', null, 0.6 + 0.6 * inp.power); emit('game:flap'); rig.kick(-0.4 - 0.7 * inp.power); }
  }
  const wx = () => stage.env.cx(player.s) + player.u;
  function onPickup(kind, x, y, z) {
    if (kind === 'coin') { rules.addPickup(run); skill.fill(0.03); sound('coin'); emit('game:coin', { n: run.coins }); fx.burst('spark', x, y, z, 6, 2.6, 0.4, 0.045, '#ffc24a', 1); }
    else if (kind === 'ring') { const got = rules.addRing(run); player.boost = 1.7; sound('ring'); ui.toast((stage.wet ? tr('Water ring!', 'Vòng nước!') : tr('Wind ring!', 'Vòng gió!')) + (got === 'heart' ? tr(' +½ heart', ' +½ tim') : ` +${got} ${tr('coins', 'xu')}`)); emit('game:ring'); fx.burst('drop', x, y, z, 24, 6, 0.6, 0.06, '#eaf6ff', 0.6); }
    else { fed('food'); sound('eat'); fx.burst('drop', x, y, z, 12, 3, 0.5, 0.05, kind === 'meat' ? '#a8362a' : '#ff8a2a', 0.8); rig.kick(0.8); }
  }
  function ride(dt, autopilot) {
    const { env, plan } = stage, p = player, play = !!run && !autopilot;
    stage.row = nextRow(plan.rows, p, stage.row); const row = play || q.has('bot') ? plan.rows[stage.row] : null; if (play) discover(dt, row);
    readInput(dt, row, autopilot);
    if (row) { aim.u = row.gap.u; aim.y = row.gap.y; aim.w = row.gap.w; aim.h = row.gap.h; aim.over = row.gap.over; aim.ds = row.s - p.s; }
    if (chosen) { aim.u = chosen.dir * env.corridor(p.s).half * 0.6; aim.y = null; aim.w = 1; aim.ds = 12; }
    saddleUp(true); if ((inp.skill || skill.active) && play && state !== 'transition' && !dying && ram(row, p)) { if (!row.o.told) { row.o.told = true; sound('roar_small', null, 0.6); skill.ram(p, rig, row.o); setPrompt(null); } }
    else if (inp.skill && play && state !== 'transition' && !dying && skill.fire(p, fx, rig)) { healed = 0; stage.herd.startle(p); emit('game:skill', { id: stage.id }); setPrompt(null); }
    if (play) skill.before(p, inp, dt); else p.rush = p.pull = 0;
    const assist = mode === 'endless' ? 1 : 0.7, n = dt > 0.02 ? 2 : 1;
    for (let i = 0; i < n; i++) { step(p, inp, env, dt / n, row || chosen ? aim : null, assist, onPlayer); inp.jump = inp.flap = false; }
    if (p.s > env.length - 6) p.s = env.length - 6;

    if (play && state !== 'transition') {
      const r = collide(p, plan.obstacles, dt);
      if (r === 'ram') { skill.burst(p.hitBy, p, fx); stage.herd.startle(p); rig.shake(0.7); rig.kick(2); p.squash = 0.6; }
      else if (r === 'block') { rig.shake(0.5); rig.kick(2); sound('hit', null, 0.6); }
      else if (r === 'hit') {
        const soft = mode === 'endless', sign = row?.prompt ?? (row && row.gap.u < p.u ? 'left' : 'right');
        hit(p, soft); rules.addHit(run); hurt = soft ? 0 : 1; if (p.hitKind === 'hunter') sound('eat', null, 1); rig.shake(soft ? 0.4 : 0.85); rig.kick(soft ? 1.8 : 3); sound('hit', null, soft ? 0.5 : 1); emit('game:hit', { kind: p.hitKind }); fx.dustAt(wx(), p.y + 1, -p.s - 1.5, 12, 0.8, 3);
        missed = 1.9; missedSign = sign; setPrompt(null);
        if (run.over) { dying = 0.001; slow = 1.6; pace = 0.42; }
      } else if (r === 'near') { rules.addNear(run); ui.toast(tr('Close call! +', 'Sát nút! +') + 25 * run.combo); sound('ring', null, 0.35); }
      // Telegraph: 1.8-2.5 s ahead, longer for small children.
      const edge = (env.sections[0].to < env.length ? env.sections[0].to : 1e9) - p.s, tt = row ? (row.s - p.s) / p.speed : 99; const k = p.mode === 'run' && edge < p.speed * 2.2 ? 'flap' : signFor(p, row, mode === 'endless' ? 2.5 : 2.2);
      const due = state === 'fork' || (cardFor > 0 && k !== 'flap' && !p.wall) ? null : k; let note = null;
      // After a bump: what would have helped. On long clear stretches: arms out to glide, twice a leg.
      missed -= dt; hintT -= dt; hintIn -= dt; if (inp.glide) hintT = Math.min(hintT, 0.4);
      if (state === 'ride' && !due && missed <= 0 && hintT <= 0 && hintIn < 0 && hints < 2 && p.mode === 'fly' && p.air > 1.5 && tt > 4.6 && cardFor <= 0 && !stage.herd.passing && clock - tempted > 1 && !inp.glide) { hintT = 2.4; hintIn = 14; hints++; }
      let show = due; if (!due && state === 'ride') { if (missed > 0 && !run.over && cardFor <= 0 && !stage.herd.pass) { show = missedSign; note = NEXT_TIME[show]; } else if (hintT > 0) show = 'glide'; }
      if (p.wall && show === 'skill') note = control === 'camera' ? p.wall.beast ? tr('It blocks the path: hands together to drive it off', 'Nó chắn đường: chụm hai tay để đuổi đi') : tr('Path blocked: hands together to break through', 'Đường bị chặn: chụm hai tay để phá') : p.wall.beast ? tr('It blocks the path: press E to drive it off', 'Nó chắn đường: bấm E để đuổi đi') : tr('Path blocked: press E to break through', 'Đường bị chặn: bấm E để phá');
      if (rig.filmed > 0 && show !== 'flap' && state !== 'fork') show = note = null; // no signs over the picture while the mount clears the way by itself
      if (note !== shownNote) { shownNote = note; prompt = undefined; } setPrompt(show, note, due === 'jump' || due === 'duck' ? tt - 0.35 : 0);
    }
    for (const it of stage.obstacles) { const d = it.o.s - p.s, v = d > -14 && d < 330; it.group.visible = v; if (v) it.update?.(p, dt, fx, camera); }
    stage.pickups.update(p, dt, clock, fx, play && state !== 'transition' ? onPickup : () => {});
    stage.herd.update(p, dt, camera, play && state === 'ride' && !prompt && cardFor <= 0 && !dying && here > 0 && reveal <= 0); stage.doom?.update(p, dt, stage.herd);

    if (BIOMES[stage.id].swim && (dustT -= dt) < 0) { dustT = 0.05 + Math.random() * 0.12; const side = Math.random() < 0.5 ? -1 : 1; fx.bubble(wx() + side * (1.6 + Math.random() * 2.5), p.y - 0.6 - Math.random(), -p.s - 4 - Math.random() * 5, 0.03 + Math.random() * 0.07); }
    // Dust under the gallop, spray when skimming water.
    if (p.slide > 0.3 && p.grounded) { const n = (iceDust += dt * 90 * p.slide) | 0; iceDust -= n; for (let i = 0; i < n; i++) { const e = i % 2 ? 1 : -1; fx.shard(wx() + e * 0.9, p.y + 0.1, -p.s - 4.5, e * (2 + Math.random() * 4) - p.vu * 0.5, 1.6 + Math.random() * 3.2, -p.speed * 0.8); } }
    else if (p.mode === 'run' && p.grounded) { const st = Math.floor(p.phase * 2); if (st !== lastStep) { lastStep = st; fx.dustAt(wx() + (st % 2 ? 0.7 : -0.7), p.y, -p.s - 0.6, 3, 0.55, 1.2); if (play) sound('footstep', null, 0.5); } }
    else if (p.mode === 'fly' && env.waterY != null && p.y - env.waterY < 4.2 && env.groundY(wx(), -p.s) < env.waterY && (dustT -= dt) < 0) { dustT = 0.03; const side = Math.random() < 0.5 ? -1 : 1; fx.drop(wx() + side * (2.4 + Math.random()), env.waterY + 0.1, -p.s - 4 - Math.random() * 3, side * 1.5, 1.5 + Math.random() * 2.5, -p.speed * 0.5, 0.06); }
  }
  let next = []; // the two regions behind the fork ahead; empty on the last leg
  function forkAndEnd(dt) {
    const { env, id } = stage, left = env.length - player.s;
    if (state === 'ride' && left < FORK_FROM) { state = 'fork'; next = mode === 'endless' || run.route.length < LEGS - 1 ? rules.forkChoices([...run.route, id], Math.random, save, mode) : []; if (next.length) { emit('game:fork', { left: next[0], right: next[1] }); sound('fork', null, 0.7); } }
    if (state !== 'fork') return;
    if (next.length) {
      const point = control === 'camera' && pose ? pose.input.point : 0;
      forkLean += (clamp(player.u / (env.corridor(player.s).half * 0.55) + inp.steer * 0.45 + point * 0.6, -1, 1) - forkLean) * damp(3, dt); ui.fork(next[0], next[1], forkLean);
    }
    if (left > FORK_LOCK) return;
    rules.endLeg(run, id, env.length); state = 'transition'; setPrompt(null); endHold = 0;
    if (!next.length) { run.finished = true; chosen = { dir: 0, id: null }; return; }
    const i = forkLean > 0 ? 1 : 0; chosen = { dir: i * 2 - 1, id: next[i] };
    ui.fork(null); sound('ui_ok'); ui.toast(tr('Entering ', 'Tiến vào ') + BIOMES[chosen.id].name);
    share.leg[1] = 0; loading = null; loadStage(chosen.id, (Math.random() * 1e6) | 0, (v) => { share.leg[1] = v; }, mode !== 'endless' && run.route.length === LEGS - 1).then((st) => { loading = st; }, failed);
  }
  const failed = (e) => { console.error(e); fatal(tr('The next region could not be loaded. Check your connection, then reload the page.', 'Không tải được chặng đường tiếp theo. Hãy kiểm tra mạng rồi tải lại trang.')); };
  function transition(dt) {
    const left = stage.env.length - player.s; fadeColor.set(MIST[stage.id] ?? '#dfe6e6'); fade = Math.max(fade, smooth(75, 14, left));
    if (left > 14) return; endHold += dt; fade = 1;
    if (run.finished) { if (endHold > 0.4) finish(); return; }
    if (loading) { const st = loading; loading = null; activate(st); state = 'ride'; ui.show('ride'); arrive(st.id); if (pauseNext) { pauseNext = false; pause(); } } else if (endHold > 0.7) ui.show('loading', { progress: share.leg[1], label: tr('Flying to ', 'Bay tới ') + BIOMES[chosen.id].name });
  }
  // In an adventure a region opens for good the moment the rider gets there.
  function arrive(id) { const fresh = mode === 'explore' && !unlocked(save, id); if (mode === 'explore') rules.keep(save, 'biomes', id, storage); emit('game:leg', { id, fresh }); if (fresh) { sound('discover'); ui.unlock?.(id); } }
  function finish() {
    const record = rules.mergeRun(save, run, storage), data = { ...run, goals: rules.goals(run), record, best: save.best, save };
    sound('win'); emit('game:results', data); state = 'results'; setPrompt(null); ui.show('results', data); run = null;
  }
  // Back in the garden. The last region stays in memory: flying there again starts at once.
  function home() { if (stage) { skill.stop(); if (stage.root) stage.root.visible = false; } rig.holder.visible = fx.points.visible = false; fade = 1; fadeColor.set('#0f1612'); garden.enter(); garden.fill(); audio.setBiome('karst_lagoon'); }
  addEventListener('pointerdown', () => audio.unlock(), { once: true }); addEventListener('keydown', () => audio.unlock(), { once: true });

  // ---- UI actions ----
  let from = startId; // the region this ride starts in; flying again starts there too
  let starting = false, ticket = 0; // going back to the camp voids a start that still waits for the camera prompt or the model
  async function start(o = {}) {
    if (starting) return; starting = true; const mine = ++ticket, stale = () => mine !== ticket;
    try {
      audio.unlock(); mode = rules.MODES.includes(o.mode) ? o.mode : 'explore'; if (BIOMES[o.start] && unlocked(save, o.start)) from = o.start; if (MOUNTS[o.mount]) want = o.mount; control = o.control === 'camera' && !q.has('nocam') ? 'camera' : 'keyboard';
      if (control === 'camera' && !(await openCamera(o.seated, o.again, stale))) { if (stale()) return; control = 'keyboard'; emit('pose:off', {}); ui.toast(tr('Playing with the keyboard: arrows to steer, Space to jump, Shift to duck.', 'Chơi bằng bàn phím: mũi tên để bay, phím cách để nhảy, Shift để cúi.')); }
      await begin(from, 0);
    } catch (e) { if (!stale()) failed(e); } finally { if (!stale()) starting = false; }
  }
  // The camera or the tracker is gone in the middle of things: the keyboard takes over, and a ride waits until the player has read why.
  function cameraOff(text) {
    if (state === 'menu' || control !== 'camera') return; control = 'keyboard'; here = 1; missing = 0; returning = false; emit('pose:off', { text });
    if (state === 'ride' || state === 'fork') pause(); else if (state === 'transition') ui.toast(tr('Keep playing with the keyboard.', 'Chơi tiếp bằng bàn phím.'));
  }
  async function openCamera(seated, again, stale) {
    if (again && pose?.live) { heard(pose.input, seen.p); return true; } // still running and calibrated
    state = 'calibrate'; ui.show('calibrate', { step: 'camera' });
    const status = (code) => { const msg = mods.STATUS_TEXT?.[code]; if (code === 'ended' || (code === 'error' && pose?.live)) return cameraOff(msg); if (state === 'calibrate') { if (code === 'found') ui.show('calibrate', { step: 'hold' }); else if (code === 'lost') ui.show('calibrate', { step: 'stand' }); else if (msg && !['loading', 'camera', 'ready'].includes(code)) ui.toast(msg); } };
    try { poseReady ??= mods.createPose({ video, onStatus: status }); pose = await poseReady; } catch (e) { console.error(e); poseReady = null; return false; }
    if (stale()) return false; if (seated !== undefined) pose.setSeated(!!seated);
    if (!(await pose.start()) || stale()) return false;
    ui.show('calibrate', { step: 'stand' }); if (!(await pose.calibrate()) || stale()) return false;
    ui.show('calibrate', { step: 'done' }); sound('ui_ok'); await new Promise((r) => setTimeout(r, 700));
    if (!stale() && pose.live) await ui.tutorial?.();
    heard(pose.input, seen.p); return !stale() && pose.live;
  }
  async function begin(id, s) {
    const seed = +(q.get('seed') ?? (Math.random() * 1e6) | 0), show = (v) => ui.show('loading', { progress: v, label: tr('Building ', 'Dựng ') + BIOMES[id].name });
    fadeColor.set('#dfe6e6'); state = 'boot'; fade = 1; canvas.classList.add('on'); /* covers the still picture while the loading screen hides both */ garden?.leave(); rig.holder.visible = fx.points.visible = true; if (!auto) show(0); world.eager = true; const skies = world.loadSkies(); skies.catch(() => {});
    if (stage?.id === id) { const m = pick(id); clear(stage); await needSpecies(needs(id, m)); stage.mount = m; stage.env = makeEnv(stage.leg, BIOMES[id], MOUNTS[m]); await populate(stage, seed); stage.root.visible = true; activate(stage, s); dropSpecies(needs(id, m)); } else activate(await loadStage(id, seed, show), s);
    await skies; world.eager = false;
    heard(kb.input, seen.k); skill.fill(1); pressed = false;
    run = rules.newRun(mode); hud.mode = mode; hurt = dying = 0; cardFor = lookIn = 0; if (card) card.hidden = true; missing = 0; here = 1; pauseNext = false; state = 'ride'; ui.show('ride'); arrive(id);
  }
  let before = 'ride', pauseNext = false; // asked for between two legs: the next one starts paused
  function pause() { if (state === 'transition' && !run?.finished) { if (!pauseNext) ui.toast(tr('The game will pause when you arrive.', 'Sẽ tạm dừng khi tới nơi.')); pauseNext = true; } if (!['ride', 'fork'].includes(state)) return; before = state; here = 1; missing = 0; returning = false; state = 'pause'; setPrompt(null); ui.show('pause'); audio.pause(true); }
  function resume() { if (state !== 'pause') return; state = before; ui.show('ride'); audio.pause(false); last = performance.now(); heard(kb.input, seen.k); }
  // Whatever the player collected is kept, however the ride ends.
  function bank() { if (run) rules.mergeRun(save, run, storage); run = null; }
  const toMenu = () => { ticket++; starting = false; bank(); hurt = dying = slow = missed = 0; here = 1; returning = false; setPrompt(null); ui.fork(null); pose?.stop(); audio.pause(false); state = 'menu'; home(); ui.show('menu', { save }); };
  // An endless ride ends when the player says so: the region it stopped in counts too.
  const land = () => { hurt = dying = slow = missed = 0; here = 1; returning = false; ui.fork(null); audio.pause(false); run.route.push(stage.id); run.distance += player.s; finish(); };
  on('ui:pause', pause); on('ui:resume', resume); on('ui:quit', () => (mode === 'endless' && run && state === 'pause' ? land() : toMenu())); on('ui:again', () => { ui.fork(null); start({ mode, control, again: true }); });
  on('ui:recalibrate', async () => { if (pose && control === 'camera' && await pose.calibrate()) ui.toast(tr('Your position is set again', 'Đã căn lại tư thế')); });
  addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') state === 'pause' ? resume() : pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.pause(true); } else { last = performance.now(); if (state !== 'pause') audio.pause(false); } });

  // ---- frame ----
  let last = performance.now(), frames = 0, js = 0, fps = 60, spd = 0; const info = { calls: 0, triangles: 0 }, FX = { speed: 0, fade: 1, fadeColor, hurt: 0 }, AU = { speed: 0, airborne: false, altitude: 0, wingPhase: 0, nearWater: 0 };
  let timeScale = 1;
  let manual = false;
  function frame(now) {
    if (lost) return; requestAnimationFrame(frame);
    const ms = now - last; if (document.hidden) return; last = now; if (!manual) advance(ms, true);
  }
  // The menu: the garden with the player's animals.
  function lobby(ms, draw) {
    const t0 = performance.now(), raw = Math.min(ms / 1000, 0.05); adapt(ms, raw); fps += (1000 / Math.max(ms, 1) - fps) * 0.05; renderer.info.reset(); tickLava(raw);
    garden.update(raw); fade = Math.max(0, fade - raw * 1.6); FX.speed = FX.hurt = 0; FX.fade = fade; world.setFx(FX); AU.speed = AU.altitude = AU.slide = 0; AU.airborne = false; AU.nearWater = 0.35; audio.update(raw, AU);
    if (!draw) return; world.update(raw, camera); js += (performance.now() - t0 - js) * 0.05; world.render(raw); info.calls = renderer.info.render.calls; info.triangles = renderer.info.render.triangles; if (++frames === 4) { window.__ready = true; canvas.classList.add('on'); }
  }
  function advance(ms, draw) {
    if (state === 'menu') return lobby(ms, draw); if (!stage || state === 'boot') return;
    if (control === 'camera' && pose && (run || state === 'calibrate' || state === 'results')) ui.camera(video, pose.input, pose.landmarks); // preview, tutorial and hands-free menus
    if (state === 'calibrate' || state === 'results') return; // covered by the UI: leave the GPU to the pose tracker
    if (state === 'pause') { if (dirty) { dirty = false; world.render(0); } return; }
    dirty = false; const t0 = performance.now(), raw = Math.min(ms / 1000, 0.05); adapt(ms, raw); fps += (1000 / Math.max(ms, 1) - fps) * 0.05;
    renderer.info.reset();
    // Time: discovery and hits slow it briefly; it stops gently when the player leaves the picture.
    slow = Math.max(0, slow - raw);
    if (control === 'camera' && run && !dying && state !== 'transition') { // a sign stays up while the clock stands still, and three seconds are counted before it runs again
      missing = pose?.input.present ? 0 : missing + raw;
      if (here ? missing > 1.2 : returning && missing > 0.6) { here = 0; returning = false; ui.away(true); } else if (!here && !returning && missing === 0) { returning = true; ui.away(false, () => { here = 1; returning = false; }); }
    }
    timeScale += ((slow > 0 ? pace : 1) * (here || state === 'transition' ? 1 : 0) - timeScale) * damp(here ? 7 : 2.5, raw);
    const dt = Math.max(1e-4, raw * timeScale); clock += dt; tickLava(dt);
    ride(dt, state === 'transition');
    if (state === 'transition') transition(dt); else if (reveal > 0) { reveal -= raw; fade = smooth(0, 1.2, reveal); } else fade = Math.max(0, fade - raw * 2);
    if (run) { run.time += dt; if (state !== 'transition') forkAndEnd(dt); }
    if (dying) { dying += raw; fade = Math.max(fade, smooth(0.7, 2, dying)); fadeColor.set('#0c0a09'); if (dying > 2.1 && run) { dying = 0; run.distance += player.s; finish(); } }
    rig.update(player, inp, stage.env, dt); skill.after(player, dt, fx, rig, camera); fx.update(dt); fx.uniforms.uPx.value = innerHeight * res.dpr * 0.6 * camera.projectionMatrix.elements[5];
    hurt = Math.max(0, hurt - raw * 1.1); spd += (clamp((player.speed - 17) / 17, 0, 1) * (player.boost > 0 || rig.quick ? 1 : 0.75) + (rig.quick && player.mode === 'run' ? 0.22 : 0) - spd) * damp(3, raw);
    FX.speed = spd; FX.fade = fade; FX.hurt = hurt * 0.85; world.setFx(FX);
    const alt = Math.max(0, player.y - Math.max(player.ground, stage.env.waterY ?? -1e9)); AU.speed = player.speed; AU.slide = player.grounded ? player.slide : 0; AU.airborne = player.mode === 'fly' || !player.grounded; AU.altitude = alt; AU.wingPhase = player.phase % 1; AU.nearWater = stage.env.waterY == null ? 0 : clamp(1 - (player.y - stage.env.waterY) / 14, 0, 1); audio.update(raw, AU);
    if (run) { hud.score = run.score; hud.coins = run.coins; hud.lives = mode === 'explore' ? run.lives : null; hud.combo = run.combo; hud.skill = skill.mount; hud.charge = skill.charge; hud.busy = skill.active; hud.s = player.s; hud.length = stage.env.length; hud.speed = player.speed; hud.altitude = alt; hud.biomeName = BIOMES[stage.id].name; ui.hud(hud); }
    if (!draw) return;
    world.update(dt, camera);
    js += (performance.now() - t0 - js) * 0.05;
    world.render(dt); info.calls = renderer.info.render.calls; info.triangles = renderer.info.render.triangles;
    if (++frames === 4) { window.__ready = true; canvas.classList.add('on'); }
  }

  window.__game = {
    get state() { return state; }, player, get leg() { return stage?.leg; }, get stage() { return stage; }, get run() { return run; }, get fork() { return state === 'fork' ? next : []; }, save, garden, scene, camera, renderer, rig, skill, world, fx, THREE,
    stats: () => ({ fps: Math.round(fps), jsMs: +js.toFixed(2), calls: info.calls, triangles: info.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, programs: renderer.info.programs?.length, dpr: +res.dpr.toFixed(2), state, biome: stage?.id, s: Math.round(player.s), u: +player.u.toFixed(1), y: +player.y.toFixed(1), speed: +player.speed.toFixed(1), hits: run?.hits, score: run?.score }),
    // Jump to `back` metres before the nth obstacle of a kind (screenshots).
    near(kind, back = 20, n = 0) { const o = stage.plan.obstacles.filter((x) => x.kind === kind)[n]; if (o) { this.warp(o.s - back); reveal = 0; } return o ? [o.kind, Math.round(o.s)] : 'none'; },
    warp(s) { place(player, stage.env, s); stage.herd.reset(); stage.doom?.reset(); rig.snap(); reveal = fade = 0; stage.row = 0; for (const o of stage.plan.obstacles) { o.done = false; o.touch = 0; } }, 
    // Sends animals past the rider's face. kind: a species | 'herd' | a way ('cut', 'lunge', 'over', 'cross', 'stream', 'brush'; in the air 'over', 'sweep', 'under', 'flock', 'meet', 'breach') | both ('triceratops stream') | nothing for any.
    flyby(kind) { stage.herd.flyby(kind); },
    // Automated runs: stop the clock, then play `n` steps of `dt` seconds and draw only the last one. look() = what is visible of the animals.
    manual(v) { manual = v; }, tick(n = 1, dt = 1 / 60) { for (let i = 1; i <= n; i++) advance(dt * 1000, i === n); return state; }, look: () => sight.look(inView()), setInput(partial) { forced = partial && { ...forced, ...partial }; }, freeze(v) { v ? pause() : resume(); }, begin,
  };

  if (auto) {
    const b = BIOMES[startId], m = q.get('mode'); mode = q.get('play') ?? 'explore'; share.leg[1] = 1;
    await begin(startId, +(q.get('s') ?? (m === 'fly' && b.sections[0].mode === 'run' ? b.sections[0].to + 60 : 0)));
  } else {
    progress('dinos', 0, tr('Opening the mount garden', 'Mở cổng vườn thú cưỡi')); await garden.load(7, (v) => progress('leg', v)); for (let v; v !== view;) await garden.look(v = view); progress('dinos', 1); // the page may ask for another animal meanwhile
    home(); fade = 0; up = true; state = 'menu'; emit('game:look', view); if (wish) start(wish); // fade: the picture under the canvas already shows the garden
    audio.preload(); world.loadSkies().catch((e) => console.warn(e));
  }
  last = performance.now(); requestAnimationFrame(frame);
}
