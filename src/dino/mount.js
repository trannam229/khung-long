// The saddled Pteranodon under the player: joins tack and rider (mount_gear.glb) to the animal's skeleton and adds motion on top of the clips.
import * as THREE from 'three';

/** Leather, cloth and metal: the skin program without skin tint and glow, with metalness from the blue channel. */
function gearMaterial(skinMaterial, src, meta, leather) {
  const m = skinMaterial(src, meta, leather, 0.5), skin = m.onBeforeCompile;
  m.metalnessMap = src.roughnessMap; m.metalness = 1;
  m.customProgramCacheKey = () => 'dino-gear';
  m.onBeforeCompile = (s, r) => { skin(s, r); s.fragmentShader = s.fragmentShader.replaceAll('texelRoughness.b', '0.0'); };
  return m;
}

export function createMount(d, src, proxy, leather, skinMaterial, inPass, sphere) {
  const b = d.bones;
  if (!src.geometry.userData.ready) { const mask = src.geometry.attributes._mask; for (let i = 0; i < mask.count; i++) mask.setZ(i, 1); src.geometry.userData.ready = true; }  // z = 1: no skin tint
  const mesh = new THREE.SkinnedMesh(src.geometry, gearMaterial(skinMaterial, src.material, { ...src.parent.userData }, leather));
  mesh.name = 'gear';
  mesh.bind(new THREE.Skeleton(src.skeleton.bones.map((x) => b[x.name]), src.skeleton.boneInverses), src.bindMatrix);
  const caster = new THREE.SkinnedMesh(proxy.geometry, mesh.material); caster.name = 'gear-shadow'; caster.bind(mesh.skeleton, mesh.bindMatrix);
  inPass(mesh, sphere, (shadow) => !shadow); inPass(caster, sphere, (shadow) => shadow); d.object.add(mesh, caster);
  const skins = []; d.object.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });

  const s = { bank: 0, pitch: 0, flap: 0, lean: 0 }, neck = [1, 2, 3, 4].map((i) => b['neck' + i]), wing = (sd) => [1, 2, 3, 4].map((i) => b[`wing_${sd}${i}`]), L = wing('l'), R = wing('r');
  const webs = [2, 3, 4, 5, 6].flatMap((i) => [b[`web${i}_l`], b[`web${i}_r`]]);
  // The mixer skips tracks whose value did not change, so the clip's own pose is kept here and restored before every step: offsets never pile up.
  const moved = [...neck, b.head, ...L, ...R, ...webs], clip = moved.map((x) => x.quaternion.clone());
  const restore = () => { for (let i = 0; i < moved.length; i++) moved[i].quaternion.copy(clip[i]); }, keep = () => { for (let i = 0; i < moved.length; i++) clip[i].copy(moved[i].quaternion); };
  const ease = (k, to, dt, r) => { s[k] += ((to ?? 0) - s[k]) * (1 - Math.exp(-dt * r)); };
  const WING = [0.16, 0.08, 0.05, 0.04];
  let t = 0;
  return {
    object: d.object, pov: d.object.getObjectByName('POV'), bones: b, meta: d.meta, actions: d.actions, mixer: d.mixer,
    play(name, opt) { restore(); d.play(name, opt); keep(); return this; },   // the first play() already steps the mixer
    /** Smoothed inputs: bank (+ right), pitch (+ up), lean -1..1, flap 0..1. */
    update(dt, { bank, pitch, flap, lean } = {}) {
      for (const m of skins) m.frustumCulled = true;                                       // the game switches culling off for the mount, but culling is what separates view and shadow meshes
      ease('bank', bank, dt, 7); ease('pitch', pitch, dt, 6); ease('flap', flap, dt, 10); ease('lean', lean, dt, 7); t += dt;
      if (d.actions.fly) d.actions.fly.timeScale = 1 + 0.7 * s.flap;
      restore(); d.update(dt); keep();
      // Bones have identity rest rotation: X = nose down, Y = left, Z = roll. The animal looks into the turn, so the beak shows beside the crest.
      for (const k of neck) { k.rotateX(s.pitch * -0.075); k.rotateY(-s.bank * 0.125 - s.lean * 0.02); k.rotateZ(s.lean * -0.03); }
      b.head.rotateX(s.pitch * -0.12); b.head.rotateY(-s.bank * 0.28 - s.lean * 0.05); b.head.rotateZ(s.bank * 0.22);
      for (let i = 0; i < 4; i++) { const w = WING[i] * s.bank; L[i].rotateZ(-w); R[i].rotateZ(-w); L[i].rotateX(w * 0.5); R[i].rotateX(-w * 0.5); }
      for (let i = 0; i < webs.length; i++) webs[i].rotateX((Math.sin(t * (17 + (i >> 1) * 3.1) + i * 2.4) + 0.6 * Math.sin(t * (31 + i * 1.7) + i)) * 0.010 * (1 + (i >> 1) * 0.35));   // airflow shivers through the free edge
    },
  };
}
