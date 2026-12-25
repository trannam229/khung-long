// The animal under the player: joins tack and rider to its skeleton and adds motion on top of the clips.
// Three builds share this file: winged animals ('mount'), the flippered plesiosaur ('mount_sea') and any species with a <species>_gear.glb ('ride_<species>', on land or in the sea).
import * as THREE from 'three';

const RAD = Math.PI / 180, MAX_RATE = 2.2;
const ramp = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** 0 before a, up to 1 at b, holds to c, back to 0 at d. */
const pulse = (x, a, b, c, d) => ramp(a, b, x) * (1 - ramp(c, d, x));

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

// Skill moves: angles in degrees over the whole neck / spine / head / jaw, + x = nose down. u = 0..1 over the time of the move. turn(part, x, y, z) spreads an angle over the bones of a part; missing parts are skipped.
const STRIKES = {
  bite(u, turn) {                                                                          // coil, lunge with the head thrown up and the jaws open, shut at 55 %, shake
    const back = pulse(u, 0, 0.16, 0.22, 0.40), out = pulse(u, 0.20, 0.44, 0.72, 1), jaw = pulse(u, 0.10, 0.34, 0.47, 0.55), shut = pulse(u, 0.49, 0.56, 0.62, 0.86), shake = Math.sin(u * 62) * pulse(u, 0.55, 0.62, 0.76, 0.95);
    turn('spine', 2 * out - 2 * back, 0, 0); turn('neck', 5 * out - 8 * back, 9 * shake, 0); turn('head', -22 * jaw + 3 * shut - 4 * back, 12 * shake, 9 * shake); turn('jaw', 40 * jaw, 0, 0);
  },
  ram(u, turn, sink) {                                                                     // horns level and held, then tossed up
    const low = pulse(u, 0, 0.22, 0.58, 0.74), toss = pulse(u, 0.60, 0.76, 0.82, 1), shake = Math.sin(u * 75) * pulse(u, 0.2, 0.3, 0.5, 0.62);
    turn('spine', 4 * low - 5 * toss, 0, 0); turn('neck', 14 * low - 14 * toss, 0, 0.8 * shake); turn('head', -3 * low - 16 * toss, 0, 1.2 * shake); sink(0.01 * low);
  },
  horn(u, turn) {                                                                          // head thrown up, long call through the crest
    const up = pulse(u, 0, 0.20, 0.82, 1), v = Math.sin(u * 140) * pulse(u, 0.2, 0.3, 0.7, 0.85);
    turn('spine', -4 * up, 0, 0); turn('neck', -15 * up, 0.8 * v, 0); turn('head', -4 * up, 0, 0.8 * v); turn('jaw', (15 + 1.5 * v) * pulse(u, 0.16, 0.28, 0.74, 0.88), 0, 0);
  },
  pounce(u, turn, sink) {                                                                  // crouch, then everything stretches forward
    const low = pulse(u, 0, 0.20, 0.28, 0.44), long = pulse(u, 0.32, 0.50, 0.80, 1);
    turn('spine', 5 * low - 6 * long, 0, 0); turn('neck', -12 * low + 22 * long, 0, 0); turn('head', 8 * low - 14 * long, 0, 0); turn('jaw', 24 * pulse(u, 0.36, 0.52, 0.76, 0.86), 0, 0); turn('tail', -10 * low + 8 * long, 0, 0); sink(0.03 * low);
  },
  stomp(u, turn, sink) {                                                                   // the front rears up, hangs, and comes down on both forefeet
    const up = pulse(u, 0, 0.34, 0.44, 0.56), hit = pulse(u, 0.50, 0.58, 0.64, 0.90);
    turn('hips', -9 * up + 2.5 * hit, 0, 0); turn('thigh', 9 * up - 2.5 * hit, 0, 0); turn('spine', -4 * up + 2 * hit, 0, 0); turn('foreleg', -34 * up, 0, 0); turn('foreshin', 46 * up, 0, 0); turn('neck', 15 * up + 4 * hit, 0, 0); turn('head', 6 * up - 4 * hit, 0, 0); sink(0.012 * hit);
  },
  sprint(u, turn, sink) { const w = pulse(u, 0, 0.12, 0.86, 1); turn('spine', 4 * w, 0, 0); turn('neck', 13 * w, 0, 0); turn('head', -13 * w, 0, 0); turn('tail', -5 * w, 0, 0); sink(0.015 * w); },
  gust(u, turn) {                                                                          // both wings high, one huge stroke down and forward
    const up = pulse(u, 0, 0.30, 0.36, 0.52), dn = pulse(u, 0.38, 0.58, 0.68, 1);
    turn('arm', 0, -10 * dn, 34 * up - 40 * dn); turn('elbow', 0, 0, 12 * up - 10 * dn); turn('wrist', 0, 0, 10 * up - 12 * dn); turn('spine', -4 * up + 6 * dn, 0, 0); turn('neck', -8 * up + 6 * dn, 0, 0); turn('jaw', 16 * pulse(u, 0.34, 0.46, 0.62, 0.8), 0, 0);
  },
  dive(u, turn) { const w = pulse(u, 0, 0.16, 0.84, 1); turn('arm', 0, 22 * w, 5 * w); turn('elbow', 0, -34 * w, 0); turn('finger', 0, 40 * w, 0); turn('neck', 9 * w, 0, 0); turn('head', -5 * w, 0, 0); },
  whirl(u, turn) { const w = pulse(u, 0, 0.15, 0.85, 1), a = u * Math.PI * 4, c = Math.cos(a), s = Math.sin(a); turn('arm', 6 * s * w, 16 * c * w, 26 * s * w); turn('wrist', 0, 6 * c * w, 14 * Math.sin(a - 0.7) * w); turn('neck', -4 * s * w, 0, 0); turn('front', 8 * s * w, 16 * c * w, 26 * s * w); },
  spin(u, turn) { const w = pulse(u, 0, 0.14, 0.84, 1); turn('front', 6 * w, 48 * w, -8 * w); turn('fronttip', 0, 12 * w, 0); turn('rear', 0, 34 * w, 0); turn('neck', 3 * w, 0, 0); turn('tail', 0, 14 * w * Math.sin(u * 40), 0); },
};

export function createMount(d, src, proxy, leather, skinMaterial, inPass, sphere) {
  const winged = !!d.bones.wing_l1;                                                        // asked before the tack adds its own bones: the plesiosaur wears the gear of the winged mount
  const b = d.bones, { scale = 1, pose = {} } = src.parent.userData.ride ?? {}, ground = !d.actions.fly, sea = ground && !!d.actions.swim, gait = sea ? d.actions.swim : d.actions.run;   // gait: the clip that carries a ground or sea species
  if (!src.geometry.userData.ready) { const mask = src.geometry.attributes._mask; for (let i = 0; i < mask.count; i++) mask.setZ(i, 1); src.geometry.userData.ready = true; }  // z = 1: no skin tint
  for (const x of src.skeleton.bones) adopt(x, b);
  const mesh = new THREE.SkinnedMesh(src.geometry, gearMaterial(skinMaterial, src.material, { ...src.parent.userData }, leather));
  mesh.name = 'gear';
  mesh.bind(new THREE.Skeleton(src.skeleton.bones.map((x) => b[x.name]), src.skeleton.boneInverses), src.bindMatrix);
  const caster = new THREE.SkinnedMesh(proxy.geometry, mesh.material); caster.name = 'gear-shadow'; caster.bind(mesh.skeleton, mesh.bindMatrix);
  inPass(mesh, sphere, (shadow) => !shadow); inPass(caster, sphere, (shadow) => shadow); d.object.add(mesh, caster);
  const skins = []; d.object.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
  let object = d.object, meta = d.meta;
  if (ground) { object = new THREE.Group(); object.name = d.id; d.object.scale.setScalar(scale); object.add(d.object); meta = { ...meta, scale, length: meta.length * scale, height: meta.height * scale, runSpeed: meta.runSpeed * scale, walkSpeed: meta.walkSpeed * scale }; }

  const pick = (...names) => names.map((n) => b[n]).filter(Boolean), series = (p, n = 9) => pick(...Array.from({ length: n }, (_, i) => p + (i + 1))), pair = (l, r = l.replace('_l', '_r')) => pick(l, r);
  const s = { bank: 0, pitch: 0, flap: 0, lean: 0, air: 0, low: 0 }, neck = series('neck'), tail = series('tail'), spine = series('spine'), L = winged ? series('wing_l', 4) : [], R = winged ? series('wing_r', 4) : [];
  const front = [1, 2, 3].flatMap((i) => pair(`front${i}_l`)), rear = [1, 2, 3].flatMap((i) => pair(`rear${i}_l`));
  const webs = winged ? [2, 3, 4, 5, 6].flatMap((i) => pair(`web${i}_l`)) : [], joint = (i) => (L[i] && R[i] ? [L[i], R[i]] : []);
  // Parts of a skill move. Left and right mirror each other: y and z change sign on the right side.
  const PART = { neck, tail, spine, head: [b.head], jaw: pick('jaw'), arm: joint(0), elbow: joint(1), wrist: joint(2), finger: joint(3), front: front.slice(0, 2), fronttip: front.slice(2, 4), rear: rear.slice(0, 2), hips: [b.hips], thigh: pick('thigh_l', 'thigh_r', 'leg1_l', 'leg1_r'), foreleg: pick('arm1_l', 'arm1_r'), foreshin: pick('arm2_l', 'arm2_r') }, BOTH = { arm: 1, elbow: 1, wrist: 1, finger: 1, front: 1, fronttip: 1, rear: 1, thigh: 1, foreleg: 1, foreshin: 1 };
  // The mixer skips tracks whose value did not change, so the clip's own pose is kept here and restored before every step: offsets never pile up.
  const moved = [...new Set([...neck, b.head, ...PART.jaw, ...L, ...R, ...webs, ...front, ...rear, ...spine, ...tail, b.hips, ...PART.thigh, ...PART.foreleg, ...PART.foreshin])], clip = moved.map((x) => x.quaternion.clone()), hips = b.hips, hipY = { v: hips.position.y };
  // The seat changes the carriage of the neck for good (crest and horns below the horizon): degrees per bone from the gear file.
  const carriage = Object.entries(pose).filter(([n]) => b[n]).map(([n, v]) => [b[n], new THREE.Quaternion().setFromEuler(new THREE.Euler(v[0] * RAD, v[1] * RAD, v[2] * RAD, 'YXZ'))]), still = new THREE.Vector3(), now = new THREE.Vector3();
  if (ground) { object.updateMatrixWorld(true); object.worldToLocal(still.setFromMatrixPosition(b.saddle.matrixWorld)); }
  const restore = () => { for (let i = 0; i < moved.length; i++) moved[i].quaternion.copy(clip[i]); hips.position.y = hipY.v; }, keep = () => { for (let i = 0; i < moved.length; i++) clip[i].copy(moved[i].quaternion); hipY.v = hips.position.y; };
  const ease = (k, to, dt, r) => { s[k] += ((to ?? 0) - s[k]) * (1 - Math.exp(-dt * r)); };
  const turn = (part, x, y, z) => { const a = PART[part], n = a.length; if (!n) return; if (BOTH[part]) { a[0].rotateX(x * RAD); a[0].rotateY(y * RAD); a[0].rotateZ(z * RAD); a[1].rotateX(x * RAD); a[1].rotateY(-y * RAD); a[1].rotateZ(-z * RAD); } else for (let i = 0; i < n; i++) { a[i].rotateX(x * RAD / n); a[i].rotateY(y * RAD / n); a[i].rotateZ(z * RAD / n); } };
  const sink = (share) => { hips.position.y -= share * (d.meta.height ?? 2); };             // the body goes down by a share of the animal's height
  const hit = { fn: null, t: 0, secs: 1 }, WING = [0.16, 0.08, 0.05, 0.04], nk = neck.length, n4 = 4 / nk;
  let t = 0, state = '';
  const mount = {
    object, pov: d.object.getObjectByName('POV'), bones: b, meta, actions: sea ? { ...d.actions, fly: gait } : d.actions, mixer: d.mixer,
    /** Ground species have no jump and duck clips: the gallop slows down or runs on while update() tucks the body. */
    play(name, opt = {}) {
      restore(); state = name;                                                             // the first play() already steps the mixer
      if (!ground) d.play(name, opt);
      else if (sea) d.play(name === 'glide' && d.actions.glide ? 'glide' : d.actions[name] ? name : 'swim', opt);
      else if (name === 'jump') { if (d.actions.run.isRunning()) d.actions.run.timeScale = 0.35; else d.play('run', { ...opt, rate: 0.35 }); }
      else if (name === 'duck') { if (!d.actions.run.isRunning()) d.play('run', opt); else if (d.actions.run.timeScale < 0.6) d.actions.run.timeScale = 1; }
      else { const loop = d.actions[name] ? name : 'run'; d.play(loop, { ...opt, rate: Math.min(MAX_RATE, opt.rate ?? 1) }); }
      keep(); return this;
    },
    /** A skill move on top of the clip, eased in and out over secs: see STRIKES. Unknown kinds do nothing. */
    strike(kind, secs = 1) { const fn = Object.hasOwn(STRIKES, kind) ? STRIKES[kind] : null; if (fn) { hit.fn = fn; hit.t = 0; hit.secs = Math.max(0.1, secs); } return this; },
    /** A coat of src/skins.js on the animal; tack and rider keep theirs. */
    skin(id) { d.skin(id); return this; },
    /** Smoothed inputs: bank (+ right), pitch (+ up), lean -1..1, flap 0..1. */
    update(dt, { bank, pitch, flap, lean } = {}) {
      for (const m of skins) m.frustumCulled = true;                                       // the game switches culling off for the mount, but culling is what separates view and shadow meshes
      ease('bank', bank, dt, 7); ease('pitch', pitch, dt, 6); ease('flap', flap, dt, 10); ease('lean', lean, dt, 7); t += dt;
      if (d.actions.fly) d.actions.fly.timeScale = 1 + 0.7 * s.flap;
      restore(); d.update(dt); keep();
      // Bones have identity rest rotation: X = nose down, Y = left, Z = roll. The animal looks into the turn, so the beak shows beside the crest.
      for (let i = 0; i < carriage.length; i++) carriage[i][0].quaternion.multiply(carriage[i][1]);
      if (ground) {
        ease('air', state === 'jump' ? 1 : 0, dt, 9); ease('low', state === 'duck' ? 1 : 0, dt, 9);
        const lift = -s.pitch * 14 - 5 * s.air + 9 * s.low;
        turn('neck', lift, -s.bank * 24 - s.lean * 5, -s.lean * 4); turn('head', -s.pitch * 6 + 2 * s.air - 6 * s.low, -s.bank * 14 - s.lean * 3, s.bank * 7);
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
      if (hit.fn) { hit.t += dt; const u = Math.min(1, hit.t / hit.secs); hit.fn(u, turn, sink); if (u >= 1) hit.fn = null; }
      if (ground) {                                                                        // the rider's eye does not follow the saddle: most of the sway of a big body is taken out under it
        b.saddle.updateWorldMatrix(true, false); now.setFromMatrixPosition(b.saddle.matrixWorld); object.worldToLocal(now);
        d.object.position.subVectors(still, now.sub(d.object.position)).multiplyScalar(0.85);
      }
    },
  };
  return mount;
}
