// Dinosaur AI. Animals stand and act on the leg's stages, packs gallop beside the path, pterosaurs fly along, a T. rex gives chase, sea reptiles surface.
// An "agent" is a role in the story of the leg; it borrows a body (skinned clone) only while it can be seen, so a few bodies play them all.
import * as THREE from 'three';
import { rng, lerp, clamp, damp, smooth } from './physics.js';
import { blockers, makeLane, seats } from './lane.js';
import { passFree, passMoments, passOrder, HUNTERS, PASS } from './plan.js';

// len: metres, size: drawn this much larger, voice: audio name, heavy: shakes the ground, w: half its width at the hips, ends: tail and nose along its axis, seen from its origin.
export const INFO = {
  pteranodon: { air: 1, len: 3, voice: 'screech', w: 0.4, ends: [-0.8, 1.8] }, brachiosaurus: { len: 22, voice: 'bellow', w: 1.7, ends: [-11, 7] }, triceratops: { len: 8.5, voice: 'bellow', heavy: 1, w: 1.2, ends: [-6.2, 4.3] },
  tyrannosaurus: { len: 12.5, voice: 'roar_big', heavy: 1.5, w: 0.95, ends: [-7.6, 5.1] }, velociraptor: { len: 2, voice: 'roar_small', w: 0.25, ends: [-1.3, 0.8] }, stegosaurus: { len: 8, voice: 'bellow', heavy: 1, w: 0.95, ends: [-6.2, 3.9] },
  parasaurolophus: { len: 9, voice: 'bellow', heavy: 0.7, w: 0.85, ends: [-5.4, 4.3] }, ankylosaurus: { len: 7, voice: 'bellow', heavy: 1, w: 1.5, ends: [-5.2, 3] }, spinosaurus: { len: 14, voice: 'roar_big', heavy: 1.3, w: 0.95, ends: [-8, 5.9] }, elasmosaurus: { len: 10, voice: 'screech', w: 2.2, ends: [-3.4, 7] },
  nanuqsaurus: { len: 8, voice: 'roar_big', heavy: 1.2, w: 0.85, ends: [-4.9, 3.2] }, pachyrhinosaurus: { len: 6, voice: 'bellow', heavy: 1, w: 1, ends: [-3.8, 2.3] }, edmontosaurus: { len: 9, voice: 'bellow', heavy: 0.8, w: 0.8, ends: [-4.9, 4.1] }, troodon: { len: 2.5, voice: 'roar_small', w: 0.24, ends: [-1.5, 1] },
  mosasaurus: { len: 13, voice: 'roar_big', heavy: 1.3, w: 1, ends: [-7.3, 5.8] }, ophthalmosaurus: { air: 1, len: 5, voice: 'screech', w: 0.6, ends: [-2.6, 2.4] }, archelon: { len: 4.5, voice: 'bellow', w: 1.4, ends: [-1.8, 2.2] }, parapuzosia: { len: 2.4, voice: 'screech', w: 0.7, ends: [-1, 1.4] },
  mammoth: { len: 6.5, voice: 'bellow', heavy: 1.2, w: 1, ends: [-2.8, 4.3] }, smilodon: { len: 2.4, voice: 'roar_small', w: 0.28, ends: [-1.1, 1.2] }, deinosuchus: { len: 10, voice: 'bellow', heavy: 0.8, w: 1.1, ends: [-6.2, 3.8] }, dimetrodon: { len: 3.3, size: 1.3, voice: 'roar_small', w: 0.5, ends: [-2, 1.3] },
  therizinosaurus: { len: 9, voice: 'bellow', heavy: 0.8, w: 0.96, ends: [-4.7, 2.7] }, gallimimus: { len: 6, voice: 'screech', w: 0.3, ends: [-3.2, 2.2] }, carnotaurus: { len: 8, voice: 'roar_big', heavy: 1, w: 0.5, ends: [-5.2, 2.9] }, pachycephalosaurus: { len: 4.5, voice: 'roar_small', w: 0.33, ends: [-2.9, 1.6] },
  cretoxyrhina: { len: 7, voice: 'splash', w: 0.8, ends: [-3.6, 3.5] }, meganeura: { len: 0.7, voice: 'flap', w: 0.3, ends: [-0.23, 0.23] },
};
const bird = (id) => !!INFO[id].air; // flies (or swims) on wide wings: distances are kept to its middle, not to nose and tail
export const LENGTH = Object.fromEntries(Object.entries(INFO).map(([k, v]) => [k, v.len]));
export const legSpecies = (b) => [...new Set([...Object.values(b.cast).flat().map((c) => c[0]), ...b.packs.map((c) => c[0]), ...(b.air ? [b.flyer ?? 'pteranodon'] : []), ...(b.chase ? [b.chase] : []), ...b.far.map((c) => c[0]), ...(b.swarm ?? []).map((c) => c[0]), ...Object.values(b.block ?? {}).flat(), ...(b.obstacles.includes('dino_crossing') ? ['triceratops'] : [])])];

const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), T = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3();

// Turns neck and head towards a world point, on top of the running clip. Works for any bone axis convention.
export function makeGaze(object) {
  const bones = []; let head = null;
  object.traverse((b) => { if (b.isBone && /^(neck|head)/i.test(b.name)) { bones.push({ b, base: new THREE.Quaternion(), out: new THREE.Quaternion() }); if (/^head/i.test(b.name)) head = b; } });
  let yaw = 0, pitch = 0;
  return (target, facing, amount, dt, up = 0.5, rate = 2.6, most = 1.25) => {
    if (!bones.length) return;
    let wy = 0, wp = 0;
    if (amount > 0) {
      (head ?? bones.at(-1).b).getWorldPosition(P); T.copy(target).sub(P); const flat = Math.hypot(T.x, T.z);
      let d = Math.atan2(T.x, T.z) - facing; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.9) { wy = clamp(d, -most, most) * amount; wp = clamp(Math.atan2(T.y, flat), -up, up) * amount; }
    }
    yaw += (wy - yaw) * damp(rate, dt); pitch += (wp - pitch) * damp(rate, dt);
    if (Math.abs(yaw) + Math.abs(pitch) < 0.004) return;
    AX.set(Math.cos(facing), 0, -Math.sin(facing)); // axis to the animal's left: positive turn lowers the head
    const n = bones.length;
    for (const k of bones) {
      if (!k.b.quaternion.equals(k.out)) k.base.copy(k.b.quaternion); else k.b.quaternion.copy(k.base); // mixer may be throttled
      k.b.parent.getWorldQuaternion(Q); Q2.setFromAxisAngle(UP, yaw / n).multiply(q3.setFromAxisAngle(AX, -pitch / n));
      // local' = parent^-1 * turn * parent * local
      k.b.quaternion.premultiply(Q).premultiply(Q2).premultiply(Q.invert()); k.out.copy(k.b.quaternion); k.b.updateMatrixWorld(true);
    }
  };
}
const q3 = new THREE.Quaternion(), turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

// Places of the escort in the rider's view: right of and above the line of sight (tangents), metres ahead. A wingspan of clear sky between any two.
const SLOT = [[-0.72, 0.13, 6.9], [0.75, 0.21, 7.7], [-0.05, 0.44, 11.4]], STACK = { steer: 2.6, through: 1.6, up: 2.2 };
// Opens the jaws by k (0..1) on top of the running clip, as wide as the call of the species does.
export function makeBite(d) {
  const bone = d.bones?.jaw, tr = d.actions?.call?.getClip().tracks.find((q) => q.name === 'jaw.quaternion'); if (!bone || !tr) return () => {};
  const shut = new THREE.Quaternion().fromArray(tr.values), open = shut.clone(), base = new THREE.Quaternion(), out = new THREE.Quaternion(9, 0, 0, 0);
  for (let i = 0; i < tr.times.length; i++) if (shut.angleTo(Q.fromArray(tr.values, i * 4)) > shut.angleTo(open)) open.copy(Q);
  return (k) => { if (!bone.quaternion.equals(out)) base.copy(bone.quaternion); out.copy(bone.quaternion.copy(base).slerp(open, k)); }; // the mixer writes a bone only when its clip moves it
}
// Who comes close to the rider's face, and how. one, herd: ways of a single animal and of a group (see lines), few: how many a single way takes, n: most in a group, D: metres ahead of the rider's eye where its middle crosses the lane, b: metres beside him while it overtakes.
const DASH = {
  tyrannosaurus: { one: ['over', 'lunge'], D: 7.2, b: 4.1, scale: 1.15 }, triceratops: { one: ['over'], herd: ['stream', 'cross'], n: 6, D: 10.2, b: 4.8, scale: 1.1 }, parasaurolophus: { one: ['over'], herd: ['cross', 'stream'], n: 5, D: 10.5, b: 3.8, scale: 1.12 },
  velociraptor: { one: ['over'], few: 3, herd: ['cross', 'stream'], n: 7, D: 7.8, b: 2.2, scale: 1.7 }, stegosaurus: { one: ['brush'] }, ankylosaurus: { one: ['brush'] },
  pteranodon: { fly: true, one: ['over', 'sweep', 'under'], herd: ['flock', 'meet'], n: 10, D: 4.8, scale: 1.3 }, elasmosaurus: { fly: true, one: ['breach'], b: 5.2, scale: 1.4 }, spinosaurus: { fly: true, one: ['breach'], b: 5.1, scale: 1.15 },
  ophthalmosaurus: { fly: true, one: ['over', 'sweep', 'under'], herd: ['flock', 'meet'], n: 10, D: 5.6, scale: 1 }, mosasaurus: { fly: true, one: ['prowl'], D: 15, scale: 1 },
  nanuqsaurus: { one: ['over', 'lunge'], D: 6.6, b: 3.4, scale: 1.25 }, pachyrhinosaurus: { one: ['over'], herd: ['stream', 'cross'], n: 5, D: 9, b: 4.2, scale: 1.15 }, edmontosaurus: { one: ['over'], herd: ['cross', 'stream'], n: 5, D: 10.5, b: 4, scale: 1.1 }, troodon: { one: ['over'], few: 3, herd: ['cross', 'stream'], n: 7, D: 7.8, b: 2.2, scale: 1.55 },
  mammoth: { one: ['over'], herd: ['stream'], n: 4, D: 9, b: 4.6, scale: 1.1 }, smilodon: { one: ['over'], few: 2, herd: ['cross', 'stream'], n: 6, D: 7.8, b: 2.2, scale: 1.5 }, dimetrodon: { one: ['brush'] },
  therizinosaurus: { one: ['brush'] }, gallimimus: { one: ['over'], few: 2, herd: ['stream', 'cross'], n: 7, D: 8.6, b: 2.8, scale: 1.2 }, carnotaurus: { one: ['over', 'lunge'], D: 6.6, b: 3.4, scale: 1.2 }, pachycephalosaurus: { one: ['over'], few: 2, herd: ['cross', 'stream'], n: 5, D: 8, b: 2.6, scale: 1.25 },
  deinosuchus: { fly: true, one: ['breach'], b: 5.1, scale: 1.15 }, cretoxyrhina: { fly: true, one: ['prowl', 'breach'], D: 10, b: 5, scale: 1.1 },
};
const RING = [[-4.7, 3.5], [4.7, 3.5], [8.8, 1], [-8.8, 1], [0, 5.6], [-4.5, -4.3], [4.5, -4.3], [-2.4, 4.4], [2.4, 4.4], [0, 3.8]]; // places of a flock around the rider, clear of his wings
// Point at time t on a smooth line through keys [t, a, b, c]; it goes on straight at both ends.
function along(keys, t, out) {
  const n = keys.length, q = clamp(t, keys[0][0], keys[n - 1][0]); let i = 0; while (i < n - 2 && q > keys[i + 1][0]) i++;
  const A = keys[Math.max(0, i - 1)], B = keys[i], C = keys[i + 1], D = keys[Math.min(n - 1, i + 2)], h = C[0] - B[0], k = (q - B[0]) / h;
  for (let j = 1; j < 4; j++) { const m0 = (C[j] - A[j]) / (C[0] - A[0]), m1 = (D[j] - B[j]) / (D[0] - B[0]), d = (C[j] - B[j]) / h; out[j - 1] = B[j] + k * h * (m0 + k * (3 * d - 2 * m0 - m1 + k * (m0 + m1 - 2 * d))) + (t - q) * (t < q ? m0 : m1); }
  return out;
}
// Herds that the flying rider startles: [species, number, top speed]. They gallop ahead of him and are overtaken slowly, so that he sees them for longer than anything that stands.
const BOLT = { meteor_day: [['triceratops', 5, 19], ['parasaurolophus', 5, 20]],  jungle_river: [['parasaurolophus', 4, 20], ['parasaurolophus', 3, 20]], cloud_valley: [['triceratops', 6, 19]] };

export async function createHerd(biomeId, biome, plan, env, seed, { dinos, root, fx, flora, placed, slice = async () => {} }) {
  const r = rng(seed ^ 0x51f15e), R = (a, b) => lerp(a, b, r()), agents = [], bodies = [], beats = plan.beats, L = env.length, stages = env.stages ?? [];
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), FLYER = biome.flyer ?? 'pteranodon', drop = env.sections[0].mode === 'run' ? env.sections[0].to : 0;
  let t = 0, lastHit = true;
  const make = (id, role, extra) => { const a = { id, role, info: INFO[id], b: null, x: 0, y: 0, z: 0, yaw: 0, s: 0, u: 0, v: 0, clip: '', state: 'wait', timer: 0, ph: r() * 6.28, look: 0, on: false, pitch: 0, bank: 0, stepT: 0, scale: INFO[id].size ?? 1, saidAt: -9, aside: 0, asks: 0, room: 0, ...extra }; agents.push(a); return a; };

  // ---- cast: who stands where ----
  // Under water nobody stands: they swim in wide turns, one behind and above the other, at the height of the rider's eyes.
  const cruise = (id, x, z, rad, k, n, st) => { const len = INFO[id].len, w = (r() < 0.5 ? -1 : 1) * R(0.9, 1.15), one = agents.find((a) => a.st === st && st && a.k === k - 1); make(id, 'cruise', { st, k, n, x, z, s: -z, u: x - env.cx(-z), cx: x, cz: z, rad: Math.max(rad, len * 0.55), way: one?.way ?? w, ph: one ? one.ph - one.way * Math.max(6.28 / n, 0) : r() * 6.28, dy: (st ? R(4, 7) : R(6, 15)) + k * (len * 0.22 + 0.8), scale: R(0.92, 1.1) * (len < 6 ? 1.45 : k ? 0.8 : 1), side: st?.side ?? 1 }); };
  // The free water nearest to where a cruiser lives, between the rows; 0: none.
  const clearing = (a) => { const need = a.info.len * 0.5 + 5; for (const d of [0, -8, 8, -16, 16, -24, 24]) if (!plan.rows.some((q) => q.s - need < a.s + d && q.o.s1 + need > a.s + d)) return a.s + d; return 0; };
  const turn = {}, FROM = 230, met = new Set();
  const chase = beats.filter((b) => b.type === 'rex_chase');
  for (const st of stages) {
    const rex = chase.find((b) => b.stage === st);
    if (rex) { const c = env.corridor(st.s); make(biome.chase ?? 'tyrannosaurus', 'rex', { st, s: st.s, u: st.side * (c.half + 5.5), side: st.side, yaw: -st.side * Math.PI / 2, reach: st.r }); continue; }
    if (beats.some((b) => b.type === 'brachio_gate' && b.stage === st)) { const s = st.s - 11, u = st.side * (env.corridor(s).half + 7); make('brachiosaurus', 'stand', { st, act: 'sweep', k: 1, n: 2, s, u, x: env.cx(s) + u, z: -s, scale: 0.5, side: st.side, yaw: -st.side * 1.2, wait: 30 }); met.add('brachiosaurus'); continue; } // a calf beside the giant in the river
    if (chase.some((b) => b.stage?.side === st.side && st.s > b.stage.s && st.s < b.stage.s + 150)) continue; // the hunter runs through here
    const key = st.water ? 'W' : st.table && biome.cast['T' + st.size] ? 'T' + st.size : st.size, list = biome.cast[key]; if (!list?.length) continue;
    // Every species gets its first entrance as early as possible, then the list goes round.
    let i = turn[key] = (turn[key] ?? -1) + 1; const fresh = list.findIndex((c) => !met.has(c[0])); if (fresh >= 0) i = fresh; else if (st.table && st.size === 'L') { const tall = list.findIndex((c) => INFO[c[0]].len > 15); if (tall >= 0) i = tall; } // across the gap only a giant fills the view
    const [id, n, act] = list[i % list.length], len = INFO[id].len; met.add(id);
    if (act === 'cruise') { for (let k = 0; k < n; k++) cruise(id, st.x, st.z, Math.max(3, st.r - len * 0.3), k, n, st); continue; }
    seats(st, n, len).forEach((q, k) => {
      const s = st.s + q.ds, close = st.side * env.corridor(s).half * (0.55 + k * 0.5), deep = st.water && env.groundY(env.cx(s) + close, -s) < env.waterY - 1.8, u = deep ? close : st.side * (Math.abs(st.u) + q.du), face = -st.side * Math.PI / 2, scale = bird(id) ? R(1.05, 1.2) : k && n > 1 && id === 'brachiosaurus' ? 0.62 : st.water ? 1.3 : R(0.94, 1.08);
      make(id, st.water ? 'swim' : 'stand', { st, act, k, n, s, u, x: env.cx(s) + u, z: -s, scale, side: st.side, yaw: face + R(-0.45, 0.45) - st.side * (k % 2 ? 0.5 : -0.25), wait: R(26, 46), timer: R(1, 6) });
    });
    if (act === 'spar') { const group = agents.slice(-n), two = group.slice(0, 2), h = INFO[id].len * 0.5, w = R(-0.5, 0.5); group.forEach((a) => { a.act = 'watch'; }); two.forEach((a, k) => { const m = k ? 1 : -1; a.act = 'spar'; a.rival = two[1 - k]; a.yaw = m * -Math.PI / 2 + w; a.x = st.x + m * Math.cos(w) * h * 0.98; a.z = st.z - m * Math.sin(w) * h * 0.98; a.x0 = a.x; a.z0 = a.z; a.s = -a.z; a.scale = 1; }); }
  }
  // Out on open water, where plan.js keeps the way free, a sea reptile comes up close to the line of flight.
  if (biome.cast.W) for (const b of beats) if (b.type === 'surface') { const s = b.s + 8, side = r() < 0.5 ? -1 : 1, u = side * env.corridor(s).half * 0.62; if (env.waterY - env.groundY(env.cx(s) + u, -s) > 2 && !agents.some((a) => a.role === 'swim' && Math.abs(a.s - s) < 60)) make(biome.cast.W[0][0], 'swim', { act: 'rise', k: 0, n: 1, s, u, x: env.cx(s) + u, z: -s, scale: 1.3, side, yaw: side * R(0.7, 1.1) }); }
  // Valley of clouds: whole herds walk over the high meadow, one after the other. [species, number, where along the meadow (0..1), crossing or alongside]
  const M = []; if (env.meadow) for (let s = 0; s < L; s += 5) if (env.meadow(env.cx(s), -s) > 0.9) M.push(s);
  if (M.length > 20) {
    const solid = blockers(placed, flora?.kinds, env.solids, [], null), free = (x, z, r) => solid(x, z, r) + stages.reduce((m, q) => Math.max(m, q.r + r - Math.hypot(q.x - x, q.z - z)), 0) * 0.5 + plan.obstacles.reduce((m, o) => o.items.reduce((n, it) => Math.max(n, it.u == null ? 0 : (it.r ?? it.w ?? 2) + r - Math.hypot(env.cx(o.s) + it.u - x, -o.s - z)), m), 0);
    for (const [id, n, at, across] of [['brachiosaurus', 2, 0.2, 0], ['brachiosaurus', 3, 0.72, 0], ['stegosaurus', 3, 0.92, 1]]) {
      const len = INFO[id].len, dirs = [-1, 1]; let best = null, bs = 1e9;
      for (let k = -8; k <= 8; k++) for (const dir of dirs) { // the clearest way for the group
        const s = lerp(M[0], M.at(-1), at) + k * 5, u0 = across ? -dir * 10 : dir * 21, yaw = across ? dir * 1.95 : Math.PI; let v = Math.abs(k) * 0.3; // yaw: across the way and a little along it
        for (let q = across ? -36 : -8; q <= (across ? 24 : 48); q += 4) v += free(env.cx(s) + u0 + Math.sin(yaw) * q, -s + Math.cos(yaw) * q, len * 0.45 + 3); if (v < bs) { bs = v; best = { s, u0, yaw }; }
      }
      for (let k = 0; k < n; k++) { const back = -k * len * (across ? 0.62 : 0.85), out = across ? ((k % 3) - 1) * len * 0.62 : -Math.sign(best.u0) * (k % 2) * len * 0.3, x = env.cx(best.s) + best.u0 + Math.sin(best.yaw) * back + Math.cos(best.yaw) * out, z = -best.s + Math.cos(best.yaw) * back - Math.sin(best.yaw) * out; make(id, 'far', { act: 'trek', k, s: -z, u: x - env.cx(-z), x, z, yaw: best.yaw + R(-0.06, 0.06), scale: k === n - 1 ? 0.55 : R(0.92, 1.1), rate: R(1.5, 1.7) }); }
    }
  } else for (const [id, n] of biome.far) for (let i = 0; i < n; i++) {
    if (biome.swim) { const s = lerp(140, L - 60, (i + r()) / n); cruise(id, env.cx(s) + (r() < 0.5 ? -1 : 1) * R(36, 50), -s, R(9, 14), 0, 1, null); continue; }
    let best = null, bs = 1e9;
    for (let k = 0; k < 14; k++) { const s = lerp(60, L + 60, (i + r()) / n), x = env.cx(s) + (r() < 0.5 ? -1 : 1) * R(48, 130), y = env.groundY(x, -s), v = Math.abs(env.groundY(x + 4, -s) - y) + Math.abs(env.groundY(x, -s - 4) - y) + (env.waterY == null ? 0 : Math.max(0, env.waterY - 1.4 - y) * 4) + Math.abs(y - env.groundY(env.cx(s), -s)) * 0.05; if (v < bs) { bs = v; best = { s, x, z: -s }; } }
    make(id, 'far', { ...best, u: best.x - env.cx(best.s), yaw: R(-3, 3), scale: R(0.9, 1.1), timer: R(2, 9), ...(biome.panic && { act: 'trek', yaw: Math.PI + R(-0.5, 0.5), rate: 1.9 }) });
  }
  // Startled herds start right behind an obstacle, where the way to the next one is long: there is time to look at them and to read a name.
  if (BOLT[biomeId]) {
    const hit = blockers(placed, flora?.kinds, env.solids, plan.rows, env), still = agents.filter((a) => a.role === 'stand'), lanes = {}, spots = [], shallow = { ...env, waterY: env.waterY + 0.4 }; // lanes in water up to the knee
    const full = (x, z, w) => still.reduce((m, a) => Math.max(m, a.info.len * a.scale * 0.4 + (a.act === 'walk' || a.act === 'aside' ? 3 : 0) + w - Math.hypot(a.x - x, a.z - z)), hit(x, z, w)) + Math.max(0, Math.abs(x - env.cx(-z)) - env.corridor(-z).half - 4) * 0.06; // far from the river they are small
    if (!M.length) for (const side of [-1, 1]) { await slice(); lanes[side] = makeLane(shallow, full, side, 0, L); }
    plan.rows.forEach((q, i) => { const from = q.o.s1, to = plan.rows[i + 1]?.s ?? L - 260; if (to - from < 95 || q.kind === 'brachio_gate' || (M.length && (from < M[0] || from + 150 > M.at(-1)))) return;
      for (const side of M.length ? [1] : [-1, 1]) { let bad = -Math.min(to - from, 160) * 0.02; for (let s = from + 6; s < from + 115; s += 6) if (lanes[side]) { const x = env.cx(s) + lanes[side](s); bad += Math.max(0, full(x, -s, 1)) * 2 + Math.max(0, env.waterY - 0.4 - env.groundY(x, -s)) * 2 + (stages.some((c) => c.side === side && c.s > s - 6 && c.s - s < 95) ? 0 : 0.5); } spots.push({ from, side, bad, next: plan.rows[i + 1], prev: q }); } });
    spots.sort((a, b) => a.bad - b.bad); const used = [];
    for (const [id, n, pace] of BOLT[biomeId]) {
      const o = spots.find((c) => used.every((d) => Math.abs(d.from - c.from) > 200)); if (!o) break; used.push(o); const len = INFO[id].len;
      const stop = (lanes[1] ? o.next?.s ?? L - 260 : Math.min(M.at(-1), plan.rows[plan.rows.indexOf(o.next) + 1]?.s ?? L)) - 12;
      if (lanes[1]) for (let i = agents.length - 1; i >= 0; i--) { const a = agents[i], w = a.info.len * 0.5 + 3; if (a.role !== 'stand' || a.act === 'bolt' || w > 10) continue; for (let s = o.from; s < stop; s += 3) if (Math.hypot(env.cx(s) + lanes[o.side](s) - a.x, a.z + s) < w) { agents.splice(i, 1); break; } } // the bank is theirs: nobody else stands in the way
      for (let k = 0; k < n; k++) { // on the bank one behind the other, on the meadow left and right of the line of flight and through the gap of the next obstacle
        const side = k % 2 ? 1 : -1, s = o.from + 8 + (lanes[1] ? k * len * 1.05 : (k >> 1) * len * 1.05 + (k % 2) * 3), g = o.next?.gap, room = g && o.next.kind !== 'flock' ? Math.min(6.5, g.w * 2 - 1.8) : 6.5;
        const line = lanes[1] ? (s) => lanes[o.side](s) + o.side * (k % 2) * 2.2 : (s) => { const w = smooth(o.from, o.next?.s ?? o.from + 120, s); return lerp(o.prev.gap.u, g?.u ?? 0, w) * 0.8 + side * lerp(6.5, room, w); };
        make(id, 'stand', { act: 'bolt', k, n, s, u: line(s), x: env.cx(s) + line(s), z: -s, side: lanes[1] ? o.side : side, scale: k === n - 1 ? 0.75 : R(1.08, 1.2), yaw: Math.PI + R(-0.4, 0.4), line, go: o.from - 32, end: lanes[1] ? stop - (n - 1 - k) * len * 1.3 : stop, pace, hold: lanes[1] ? 18 + k * len * 1.05 : 18 + (k >> 1) * len * 1.05 + (k % 2) * 3 });
      }
    }
  }
  // Swarms of insects hang in the air beside the way. [species, number, metres to the next swarm]
  for (const [id, n, gap] of biome.swarm ?? []) for (let s = 130, side = r() < 0.5 ? -1 : 1; s < L - 160; s += gap * R(0.85, 1.15), side = -side) for (let k = 0; k < n; k++) make(id, 'swarm', { k, s, u: side * env.corridor(s).half * 0.42, side, scale: R(2.4, 3) });
  const packs = biome.packs.map(([id, n], p) => Array.from({ length: n }, (_, k) => make(id, 'runner', { pack: p, k, n, scale: INFO[id].len < 3 ? 1.45 : R(0.94, 1.06) })));
  const air = Array.from({ length: Math.min(SLOT.length, biome.air) }, (_, k) => make(FLYER, 'escort', { k, scale: biome.swim ? R(0.8, 0.95) : R(1.12, 1.26), timer: 0.4 + k * 1.1 }));
  const high = biome.air ? biome.air + 1 : 0; for (let i = 0; i < high; i++) make(FLYER, 'soar', { s: lerp(120, L, (i + 0.5) / high), u: R(-1, 1) * 40, dy: biome.swim ? R(-6, 12) : R(8, 24), rad: R(14, 30), w: R(0.16, 0.3) * (r() < 0.5 ? -1 : 1) });

  // ---- bodies: as many per species as can be on screen together ----
  const span = (a) => (a.role === 'cruise' ? [a.s - 150, a.s + 28] : a.role === 'far' || a.role === 'soar' ? [a.s - 400, a.s + 20] : a.role === 'swarm' ? [a.s - 90, a.s + 190] : a.role === 'runner' || a.role === 'escort' ? [-1e9, 1e9] : a.role === 'rex' ? [a.s - FROM, a.s + 260] : [a.s - FROM, a.s + 26]);
  for (const id of new Set(agents.map((a) => a.id))) {
    const all = agents.filter((a) => a.id === id && a.role !== 'runner').map(span); let n = 0;
    for (const [s] of all) n = Math.max(n, all.filter(([p, q]) => p <= s && q > s).length);
    n += Math.max(0, ...packs.filter((p) => p[0]?.id === id).map((p) => p.length));
    n += bird(id) ? 6 : DASH[id]?.scale ? 1 : 0; // for those that dash past; herds on land borrow the bodies of a resting pack
    for (let i = 0; i < n; i++) { const d = dinos.spawn(id); d.object.visible = false; d.object.rotation.order = 'YXZ'; root.add(d.object); bodies.push({ id, d, object: d.object, gaze: makeGaze(d.object), bite: makeBite(d), user: null }); await slice(); }
  }
  const take = (a) => { if (a.b) return true; const b = bodies.find((q) => !q.user && q.id === a.id); if (!b) return false; b.user = a; b.leaves = false; a.b = b; a.clip = ''; b.object.scale.setScalar(a.scale); const cast = a.role !== 'soar' && !(a.role === 'dash' && DASH[a.id].fly) && (a.role !== 'far' || a.act === 'trek') && a.role !== 'escort' && a.role !== 'swarm'; b.object.traverse((m) => { if (m.isSkinnedMesh) m.castShadow = cast; }); return true; }; // flyers and distant animals throw no visible shadow
  const free = (a) => { a.on = a.doomed = false; if (a.dead) { a.dead = 0; a.bank = a.pitch = 0; a.state = a.role === 'escort' ? 'wait' : 'gone'; a.timer = 2; } if (a.b) { a.b.object.visible = false; a.b.user = null; a.b = null; } };
  const play = (a, clip, rate = 1, fade = 0.35) => { const k = clip + (rate * 5 | 0); if (a.clip !== k) { a.b.d.play(clip, { fade: a.clip ? fade : 0, rate }); a.clip = k; } };
  const meta = (a) => a.b?.d.meta ?? {};

  // ---- lanes beside the running stretch ----
  let lanes = null;
  if (drop) { const hit = blockers(placed, flora?.kinds, env.solids, plan.rows, env); await slice(); const l = makeLane(env, hit, -1, 0, drop); await slice(); lanes = { [-1]: l, 1: makeLane(env, hit, 1, 0, drop) }; await slice(); }
  if (biome.panic) { // whoever stands somewhere takes to his heels, slower than the rider, who overtakes them all
    const hit = blockers(placed, flora?.kinds, env.solids, plan.rows, env), low = {}; for (const side of [-1, 1]) { low[side] = makeLane(env, hit, side, drop + 40, L - 130); await slice(); }
    for (const a of agents) if (a.act === 'flee') { const run = a.s < drop, lane = (run ? lanes : low)[a.side], out = a.side * ((a.k % 2) * a.info.w * 3.2); a.line = (s) => lane(s) + out; a.end = run ? drop - 16 - a.k * 4 : L - 150; a.pace = run ? 12.5 : 19.5; a.hold = 22 + a.k * 5; }
  }

  // Stretches beside the path taken up by animals that stand there: nobody gallops through them, and nobody plays near a tyrannosaur.
  const busy = { [-1]: [], 1: [] };
  for (const a of agents) { const r = a.info.len * a.scale * 0.5; if (HUNTERS.has(a.id) && a.act !== 'flee') { busy[a.side].push([a.s - 45, a.s + 45, a.st]); if (a.role === 'rex') busy[-a.side].push([a.s - 45, a.s + 45, a.st]); } else if (a.role === 'stand' && a.act !== 'flee' && Math.abs(a.u) - r < env.corridor(a.s).half + 9) busy[a.side].push([a.s - r - 2, a.s + r + 2, a.st]); }
  const clear = (side, s, own) => { let d = 1e9; for (const [p, q, st] of busy[side]) if (q > s && st !== own) d = Math.min(d, Math.max(0, p - s)); return d; }; // metres of free way from s on
  const nearRow = (s) => { for (const q of plan.rows) if (q.s - s < 34 && q.o.s1 - s > -5) return q; return null; };
  const quiet = (p, sec) => !plan.rows.some((q) => q.o.s1 > p.s - 3 && q.s < p.s + p.speed * sec);
  const say = (a, gain = 1) => { a.saidAt = t; if (!cue && !pass) fx.sound(a.info.voice, a.b.object, gain); };
  function heavySteps(a, dt, near, share = 1) { // share: of the noise and the shaking, when many come at once
    if (!a.info.heavy || a.v < 4) return;
    a.stepT -= dt * a.v / (a.info.len * 0.3); if (a.stepT > 0) return; a.stepT += 1;
    const wet = env.waterY != null && a.y < env.waterY - 0.1, back = a.info.len * 0.2;
    if (wet) for (let i = 0; i < 6; i++) fx.drop(a.x + R(-1, 1), env.waterY + 0.1, a.z + R(-1.5, 1.5), R(-2.5, 2.5), R(2, 6), R(-2, 2), R(0.05, 0.16));
    else fx.dustAt(a.x - Math.sin(a.yaw) * back + R(-0.6, 0.6), a.y, a.z - Math.cos(a.yaw) * back, 4, 1.15 * a.info.heavy, 2.2);
    if (near < 26) { fx.shake(0.07 * a.info.heavy * share * (1 - near / 26)); fx.sound('footstep', a.b.object, 0.8 * Math.sqrt(share) * (1 - near / 30)); }
  }
  // Keep pace with the player in leg space.
  function runAlong(a, p, dt, ds, u, k = 1.4, pace = p.speed + clamp((p.s + ds - a.s) * k, -11, 11)) {
    // Bodies never touch: step aside, and whoever is behind holds back.
    let sep = 0, brake = 0; for (const b of agents) if (b !== a && b.on && b.role !== 'escort' && b.role !== 'soar' && b.role !== 'swim' && b.role !== 'swarm') { const du = a.u - b.u, dd = Math.abs(a.s - b.s), need = (a.info.len * a.scale + b.info.len * b.scale) * 0.42; if (dd < need && Math.abs(du) < need * 0.5) { sep += (du >= 0 ? 1 : -1) * (1 - dd / need); if (b.s > a.s && !b.dead) brake = Math.max(brake, 1 - dd / need); }
      const w = need * 0.27 - Math.abs(du); if (w > 0 && dd < need) a.u += (du > 0 || (du === 0 && a.k > b.k) ? 1 : -1) * w * damp(5, dt); }
    const want = pace - brake * 9; a.v += (want - a.v) * damp(2.6, dt); a.s += a.v * dt;
    const du = clamp((u - a.u) * 1.6 + sep * 2.5, -5.5, 5.5); a.vu = (a.vu ?? 0) + (du - (a.vu ?? 0)) * damp(4, dt); a.u += a.vu * dt;
    const edge = env.corridor(clamp(a.s, 0, L)).half + (a.info.len < 3 ? -1 : 0.9); if (a.role === 'runner' && a.side * a.u < edge) a.u = a.side * edge;
    const slope = env.cx(a.s + 2) - env.cx(a.s); a.yaw = turnTo(a.yaw, Math.PI - Math.atan(slope / 2) - Math.atan2(a.vu, Math.max(6, a.v)) * 0.8, damp(5, dt));
    a.x = env.cx(a.s) + a.u; a.z = -a.s; a.y = env.groundY(a.x, a.z);
  }

  // ---- packs: one after the other gallops up from behind, stays beside the player, drops back ----
  let turnP = 0, packWait = 0, active = [], lonely = 0;
  function startPack(p, st) {
    const i = packs.findIndex((q, k) => k >= turnP % packs.length); const all = packs[i]; turnP++; if (!all || all.some((a) => a.on)) return;
    let l = clear(-1, p.s - 12), q = clear(1, p.s - 12); for (const a of agents) if ((a.role === 'runner' || (a.state === 'bolt' && a.s > p.s - 15 && a.s < p.s + 50)) && a.on && !a.dead) { if (a.side < 0) l = 0; else q = 0; } // never two packs on one side
    const side = Math.abs(l - q) < 20 ? (r() < 0.5 ? -1 : 1) : l > q ? -1 : 1, small = all[0].info.len < 3, both = st && Math.min(l, q) > 65; if (Math.max(l, q) < 65) { turnP--; return; }
    active = all; const stay = small ? R(5, 6.5) : R(11, 14); // small ones do not fill the view for long
    all.forEach((a, k) => {
      if (!take(a)) return;
      a.side = both && k % 2 ? -side : side; const rank = both || small ? k >> 1 : k, len = a.info.len;
      a.ds = small ? 4.2 + rank * 2.5 + R(-0.3, 0.3) + (k % 2) * 0.9 : 8.5 + (rank % 3) * Math.max(5.5, len * 0.75) + R(-0.6, 0.6); a.du = small ? -2 + (k % 2) * 1.9 : (rank % 2) * 1.6 + (rank / 3 | 0) * 3.4; a.on = true; a.state = 'run'; a.timer = stay + R(0, 1.5);
      a.s = p.s < 12 ? p.s + a.ds + 2 : Math.max(2, p.s - 6 - rank * Math.max(4, len * 0.8) - (k % 2) * 2); a.u = lanes[a.side](a.s) + a.side * a.du; a.v = p.speed + 10; a.vu = 0; a.yaw = Math.PI; a.pitch = 0;
    });
  }
  const soon = (p) => pass || (cue && (cue.until || p.s > cue.s - p.speed * 0.5)); // nobody new comes from behind just now
  function packTick(p, dt) {
    if (!packs.length || !lanes || soon(p)) return;
    const live = active.some((a) => a.on && !a.dead && a.timer > 0 && a.info.len > 3), beat = beats.find((b) => b.type === 'stampede' && Math.abs(p.s - b.s) < 40);
    if (live || p.mode === 'fly' || p.s > drop - 130) return; // raptors do not fill the view: something bigger may join them
    if (agents.some((a) => a.role === 'rex' && (a.state === 'chase' || a.state === 'roar'))) { packWait = 0.8; return; }
    if (chase.some((b) => b.s - p.s > -10 && b.s - p.s < 70)) return;
    if ((packWait -= dt) < 0) { packWait = 0.25; startPack(p, !!beat || plan.panic); }
  }

  // ---- close passes: now and then animals burst from outside the picture and rush by right before the rider's face ----
  // Their lines are drawn in the rider's own frame: [seconds, metres ahead, metres to the side, metres above the eye]. So they keep their distance whatever he does meanwhile.
  const rp = rng(seed ^ 0x71d3), moments = passMoments(plan, env, seed), past = [], dashers = {};
  for (const id in DASH) if (DASH[id].scale && bodies.some((b) => b.id === id)) dashers[id] = Array.from({ length: DASH[id].n ?? 1 }, (_, k) => make(id, 'dash', { k, odd: rp(), home: { s: 0, u: 0, x: 0, z: 0, yaw: 0 }, trail: new Float32Array(5 * 64), give: new Float32Array(5) }));
  const floats = (a) => DASH[a.id].fly && a.state !== 'breach'; // its line runs through the air, or the water
  const STEP = 0.075, W = [0, 0, 0], O = { s: 0, u: 0, x: 0, y: 0, z: 0 }, lowland = (s) => !!env.meadow && env.meadow(env.cx(s), -s) > 0.9; let cue = null, pass = null, passed = -99, moment = 0, owed = 0, owes = false, tryIn = 0, askIn = 0, asked = 0, lastSide = 0;
  // Where it is at time k of its line when the rider rides on for `more` seconds.
  function wayAt(a, k, p, more, o, flat) { // flat: without the height of the ground
    along(a.keys, k, W); const ride = Math.min(more, 0.5) * 0.6, fly = DASH[a.id].fly; W[0] += a.dz; o.s = p.s + p.speed * more + W[0];
    if (fly) { o.u = p.u + p.vu * ride + W[1]; o.y = a.state === 'breach' ? env.waterY + W[2] : p.y + 0.55 + p.vy * ride + W[2]; }
    else { o.s += Math.max(0, p.y - p.ground - 0.2) * 1.6 * smooth(1, 4, W[0]); o.u = lerp(p.u + p.vu * ride, a.u0, smooth(5, 12, Math.abs(W[1]))) + W[1]; } // a rider who jumps comes up to the height of its tail: it is further ahead then. Far to the side it keeps to the ground that was found free
    if (flat) return o; o.x = env.cx(o.s) + o.u; o.z = -o.s; if (!fly) o.y = env.groundY(o.x, o.z); return o;
  }
  // Is the whole body outside one edge of the picture? f: its direction in leg space.
  function unseen(a, o, fs, fu, camera) {
    const h = Math.tan(camera.fov * Math.PI / 360), w = h * camera.aspect, [back, front] = a.info.ends, air = floats(a), r = air ? 3.2 * a.scale : a.info.heavy ? 2.4 * a.scale : 0.8 * a.scale + 0.3; let out = 31;
    for (const j of [back, (back + front) / 2, front]) {
      T.set(env.cx(o.s + fs * j * a.scale) + o.u + fu * j * a.scale, o.y + (air ? 0 : r * 0.9), -o.s - fs * j * a.scale).applyMatrix4(camera.matrixWorldInverse);
      const x = r * Math.hypot(1, w), y = r * Math.hypot(1, h); if (T.x + T.z * w < x) out &= ~1; if (-T.x + T.z * w < x) out &= ~2; if (T.y + T.z * h < y) out &= ~4; if (-T.y + T.z * h < y) out &= ~8; if (T.z < r) out &= ~16;
    }
    return out > 0;
  }
  const solid = blockers(placed, flora?.kinds, env.solids, plan.rows, env), near = [], block = new Set(); let asking = false; // asking: only who of those that go along with the rider would have to make room
  // Distance of a point from the axis of a standing or running animal.
  function offAxis(b, bx, bz, x, z) { const c = Math.sin(b.yaw), d = Math.cos(b.yaw), k = bird(b.id) ? 0 : clamp((x - bx) * c + (z - bz) * d, b.info.ends[0] * b.scale, b.info.ends[1] * b.scale); return Math.hypot(bx + c * k - x, bz + d * k - z); }
  // The whole line is free of ground, trees, rocks, rows and other animals, and begins outside the picture. Leaves its trail for `apart`.
  function clean(a, p, camera) {
    const air = floats(a), wing = bird(a.id), wet = a.state === 'breach', [back, front] = a.info.ends, k0 = a.scale, r = a.info.w * k0 + 0.25, half = air ? 3.2 * k0 : front * k0, tall = a.id === 'tyrannosaurus'; let n = 0; a.wall = 0;
    for (let k = 0; k <= a.keys.at(-1)[0] + a.lag && n < 64; k += STEP, n++) {
      wayAt(a, k - a.lag, p, k, O); const { s, u, x, y, z } = O, c = env.corridor(clamp(s, 0, L)), own = p.u + p.vu * Math.min(k, 0.5) * 0.6, me = p.s + p.speed * k, hid = s + half < me; if (Math.abs(s - me - 1) < 6 && Math.abs(u - own) < 6) a.wall = Math.max(a.wall, Math.sign(u - own) * u);
      // Behind the rider nobody sees what it runs through.
      if (!hid && plan.rows.some((q) => q.o.s1 > me && s + half > q.s && s - half < q.o.s1) && (air || wet || Math.abs(u) < c.half + 2 + r)) return false;
      if (air) { if ((Math.abs(u) > c.half - 1.8 && (env.walls?.length || Math.abs(u) > c.half + 3 || solid(x, z, 2.5) > 0)) || y < c.minY + (lowland(s) ? 0.4 : 1.4) || (y > c.maxY + 8 && (y > c.maxY + 40 || solid(x, z, 2) > 0)) || y - env.groundY(x, z) < 2) return false; }
      else if (wet) { if (Math.abs(u) > c.half + 1 || env.groundY(x, z) > env.waterY - (a.info.heavy ? 1.2 : 3) || solid(x, z, r + 0.5) > 0) return false; }
      else if (Math.abs(y - env.groundY(env.cx(s), z)) > 1.6 || (env.waterY != null && y < env.waterY - 0.7) || (!hid && Math.abs(u) > c.half - 0.5 && solid(x, z, r) > 0)) return false;
      wayAt(a, k - a.lag + 0.06, p, k + 0.06, O); let fs = O.s - s, fu = O.u - u; if (!air) fs = Math.max(fs, 0.3); const l = Math.hypot(fs, fu); fs /= l; fu /= l; O.s = s; O.u = u; O.y = y;
      if (!k && !(wet ? y < env.waterY - 5 : unseen(a, O, fs, fu, camera))) return false; a.trail.set([s, u, y, fs, fu], n * 5);
      for (let i = 0; i <= 7; i++) { // from tail to nose
        const at = lerp(back, front, i / 7), j = at * k0, js = s + fs * j, ju = u + fu * j, jx = env.cx(js) + ju, leg = at > -1.7 * (a.info.len > 3 ? 1 : 0.4) && at < 3.3, ahead = js - me, side = Math.abs(ju - own), rj = (leg ? r : r * 0.6) - 0.15;
        // Clear of the rider and of his mount, whose beak is 4.3 m ahead of him. Head and tail of a tyrannosaur are above both.
        if (!air && !wet && (!tall || leg) && Math.hypot(Math.max(0, ahead - 4.3, -1.3 - ahead), Math.max(0, side - (ahead > 2.4 ? 0.3 : 0.9))) < rj + 0.3) return false;
        if (!hid) for (const b of near) {
          const rides = b.role === 'runner' || b.role === 'escort' || b.state === 'bolt', bs = b.s + b.v * k, flat = bird(b.id), wide = flat ? 3.1 * b.scale : b.info.w * b.scale + (b.state === 'walk' ? 2 : 0.7);
          if (wing && flat ? Math.hypot((bs - s) / 3.4, (b.u - u) / 6.6, (y - b.y) / 3) < 1 // two wingspans side by side, less one behind the other
            : Math.abs(y - b.y) < (flat ? (wet || tall ? 7 : a.info.len * k0 * 0.45 + 1.8) : air ? b.info.len * b.scale * (b.info.len > 15 ? 0.7 : 0.45) + 2 : 9) && offAxis(b, rides ? env.cx(bs) + b.u : b.x, rides ? -bs : b.z, jx, -js) < wide + (air ? 3.4 : wet ? 2 : rj)) { if (!asking || b.state === 'bolt' || !rides) return false; block.add(b); }
        }
      }
    }
    a.steps = n; return true;
  }
  // Two of a herd never touch.
  function apart(a, b) {
    const A = a.trail, B = b.trail, air = bird(a.id), r = (a.info.w * a.scale + b.info.w * b.scale) * 0.95 + 0.15, e = a.info.ends;
    for (let i = 0; i < Math.min(a.steps, b.steps) * 5; i += 5) {
      const ds = A[i] - B[i], du = A[i + 1] - B[i + 1]; if (air) { if (Math.hypot(ds / 2.8, du / 6.2, (A[i + 2] - B[i + 2]) / 2.2) < 1) return false; continue; }
      if (Math.hypot(ds, du) > a.info.len * 1.4 * a.scale) continue;
      for (let q = 0; q <= 5; q++) for (let w = 0; w <= 5; w++) { const thin = (q % 5 ? 1 : 0.5) * (w % 5 ? 1 : 0.5), j = lerp(e[0], e[1], q / 5) * a.scale, k = lerp(e[0], e[1], w / 5) * b.scale; if (Math.hypot(ds + A[i + 3] * j - B[i + 3] * k, du + A[i + 4] * j - B[i + 4] * k) < r * thin) return false; }
    }
    return true;
  }
  // Every line for this way from here: [side it comes from, time of its peak, keys for member i, seconds it follows after the one before, metres it runs further ahead].
  function lines(id, way, p) {
    const out = [], { D, b, scale } = DASH[id], big = INFO[id].heavy, room = env.corridor(p.s).half - 2.6;
    for (const m of [-1, 1]) {
      const q = m * p.u, from = Math.min(8, room - q), to = room + q; // free air on the side it comes from and on the other
      if ((way === 'over' || way === 'cross') && !bird(id)) for (const off of [2, 0, 1]) out.push([m, 1, (i) => { const f = way === 'cross' ? (i % 2) * m * (big ? 3.7 : 1.6) : 0; return [[0, -9.5, m * (b + 0.2) + f, 0], [0.55, -2, m * b + f, 0], [1, D * 0.55, m * b * 0.72 + f, 0], [1.35, D + 0.4, -m * b * 0.35 + f, 0], ...(off > 1 ? [[1.8, D - 0.2, -m * (b + 2.5) + f, 0], [2.25, D - 3.2, -m * (b + 8) + f, 0], [2.7, D - 7.5, -m * (b + 14) + f, 0]] : [[1.8, D - 1, -m * (b + (off ? 0.4 : 2)) + f * 0.3, 0], [2.25, D - 5, -m * (b + (off ? 0.2 : 3)) + f * 0.1, 0], [2.7, D - 9.9, -m * (b + (off ? 0.2 : 3.2)), 0], [3.2, D - 15.5, -m * (b + (off ? 0.2 : 3.2)), 0]])]; }, way === 'cross' ? (big ? 0.9 : 0.36) : 0.3, way === 'cross' ? (big ? 2.6 : 1) : 0]); // a herd comes two abreast. Then it falls back at a trot: overtaken any faster it would run on the spot
      else if (way === 'lunge') out.push([m, 1.15, () => [[0, -9.5, m * (b + 0.8), 0], [0.5, -3.5, m * (b + 0.3), 0], [0.95, 0.7, m * b, 0], [1.45, 1.6, m * b, 0], [1.9, -3, m * (b + 0.8), 0], [2.35, -11, m * (b + 1.6), 0]], 0, 0]);
      else if (way === 'stream') out.push([m, 1.2, (i) => { const [back, front] = INFO[id].ends, g = (front - back) * scale + 0.6, col = big && i > 3 ? 1 : 0, z = (big ? 13.5 - col * 4 : 9.5) - (big ? (i >> 1) % 2 : i >> 1) * g - (i % 2) * g * 0.45, u = (i % 2 ? -m : m) * (b + (big ? col * 3.6 : (i >> 1) % 2 * 1.1)); return [[0, z - 22, u * 1.12, 0], [0.8, z - 8, u, 0], [1.4, z - 0.6, u, 0], [1.8, z - 0.9, u * 1.05, 0], [2.5, z - 12, u * 1.2, 0], [3, z - 22.5, u * 1.3, 0]]; }, 0.05, 0]);
      else if (way === 'flock') out.push([m, 1, (i) => { const du = m * RING[i][0], dy = RING[i][1]; return [[0, -10, du * 1.1, dy * 1.15], [0.55, -1, du, dy], [0.82, 4.5, du * 0.95, dy * 0.95], [1.15, 10.5, du * 0.6, dy * 0.4 + 0.5], [1.55, 14, du * 0.8, dy * 0.4 + 6], [1.95, 11, du, 14], [2.3, 3, du * 1.05, 19]]; }, 0.19, 0]);
      else if (way === 'meet') out.push([m, 0.85, (i) => { const du = m * RING[i][0], dy = RING[i][1]; return [[0, 42, du * 0.6, 39], [0.45, 27, du * 0.55, dy * 0.3 + 17], [0.85, 13.2, du * 0.7, dy * 0.6 + 3.5], [1.15, 3, du, dy], [1.35, -4, du, dy + 0.3], [1.75, -18, du, dy + 2]]; }, 0.2, 0]); // dives from the sky ahead and comes towards him at 12 m/s all the time
      else if (way === 'breach') { // leaps from the water ahead, beside the line of flight, and falls back as the rider goes by; its neck reaches up to his eyes
        const h = big ? clamp(p.y - env.waterY - 4.4, -2.6, 2) : clamp(p.y - env.waterY - 5, -0.6, 7.5); if (p.y - env.waterY < 12.5) for (const u of [b, b + 1.3]) out.push([m, 0.95, () => [[0, 16, m * u, -7], [0.4, 12, m * u, h - 2.2], [0.85, 6.6, m * u, h], [1.25, 3, m * (u + 0.2), h - 0.4], [1.8, -3, m * (u + 1), -6], [2.1, -7, m * (u + 1.5), -8]], 0, 0]);
      } else if (way === 'prowl') { // a giant of the deep swims up from behind, over the rider's shoulder, and turns across his whole view
        for (const h of [2.4, -2.6]) out.push([m, 1.7, () => [[0, -16, m * 7, h + 1.5], [0.9, 0, m * 6, h + 0.6], [1.7, 10, m * 3.6, h], [2.5, D + 1, -m * 2.4, h * 0.5], [3.2, D - 2, -m * 8.5, 0], [3.8, D - 13, -m * 10.5, -1], [4.3, D - 25, -m * 11, -1.5]], 0, 0]);
      } else if (bird(id)) {
        const away = [['up', [[1.6, 5.6, -m * 1.5, 0.7], [2.1, 5.6, -m * 2.4, 7], [2.45, 5, -m * 3, 14]]]]; if (to > 11.5) away.push(['out', [[1.5, 5.8, -m * 2.6, 0.6], [2.05, 5.2, -m * 10.5, 2.6], [2.45, 4.5, -m * 19, 5]]], ['down', [[1.5, 6, -m * 2.6, 0.2], [2.05, 5.2, -m * 10.5, -3.5], [2.45, 4.5, -m * 19, -8]]]);
        for (const [end, tail] of away) {
          if (way === 'over') out.push([m, 0.85, () => [[0, -8, m * 1.4, 5.4], [0.45, -0.5, m * 0.5, 3.9], [0.85, D, 0, 0.3], ...tail], 0, 0]);
          if (way === 'sweep' && from > 5) out.push([m, 0.92, () => [[0, -5, m * from, 5.5], [0.45, 3, m * from * 0.75, 4.4], [0.92, D + 0.9, 0, 0.4], ...tail], 0, 0]);
          if (way === 'under' && end !== 'down') out.push([m, 1, () => [[0, -7, m * 2, -6.4], [0.5, 2.4, m * 0.8, -5.8], [1, D + 2.9, 0, -0.6], [1.45, D + 1.6, -m * 1.2, 2.2], ...tail.slice(1)], 0, 0]);
        }
      }
    }
    return out;
  }
  // An animal on the ground ahead that stands free enough to gallop to the edge of the lane.
  const starter = (a, id, s0, s1) => a.role === 'stand' && a.id === id && a.on && !a.away && a.act !== 'spar' && ['idle', 'walk', 'call'].includes(a.state) && a.s > s0 && a.s < s1 && Math.abs(a.u) < env.corridor(a.s).half + a.info.len + 3;
  function brush(id, p) {
    for (const a of agents) {
      if (!starter(a, id, p.s + 20, p.s + 31)) continue; let free = true;
      for (let k = 0; k <= 20 && free; k += 2) { const s = a.s + k, u = lerp(a.u, p.u + a.side * 3.6, Math.min(1, k / 9)), x = env.cx(s) + u; if (Math.abs(u) > env.corridor(s).half && solid(x, -s, a.info.w) > 0) free = false; for (const b of near) if (b !== a && b.role !== 'escort' && offAxis(b, b.x, b.z, x, -s) < (a.info.w + b.info.w) * 1.05 + 1) free = false; }
      if (free) { a.state = 'brush'; a.told = 0; a.vu = 0; a.side = Math.sign(a.u) || a.side; return [a]; }
    }
    return null;
  }
  // Sends off one way, if a line for it is free.
  function launch(o, p, camera, ask = false) {
    near.length = 0; for (const b of agents) if (b.on && b.role !== 'dash' && b.role !== 'swarm' && Math.abs(b.s - p.s - 15) < 75) near.push(b);
    if (o.kind === 'brush') { if (!ask) pass = brush(o.id, p); return !!pass; } let few = null; asking = ask;
    const spare = bodies.filter((b) => b.id === o.id && !b.user).length, all = lines(o.id, o.kind, p), herd = o.n > 1, duo = o.kind === 'cross', want = duo ? (INFO[o.id].heavy ? 4 : 6) : herd ? DASH[o.id].n : DASH[o.id].few ?? 1, least = herd ? 4 : DASH[o.id].few ? 2 : 1; if (spare < least) return false;
    all.sort((x, y) => (x[0] === lastSide) - (y[0] === lastSide)); // from the other side than last time
    for (const [m, peak, keys, lag, dz] of all) {
      const go = []; block.clear(); for (const a of dashers[o.id]) {
        if (go.length >= Math.min(want, spare)) break; const i = duo ? a.k : go.length; a.keys = keys(a.k); a.state = o.kind; a.side = m; a.lag = (duo ? i >> 1 : i) * lag + (herd ? a.odd * Math.min(lag, 0.2) * 0.35 : 0); a.dz = (i % 2) * dz; a.u0 = p.u; a.peak = peak; a.scale = DASH[o.id].scale * (herd ? (bird(o.id) ? 0.8 : 0.92) + a.odd * 0.16 : 1);
        if (clean(a, p, camera) && go.every((b) => apart(a, b))) go.push(a);
      }
      if (go.length < least) continue; if (ask) { if (!few || block.size < few.length) few = [...block]; continue; }
      for (const [i, a] of go.entries()) { take(a); a.on = true; a.i = i; a.of = go.length; a.at = -a.lag; a.told = 0; a.bank = a.pitch = a.vy = a.stepT = 0; a.give.fill(0); a.y = a.gy = wayAt(a, a.at, p, 0, O).y; a.yaw = Math.PI; a.look = 1; const c = a.b.d.actions.run; if (c) { play(a, 'run', 1.5); c.time = a.odd * c.getClip().duration; } }
      pass = go; lastSide = m; for (const b of agents) if (b.aside > t) b.aside = t + (herd ? PASS.herd : PASS.secs); return true;
    }
    if (few) for (const b of few) { b.asks = b.aside > t ? b.asks + 1 : 0; b.aside = t + 0.6; b.far = (herd && DASH[o.id].fly) || HUNTERS.has(o.id) ? 1.6 : 1; if (b.asks > (past.length ? 2 : 1) || (b.role === 'escort' && o.kind === 'breach')) b.timer = Math.min(b.timer, -0.2); } return false; // who flies above a leap from the water, or is still in the way after some time, goes away
  }
  // What this leg has to offer at the moment.
  function offers(p, m) {
    const out = []; for (const id in DASH) {
      const q = DASH[id]; if (!!q.fly !== m.s >= drop || !(dashers[id] || agents.some((a) => starter(a, id, m.s + 18, m.to + 30)))) continue;
      for (const kind of q.one) if ((kind !== 'brush' || cue?.until) && (kind !== 'breach' || (env.waterY != null && p.y - env.waterY < 16))) out.push({ id, kind, n: 1 }); for (const kind of q.herd ?? []) out.push({ id, kind, n: q.n });
    }
    return out;
  }
  // Slow heavy ones do not come from behind: one that stands just ahead, beside a clear stretch, is startled. Once a leg, in place of the pass that is due next if that one is near.
  function startle(p, camera) {
    if (p.mode !== 'run' || t - passed < PASS.apart || past.some((o) => o.kind === 'brush') || (chase.length && !past.some((o) => HUNTERS.has(o.id))) || chase.some((b) => p.s > b.s - 90 && p.s < b.s + 205)) return;
    for (const id in DASH) if (DASH[id].one[0] === 'brush' && agents.some((a) => starter(a, id, p.s + 20, p.s + 31)) && passFree(plan, env, p.s, p.speed, 3.8, 2.8) && launch({ id, kind: 'brush', n: 1 }, p, camera)) { past.push({ id, kind: 'brush', n: 1 }); cue = null; if (moments[moment]?.to < p.s + 13 * p.speed) moment++; return; }
  }
  function passTick(p, dt, open, camera) {
    if (pass) { if (!pass.some((a) => a.on && a.state !== 'gone')) { pass = null; passed = t; for (const a of agents) if (a.role === 'escort') a.dive = Math.min(a.dive, a.j * 1.2); } return; } // those that fly along come close again at once
    while (moments[moment] && p.s > moments[moment].to) { if (cue === moments[moment]) { owed++; cue = null; } moment++; }
    const m = moments[moment], LEAD = m?.s < drop ? 2.2 : 1.2; if (!cue && m && (m.due || owed) && p.s > m.s - p.speed * LEAD && t - passed > PASS.apart - LEAD) { if (!m.due) owed--; cue = m; cue.i = -1; cue.herd = owes || (m.herd && !(past.at(-1)?.n > 1) && rp() < 0.75); cue.order = passOrder(offers(p, m), past, rp, cue.herd); if (moment && !past.length) for (const a of agents) if ((a.role === 'runner' || a.role === 'escort') && a.on) a.timer = Math.min(a.timer, -0.2); } // the first chance was missed: whoever runs or flies beside him leaves the way, and his body, to the next
    if (open && !cue?.until) startle(p, camera); if (pass) return;
    if (cue?.until) { if (t > cue.until) cue = null; else cue.order ??= offers(p, { s: p.s, to: p.s + 60 }).filter((o) => !cue.kind || cue.kind === o.id || cue.kind === o.kind || cue.kind === o.id + ' ' + o.kind || (cue.kind === 'herd' && o.n > 1)); } if (!cue) return;
    if ((askIn -= dt) < 0 && cue.order.length) { askIn = 0.2; const rex = cue.order.filter((o) => HUNTERS.has(o.id) && cue.order[0].id === o.id); launch(rex.length ? rex[asked++ % rex.length] : cue.order[Math.max(0, cue.i ?? 0) % cue.order.length], p, camera, true); } // those in the way step aside, the others stay as they are; for a tyrannosaur each of his ways in turn
    if ((tryIn -= dt) > 0 || !open || !cue.order.length || (p.mode === 'fly') !== p.s >= drop || (!cue.until && (p.s < cue.s || t - passed < PASS.apart)) || agents.some((a) => a.role === 'rex' && a.on && a.state !== 'wait')) return;
    tryIn = cue.to - cue.s < 25 ? 0 : 0.06; const first = !cue.until && p.s < lerp(cue.s, cue.to, 0.4) ? Math.max(1, cue.order.findIndex((q) => (HUNTERS.has(cue.order[0].id) ? !HUNTERS.has(q.id) : !cue.herd || q.n < 2))) : cue.order.length, o = cue.order[(cue.i = (cue.i ?? -1) + 1) % Math.min(first, cue.order.length)]; // one way at a time; what was wished for has the first part of the stretch for itself
    if ((cue.until || passFree(plan, env, p.s, p.speed, o.kind === 'brush' ? 3.2 : o.n > 1 || DASH[o.id].few ? PASS.herd : PASS.secs)) && launch(o, p, camera)) { owes = !!cue.herd && o.n < 2; past.push(o); cue = null; }
  }
  // Voice, gust and shake at the right moment.
  function tell(a, soon, now, shake) {
    if (soon && a.told < 1) { a.told = 1; const from = a.side * 0.9; fx.whoosh?.(from, -from, 1.3, DASH[a.id].fly ? 1.1 : 0.9); fx.sound(a.info.voice, a.b.object, 1, { pan: from, to: -from, secs: 1.1 }); }
    if (now && a.told < 2) { a.told = 2; fx.shake(shake); if (bird(a.id) && !biome.swim) fx.sound('flap', a.b.object, 1); }
  }
  // Whatever the rider does while it passes, ROOM metres of air stay between its skin and his mount.
  // N: metres by which its line must give way at time k: ahead, to the left, to the right, up, down. Whichever way out is shorter: ahead of the rider or around him.
  const ROOM = 1.45, YIELD = 0.4, GRID = 0.05, N = [0, 0, 0, 0, 0], G = [0, 0, 0, 0, 0]; let sway = 0, spread = 0; // sway: his speed to the side without its jolts, 0..1: the wings of the mount are open in a jump
  const either = (on, other, j) => { N[0] = on * smooth(-Math.min(1.2, other) - 1e-6, 0, other - on); N[j] = other * smooth(-Math.min(1.2, on) - 1e-6, 0, on - other); }; // the shorter one, and both where they are equally long: the change from one to the other is smooth
  function need(a, k, p) {
    N.fill(0); wayAt(a, k + GRID, p, 0, O, true); const s1 = O.s, u1 = O.u; wayAt(a, k, p, 0, O, true); const g = a.scale, wing = bird(a.id), ds = O.s - p.s, du = O.u - p.u, vu = (u1 - O.u) / GRID + sway * 0.6, vs = Math.max((s1 - O.s) / GRID + p.speed, wing ? -99 : 5), l = Math.hypot(vs, vu), fs = vs / l, fu = vu / l;
    if (wing) {
      const below = O.y < p.y + 0.55; rolled(ds, du, O.y, p); const x = O.u - p.u, dy = O.y - p.y - 0.55, S = 3.1 * g, hard = Math.min(1, Math.max(Math.abs(p.bank) * 6, Math.abs(sway) / 3)), lift = lerp(1.6, below ? 3 : 1.8, hard) * g + S * hard * Math.abs(Math.sin(a.bank)), reach = (0.9 + 2.2 * Math.abs(fu)) * g; let up = 0, on = 0;
      const room = (front, behind, at1) => { // it stays above or below the wings and the beak; more so while the rider steers, as wing tips then swing towards each other
        const gap = Math.max(0, ds - front, behind - ds); if (gap >= ROOM) return; let low = 9; for (let i = -3; i <= 3; i++) { const at = i * at1 / 3, d = Math.abs(at - x); low = Math.min(low, (below ? -dy : dy) - (below ? 1.4 + Math.abs(at) * 0.3 : 0.1 + Math.abs(at) * 0.5) - 0.3 - Math.min(1, d / S) * lift + Math.max(0, d - S) * 4); }
        const v = (Math.sqrt(ROOM * ROOM - gap * gap) - low) * Math.min(1, (ROOM - gap) / 0.5); if (v > 0) { up = Math.max(up, v); on = Math.max(on, (front + ROOM - ds) * Math.min(1, v / 0.5)); } };
      room(2.2 + reach, -2 - reach, 4.8); if (a.state === 'under') room(4.1 + 0.9 * g, -9, 1); either(on, up, below ? 4 : 3); return;
    }
    const side = du < 0 ? -1 : 1, [back, front] = a.info.ends, wide = 1.1 + 1.9 * spread; let out = 0, on = 0;
    for (let i = 0; i <= 7; i++) {
      const at = lerp(back, front, i / 7), leg = at > -1.7 * (a.info.len > 3 ? 1 : 0.4) && at < 3.3, z = ds + fs * at * g, head = at < 2 || !a.info.heavy ? 0 : a.state === 'lunge' ? 0.5 + 1.2 * Math.min(1, spread + Math.abs(sway) / 9) : 0.8 + 0.6 * spread, need = ROOM + a.info.w * g * (leg || a.info.heavy === 1 ? 1 : 0.6) + head, gap = Math.max(0, z - 4.2, -2 - z); if (gap >= need || (a.id === 'tyrannosaurus' && at < 0 && !leg && a.state !== 'lunge' && spread < 0.1)) continue; // its tail swings over both
      const v = (wide + Math.sqrt(need * need - gap * gap) - side * (du + fu * at * g - 0.32 * sway / p.speed * clamp(z, -2, 4.2))) * Math.min(1, (need - gap) / 0.5); if (v > 0) { out = Math.max(out, v); on = Math.max(on, (4.2 + need - z) * Math.min(1, v / 0.5)); }
    }
    either(on, out, side < 0 ? 1 : 2);
  }
  // A flyer keeps its place beside the wings of the mount when they bank: turns the point O with them.
  function rolled(ds, du, y, p) { const dy = y - p.y - 0.55, roll = p.bank * 0.8 * (1 - smooth(8, 16, Math.hypot(ds, du, dy))), c = Math.cos(roll), s = Math.sin(roll); O.u = p.u + du * c - dy * s; O.y = p.y + 0.55 + du * s + dy * c; return roll; }
  // Gives way in time and comes back slowly, so that it never jumps. G: what is needed now and shortly before and after, at fixed times of its line.
  function berth(a, p, dt) {
    G.fill(0); for (let i = Math.ceil((a.at - YIELD) / GRID); i * GRID < a.at + YIELD; i++) { need(a, i * GRID, p); const w = 1 - smooth(0, YIELD, Math.abs(i * GRID - a.at)); for (let j = 0; j < 5; j++) G[j] = Math.max(G[j], N[j] * w); }
    for (let j = 0; j < 5; j++) G[j] = a.give[j] += clamp(G[j] - a.give[j], -24 * dt, 24 * dt); // when the rider himself turns sharply
  }
  // An animal that gallops right beside the rider is a wall: he does not steer into it.
  function keepOff(a, p, gap, dt, side = a.side) { const d = side * (a.u - p.u); if (d < gap) { p.u -= side * Math.min(gap - d, 15 * dt); p.vu = side * Math.min(0, side * p.vu); } }

  const herd = {
    agents, bodies, moments,
    get passing() { return !!(cue || pass); }, get pass() { return pass; },
    // For doom.js: an animal in plain view ahead that a rock may hit, and what happens then.
    victim(p) {
      let best = null, bs = 0; for (const a of agents) { const d = a.s - p.s; if (!a.on || a.dead || a.doomed || a.role === 'dash' || (a.role === 'far' && a.act !== 'trek')) continue; const air = a.role === 'escort' || a.role === 'soar'; if (air ? a.role === 'escort' ? d < 5 || a.state === 'wait' : d < 30 || d > 170 : d < 12 || d > 62 || Math.abs(a.u) < env.corridor(clamp(a.s, 0, L)).half + 0.6 || !(a.role === 'runner' || a.state === 'bolt')) continue;
        const v = (air ? (lastHit ? 1.5 : 0.5) : a.info.len > 3 ? 1 : 0.4) * (1.4 - Math.abs(d - 26) / 60) + r() * 0.5; if (v > bs) { bs = v; best = a; } } if (best) lastHit = best.role !== 'escort' && best.role !== 'soar'; return best; // now one on the ground, now one in the air
    },
    strike(a, side, air) { if (!a.on || a.dead) return; a.dead = t; a.side = side; a.air = air; a.fell = false; a.vy = 2; a.v = Math.min(a.v, air ? 9 : 11); if (!air) a.side = Math.sign(a.u) || side; say(a, 1); for (const b of agents) if (b !== a && b.on && !b.dead && b.role === 'stand' && b.act === 'flee') b.wait = 200; },
    // The skill goes off: animals beside the way answer with a call of their own, insects scatter.
    startle(p) { for (const a of agents) { const ds = a.s - p.s; if (!a.on || a.dead || ds < 2 || ds > 75) continue; if (a.role === 'swarm') { a.state = 'off'; a.stay = 1.6; a.side = Math.sign(a.u - p.u) || 1; } else if (a.role === 'stand' && a.act !== 'perch' && a.state !== 'bolt' && a.state !== 'brush') { a.called = true; a.state = 'call'; a.timer = R(1.4, 2.8); play(a, 'call', 1.1, 0.15); if (a.k < 2) say(a, 0.8); } } },
    flyby(kind) { if (!pass) cue = { kind, until: t + 5, herd: true }; }, // debug: as soon as a line is free, whatever the rows and the clock say. kind: a species | a way | 'herd' | 'species way'
    update(p, dt, camera, open = false) {
      t += dt; spread += ((p.mode === 'run' && !p.grounded ? 1 : 0) - spread) * damp(14, dt); sway += (p.vu - sway) * damp(12, dt); passTick(p, dt, open, camera); camera.getWorldPosition(eye); const flying = p.mode === 'fly', aloft = flying || (drop && p.s > drop - 125) || lonely > 0.5; let live = 0, company = false; // pterosaurs keep a runner company while nothing big gallops beside him
      for (const a of agents) if (a.on && ((a.role === 'runner' && a.info.len > 3 && a.timer > 0) || (a.role === 'rex' && a.s - p.s < 45))) company = true; lonely = company ? 0 : lonely + dt; for (const a of agents) if (a.role === 'escort' && a.on && a.timer > 0) live++;
      packTick(p, dt);
      for (const a of agents) {
        let look = 0, target = eye, up = 0.5, bite = -1, lean = 0; a.timer -= dt; a.room += ((a.aside > t ? a.far : 0) - a.room) * damp(3, dt);
        const ds = a.s - p.s;
        if (a.dead) { // thrown over by the blast, slides, lies still; a flyer tumbles down
          const k = t - a.dead, ground = env.groundY(a.x, a.z), last = a.y; if (ds < -18 || k > 16) { free(a); continue; } a.v *= Math.exp(-(a.fell ? 5 : a.air ? 0.4 : 1.7) * dt); a.x += Math.sin(a.yaw) * a.v * dt; a.z += Math.cos(a.yaw) * a.v * dt; a.s = -a.z; a.u = a.x - env.cx(a.s);
          if (a.air && !a.fell) { a.vy -= 15 * dt; a.y += a.vy * dt; a.bank += a.side * 5.2 * dt; a.pitch += (1.1 - a.pitch) * damp(1.6, dt); if (r() < dt * 40) fx.trail(a.b.object, 0.6); if (a.y < ground + 0.4) { a.fell = true; fx.dustAt(a.x, ground, a.z, 14, 1.6, 4); a.bank = Math.PI * Math.round(a.bank / Math.PI) + 0.2; a.pitch = 0.1; } }
          else if (a.air) a.y = ground + 0.35; else { const roll = smooth(0, 0.75, k); a.y = ground + a.info.w * a.scale * 0.92 * Math.sin(roll * Math.PI / 2) + 1.7 * Math.sin(Math.PI * clamp(k / 0.75, 0, 1)); a.bank = -a.side * 1.5 * roll; a.pitch = 0.12 * Math.sin(Math.PI * clamp(k / 0.75, 0, 1)); if (!a.fell && k > 0.7) { a.fell = true; fx.dustAt(a.x, ground, a.z, 18, 1.5 * (a.info.heavy ?? 0.6), 4); fx.shake(0.25 * (a.info.heavy ?? 0.3) * clamp(1.3 - Math.abs(ds) / 40, 0, 1)); fx.sound('land', a.b.object, 1); } if (k < 1.6 && a.v > 1.5 && r() < dt * 30) fx.dustAt(a.x, ground, a.z, 2, 1.2, 2); }
          if (a.fell && r() < dt * 5) fx.ember(a.x + R(-1, 1), a.y + 0.5, a.z + R(-1, 1)); play(a, a.air ? 'glide' : 'idle', 1, 0.5); bite = 0.35 * smooth(0, 0.5, k);
        } else if (a.role === 'stand' || a.role === 'far') {
          const seen = a.state !== 'gone' && ds > -22 && ds < (a.role === 'far' ? 400 : FROM);
          if (!seen) { if (a.on) free(a); if (ds > FROM && a.state !== 'wait') a.state = 'wait'; continue; }
          if (!a.on) { if (!take(a)) continue; a.on = true; a.state = 'idle'; a.y = env.groundY(a.x, a.z); a.clip = ''; a.look = 0; a.called = a.went = false; a.v = 0; }
          const dist = Math.hypot(a.x - eye.x, a.z - eye.z);
          if (a.act === 'trek') { if (ds < 300) { a.state = 'walk'; a.trek = a.rate; } if (dist < 80) look = 0.5; if (dist < 60 && t - a.saidAt > 7 && r() < dt * 0.25) say(a, 0.6); }
          else if (a.role === 'far') { if (a.timer < 0) { a.state = r() < 0.5 ? 'walk' : 'idle'; a.timer = R(6, 13); a.turn = R(-0.1, 0.1); } }
          else if (a.state !== 'brush') {
            if (!a.called && dist < a.wait) { a.called = true; if (a.k === 0 || r() < 0.4) { a.state = 'call'; a.timer = 2.7; play(a, 'call', 1, 0.25); say(a, clamp(1.25 - dist / 70, 0.35, 1)); if (a.info.heavy > 1) fx.shake(0.2); } }
            if (a.state === 'call' && a.timer < 0) { a.state = 'idle'; a.timer = 0; }
            look = dist < 75 ? 1 : 0;
            if (a.act === 'drink') { // muzzle at the water, up when somebody comes
              if (!a.called) { target = aim.set(a.x + Math.sin(a.yaw) * a.info.len * 0.5, a.y - 1.2, a.z + Math.cos(a.yaw) * a.info.len * 0.5); look = 1; up = 0.95; }
            } else if (a.act === 'sweep') { // the long neck swings across the way and follows the rider
              const w = Math.sin(t * 0.42 + a.ph + a.k * 2); if (dist > 26) { target = aim.set(a.x + Math.sin(a.yaw + w * 1.1) * 40, a.y + 13 + 9 * Math.sin(t * 0.31 + a.ph), a.z + Math.cos(a.yaw + w * 1.1) * 40); look = 0.8; }
            } else if (a.act === 'spar') { // heads together: one pushes, the other gives way
              const w = Math.sin(t * 1.1 + (a.k ? a.rival.ph : a.ph)), push = Math.cos(t * 1.1 + (a.k ? a.rival.ph : a.ph)) * (a.k ? -1 : 1), q = w * 0.75 * (a.k ? -1 : 1);
              a.x = a.x0 + Math.sin(a.yaw) * q; a.z = a.z0 + Math.cos(a.yaw) * q; a.y = env.groundY(a.x, a.z); look = 0; target = a.rival; if (a.state !== 'call') { play(a, 'walk', push > 0 ? 1.1 : 0.7, 0.5); a.state = 'spar'; }
              if (r() < dt * 0.9) fx.dustAt(a.x + Math.sin(a.yaw) * 2, a.y, a.z + Math.cos(a.yaw) * 2, 2, 0.9, 1.4);
            } else if (a.act === 'walk' && a.state !== 'call' && ds < 90) { if (a.state !== 'walk') { a.state = 'walk'; a.timer = 99; a.turn = 0; } }
            else if (a.act === 'aside' && dist < 25 + a.k * 4 && a.state !== 'call' && !a.went) { a.went = true; a.state = 'walk'; a.away = Math.atan2(a.side, -0.6 - a.k * 0.3); a.timer = 6; }
            else if (a.act === 'join' && clear(a.side, a.s, a.st) > 70 && !flying && lanes && !soon(p) && ds < 24 + a.k * 5 && p.s < drop - 170 && !active.some((q) => q.on)) { a.role = 'runner'; a.state = 'run'; a.timer = R(8, 11); a.ds = 9 + a.k * Math.max(5, a.info.len * 0.8); a.du = (a.k % 2) * 2.2; a.v = 3; a.vu = 0; a.u = a.x - env.cx(a.s); a.once = true; say(a, 0.8); if (a.k === 0) active = agents.filter((q) => q.st === a.st); continue; }
            else if (a.act === 'flee' && ds < a.wait + 45 && a.state !== 'bolt' && a.s < a.end) { a.state = 'bolt'; a.called = true; a.vu = 0; a.v = 5; if (a.k < 2) say(a, 0.9); }
            else if (a.act === 'bolt' && flying && p.s > a.go && a.s < a.end && a.state !== 'bolt') { a.state = 'bolt'; a.vu = 0; if (a.k < 2) say(a, 0.9); }
            else if (a.act === 'perch' && a.k > 0 && ds < 34 - a.k * 3 && a.state !== 'gone' && flying && !soon(p) && a.slot(p)) { live++; a.role = 'escort'; a.state = 'in'; a.once = true; a.timer = R(6, 9); a.u = a.x - env.cx(a.s); a.hy = a.y - p.y; a.v = 8; a.placed = false; say(a, 0.7); continue; }
          }
          if (a.state === 'brush') { // startled, it gallops along the edge of the lane and the rider passes it closely
            const gap = a.info.w * a.scale + 2.5 + Math.abs(Math.sin(a.yaw)) * a.info.len * a.scale * 0.45, wide = gap + 1.3 * spread; runAlong(a, p, dt, 0, p.u + a.side * wide, 1.6, 7.5); if (Math.abs(ds) < a.info.len * a.scale * 0.6 + 2) { keepOff(a, p, gap - 0.2, dt); a.u += a.side * clamp(wide - a.side * (a.u - p.u), 0, 8 * dt); } // the tail swings in as it turns away; the wings of the mount open in a jump
            play(a, 'run', clamp(a.v / (meta(a).runSpeed ?? 4), 0.8, 2.3)); heavySteps(a, dt, dist); if (r() < dt * 14) fx.dustAt(a.x, a.y, a.z, 2, 0.9, 2); tell(a, ds < 9, ds < 3, 0.3); look = 0.7; if (ds < -4) a.state = 'gone';
          } else if (a.state === 'bolt') { runAlong(a, p, dt, 0, a.line(a.s + 4), 1, clamp(p.speed + (p.s + a.hold - a.s) * 0.7, 8, a.pace)); play(a, 'run', clamp(a.v / (meta(a).runSpeed ?? 12), 0.6, 2.6)); heavySteps(a, dt, dist); if (a.s > a.end) a.state = 'idle'; look = 0.2; }
          else if (a.state === 'walk') {
            a.v += ((meta(a).walkSpeed ?? 1.4) * (a.away ? 1.9 : a.trek ?? 1) - a.v) * damp(1.5, dt); if (a.away) a.yaw = turnTo(a.yaw, a.away, damp(1.3, dt)); else a.yaw += (a.turn ?? 0) * dt; play(a, 'walk', a.away ? 1.9 : a.trek ?? 1);
            const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt, ny = env.groundY(nx, nz), out = a.st ? Math.hypot(nx - a.st.x, nz - a.st.z) > a.st.r - a.info.len * 0.25 && Math.hypot(nx - a.st.x, nz - a.st.z) > Math.hypot(a.x - a.st.x, a.z - a.st.z) : Math.abs(ny - a.y) > a.v * dt * 1.1 + 0.02;
            if (a.trek) { a.x = nx; a.z = nz; a.s = -nz; a.y += (ny - a.y) * damp(8, dt); } else if (out && !a.away) a.yaw += dt * 0.9 * (a.ph > 3 ? 1 : -1); else if (out) { a.state = 'idle'; a.away = 0; } else { a.x = nx; a.z = nz; a.s = -nz; a.y += (ny - a.y) * damp(8, dt); }
          } else if (a.state === 'idle') { a.v *= Math.exp(-3 * dt); play(a, 'idle'); }
        } else if (a.role === 'runner') {
          if (!a.on) continue;
          if (clear(a.side, a.s, a.once ? a.st : null) < 28) a.timer = Math.min(a.timer, -0.01); const leaving = a.timer < 0 || flying || a.s > drop - 24 || p.s > drop - 60, lane = lanes[a.side];
          runAlong(a, p, dt, leaving ? a.ds - 42 : a.ds + a.room * 3 + Math.sin(t * 0.55 + a.ph) * 1.6, lane(a.s + 4) + a.side * (a.du + a.room * 2.6 + 0.4 * Math.sin(t * 0.7 + a.ph))); play(a, 'run', clamp(a.v / (meta(a).runSpeed ?? 12), 0.6, 2.6));
          if ((leaving && ds < -12) || a.s > drop - 6) { free(a); if (a.once) { a.role = 'stand'; a.state = 'gone'; } continue; }
          const dist = Math.hypot(a.x - eye.x, a.z - eye.z); heavySteps(a, dt, dist); look = a.info.heavy ? 0.3 : 0.6;
          if (dist < 22 && t - a.saidAt > 5 && r() < dt * 0.35) say(a, 0.6);
        } else if (a.role === 'rex') {
          if (a.state === 'done') continue;
          if (a.state === 'wait') {
            if (ds > FROM || ds < -10) { if (a.on) free(a); continue; } if (!a.on) { if (!take(a)) continue; a.on = true; a.x = env.cx(a.s) + a.u; a.z = -a.s; a.y = env.groundY(a.x, a.z); }
            play(a, 'idle'); if (ds < 52) { a.state = 'roar'; a.timer = 2.4; play(a, 'call', 1, 0.2); say(a, 1); fx.shake(0.45); }
          } else if (a.state === 'roar') { fx.shake(dt * 1.1); a.yaw = turnTo(a.yaw, Math.atan2(eye.x - a.x, eye.z - a.z), damp(1.6, dt)); if (a.timer < 0 || ds < 13) { a.state = 'chase'; a.timer = 11; a.v = 9; } }
          else {
            const c = env.corridor(clamp(a.s, 0, L)), k = 11 - a.timer, lunge = Math.max(0, Math.sin(k * 1.35)), out = a.timer < 0 || flying || a.s > drop - 40 || clear(a.side, a.s, a.st) < 26, near = c.half + 0.3, far = Math.max(near + 1.4, a.side * (lanes?.[a.side](a.s + 4) ?? 0));
            runAlong(a, p, dt, out ? -28 : lerp(8.5, 5.5, lunge), a.side * lerp(far, near, lunge), 1.2); play(a, 'run', clamp(a.v / (meta(a).runSpeed ?? 11), 0.7, 2.4));
            // The jaws take up the outer lane: the player is pushed aside, never bitten.
            if (!out && ds < 11 && ds > -3 && a.side * p.u > c.half - 2.8) p.vu -= a.side * 26 * dt;
            if (k > 3.4 && !a.again) { a.again = true; say(a, 1); fx.shake(0.4); }
            heavySteps(a, dt, Math.hypot(a.x - eye.x, a.z - eye.z)); if (out && ds < -14) { a.state = 'done'; free(a); continue; }
          }
          look = 1;
        } else if (a.role === 'escort') {
          if (a.state === 'gone') continue;
          if (!a.on || a.state === 'wait') { // joins from behind and above
            if (a.once) { a.on = true; } else { if (!aloft || soon(p) || a.timer > 0 || p.s > L - 190 || !a.slot(p)) continue; if (!take(a)) continue; a.on = true; a.state = 'in'; a.placed = false; a.s = p.s < 12 ? p.s + a.ds : p.s - 9 - a.k; a.u = p.u + (p.s < 12 ? a.px * a.ds : a.sd * 9); a.hy = 2.4 + a.py * 8; a.y = p.y + a.hy; a.v = p.speed * 1.4; a.timer = R(11, 16); a.dive = R(1.5, 4); }
          }
          if (a.timer < 0 && a.timer > -dt * 2 && !a.once) { if (live < SLOT.length && p.s < L - 150) a.timer = 2.5; } const out = a.timer < 0 || !aloft || p.s > L - 150, row = nearRow(a.s), c = env.corridor(clamp(a.s, 0, L)); a.b.leaves = out || (!flying && agents.some((b) => b.role === 'rex' && b.s > p.s && b.s - p.s < 45 + 3 * p.speed)); // no name card for one that makes room for the hunter in a moment
          a.v += (p.speed + clamp((p.s + lerp(a.ds + a.room * (flying ? 3 : 8), 5, Math.min(1, a.cross * 2)) + Math.sin(t * 0.5 + a.ph) * 1.2 - a.s) * 1.1, -8, 12) + (out ? 10 : 0) - a.v) * damp(2.2, dt); a.s += a.v * dt;
          // Now and then one of the two in front swoops close to the rider, and across the view when nobody flies on the other side.
          a.dive -= dt; if (a.dive < 0 && a.j < 2 && !a.cross && !cue && !pass && ds > 5 && !out && !agents.some((b) => b.role === 'escort' && b.on && b.cross) && quiet(p, 1.6)) { a.cross = 1; if (!agents.some((b) => b !== a && b.role === 'escort' && b.on && b.j === 1 - a.j)) { a.j = 1 - a.j; a.sd = -a.sd; [a.px, a.py, a.ds] = SLOT[a.j]; } a.dive = R(1.8, 3.8); } if (a.cross) a.cross = Math.max(0, a.cross - dt / 2.1); const roll = a.cross ? Math.sin(a.cross * Math.PI) * a.sd : 0;
          const lim = c.half - 1, top = a.j === 2, at = Math.max(ds, 5.5), uT = row ? clamp(row.gap.u + (top ? 0 : a.sd * Math.min(Math.abs(a.px) * at, row.gap.w + 0.6) * 0.85), -lim, lim) : out ? a.sd * (c.half + 26) : clamp(p.u + a.px * at * (1 + 0.45 * a.room), -lim - 1, lim + 1);
          a.u += clamp((uT - a.u) * (row ? 2 : 1.5 + 1.5 * a.room), -11, 11) * dt * smooth(-6, 3, ds + (row ? 9 : 0));
          const hy = out ? 24 : row ? (row.gap.y ?? p.y) + (STACK[row.act] ?? 0) * a.j - p.y : ds < 5 ? 3 : a.py * at + (top ? 3 * a.room : 0) + Math.sin(t * 0.9 + a.ph) * 0.5; a.hy += (hy - a.hy) * damp(row ? 2.2 : 1.1, dt); // through a gap they go one above the other
          for (const b of agents) if (b !== a && b.on && b.role === 'escort') { // a wingspan apart as the rider sees them: compared are directions from the eye, not places in the air
            const da = Math.max(4, ds), db = Math.max(4, b.s - p.s), du = (a.u - p.u) / da - (b.u - p.u) / db, dy = (a.y - p.y) / da - (b.y - p.y) / db, d = Math.hypot(du, dy), w = 1 - d / (3.4 * (a.scale / da + b.scale / db)); if (w <= 0) continue;
            const push = w * Math.min(da, 12) * 3 * dt / Math.max(d, 0.02); if (!row) a.u += (du + (a.px - b.px) * 0.3) * push; if (!row || row.act === 'steer') a.hy += (a.py - b.py) * push * 0.4;
          }
          let ny = p.y + a.hy; if (!flying) ny = Math.max(p.y + 3.2 + a.py * a.ds * 0.6, env.groundY(env.cx(a.s) + a.u, -a.s) + 3) + a.room * 4; else if (!out) ny = clamp(ny, c.minY + 0.8, c.maxY + 2);
          play(a, a.cross || Math.sin(t * 0.6 + a.ph) > 0.45 ? 'glide' : 'fly', 1.1); look = 0.4;
          glideTo(a, env.cx(a.s) + a.u, lerp(a.y, ny, damp(4, dt)), -a.s, dt, 0.5 * Math.sin(t * 1.3 + a.ph) + roll * 1.15);
          if (a.timer < -4.5 || (out && ds > 150)) { free(a); a.state = a.once ? 'gone' : 'wait'; a.timer = biome.rest ?? 3; continue; }
          if (t - a.saidAt > 6 && r() < dt * 0.12) say(a, 0.5);
        } else if (a.role === 'soar') {
          if (ds < -40 || ds > 330 || a.state === 'gone') { if (a.on) free(a); continue; } if (!a.on) { if (!take(a)) continue; a.on = true; a.placed = false; }
          const g = t * a.w + a.ph, c = env.corridor(clamp(a.s, 0, L)); play(a, Math.sin(g * 2.3) > -0.2 ? 'glide' : 'fly');
          glideTo(a, env.cx(a.s) + a.u + Math.cos(g) * a.rad, Math.max(c.maxY, (c.minY + c.maxY) / 2 + 8) + a.dy + Math.sin(g * 1.7) * 2, -a.s + Math.sin(g) * a.rad, dt, 0);
        } else if (a.role === 'cruise') {
          if (ds < -28 || ds > 150) { if (a.on) { free(a); a.placed = false; } continue; } if (!a.on) { if (!take(a)) continue; a.on = true; a.placed = false; }
          const sp = meta(a).swimSpeed ?? 2.4, g = a.ph + a.way * t * sp / a.rad; play(a, 'swim', 1, 0.6); a.v = sp;
          a.near ??= clearing(a); const pull = a.near ? smooth(95, 45, ds) : 0, len = a.info.len, rad = lerp(a.rad, Math.max(3.5, len * 0.5), pull); // curious: it comes over to look at the rider, at his height
          glideTo(a, lerp(a.cx, env.cx(a.near || a.s) + a.side * (5 + len * 0.5 + a.k * 1.5), pull) + Math.cos(g) * rad, lerp(env.groundY(a.cx, a.cz) + a.dy, clamp(p.y + (a.k % 2 ? 1 : -0.4) * (0.6 + a.k * 1.1), env.groundY(a.cx, a.cz) + 3, env.waterY ?? 1e9), pull) + Math.sin(t * 0.35 + a.ph) * 0.9, lerp(a.cz, -(a.near || a.s), pull) + Math.sin(g) * rad, dt, 0);
          const dist = Math.hypot(a.x - eye.x, a.z - eye.z); look = dist < 40 ? 0.7 : 0; if (dist < 34 && t - a.saidAt > 9 && a.k === 0) say(a, 0.7); if (dist < 45 && r() < dt * 3) fx.bubble(a.x, a.y + a.info.len * 0.08, a.z, R(0.04, 0.12));
        } else if (a.role === 'swim') { // cruises at the surface, rears out of the water when the player comes; a shark (act 'fin') shows its fin, dives and leaps
          const fin = a.act === 'fin';
          if (ds < -30 || ds > FROM) { if (a.on) { free(a); a.state = 'wait'; } continue; }
          if (!a.on) { if (!take(a)) continue; a.on = true; a.state = 'swim'; a.y = env.waterY; a.depth = -0.1; a.x = env.cx(a.s) + a.u; a.z = -a.s; }
          if (a.state === 'swim' && (fin ? ds < p.speed * 2.75 && ds > p.speed * 2.1 : ds < 66 - a.k * 16)) { a.state = 'rise'; a.timer = 5; a.out = 0; if (!fin) { play(a, 'call', 1, 0.4); say(a, 1); fx.sound('splash', a.b.object, 1); } }
          let k = a.state === 'rise' ? 5 - a.timer : -1; if (k > 4.6) a.state = 'dive';
          a.depth = -0.1 + 0.18 * Math.sin(t * 0.8 + a.ph) + (k < 0 ? 0 : 2.3 * smooth(0, 0.9, k) * (1 - smooth(2.6, 4.2, k))); a.pitch = k < 0 ? 0 : -0.75 * smooth(0, 0.9, k) * (1 - smooth(2.4, 4, k));
          if (fin) { // half a second under water, then one arc across the view, seen from the side
            const j = (k - 0.5) / 1.8, air = j > 0 && j < 1, low = -0.78 * a.scale + 0.12 * Math.sin(t * 0.8 + a.ph); a.depth = air ? -2.6 + 7.2 * Math.sin(Math.PI * j) : k < 0 ? low : lerp(low, -2.6, j < 0 ? smooth(0, 0.5, k) : 1 - smooth(2.3, 4, k)); a.pitch = air ? -1.1 * Math.cos(Math.PI * j) : 0;
            if (k >= 0 && j < 1) a.yaw = turnTo(a.yaw, -a.side * Math.PI / 2, damp(7, dt)); if (j > 0.1 && !a.out) { a.out = 1; play(a, 'call', 1.2, 0.15); fx.sound('splash', a.b.object, 1); } if (j > 0.85 && a.out === 1) { a.out = 2; fx.sound('splash', a.b.object, 1); }
            k = air ? (j < 0.3 || j > 0.8 ? 0.7 : 4) : -1;                       // white water where it leaves the sea and where it falls back
          }
          // White water where the body breaks the surface: thrown drops and a collar of foam that spreads from the hull; sheets run off the neck.
          const wet = k > 0 ? 1 - smooth(3.4, 4.6, k) : 0.12, sn = Math.sin(a.yaw), cs = Math.cos(a.yaw), z1 = a.scale;
          if (ds < 90) for (let i = Math.floor(dt * wet * (k < 1.4 && k > 0 ? 330 : 170) + r()); i > 0; i--) {
            const g = r() * 6.283, across = Math.cos(g), along = Math.sin(g), back = a.pitch * 0.7, px = a.x + (cs * across * 1.2 + sn * (along * 1.9 + back)) * z1, pz = a.z + (-sn * across * 1.2 + cs * (along * 1.9 + back)) * z1, ox = cs * across + sn * along * 0.6, oz = -sn * across + cs * along * 0.6, v = k > 0 && k < 1.4 ? 3.2 : 1.6;
            fx.foam(px, env.waterY + 0.08, pz, ox * v, oz * v, R(0.12, 0.36) * z1); if (k > 0 && k < 3 && r() < 0.7) fx.drop(px, env.waterY + 0.2, pz, ox * R(0.5, 3.5), R(2, k < 1.4 ? 9 : 4.5), oz * R(0.5, 3.5), R(0.07, 0.24));
          }
          if (a.state !== 'rise') play(a, 'swim', 1, 0.8); a.v = (meta(a).swimSpeed ?? 1.6) * (fin && a.state === 'rise' ? 1.4 : 1); if (!fin || a.state !== 'rise') a.yaw += (Math.sin(t * 0.2 + a.ph) * 0.12 + (Math.hypot(a.x - a.home.x, a.z - a.home.z) > 8 ? 0.35 : 0)) * dt;
          a.x += Math.sin(a.yaw) * a.v * dt; a.z += Math.cos(a.yaw) * a.v * dt; a.s = -a.z; a.y = env.waterY + a.depth; look = 0.8;
          if (r() < dt * 5) fx.drop(a.x + Math.sin(a.yaw) * 3 + R(-1, 1), env.waterY + 0.1, a.z + Math.cos(a.yaw) * 3, R(-1, 1), R(0.5, 2), R(-1, 1), 0.08);
        } else if (a.role === 'swarm') { // hangs in the air and darts to the next place; the first two keep the rider company for some seconds
          if (a.state === 'gone' || ds < -16 || ds > 85) { if (a.on) free(a); if (a.state !== 'gone' && ds < -16) a.state = 'gone'; continue; }
          const floor = Math.max(env.groundY(env.cx(a.s) + a.u, -a.s), env.waterY ?? -1e9) + 0.9, base = Math.max(floor + 0.4, eye.y - 0.2);
          if (!a.on) { if (!take(a)) continue; a.on = true; a.state = 'hover'; a.timer = -1; a.y = base; a.vs = a.vu = a.vy = 0; a.yaw = r() * 6.28; a.bank = 0; }
          if (a.state === 'hover' && a.k < 3 && ds < 13 && ds > 3 && !soon(p)) { a.state = 'chum'; a.stay = R(5, 8); a.timer = -1; a.side = a.k % 2 ? 1 : -1; }
          const chum = a.state === 'chum', over = chum && plan.rows.some((q) => q.s - p.s < 24 && q.o.s1 > p.s - 3) ? 1.5 : 0; if (chum && ((a.stay -= dt) < 0 || pass)) { a.state = 'off'; a.stay = 1.6; } // higher over obstacles, gone when animals rush by
          if (a.state === 'off' && (a.stay -= dt) < 0) { a.state = 'gone'; continue; }
          if (a.timer < 0) { a.timer = chum ? R(0.35, 0.9) : R(0.5, 1.7); a.to = chum ? [R(4.5, 7), a.side * R(1.3, 2.9), R(-0.1, 1)] : [R(-4, 4), R(-2.4, 2.4), R(-0.8, 1.5)]; }
          const go = a.state === 'off' ? [p.s + 5, p.u + a.side * 9, eye.y + 8] : chum ? [p.s + a.to[0], p.u + a.to[1], eye.y + a.to[2] + over] : [a.home.s + a.to[0], a.home.u + a.to[1], Math.max(floor, base + a.to[2])], k = chum ? 30 : 16, c = 2 * Math.sqrt(k) * 0.8, ride = a.state === 'hover' ? 0 : p.speed;
          a.vs += ((go[0] - a.s) * k - (a.vs - ride) * c) * dt; a.vu += ((go[1] - a.u) * k - (a.vu - (ride ? p.vu : 0)) * c) * dt; a.vy += ((go[2] - a.y) * k - (a.vy - (ride ? p.vy : 0)) * c) * dt; a.s += a.vs * dt; a.u += a.vu * dt; a.y += a.vy * dt;
          a.x = env.cx(a.s) + a.u; a.z = -a.s; const sp = Math.hypot(a.vs, a.vu); if (sp > 1.2) a.yaw = turnTo(a.yaw, Math.PI - Math.atan2(a.vu, a.vs), damp(9, dt)); a.v = sp;
          a.bank += (clamp((ride ? a.vu - p.vu : 0) * -0.12, -0.6, 0.6) - a.bank) * damp(8, dt); a.pitch += ((ride ? 0.22 : clamp(sp * 0.05, 0, 0.35)) - a.pitch) * damp(6, dt); play(a, 'fly', 1, 0.2);
        } else if (a.role === 'dash') {
          if (!a.on) continue; const air = floats(a), wet = a.state === 'breach', herd = a.of > 1; a.at += dt; wayAt(a, a.at, p, 0, O); let x = O.x, y = O.y, z = O.z, tilt = 0; const over = W[1]; a.s = O.s; a.u = O.u;
          wayAt(a, a.at + 0.06, p, 0.06, O); const vx = (O.x - x) / 0.06, vz = Math.min((O.z - z) / 0.06, air ? 99 : -5), side = (O.u - a.u) / 0.06, fs = -vz, l = Math.hypot(fs, side); a.v = Math.hypot(vx, vz); a.yaw = turnTo(a.yaw, Math.atan2(vx, vz), damp(20, dt)); const rise = (O.y - y) / 0.06;
          if (!wet) { berth(a, p, dt); O.u = a.u; if (air) { a.near = 1 - smooth(8, 16, Math.hypot(a.s - p.s, a.u - p.u, y - p.y - 0.55)); tilt = rolled(a.s - p.s, a.u - p.u, y, p); y = O.y + G[3] - G[4]; } a.s += G[0]; a.u = O.u + G[2] - G[1]; x = env.cx(a.s) + a.u; z = -a.s; if (!air) y = env.groundY(x, z); } a.x = x; a.z = z;
          const dist = Math.hypot(x - eye.x, z - eye.z), peak = smooth(a.peak - 0.5, a.peak - 0.1, a.at) * (1 - smooth(a.peak + 0.45, a.peak + 0.8, a.at));
          if (wet) {
            const k = smooth(0, 0.5, a.at) * (1 - smooth(1.2, 1.8, a.at)); a.y = y; a.yaw = Math.PI + a.side * 0.35; a.pitch = (a.info.heavy ? -0.75 : -1.05) * k; play(a, a.info.heavy ? 'idle' : 'swim', 1.6);
            for (let i = Math.floor(dt * (a.at < 1.1 ? 420 : 160) + r()); i > 0 && a.at > 0.2; i--) { const g = r() * 6.283, c = Math.cos(g), q = Math.sin(g), b = 1.6 * a.scale; fx.foam(x + c * b, env.waterY + 0.08, z + q * b, c * 3, q * 3, R(0.2, 0.5) * a.scale); if (r() < 0.7) fx.drop(x + c * b, env.waterY + 0.2, z + q * b, c * R(0.5, 4), R(3, 10), q * R(0.5, 4), R(0.08, 0.26)); }
            if (a.told < 1 && a.at > 0.35) fx.sound('splash', a.b.object, 1);
          } else if (air) { a.y = y; const climb = Math.atan2(rise, a.v); a.pitch += (clamp(-climb * 1.5, -0.9, 0.7) - a.pitch) * damp(9, dt); a.bank += (clamp((side - p.vu * a.near) * 0.07 * (1 - a.near * 0.4) - tilt, -0.9, 0.9) - a.bank) * damp(9, dt); play(a, climb > 0.3 || (herd && a.i % 3 === 0) ? 'fly' : 'glide', 1.3 + a.odd * 0.4, 0.25); if (env.waterY != null && y - env.waterY < 7 && env.groundY(x, z) < env.waterY && r() < dt * 40) fx.drop(x + R(-2, 2), env.waterY + 0.1, z, vx * 0.2, R(1.5, 4), vz * 0.3, R(0.06, 0.14)); }
          else {
            a.gy += (y - a.gy) * damp(14, dt); a.y = a.gy; const leap = !a.info.heavy && a.state !== 'stream' && Math.abs(over) < 4.4; // small ones jump across at the height of the rider's eyes
            if (herd && !a.info.heavy && !leap) a.y += Math.max(0, Math.sin(a.at * 9 + a.odd * 6.28)) * 0.7 * (a.state === 'stream' ? 1 : smooth(4.4, 6, Math.abs(over))); if (leap) { a.y += 2 * (1 - (over / 4.4) ** 2); a.pitch += (clamp(side * over * 0.2 / a.v, -0.5, 0.5) - a.pitch) * damp(12, dt); } else if (!a.info.heavy) a.pitch *= Math.exp(-10 * dt);
            if (Math.abs(over) < 6 && Math.abs(W[0] - 1) < 6) { const d = Math.sign(a.u - p.u), far = d * a.u - Math.max(a.wall, env.corridor(p.s).half - 1.5) - 0.6; if (far > 0) keepOff(a, p, d * (a.u - p.u) + far, dt, d); } // an animal beside the rider is a wall where there is no room for it further out
            play(a, 'run', (leap ? 0.7 : clamp(a.v / (meta(a).runSpeed ?? 12), 0.8, 2.4)) * (herd ? 0.94 + a.odd * 0.12 : 1)); heavySteps(a, dt, dist, herd ? 2 / a.of : 1); if (herd && !a.info.heavy && (a.stepT -= dt) < 0) { a.stepT = 0.22 + a.odd * 0.1; fx.sound('footstep', a.b.object, 0.35, { rate: 1.5 }); }
            if (!leap && r() < dt * (herd ? 12 : 24)) fx.dustAt(x - Math.sin(a.yaw) * a.info.len * 0.2, a.y, z - Math.cos(a.yaw) * a.info.len * 0.2, 2, a.info.heavy ? 1.1 : 0.5, 2.2);
          }
          if (a.i === 0 || (herd && a.i === 3)) tell(a, a.at > a.peak - 0.6, a.at > a.peak - 0.05, air ? 0.32 : wet ? 0.35 : a.state === 'lunge' ? 0.75 : 0.3 + 0.12 * (a.info.heavy ?? -1.2)); bite = peak * (HUNTERS.has(a.id) || !a.info.heavy || wet || air ? 1 : 0.6);
          look = air ? 0.3 : a.state === 'lunge' ? 1 : 0.8; if (a.state === 'lunge') { up = 0.85; lean = 0.13 * peak; } O.s = a.s; O.u = a.u; O.y = a.y; if (a.at > a.peak + 0.4 && (wet ? a.at > 1.9 : unseen(a, O, fs / l, side / l, camera))) { a.b.bite(0); free(a); continue; }
        }
        if (!a.on) continue;
        // Bodies on the ground lean with the slope.
        if (a.role === 'stand' || a.role === 'far' || a.role === 'runner' || a.role === 'rex' || (a.role === 'dash' && a.info.heavy)) { const h = a.info.len * 0.2, sy = env.groundY(a.x + Math.sin(a.yaw) * h, a.z + Math.cos(a.yaw) * h) - env.groundY(a.x - Math.sin(a.yaw) * h, a.z - Math.cos(a.yaw) * h); a.pitch += (clamp(-Math.atan2(sy, 2 * h), -0.3, 0.3) - a.pitch) * damp(5, dt); }
        const o = a.b.object; o.visible = true; o.position.set(a.x, a.y - 0.03, a.z); o.rotation.set(a.pitch + lean, a.yaw, a.bank); o.updateMatrixWorld(true);
        a.b.d.update(a.dead && a.fell && t - a.dead > 1.6 ? 0 : dt, camera);
        const dist = Math.hypot(a.x - eye.x, a.y - eye.y, a.z - eye.z); if (dist < 90) { a.look += (look - a.look) * damp(2.4, dt); a.b.gaze(target, a.yaw, a.look, dt, up, ...(a.role === 'dash' ? [7, a.state === 'lunge' ? 1.7 : 1.25] : [])); if (bite >= 0) a.b.bite(bite); }
      }
    },
    reset() { for (const a of agents) { free(a); if (a.once) { a.once = false; a.role = a.act === 'join' || a.act === 'perch' ? 'stand' : a.role; } a.state = 'wait'; a.timer = a.role === 'escort' ? a.k * 1.1 : 0; if (a.role === 'stand' || a.role === 'far' || a.role === 'swim' || a.role === 'swarm' || a.role === 'rex') { a.s = a.home.s; a.u = a.home.u; a.x = a.home.x; a.z = a.home.z; a.yaw = a.home.yaw; a.again = a.away = 0; } } active = []; turnP = 0; packWait = 0; cue = pass = null; moment = owed = past.length = 0; passed = -99; },
    dispose() { for (const b of bodies) { b.object.removeFromParent(); b.d.release(); } bodies.length = agents.length = 0; },
  };
  function glideTo(a, nx, ny, nz, dt, roll) {
    const vx = nx - a.x, vz = nz - a.z, vy = ny - a.y;
    if (vx * vx + vz * vz > 1e-7 && a.placed) { const y = Math.atan2(vx, vz), dy = Math.atan2(Math.sin(y - a.yaw), Math.cos(y - a.yaw)); a.yaw += dy * damp(5, dt); a.bank += (clamp(-dy / Math.max(dt, 1e-3) * 0.5, -0.9, 0.9) + roll - a.bank) * damp(3, dt); a.pitch += (clamp(-Math.atan2(vy, Math.hypot(vx, vz)), -0.5, 0.5) - a.pitch) * damp(3, dt); } else a.yaw = Math.PI;
    a.placed = true; a.x = nx; a.y = ny; a.z = nz;
  }
  for (const a of agents) { a.slot = () => { const free = SLOT.map((q, j) => j).filter((j) => !agents.some((b) => b !== a && b.role === 'escort' && b.on && b.j === j)); if (!free.length) return false; const j = free.find((j) => a.side && a.side === Math.sign(SLOT[j][0])) ?? free[0]; [a.px, a.py, a.ds] = SLOT[j]; a.j = j; a.sd = Math.sign(a.px); a.dive = R(2, 5); a.cross = 0; return true; }; a.home ??= { s: a.s, u: a.u, x: a.x, z: a.z, yaw: a.yaw }; }
  return herd;
}
