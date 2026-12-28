// The special skill of the mount under the rider: charges, runs, and breaks what stands in the way. What each one does is in ../mounts.js.
import * as THREE from 'three';
import { GRAVITY, clamp, damp, lerp, smooth } from './physics.js';
import { ringMaterial, ringGeometry } from './fx.js';
import { iceMat, woodMaterial } from './obstacles.js';
import { MOVES } from '../dino/strikes.js';

export const CHARGE = 13;              // seconds to a full charge, less with every coin
const FIRM = new Set(['brachio_gate']); // nobody topples a giant; the skill still keeps the rider safe
const CRACK = new Set(['chasm', 'lava_crack']);
const HEAVY = new Set(['rock_pillar', 'arch', 'stalactite', 'log_low', 'branch_high', 'branch_low', 'vine']);
const JAWS = new Set(['bite', 'snap', 'maw']), HOOVES = new Set(['gore', 'hammer', 'lash', 'slash']); // moves that eat what they hit, and moves that raise dust
const CHIPS = 170, WAVES = 5, WAVE_V = 120;

export function createSkill(scene, layer = 0) {
  // Broken pieces and the rings of pressed air that run ahead: one mesh each, for every skill.
  const g = new THREE.DodecahedronGeometry(1, 1), v = new THREE.Vector3(), w = new THREE.Vector3(), p0 = g.attributes.position; for (let i = 0; i < p0.count; i++) { v.fromBufferAttribute(p0, i); v.multiplyScalar(0.78 + 0.3 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.7 + v.z * 7.3))); p0.setXYZ(i, v.x, v.y * 0.8, v.z); } g.computeVertexNormals();
  // Three kinds of pieces: 0 stone in the tint of the region, 1 splinters of wood, 2 shards of ice with sharp faces.
  const chips = [[g, new THREE.MeshStandardMaterial({ roughness: 0.95 })], [g, woodMaterial()], [new THREE.IcosahedronGeometry(1, 0).scale(1, 0.7, 1), iceMat()]].map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat, CHIPS); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); return m; });
  const bits = Array.from({ length: CHIPS }, () => ({ on: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), s: 1, w: 0, long: 1, kind: 0 })); let next = 0;
  const rings = Array.from({ length: WAVES }, () => { const m = new THREE.Mesh(ringGeometry(), ringMaterial()); m.visible = false; m.renderOrder = 16; m.frustumCulled = false; m.layers.set(layer); scene.add(m); return m; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), col = new THREE.Color(), w3 = new THREE.Color(), R = (a, b) => a + Math.random() * (b - a);
  let mount = null, charge = 0, t = -1, wave = null, prey = null, landed = false, chewed = false, st = null, hooks = null;
  let use = 0, due = -1, side = 1, wall = null, who = null; // use: number of this use of the skill, due: when the blow under way lands, wall: the one the mount is going at, who: the animal in its stance
  // One blow of the mount that lands in `at` seconds (its own time if not given), from the left (1) or the right (-1), else from the other side than the last one.
  function blow(rig, at, from) { const m = MOVES[mount.move], own = m.secs * m.hit; side = from || -side; due = t + Math.max(0.16, at ?? own); rig.mount.strike(mount.move, { at: at ?? own, side }); }
  // The side with room for the camera: where fewer animals run along.
  const free = (p) => { let n = p.u > 0 ? 0.5 : -0.5; for (const a of st.herd.agents) if (a.on && Math.abs(a.s - p.s) < 30 && Math.abs(a.u - p.u) < 16) n += Math.sign(a.u - p.u); return n > 0 ? -1 : 1; };
  // Where it lands: dust, shaking, a dull blow.
  function lands(p, fx, rig) { const fly = p.mode === 'fly', x = st.env.cx(clamp(p.s, 0, st.env.length)) + p.u, r = rig.mount.meta.length * 0.4; rig.shake(0.32); rig.kick(1.6); if (!fly) fx.dustAt(x, p.y + 0.2, -p.s - r, 14, 1.8, 6); fx.whoosh?.(side * 0.2, side, 1.1, 0.7); }

  const PLAIN = 0, WOOD = 1, ICE = 2;
  function chip(x, y, z, n, size, vx, vz, c = PLAIN, long = 1) { for (let i = 0; i < n; i++) { const b = bits[next = (next + 1) % CHIPS]; b.on = R(1.6, 2.6); b.p.set(x + R(-1, 1) * size * 2, y + R(-0.6, 1) * size * 2, z + R(-1, 1) * size); b.v.set(vx + R(-7, 7), R(3, 12), vz + R(-8, 5)); b.s = size * R(0.12, 0.42); b.w = R(3, 11); b.kind = c; b.long = long * R(0.8, 1.2); } }
  // An obstacle gives way: thrown aside, toppled, or, if it is an animal, chased off. From here on its own update does the falling.
  function smash(item, p, how, fx) {
    const { o, group } = item; if (o.broken || FIRM.has(o.kind) || CRACK.has(o.kind)) return; o.broken = o.done = true;
    const env = st.env, x0 = group.position.x, z0 = group.position.z, ground = env.groundY(x0, z0), it = o.items[0], side = Math.sign((it.u ?? 0) - p.u) || (Math.random() < 0.5 ? -1 : 1), y = it.y1 != null ? lerp(ground, it.y1, 0.6) : (it.y ?? ground) + 0.6; let k = 0;
    if (item.drive) { item.drive(p, how); fx.dustAt(x0, ground + 0.6, z0, 26, 2.6, 8); fx.sound('hit', null, 1); fx.shake(0.6); hooks.fed('drive'); return; }
    if (o.kind === 'barrier') { // the wall bursts: long splinters of wood, blocks of stone, or shards of ice
      const half = env.corridor(o.s).half, n = 15, cold = item.ice, big = cold || item.stone, tall = it.top - it.y, foot = tall > 14 ? clamp(p.y - 7, it.y, it.top - 14) : it.y; for (let i = 0; i < n; i++) { const u = lerp(-half, half, i / (n - 1)); for (const q of [0.2, 0.55, 0.85]) chip(x0 + u, foot + Math.min(tall, 14) * q, z0, 3, big ? 1.5 : 0.75, u * 1.1, -R(12, 26), cold ? ICE : item.stone ? PLAIN : WOOD, big ? 1.4 : 4.5); if (st.wet) for (let j = 0; j < 4; j++) fx.bubble(x0 + u, lerp(it.y, it.top, Math.random()), z0, R(0.06, 0.2), 4); else if (cold) fx.steam(x0 + u, it.y + R(0.5, 3), z0, R(1, 4), 1.4); else fx.dustAt(x0 + u, it.y + R(0.4, 3), z0, 2, 1.8, 5); }
      fx.sound(cold ? 'icebreak' : item.stone ? 'rockfall' : 'timber', null, 1); fx.sound('hit', null, 0.7); fx.shake(0.6); group.visible = false; item.update = () => { group.visible = false; }; hooks.fed('ram'); return;
    }
    if (o.kind === 'geyser' || o.kind === 'twister') { fx.whoosh?.(side * 0.3, side, 1.2, 0.8); item.update = () => { group.visible = false; }; hooks.fed('ram'); return; }
    if (o.kind === 'hunter') { // even the hunter thinks better of it
      const own = item.update; fx.sound('roar_small', group, 1); hooks.fed(how === 'shatter' || JAWS.has(mount.move) ? 'eat' : 'ram'); item.update = (q, dt, f, camera) => { k += dt; own(q, dt, f, camera); const m = it.d.object; m.position.x += it.side * 11 * k * k; m.position.y += (m.userData.air ? 6 : 0) * k * k; group.visible &&= k < 2.4; }; return;
    }
    if (o.kind === 'flock' || o.kind === 'dino_crossing') { // living things get out of the way
      const own = item.update; fx.sound(o.kind === 'flock' ? 'screech' : 'bellow', group, 1); hooks.fed(o.kind === 'flock' && JAWS.has(mount.move) ? 'eat' : 'ram');
      item.update = (q, dt, f, camera) => { k += dt; own(q, dt, f, camera); for (const a of o.items) { const m = a.d?.object; if (!m) continue; const s = Math.sign(m.position.x - p.u) || side; m.position.x += s * 9 * k * k; if (o.kind === 'flock') m.position.y += 7 * k * k; } }; return;
    }
    hooks.fed('ram'); const heavy = HEAVY.has(o.kind), burst = heavy && how === 'shatter', size = heavy ? 1.6 : 0.8, dir = heavy ? side : 0;
    for (const a of o.items) chip(x0 + (a.u ?? 0), a.y1 != null ? lerp(ground, a.y1, 0.65) : (a.y ?? ground) + 0.6, z0 - (a.ds ?? 0), burst ? 34 : how === 'shatter' ? 16 : heavy ? 9 : 5, burst ? 2.4 : size, side * 5, how === 'blow' ? -16 : -8);
    fx.dustAt(x0 + (it.u ?? 0), y, z0, 16, 2.4, 5); st.uproot?.(z0 - 7, z0 + 7, (x, yy, z) => { for (let i = 0; i < 4; i++) fx.leaf(x + R(-1, 1), yy + R(0, 2), z, side * R(2, 8), R(2, 7), -R(3, 12)); });
    fx.sound(heavy ? 'rockfall' : 'hit', group, 1); fx.shake(heavy ? 0.45 : 0.3);
    if (burst || o.kind === 'rockfall' || o.kind === 'lava_bomb' || o.kind === 'meteor') { group.visible = false; item.update = () => { group.visible = false; }; return; } // these are drawn piece by piece, or bitten and drilled to bits: only the pieces remain
    const vx = side * R(9, 14), vz = -R(14, 24), vy = R(7, 11), spin = R(1.4, 2.6);
    item.update = (q, dt, f, camera) => {
      k += dt; group.visible = k < 2.6 && !(heavy && k > 0.3 && camera && camera.position.z - z0 < 7); // the camera behind the animal does not run through a falling rock
      if (heavy) { const fall = Math.min(1.45, 0.25 * k + 1.5 * k * k); group.rotation.z = -dir * fall; group.position.set(x0 + dir * 2 * k, -k * k * 2.2, z0 - 5 * k * smooth(0, 1, k)); if (k < 1.1 && Math.random() < dt * 26) fx.dustAt(x0 + dir * R(0, 9), lerp(y, ground, k), z0, 2, 2, 3); }
      else { const h = vy * k - 9.5 * k * k; group.position.set(x0 + vx * k, Math.max(h, -3 * k), z0 + vz * k); group.rotation.set(-0.35 * spin * k, 0.4 * side * k, -side * 0.3 * spin * k); } // about its own middle on the path: far pieces swing wide
    };
  }

  const skill = {
    pieces: chips,
    get charge() { return charge; }, get active() { return t >= 0; }, get mount() { return mount; },
    set(m) { mount = m; },
    // env and obstacles of the leg; prey: the animal a hunter catches; hooks: { fed(kind), slow(secs), score(n) }
    stage(s, h) { st = s; hooks = h; skill.stop(); },
    stop() { t = due = -1; wall = null; who?.stance(null); who = null; wave = null; landed = chewed = false; for (const r of rings) r.visible = false; if (st?.prey) st.prey.object.visible = false; prey = null; },
    fill(v) { charge = clamp(charge + v, 0, 1); },
    // A wall that the mount rams.
    // A wall is ahead, `eta` seconds away: the mount goes at it with its own blow.
    ram(p, rig, o) { if (t >= 0) return; /* a skill under way takes care of it */ wall = o; rig.film((o.s0 - p.s) / Math.max(p.speed, 8) + 0.5, free(p)); },
    burst(o, p, fx) { const item = st.obstacles.find((i) => i.o === o); if (item) smash(item, p, 'shatter', fx); },
    // Returns true when it goes off.
    fire(p, fx, rig) {
      if (!mount || t >= 0 || charge < 1 || !st) return false;
      charge = 0; t = 0; use++; landed = chewed = false; fx.sound(mount.voice, null, 1); fx.shake(0.35); rig.film(mount.secs - 0.5, free(p)); who = rig.mount; who.stance(mount.move);
      blow(rig, mount.leap ? 2.06 * mount.leap / GRAVITY : undefined); if (mount.leap) due = -1;
      if (mount.slow) hooks.slow(mount.slow, mount.pace ?? 0.5);
      if (mount.leap && p.mode === 'run') { p.vy = mount.leap; p.grounded = false; p.air = 0; p.floatTo = -1; rig.kick(-2.4); }
      if (mount.prey && st.prey && p.mode === 'run') { const side = Math.random() < 0.5 ? -1 : 1, half = st.env.corridor(p.s).half; prey = st.prey; prey.s = p.s + 24; prey.u = side * (half + 3); prey.side = side; prey.object.visible = true; prey.object.scale.setScalar(2.1); prey.play('run', { fade: 0, rate: 1.7 }); fx.sound('roar_small', prey.object, 1); }
      return true;
    },
    // Before the physics step: what the skill does to the rider.
    before(p, inp, dt) {
      if (t < 0) { charge = Math.min(1, charge + dt / CHARGE); p.rush = p.pull = 0; return; }
      const left = mount.secs - t; p.rush = (mount.rush ?? 0) * smooth(0, 0.35, left); p.pull = left > 0.8 ? mount.pull ?? 0 : 0; p.mercy = Math.max(p.mercy, 0.35); // safe until a moment after it ends
      if (p.mode === 'run' && p.grounded && !st.env.giant) for (const { o } of st.obstacles) if (CRACK.has(o.kind) && o.s - p.s > 0 && o.s - p.s < p.speed * 0.42) inp.jump = true;
    },
    // After it, and after the camera has moved.
    after(p, dt, fx, rig, camera) {
      chips[0].count = chips[1].count = chips[2].count = 0; for (const b of bits) { if (b.on <= 0) continue; b.on -= dt; b.v.y -= 19 * dt; b.p.addScaledVector(b.v, dt); const y = st ? st.env.groundY(b.p.x, b.p.z) + b.s * 0.5 : -1e9; if (b.p.y < y) { b.p.y = y; b.v.multiplyScalar(0.45); b.v.y = Math.abs(b.v.y) * 0.5; b.w *= 0.5; } b.a.applyAxisAngle(w.set(0, 1, 0), 0); { const k = b.s * clamp(b.on * 2.5, 0, 1) * smooth(1.5, 5, b.p.distanceTo(camera.position)) /* none fills the view */, m = chips[b.kind]; m.setMatrixAt(m.count++, M.compose(b.p, Q.setFromAxisAngle(b.a, b.on * b.w), S.set(k, k, k * b.long))); } }
      for (const m of chips) if (m.count) m.instanceMatrix.needsUpdate = true;
      if (wall) { const m = MOVES[mount.move], eta = (wall.s0 - 2.6 - p.s) / Math.max(p.speed, 8); if (wall.broken || eta < m.secs * m.hit) { blow(rig, eta); due = -1; wall = null; } }
      if (t < 0 || !st) return; t += dt; const env = st.env, fly = p.mode === 'fly', x = (s) => env.cx(clamp(s, 0, env.length));
      if (due >= 0 && t >= due) { due = -1; lands(p, fx, rig); if (mount.clear && !mount.leap && !wave && !landed) { landed = true; wave = { s: p.s + 2, to: p.s + mount.clear }; if (!fly) fx.dustAt(x(p.s) + p.u, p.y, -p.s - 3, 30, 2.2, 8); } }
      if (mount.leap && !landed && p.grounded && t > 0.4) { landed = true; due = -1; rig.mount.impact(); wave = { s: p.s, to: p.s + mount.clear }; rig.shake(0.9); rig.kick(5); fx.dustAt(x(p.s) + p.u, p.y, -p.s - 3, 40, 2.4, 9); fx.sound('rockfall', null, 1); }
      // Every obstacle gets a blow of its own, begun early enough to land when the animal is there: then it breaks.
      if (mount.touch) { const m = MOVES[mount.move], reach = Math.min(7, 2 + rig.mount.meta.length * 0.4), v = Math.max(p.speed, 8); for (const i of st.obstacles) { const o = i.o, d = o.s - p.s - reach; if (o.broken || o.s - p.s < -2 || FIRM.has(o.kind) || CRACK.has(o.kind)) continue;
        if (i.aim !== use && d / v < m.secs * m.hit && !(mount.leap && !landed)) { i.aim = use; if (due < 0 || Math.abs(due - t - d / v) > 0.3) blow(rig, d / v, Math.sign(p.u - (o.items[0].u ?? p.u))); }
        if (d < 0) smash(i, p, mount.how, fx); } }
      if (wave) { const was = wave.s; wave.s += WAVE_V * dt; for (const i of st.obstacles) if (i.o.s >= was - 3 && i.o.s < wave.s) smash(i, p, mount.how, fx); if (!fly || env.waterY != null) for (let i = 0; i < 3; i++) { const u = R(-1, 1) * env.corridor(clamp(wave.s, 0, env.length)).half; fly ? fx.drop(x(wave.s) + u, env.waterY + 0.1, -wave.s, R(-2, 2), R(3, 8), -R(4, 14), 0.12) : fx.dustAt(x(wave.s) + u, env.groundY(x(wave.s) + u, -wave.s), -wave.s, 2, 1.6, 4); } if (wave.s > wave.to) wave = null; }
      // Rings of air: ahead with the wave, or around the rider while it lasts.
      const show = smooth(0, 0.15, t) * smooth(0, 0.4, mount.secs - t);
      for (let i = 0; i < WAVES; i++) { const m = rings[i], ahead = wave ? wave.s - p.s - i * 7 : -1;
        if (ahead > 3) { const s = p.s + ahead; m.visible = true; m.position.set(lerp(camera.position.x, x(s) + p.u * 0.5, smooth(0, 60, ahead)), lerp(camera.position.y, fly ? p.y : p.y + 2.5, smooth(0, 40, ahead)), -s); m.scale.setScalar(2 + ahead * 0.16 + i); m.rotation.z = t * (3 + i) + i; }
        else if (i < 3 && fly && mount.touch && (mount.pull || mount.rush > 7) && show > 0.05) { const z = ((t * (mount.rush ? 1.8 : 0.8) + i / 3) % 1); m.visible = true; m.rotation.z = t * 5 + i * 1.3; const L = rig.mount.meta.length;
          if (rig.filmed > 0.5) { m.position.set(x(p.s) + p.u, p.y, -p.s).add(v.set(0, 0, -lerp(L * 1.2, -L * 0.5, z)).applyQuaternion(rig.holder.quaternion)); m.scale.setScalar(L * 0.42 * Math.sin(Math.PI * z) + 0.01); } // from outside they slip over the animal
          else { m.position.copy(camera.position).add(v.set(0, -0.2, -lerp(34, 5, z)).applyQuaternion(camera.quaternion)); m.scale.setScalar(lerp(17, 5.2, z) * (1.25 - 0.25 * show)); /* they frame the way, they do not cover it */ } }
        else m.visible = false; }
      if (mount.how === 'blow' && Math.random() < dt * 60) fx.leaf(camera.position.x + R(-12, 12), camera.position.y + R(-4, 6), camera.position.z - R(10, 40), R(-6, 6), R(-1, 4), -R(4, 16));
      if (HOOVES.has(mount.move)) { if (p.grounded && Math.random() < dt * 30) fx.dustAt(x(p.s) + p.u + R(-1.5, 1.5), p.y, -p.s - R(1, 4), 2, 1.1, 3); }
      if (mount.touch && !fly) for (const a of st.herd.agents) if (a.on && !a.dead && Math.abs(a.s - p.s - 5) < 5 && Math.abs(a.u - p.u) < 3.2 && a.info.len < 14) { st.herd.strike(a, Math.sign(a.u - p.u) || 1, false); fx.sound('hit', a.b.object, 1); hooks.score(50); hooks.fed(JAWS.has(mount.move) ? 'eat' : 'ram'); }
      if (prey) { // it bolts across the way, the hunter gains on it, the jaws close
        const o = prey.object, bite = MOVES[mount.move].secs * MOVES[mount.move].hit;
        if (t < bite) { const k = smooth(0, bite, t); prey.s = lerp(p.s + 24, p.s + 5.5, k * k); prey.u = lerp(prey.side * (env.corridor(p.s).half + 3), p.u, smooth(0, bite * 0.75, t)); o.position.set(x(prey.s) + prey.u, env.groundY(x(prey.s) + prey.u, -prey.s), -prey.s); o.rotation.set(0, Math.PI - prey.side * 0.5 * (1 - k), 0); }
        else { const jaw = rig.mount.bones.jaw, L = rig.mount.meta.length; if (!chewed) { chewed = true; rig.mount.grip(true); prey.play('call', { fade: 0.1 }); fx.sound('hit', null, 1); fx.sound('roar_big', null, 0.9); fx.sound('eat', null, 1); rig.shake(0.7); rig.kick(2); hooks.fed('eat'); hooks.score(150); fx.dustAt(o.position.x, o.position.y + 1, o.position.z, 10, 1, 3); }
          if (t < mount.secs - 0.35 && jaw) { jaw.getWorldPosition(v); jaw.parent.getWorldQuaternion(Q); o.position.copy(v).add(w.set(0, -0.012 * L, 0.075 * L).applyQuaternion(Q)); o.quaternion.copy(Q); o.rotateY(prey.side * 1.45); o.rotateX(0.35 * Math.sin(t * 24)); o.position.add(w.set(0, -0.47 * o.scale.y, 0).applyQuaternion(o.quaternion)); prey.vy = 4; } // held across the mouth, shaken
          else { prey.vy -= 18 * dt; o.position.y += prey.vy * dt; o.position.x += prey.side * 9 * dt; o.position.z -= p.speed * 0.8 * dt; o.rotateX(5 * dt); } }
        prey.update(dt, camera);
      }
      if (t >= mount.secs) { t = due = -1; who?.stance(null); who = null; for (const r of rings) r.visible = false; if (prey) prey.object.visible = false; prey = null; wave = null; p.rush = p.pull = 0; }
    },
    tint(c) { chips[0].material.color.copy(col.set(c)).lerp(w3.setScalar(0.12), 0.45).multiplyScalar(0.6); },
  };
  return skill;
}
