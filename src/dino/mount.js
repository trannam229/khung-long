// The animal under the player: joins tack and rider to its skeleton and adds motion on top of the clips.
// Three builds share this file: winged animals ('mount'), the flippered plesiosaur ('mount_sea') and any species with a <species>_gear.glb ('ride_<species>', on land or in the sea).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOVES } from './strikes.js';
import { createRider } from './rider.js';

const RAD = Math.PI / 180, MAX_RATE = 2.2, BOW = 1.9;                                      // BOW: metres that a head with a rider on it goes down to duck

/** Leather, cloth and metal: the skin program without skin tint and glow, with metalness from the blue channel. */
function gearMaterial(skinMaterial, src, meta, leather) {
  const m = skinMaterial(src, meta, leather, 0.5), skin = m.onBeforeCompile;
  m.metalnessMap = src.roughnessMap; m.metalness = 1;
  m.customProgramCacheKey = () => 'dino-gear';
  m.onBeforeCompile = (s, r) => { skin(s, r); s.fragmentShader = s.fragmentShader.replaceAll('texelRoughness.b', '0.0'); };
  return m;
}

/** Bones that only the tack knows (saddle, hands, POV on a ground species) are hung under the animal's bone of the same parent name. */
function adopt(node, b) {
  if (b[node.name] || !node.parent) return b[node.name];
  const parent = adopt(node.parent, b); if (!parent) return undefined;
  const x = new THREE.Bone(); x.name = node.name; x.position.copy(node.position); x.quaternion.copy(node.quaternion); parent.add(x); return (b[node.name] = x);
}

// Species that carry the rider on top of the head instead of the back. seat: where the handles stand, metres of the species' file, a little inside the skull. eye: moves the rider's eye from where the gear file has it (y, z).
// up: carriage of the neck at a walk, bow: what a lowered neck adds to it, degrees for each bone from the shoulders on. The head turns back by the sum, so it always looks ahead. straps: middle (y, z) and half width of the two bands of the bridle.
const CROWN = { ride_brachiosaurus: { seat: [0, 13.9, 5.72], eye: [0.2, -0.02], up: [14, 8, 4, 0, -4, -4, -2], bow: [26, 20, 12, 2, -8, -10, -8], straps: [[13.95, 5.66, 0.07], [13.68, 6.88, 0.026]] } };

/** Of a tack made for the back only the handles, hands and sleeves go up to the head: pad, straps and reins stay with the skin of the back and would be torn. */
function keepRigid(geometry, bones) {
  const { skinIndex: j, skinWeight: w } = geometry.attributes, old = geometry.index, mine = bones.map((x) => /^(saddle|rider_)/.test(x.name)), on = (v) => { let a = 0; for (let k = 0; k < 4; k++) if (mine[j.getComponent(v, k)]) a += w.getComponent(v, k); return a > 0.99; }, index = [];
  for (let i = 0; i < old.count; i += 3) { const f = [old.getX(i), old.getX(i + 1), old.getX(i + 2)]; if (f.every(on)) index.push(...f); }
  geometry.setIndex(index);
}

/** Headgear in the space of the head bone: a strap round the skull at the handles and one round the snout, laid on the skin of the rest pose, and a rein from each hand (h) to the snout. */
function bridle(skin, at, [skull, snout], h, leather) {
  const p = skin.geometry.attributes.position, parts = [], band = ([y, z, half]) => {
    const far = new Array(40).fill(0); for (let i = 0; i < p.count; i++) { if (Math.abs(p.getZ(i) - z) > 0.05) continue; const x = p.getX(i), v = p.getY(i) - y, l = Math.hypot(x, v); if (l > 0.7) continue; const k = Math.round(Math.atan2(v, x) / Math.PI * 20 + 40) % 40; far[k] = Math.max(far[k], l); }
    const r = far.map((f, i) => (f + far[(i + 1) % 40] + far[(i + 39) % 40]) / 3 + 0.012), ring = r.map((l, i) => new THREE.Vector3(Math.cos(i * Math.PI / 20) * l, y - at.y + Math.sin(i * Math.PI / 20) * l, 0));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 80, 0.012, 8, true); g.scale(1, 1, half / 0.012); g.computeVertexNormals(); g.translate(0, 0, z - at.z); parts.push(g); return ring;
  };
  band(skull); const ring = band(snout);
  for (const e of [1, -1]) { const from = new THREE.Vector3(e * (h.x - 0.05), h.y - 0.03, h.z + 0.08), to = ring[e > 0 ? 3 : 17].clone(); to.z = snout[1] - at.z; parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, new THREE.Vector3(e * 0.3, 0.14, 0.12), new THREE.Vector3(e * 0.27, -0.14, 0.55), to]), 40, 0.011, 6)); } // round the brow
  const g = mergeGeometries(parts), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 0.4);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#4b2a18', roughness: 0.62, normalMap: leather })); m.name = 'bridle'; m.receiveShadow = true; return m;
}

export function createMount(d, src, proxy, leather, skinMaterial, inPass, sphere) {
  const winged = !!d.bones.wing_l1;                                                        // asked before the tack adds its own bones: the plesiosaur wears the gear of the winged mount
  const b = d.bones, { scale = 1, pose = {} } = src.parent.userData.ride ?? {}, ground = !d.actions.fly, sea = ground && !!d.actions.swim, gait = sea ? d.actions.swim : d.actions.run;   // gait: the clip that carries a ground or sea species
  if (!src.geometry.userData.ready) { const mask = src.geometry.attributes._mask; for (let i = 0; i < mask.count; i++) mask.setZ(i, 1); src.geometry.userData.ready = true; }  // z = 1: no skin tint
  for (const x of src.skeleton.bones) adopt(x, b);
  const crown = CROWN[d.id]; if (crown) { const seat = new THREE.Vector3(...crown.seat); for (let x = b.head; x; x = x.parent) if (x.isBone) seat.sub(x.position); b.head.add(b.saddle); b.saddle.position.copy(seat); for (const g of [src.geometry, proxy.geometry]) if (!g.userData.rigid) { keepRigid(g, src.skeleton.bones); g.userData.rigid = true; } let skin; d.object.traverse((o) => { if (o.isSkinnedMesh) skin ??= o; }); b.head.add(bridle(skin, new THREE.Vector3(...crown.seat).sub(seat), crown.straps, b.rider_hand_l.position.clone().add(seat), leather)); }
  const mesh = new THREE.SkinnedMesh(src.geometry, gearMaterial(skinMaterial, src.material, { ...src.parent.userData }, leather));
  mesh.name = 'gear';
  mesh.bind(new THREE.Skeleton(src.skeleton.bones.map((x) => b[x.name]), src.skeleton.boneInverses), src.bindMatrix);
  const caster = new THREE.SkinnedMesh(proxy.geometry, mesh.material); caster.name = 'gear-shadow'; caster.bind(mesh.skeleton, mesh.bindMatrix);
  inPass(mesh, sphere, (shadow) => !shadow); inPass(caster, sphere, (shadow) => shadow); d.object.add(mesh, caster);
  const skins = []; d.object.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
  let meta = d.meta; const object = new THREE.Group(), tilt = new THREE.Group(); object.name = d.id; object.add(tilt); tilt.add(d.object);                      // tilt: turns and leaps of the whole animal in a skill
  if (ground) { d.object.scale.setScalar(scale); meta = { ...meta, scale, length: meta.length * scale, height: meta.height * scale, runSpeed: meta.runSpeed * scale, walkSpeed: meta.walkSpeed * scale }; }

  const pick = (...names) => names.map((n) => b[n]).filter(Boolean), series = (p, n = 9) => pick(...Array.from({ length: n }, (_, i) => p + (i + 1))), pair = (l, r = l.replace('_l', '_r')) => pick(l, r);
  const s = { bank: 0, pitch: 0, flap: 0, lean: 0, air: 0, low: 0, bow: 0 }, neck = series('neck'), tail = series('tail'), spine = series('spine'), L = winged ? series('wing_l', 4) : [], R = winged ? series('wing_r', 4) : [];
  const front = [1, 2, 3].flatMap((i) => pair(`front${i}_l`)), rear = [1, 2, 3].flatMap((i) => pair(`rear${i}_l`));
  const webs = winged ? [2, 3, 4, 5, 6].flatMap((i) => pair(`web${i}_l`)) : [], joint = (i) => (L[i] && R[i] ? [L[i], R[i]] : []);
  // Parts of a skill move. Left and right mirror each other: y and z change sign on the right side.
  const PART = { neck, tail, spine, head: [b.head], jaw: pick('jaw'), arm: joint(0), elbow: joint(1), wrist: joint(2), finger: joint(3), front: front.slice(0, 2), fronttip: front.slice(2, 4), rear: rear.slice(0, 2), hips: [b.hips], thigh: pick('thigh_l', 'thigh_r', 'leg1_l', 'leg1_r'), shin: pick('shin_l', 'shin_r', 'leg2_l', 'leg2_r'), foot: pick('foot_l', 'foot_r', 'leg3_l', 'leg3_r'), foreleg: pick('arm1_l', 'arm1_r'), foreshin: pick('arm2_l', 'arm2_r'), uparm: ground ? pair('uparm_l') : [], forearm: ground ? pair('forearm_l') : [], hand: ground ? pair('hand_l') : [] /* on a winged mount these two are the rider's */ }, ONE = { neck: 1, tail: 1, spine: 1, head: 1, jaw: 1, hips: 1 };
  // The mixer skips tracks whose value did not change, so the clip's own pose is kept here and restored before every step: offsets never pile up.
  const moved = [...new Set([...Object.values(PART).flat(), ...L, ...R, ...webs, ...front, ...rear])], clip = moved.map((x) => x.quaternion.clone()), hips = b.hips, hipY = { v: hips.position.y };
  // The seat changes the carriage of the neck for good (crest and horns below the horizon): degrees per bone from the gear file.
  const carriage = Object.entries(crown ? {} : pose).filter(([n]) => b[n]).map(([n, v]) => [b[n], new THREE.Quaternion().setFromEuler(new THREE.Euler(v[0] * RAD, v[1] * RAD, v[2] * RAD, 'YXZ'))]), still = new THREE.Vector3(), now = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  // The long neck of a species with the rider on its head: k = 0 carried high, 1 bowed low. drops: metres the seat has come down at k = 0, 1/8 .. 1.
  const drops = [], carry = (k) => { let sum = 0; neck.forEach((x, i) => { const a = crown.up[i] + crown.bow[i] * k; sum += a; x.rotateX(a * RAD); }); b.head.rotateX(-sum * RAD); };
  const seatAt = (v) => { b.saddle.updateWorldMatrix(true, false); return object.worldToLocal(v.setFromMatrixPosition(b.saddle.matrixWorld)); };
  const bowFor = (m) => { let i = 1; while (i < 8 && drops[i] < m) i++; return Math.min(1, Math.max(0, (i - 1 + (m - drops[i - 1]) / (drops[i] - drops[i - 1])) / 8)); };
  if (crown) for (let i = 8; i >= 0; i--) { const was = [...neck, b.head].map((x) => x.quaternion.clone()); carry(i / 8); drops[i] = seatAt(still).y; if (!i) { const eye = b.POV, from = src.skeleton.bones.find((x) => x.name === 'saddle').getWorldPosition(now); eye.position.sub(from).add(d.object.worldToLocal(object.localToWorld(now.copy(still)))); eye.position.y += crown.eye[0]; eye.position.z += crown.eye[1]; } [...neck, b.head].forEach((x, q) => x.quaternion.copy(was[q])); }
  if (crown) { const top = drops[0]; for (let i = 0; i <= 8; i++) drops[i] = top - drops[i]; } else if (ground) { object.updateMatrixWorld(true); seatAt(still); }
  const restore = () => { for (let i = 0; i < moved.length; i++) moved[i].quaternion.copy(clip[i]); hips.position.y = hipY.v; }, keep = () => { for (let i = 0; i < moved.length; i++) clip[i].copy(moved[i].quaternion); hipY.v = hips.position.y; };
  const ease = (k, to, dt, r) => { s[k] += ((to ?? 0) - s[k]) * (1 - Math.exp(-dt * r)); };
  const turn = (part, x, y, z, only = 0) => { const a = PART[part], n = a.length; if (!n) return; if (ONE[part]) for (let i = 0; i < n; i++) { a[i].rotateX(x * RAD / n); a[i].rotateY(y * RAD / n); a[i].rotateZ(z * RAD / n); } else for (let i = 0; i < 2; i++) { const m = i ? -1 : 1; if (only === -m) continue; a[i].rotateX(x * RAD); a[i].rotateY(m * y * RAD); a[i].rotateZ(m * z * RAD); } };
  const sink = (share) => { hips.position.y -= share * (d.meta.height ?? 2); };             // the body goes down by a share of the animal's height
  // Skill: blows that are still running (a new one starts while the last one swings out), the stance between them, and what both do to the whole body (metres, degrees).
  const blows = [], guard = { move: null, on: false, w: 0, t: 0, a: 0, from: 0 }, shift = new THREE.Vector3(), lean3 = new THREE.Vector3(), spinE = new THREE.Euler(0, 0, 0, 'YXZ'), middle = new THREE.Vector3(0, hips.position.y * (ground ? scale : 1), 0);
  const P = { turn, sink, grip: false, body(x, y, z, rx, ry, rz) { shift.x += x * meta.length; shift.y += y * meta.length; shift.z += z * meta.length; lean3.x += rx; lean3.y += ry; lean3.z += rz; } };
  const WING = [0.16, 0.08, 0.05, 0.04], nk = neck.length, n4 = 4 / nk;
  // The rider's body belongs to the saddle like the gloves and sleeves: it is placed by the left hand, so that its arms end where the sleeves begin.
  const rider = createRider(leather), wrist = (ground ? b.rider_hand_l : b.hand_l).position, k1 = ground ? 1 / scale : 1; rider.object.position.set(0, wrist.y + 0.26 * k1, wrist.z - 0.37 * k1); rider.object.scale.setScalar(k1); b.saddle.add(rider.object);
  let t = 0, state = '', acts = null;
  const mount = {
    film: 0,                                                                               // 0 = seen from the saddle, 1 = from outside, set by rig.js: only then the body may leave its place under the rider's eye
    perch: crown ? new THREE.Vector3() : null, bow: 0,                                     // how far the head that carries the rider is from its rest position; metres of it that the neck is bowed on purpose
    object, pov: d.object.getObjectByName('POV'), bones: b, meta, actions: sea ? { ...d.actions, fly: gait } : d.actions, mixer: d.mixer,
    /** Ground species have no jump and duck clips: the gallop slows down or runs on while update() tucks the body. */
    play(name, opt = {}) {
      restore(); state = name; acts = null;                                                             // the first play() already steps the mixer
      if (!ground) d.play(name, opt);
      else if (sea) d.play(name === 'glide' && d.actions.glide ? 'glide' : d.actions[name] ? name : 'swim', opt);
      else if (name === 'jump') { if (d.actions.run.isRunning()) d.actions.run.timeScale = 0.35; else d.play('run', { ...opt, rate: 0.35 }); }
      else if (name === 'duck') { if (!d.actions.run.isRunning()) d.play('run', opt); else if (d.actions.run.timeScale < 0.6) d.actions.run.timeScale = 1; }
      else { const loop = d.actions[name] ? name : 'run'; d.play(loop, { ...opt, rate: Math.min(MAX_RATE, opt.rate ?? 1) }); }
      keep(); return this;
    },
    /** One blow of a skill move (strikes.js) on top of the clip. at: seconds until it has to land, side: 1 = from the left. Unknown kinds do nothing. */
    strike(kind, { at, side = 1 } = {}) {
      const m = Object.hasOwn(MOVES, kind) ? MOVES[kind] : null; if (!m) return this; const wind = m.secs * m.hit; if (blows.length > 2) blows.shift(); blows.push({ m, u: 0, side, rate: m.hit / Math.min(wind * 2.6, Math.max(0.16, at ?? wind)) });
      if (m.clip && !ground && state !== m.clip && d.actions[m.clip]) { acts = state; restore(); d.play(m.clip, { fade: 0.14 }); keep(); } return this;   // on the ground the wings open for the stroke
    },
    /** The blow that is under way lands now. */
    impact() { const h = blows.at(-1); if (h && h.u < h.m.hit) h.u = h.m.hit; },
    /** The stance of a skill, for as long as it lasts; null ends it. */
    stance(kind) { const m = kind && MOVES[kind]; if (m) { if (guard.move !== m || !guard.on) guard.a = guard.t = 0; guard.move = m; } else if (guard.on) guard.from = guard.a; guard.on = !!m; if (!m) P.grip = false; },
    grip(v) { P.grip = v; },
    /** A coat of src/skins.js on the animal; tack and rider keep theirs. */
    skin(id) { d.skin(id); return this; },
    /** Smoothed inputs: bank (+ right), pitch (+ up), lean -1..1, flap 0..1, bow: metres by which a head with a rider on it is carried lower than it could be. */
    update(dt, { bank, pitch, flap, lean, bow = 0 } = {}) {
      for (const m of skins) m.frustumCulled = true;                                       // the game switches culling off for the mount, but culling is what separates view and shadow meshes
      ease('bank', bank, dt, 7); ease('pitch', pitch, dt, 6); ease('flap', flap, dt, 10); ease('lean', lean, dt, 7); t += dt;
      if (d.actions.fly) d.actions.fly.timeScale = 1 + 0.7 * s.flap;
      if (acts !== null && !blows.length) mount.play(acts, { fade: 0.2 });
      tilt.position.set(0, 0, 0); tilt.quaternion.identity(); shift.set(0, 0, 0); lean3.set(0, 0, 0); restore(); d.update(dt); keep();
      // Bones have identity rest rotation: X = nose down, Y = left, Z = roll. The animal looks into the turn, so the beak shows beside the crest.
      for (let i = 0; i < carriage.length; i++) carriage[i][0].quaternion.multiply(carriage[i][1]);
      if (ground) {
        ease('air', state === 'jump' ? 1 : 0, dt, 9); ease('low', state === 'duck' ? 1 : 0, dt, 9);
        const low = crown ? 0 : s.low, lift = -s.pitch * 14 - 5 * s.air + 9 * low;
        if (crown) { const to = Math.min(drops[8], bow + (state === 'duck' ? BOW : 0)); if (t <= dt) s.bow = to; ease('bow', to, dt, 5.5); carry(bowFor(s.bow)); mount.bow = s.bow; }
        turn('neck', lift, -s.bank * 24 - s.lean * 5, -s.lean * 4); turn('head', -s.pitch * 6 + 2 * s.air - 6 * low, -s.bank * 14 - s.lean * 3, s.bank * 7);
        turn('spine', -4 * s.air + 2 * s.low, -s.bank * 5, 0); turn('tail', 5 * s.air - 4 * s.low, s.bank * 22 + s.lean * 6, 0); sink(0.05 * s.low - 0.02 * s.air);
        if (sea) for (let i = 0; i < front.length; i++) { const sd = i & 1 ? -1 : 1, k = i < 2 ? 1 : 0.5; front[i].rotateX(k * (sd * s.bank * 0.24 - s.pitch * 0.16)); rear[i]?.rotateX(k * (sd * s.bank * 0.18 + s.pitch * 0.20)); }
      } else {
        for (const k of neck) { k.rotateX(s.pitch * -0.075 * n4); k.rotateY((-s.bank * 0.125 - s.lean * 0.02) * n4); k.rotateZ(s.lean * -0.03 * n4); }
        b.head.rotateX(s.pitch * -0.12); b.head.rotateY(-s.bank * 0.28 - s.lean * 0.05); b.head.rotateZ(s.bank * 0.22);
        if (L.length) {
          for (let i = 0; i < 4; i++) { const w = WING[i] * s.bank; L[i].rotateZ(-w); R[i].rotateZ(-w); L[i].rotateX(w * 0.5); R[i].rotateX(-w * 0.5); }
          for (let i = 0; i < webs.length; i++) webs[i].rotateX((Math.sin(t * (17 + (i >> 1) * 3.1) + i * 2.4) + 0.6 * Math.sin(t * (31 + i * 1.7) + i)) * 0.010 * (1 + (i >> 1) * 0.35));   // airflow shivers through the free edge
        } else {                                                                           // flippers as control planes: opposite twist rolls the body, equal twist lifts or sinks it, the tail trails out of the turn
          for (let i = 0; i < 6; i++) { const sd = i & 1 ? -1 : 1, k = i < 2 ? 1 : 0.5; front[i].rotateX(k * (sd * s.bank * 0.24 - s.pitch * 0.16)); front[i].rotateZ(k * -s.bank * 0.15); rear[i].rotateX(k * (sd * s.bank * 0.18 + s.pitch * 0.20)); rear[i].rotateZ(k * -s.bank * 0.10); }
          for (const x of tail) { x.rotateY(s.bank * 0.12); x.rotateX(s.pitch * 0.05); }
        }
      }
      guard.w += ((guard.on ? 1 : 0) - guard.w) * (1 - Math.exp(-dt * 7)); guard.t += dt;
      if (guard.move?.rate) { if (guard.on) guard.a += dt * guard.move.rate; else guard.a += (Math.ceil(guard.from - 0.15) - guard.a) * (1 - Math.exp(-dt * 7)); }        // a spin ends on a full turn
      if (guard.w > 0.004) guard.move?.hold?.(guard.w, guard.t, P, guard.a);
      for (const h of blows) { h.u += dt * (h.u < h.m.hit ? h.rate : 1 / h.m.secs); if (h.u < 1) h.m.strike(h.u, P, h.side); } for (let i = blows.length; i--;) if (blows[i].u >= 1) blows.splice(i, 1);
      if (crown) { object.getWorldQuaternion(q0); b.head.getWorldQuaternion(q1).premultiply(q0.invert()).slerp(q2.identity(), 0.65); b.head.parent.getWorldQuaternion(q2).premultiply(q0); b.head.quaternion.copy(q2.invert().multiply(q1)); } // whatever the neck does, the head stays nearly level under the rider
      if (ground) {                                                                        // the rider's eye does not follow the saddle: most of the sway of a big body is taken out under it
        seatAt(now).sub(d.object.position); mount.perch?.subVectors(now, still);               // on the head it is held completely: rig.js moves the eye along with the perch
        d.object.position.subVectors(still, now).multiplyScalar((crown ? 1 : 0.85) * (1 - mount.film)); // from outside the feet stay on the ground
      }
      rider.object.visible = mount.film > 0.3; if (rider.object.visible) rider.update(dt);
      if (mount.film > 0) { tilt.quaternion.slerp(q0.setFromEuler(spinE.set(lean3.x * RAD, lean3.y * RAD, lean3.z * RAD)), mount.film); tilt.position.copy(shift).multiplyScalar(mount.film).add(middle).sub(now.copy(middle).applyQuaternion(tilt.quaternion)); }
    },
  };
  return mount;
}
