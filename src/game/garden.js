// The mount garden: backdrop of the menu, and the place where the player looks at the animals. Every animal stands on its own pad; those not bought yet appear only while they are looked at.
import * as THREE from 'three';
import { MOUNTS, owned } from '../mounts.js';
import { clamp, lerp } from './physics.js';

// Land pads from small to large as world/garden.js builds them, then perches, then places in the lake.
export const PADS = ['spinosaurus', 'parasaurolophus', 'triceratops', 'velociraptor', 'ankylosaurus', 'pachyrhinosaurus', 'nanuqsaurus', 'tyrannosaurus', 'brachiosaurus', 'pteranodon', 'tropeognathus', 'quetzalcoatlus', null, 'mosasaurus', 'elasmosaurus', 'ophthalmosaurus', 'archelon'];
const TRIP = 1.5, TOUR = 3.4, SHARP = 3, // SHARP: animals kept in full detail
  ease = (k) => k * k * (3 - 2 * k), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// Height of a sea animal's origin over the water: half its back is out. The long neck has its origin at the belly.
const afloat = (id, d) => (id === 'elasmosaurus' ? -1.3 : 0.12 * (d.meta.height ?? 2));
export function createGarden({ mods, renderer, scene, camera, world, save, warm, sound }) {
  const root = new THREE.Group(), homes = new Map(), loading = new Map(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let worn, leg = null, mid = 0, focus = null, view = 'menu', last = null, asked = 0, secs = TRIP, t = 0, trip = 1, here = null, from = null, to = null; root.visible = false; scene.add(root);
  const eye = new THREE.Vector3(), aim = new THREE.Vector3();

  // Brings an animal to its pad. Several calls for one animal share the same load.
  function bring(id) {
    if (!loading.has(id)) loading.set(id, (async () => {
      const { pack } = MOUNTS[id], d = (await mods.loadDinos(renderer, [pack], undefined, { light: true })).spawn(pack), pad = leg.pads[PADS.indexOf(id)], g = new THREE.Group(), box = new THREE.Box3().setFromObject(d.object, true), corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? box.min.x : box.max.x, i & 2 ? box.min.y : box.max.y, i & 4 ? box.min.z : box.max.z)); // as it stands there, wings folded
      d.object.position.set(pad.x, pad.y + (pad.kind === 'sea' ? afloat(id, d) : 0), pad.z); { const { ox, oz } = pad; d.object.rotation.y = Math.atan2(0.62 * ox + 0.78 * oz, 0.62 * oz - 0.78 * ox); } /* the head to the right: the page covers the left */ g.add(d.object); root.add(g); await warm(g);
      for (const c of corners) c.applyAxisAngle(d.object.up, d.object.rotation.y).add(d.object.position); homes.set(id, { d, pad, g, up: afloat(id, d), corners, h: box.max.y - box.min.y, len: box.max.z - box.min.z }); dress(id); sort();
    })().catch((e) => { loading.delete(id); throw e; }));
    return loading.get(id);
  }
  // The animal that is looked at stands there in full detail (2048 px maps); the light one waits hidden and comes back when others have been looked at since.
  const sharp = new Map(); // id -> { ready, dinos, d }, the latest last
  function swap(h, d) { // in the same place and pose, so that nobody sees it
    const old = h.d, clip = Object.keys(old.actions).find((n) => n === 'call' && old.actions[n].isRunning()) ?? Object.keys(old.actions).find((n) => old.actions[n].isRunning()); d.object.position.copy(old.object.position); d.object.quaternion.copy(old.object.quaternion);
    d.play('idle', { fade: 0 }); if (clip && d.actions[clip]) { d.play(clip, { fade: 0 }); d.actions[clip].time = old.actions[clip].time; } d.update(0); old.object.removeFromParent(); h.g.add(d.object); h.d = d;
  }
  function sharpen(id) {
    const got = sharp.get(id); if (got) { sharp.delete(id); sharp.set(id, got); return got.ready; } if (navigator.connection?.saveData) return Promise.resolve();
    const s = {}; sharp.set(id, s); return (s.ready = (async () => {
      const { pack } = MOUNTS[id], h = homes.get(id), dinos = await mods.loadDinos(renderer, [pack], undefined, { tack: false }), d = dinos.spawn(pack); if (sharp.get(id) !== s) return dinos.dispose(); s.dinos = dinos; s.d = d; s.light = h.d; const tent = new THREE.Group(); tent.add(d.object); root.add(tent); await warm(tent); tent.removeFromParent(); if (sharp.get(id) !== s) return; swap(h, d); dress(id, worn);
      for (const [other] of sharp) if (sharp.size > SHARP && other !== focus && other !== last) blur(other);
    })().catch((e) => { sharp.delete(id); console.warn(e); })); // the light one stays
  }
  function blur(id) { const s = sharp.get(id); sharp.delete(id); if (!s?.dinos) return; const h = homes.get(id); if (h.d === s.d) { swap(h, s.light); dress(id); } s.dinos.dispose(); }
  const dress = (id, skin = save.wear[id] ?? 'natural') => homes.get(id)?.d.skin(skin);
  const sort = () => { for (const [id, h] of homes) h.g.visible = owned(save, id) || id === focus || id === last; };

  // Where the camera stands for the present view. Low, wide or tall windows get other distances: on a phone held upright the animal is above the panel.
  function goal() {
    if (view === 'all' || !focus) return { ...leg.overview };
    const pad = leg.pads[PADS.indexOf(focus)], home = homes.get(focus), c = { ...leg.frame(pad, home?.h, home?.len) }, { ox, oz } = pad, upright = camera.aspect < 1; if (!home) return c;
    let l, r, lo, hi, far, need; const depth = (p) => (c.x - p.x) * ox + (c.z - p.z) * oz;
    const measure = () => {
      l = lo = 9; r = hi = -9; far = Math.hypot(c.x - pad.x, c.z - pad.z);
      for (const p of home.corners) { const k = Math.max(1, depth(p)), h = ((p.x - c.x) * oz - (p.z - c.z) * ox) / k, v = (p.y - c.y) / k; l = Math.min(l, h); r = Math.max(r, h); lo = Math.min(lo, v); hi = Math.max(hi, v); }
      need = Math.max((r - l) / camera.aspect / (upright ? 0.8 : 0.32), (hi - lo) / (upright ? 0.32 : 0.54)) / 2; // the animal fills the part of the picture that the page leaves free
    };
    measure(); if (need > 0.7) { const back = far * (need / 0.7 - 1); c.x += ox * back; c.z += oz * back; measure(); } // a long animal in a narrow window: step back instead of a fisheye
    const tan = clamp(need, 0.2, 0.8);
    const to = (at, ndc) => Math.tan(Math.atan(at) - Math.atan(ndc)), h = to((l + r) / 2, upright ? 0 : 0.45 * tan * camera.aspect), v = to((lo + hi) / 2, (upright ? 0.6 : 0.02) * tan); c.fov = Math.atan(tan) * 114.6; c.tx = c.x - ox * far + oz * h * far; c.tz = c.z - oz * far - ox * h * far; c.ty = c.y + v * far;
    return c;
  }
  const polar = (x, z) => [Math.atan2(z - mid, x), Math.hypot(x, z - mid)];
  function blend(a, b, k) { // around the lake, never straight through the animals
    const out = {}; for (const [x, y, z] of [['x', 'y', 'z'], ['tx', 'ty', 'tz']]) { const [p, r] = polar(a[x], a[z]), [q, w] = polar(b[x], b[z]), f = turn(p, q, k), R = lerp(r, w, k); out[x] = Math.cos(f) * R; out[z] = mid + Math.sin(f) * R; out[y] = lerp(a[y], b[y], k); }
    out.y += Math.sin(k * Math.PI) * Math.min(9, Math.hypot(a.x - b.x, a.z - b.z) * 0.12); out.fov = lerp(a.fov, b.fov, k); return out;
  }
  function travel() { from = here; to = goal(); trip = from && !calm ? 0 : 1; if (trip) here = to; }

  return {
    root, get leg() { return leg; }, get focus() { return focus; },
    async load(seed, onP) { leg = await world.loadLeg('garden', seed, onP); mid = leg.overview.z; },
    // The other animals of the player come one by one while the garden is on the screen.
    async fill() { for (const id in MOUNTS) if (owned(save, id)) { if (!root.visible) return; await bring(id).catch((e) => console.warn(e)); } },
    enter() { world.activate(leg); root.visible = true; here = null; travel(); if (homes.has(focus)) sharpen(focus); },
    leave() { root.visible = false; for (const id of [...sharp.keys()]) blur(id); }, // the ride needs the memory
    // tour: the menu shows one animal after the other; the camera waits until the next one has loaded and then goes slowly.
    // mount: whom to look at. skin: a coat to try on; without it the one it wears. where: 'menu' | 'garden' | 'all' (the whole valley).
    async look({ mount = focus, skin, where = 'garden', tour = false }) {
      const me = ++asked; if (tour && root.visible) { await bring(mount); if (me !== asked) return; await sharpen(mount); if (me !== asked) return; }
      const other = mount !== focus; if (other) dress(focus); const moved = other || where !== view; if (other) last = focus; secs = tour ? TOUR : TRIP; focus = mount; view = where; worn = skin; dress(mount, skin); sort(); if (moved && root.visible) travel();
      await bring(mount); if (focus !== mount) return; if (skin) dress(mount, skin); if (view !== 'all') sharpen(mount); if (root.visible) { const g = goal(); if (trip < 1) to = g; else here = g; }
      if (other && (tour || where === 'garden')) { const h = homes.get(mount); if (h.d.actions.call) h.d.play('call'); if (!tour) sound(MOUNTS[mount].voice, h.d.object, 0.5); }
    },
    refresh() { sort(); if (here) { to = goal(); if (trip === 1) here = to; } },
    update(dt) {
      t += dt; if (trip < 1) { trip = Math.min(1, trip + dt / secs); if (trip === 1 && last) { last = null; sort(); } here = trip < 1 ? blend(from, to, ease(trip)) : to; }
      const c = here, sway = calm ? 0 : Math.sin(t * 0.23) * 0.045 * (view === 'all' ? 0.5 : 1), dx = c.x - c.tx, dz = c.z - c.tz, s = Math.sin(sway), k = Math.cos(sway);
      eye.set(c.tx + dx * k - dz * s, c.y + (calm ? 0 : Math.sin(t * 0.31) * 0.06), c.tz + dx * s + dz * k); aim.set(c.tx, c.ty, c.tz);
      camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(aim); if (Math.abs(camera.fov - c.fov) > 0.01) { camera.fov = c.fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
      for (const h of homes.values()) if (h.g.visible) { if (h.pad.kind === 'sea') h.d.object.position.y = h.pad.y + h.up + Math.sin(t * 0.8 + h.pad.x) * 0.12; h.d.update(dt, camera); }
    },
  };
}
