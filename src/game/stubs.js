// Light stand-ins for the other modules: only used by dev/game.html to test riding in isolation.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { BIOMES } from '../biomes.js';
import { makeLayout } from '../world/layout.js';
import { tex } from './obstacles.js';

export async function createWorld({ renderer, scene, camera, onProgress }) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.7; renderer.shadowMap.enabled = true;
  const sun = new THREE.DirectionalLight('#fff1d8', 4.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 220 }); sun.shadow.normalBias = 0.08; scene.add(sun, sun.target);
  const pm = new THREE.PMREMGenerator(renderer), skies = {}, veil = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;inset:0;pointer-events:none' }));
  onProgress?.(1);
  return {
    async loadLeg(id, seed, onP) {
      const L = makeLayout(id, seed), group = new THREE.Group(), sky = BIOMES[id].sky;
      if (!skies[sky]) { const t = await new HDRLoader().loadAsync(`/hdri/${sky}.hdr`); t.mapping = THREE.EquirectangularReflectionMapping; skies[sky] = { t, env: pm.fromEquirectangular(t).texture }; }
      const W = 90, N = 60, rows = Math.ceil((L.length + 200) / 2.5), pos = [], idx = [], uv = [];
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= N; j++) { const s = i * 2.5 - 40, k = (j / N) * 2 - 1, x = L.cx(s) + Math.sign(k) * Math.pow(Math.abs(k), 1.6) * W; pos.push(x, L.groundY(x, -s), -s); uv.push(x / 4, s / 4); if (i && j) { const a = i * (N + 1) + j; idx.push(a, a - 1, a - N - 1, a - 1, a - N - 2, a - N - 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const tn = { red_canyon: 'coast_sand_01', volcano: 'burned_ground_01' }[id] ?? 'forest_ground_04', m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex(tn, 'diff'), normalMap: tex(tn, 'nor'), side: THREE.DoubleSide, color: id === 'red_canyon' ? '#d98a5c' : '#ffffff' })); m.receiveShadow = true; group.add(m);
      if (L.waterY != null) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1200, L.length + 900), new THREE.MeshStandardMaterial({ color: '#1c4a42', roughness: 0.08, transparent: true, opacity: 0.86 })); w.rotation.x = -Math.PI / 2; w.position.set(0, L.waterY, -L.length / 2); group.add(w); }
      group.visible = false; scene.add(group); onP?.(1); return Object.assign(L, { biome: BIOMES[id], group });
    },
    activate(leg) { leg.group.visible = true; const k = skies[leg.biome.sky]; scene.background = k.t; scene.environment = k.env; scene.fog = new THREE.FogExp2('#c4d2d8', 0.0035); },
    disposeLeg(leg) { leg.group.removeFromParent(); leg.group.traverse((m) => m.geometry?.dispose()); },
    update() { sun.target.position.copy(camera.position); sun.position.copy(camera.position).add(new THREE.Vector3(38, 70, 30)); },
    render() { renderer.render(scene, camera); },
    setFx(f) { veil.style.background = f.fade > 0.01 ? f.fadeColor.getStyle() : '#c00'; veil.style.opacity = f.fade > 0.01 ? f.fade : f.hurt * 0.4; },
    resize(w, h, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
  };
}
export async function loadFlora(renderer, onProgress) {
  const wood = new THREE.MeshStandardMaterial({ map: tex('palm_bark', 'diff'), normalMap: tex('palm_bark', 'nor') }), stone = new THREE.MeshStandardMaterial({ map: tex('mossy_rock', 'diff'), normalMap: tex('mossy_rock', 'nor') }), leaf = new THREE.MeshStandardMaterial({ color: '#3f6a22', side: THREE.DoubleSide });
  const log = new THREE.CylinderGeometry(0.5, 0.55, 6, 20).rotateZ(Math.PI / 2), rock = new THREE.IcosahedronGeometry(1, 3), vine = new THREE.CylinderGeometry(0.05, 0.03, 4, 6), bush = new THREE.IcosahedronGeometry(0.6, 1); onProgress(1);
  const pick = (k) => /log|root/.test(k) ? [log, wood] : /stump/.test(k) ? [new THREE.CylinderGeometry(0.6, 0.8, 1.1, 18), wood] : /rock|boulder/.test(k) ? [rock, stone] : k === 'vine' ? [vine, leaf] : [bush, leaf];
  return { kinds: {}, update() {}, disposeGroup() {}, obstacleMesh: (k) => new THREE.Mesh(...pick(k)),
    scatter(group, k, a) { const im = new THREE.InstancedMesh(...pick(k), a.length / 5), o = new THREE.Object3D(); for (let i = 0; i < a.length; i += 5) { o.position.set(a[i], a[i + 1] + 0.3, a[i + 2]); o.rotation.y = a[i + 3]; o.scale.setScalar(a[i + 4]); o.updateMatrix(); im.setMatrixAt(i / 5, o.matrix); } group.add(im); return im; } };
}
export async function loadDinos(renderer, ids, onProgress = () => {}) {
  onProgress(1); const LEN = { pteranodon: 3, brachiosaurus: 22, triceratops: 8.5, tyrannosaurus: 12.5, velociraptor: 2, stegosaurus: 8, parasaurolophus: 9, ankylosaurus: 7, spinosaurus: 14, elasmosaurus: 10, mosasaurus: 13, ophthalmosaurus: 5, archelon: 4.5, parapuzosia: 2.4, nanuqsaurus: 8, pachyrhinosaurus: 6, edmontosaurus: 9, troodon: 2.5, mammoth: 6.5, smilodon: 2.4, deinosuchus: 10, dimetrodon: 3.3, cretoxyrhina: 7, meganeura: 0.7, therizinosaurus: 9, gallimimus: 6, carnotaurus: 8, pachycephalosaurus: 4.5 }, skin = new THREE.MeshStandardMaterial({ color: '#7c6f56', roughness: 0.8 });
  const build = (id) => { const L = LEN[id], g = new THREE.Group(), add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, skin); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }; const h = L * 0.28; add(new THREE.CapsuleGeometry(L * 0.09, L * 0.35, 6, 12).rotateX(Math.PI / 2), 0, h, 0); add(new THREE.CapsuleGeometry(L * 0.04, L * 0.25, 4, 8).rotateX(0.9), 0, h * 1.4, L * 0.32); if (id === 'pteranodon') add(new THREE.BoxGeometry(6, 0.05, 1), 0, h, 0); else for (const a of [-1, 1]) for (const b of [-1, 1]) add(new THREE.CylinderGeometry(L * 0.03, L * 0.03, h), a * L * 0.06, h / 2, b * L * 0.15); return g; };
  const object = new THREE.Group(), pov = new THREE.Object3D(), brown = new THREE.MeshStandardMaterial({ map: tex('brown_leather', 'diff'), roughness: 0.7 }), put = (geo, x, y, z) => { const m = new THREE.Mesh(geo, brown); m.position.set(x, y, z); object.add(m); return m; };
  put(new THREE.CapsuleGeometry(0.24, 0.7, 8, 16).rotateX(Math.PI / 2), 0, 1.35, 0.5); put(new THREE.CapsuleGeometry(0.1, 1, 6, 12).rotateX(1.1), 0, 1.6, 1.5); put(new THREE.ConeGeometry(0.12, 1.1, 12).rotateX(Math.PI / 2 - 0.2), 0, 1.75, 2.3); const wl = put(new THREE.BoxGeometry(2.6, 0.03, 0.8), 1.7, 1.45, 0.9), wr = put(new THREE.BoxGeometry(2.6, 0.03, 0.8), -1.7, 1.45, 0.9);
  pov.position.set(0, 2.15, -0.1); object.add(pov); let t = 0;
  return { spawn(id) { const object = build(id); return { object, play() {}, update() {}, release() { object.traverse((m) => m.geometry?.dispose()); }, meta: { walkSpeed: 1.4, runSpeed: 9 } }; }, mount: () => ({ object, pov, play() {}, update(dt, s) { t += dt; wl.rotation.z = -(wr.rotation.z = -Math.sin(t * 7) * s.flap * 0.5); } }) };
}
export function createUI(root) {
  const el = root.appendChild(Object.assign(document.createElement('pre'), { style: 'margin:0;padding:1rem;color:#fff;font:600 20px/1.5 system-ui;text-shadow:0 1px 4px #000' })), v = {}; let last = 0;
  const draw = () => { const n = performance.now(); if (n - last > 90) { last = n; el.textContent = Object.values(v).filter(Boolean).join('\n'); } };
  return { show(s, d) { v.a = s + ' ' + (d?.progress ?? d?.step ?? d?.score ?? ''); draw(); }, hud(h) { v.b = `${h.biomeName} ${h.s | 0}/${h.length} m  ${h.speed.toFixed(0)} m/s  ${h.score} đ  ${h.amber} hổ phách  x${h.combo} ♥${h.lives}`; draw(); }, species(id) { v.c = 'LOÀI: ' + id; setTimeout(() => { v.c = ''; }, 4000); }, prompt(k) { v.d = k ? '>>> ' + k : ''; last = 0; draw(); }, fork(l, r, k) { v.e = l ? `< ${l} | ${r} > ${k.toFixed(2)}` : ''; }, camera() {}, toast(t) { v.f = t; setTimeout(() => { v.f = ''; }, 1800); } };
}
export const createAudio = () => ({ unlock() {}, setBiome() {}, update() {}, play() {}, setVolume() {}, pause() {} });
