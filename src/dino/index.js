// Runtime for the sculpted animals (tools/blender/dino). Contract: docs/CONTRACT.md, module dino.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { createMount } from './mount.js';

const DIR = '/models/dino/';
const LOD1_AT = 0.16;          // switch to LOD1 when the animal is smaller than this share of the view height
const LOD_HYST = 1.12;
const chunk = THREE.ShaderChunk;

/** MeshStandardMaterial + tiling scale detail, thin-skin transmission, wrapped terminator, rim. One program for every species. */
function skinMaterial(src, meta, detail, seed) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, metalnessMap: null, aoMap: src.aoMap, metalness: 0, roughness: 1, aoMapIntensity: 1,
    vertexColors: src.vertexColors, alphaTest: src.alphaTest, alphaToCoverage: src.alphaTest > 0 });                                       // feather cards: tint per vertex, cut-out alpha
  m.uniforms = {
    uDetail: { value: detail }, uDetailK: { value: new THREE.Vector3(meta.detail ?? 40, meta.detailNormal ?? 0.55, meta.detailColor ?? 0.35) },
    uTint: { value: new THREE.Vector3(1 + (seed - 0.5) * 0.10, 1 + (((seed * 7.31) % 1) - 0.5) * 0.05, 1 - (seed - 0.5) * 0.10).multiplyScalar(0.92 + ((seed * 3.17) % 1) * 0.16) }, uSeed: { value: seed * 40 }, uWet: { value: meta.wet ?? 0 }, uFold: { value: 0 },
  };
  m.envMapIntensity = 1;
  m.customProgramCacheKey = () => 'dino-skin';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _mask;\nvarying vec4 vMask;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = _mask; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uDetail; uniform vec3 uDetailK, uTint; uniform float uSeed, uWet, uFold; varying vec4 vMask; varying vec3 vRest; vec3 dinoDetail; float dinoFade, dinoFold, dinoPleat;
      float dinoNoise(vec3 p) { p = sin(p * 1.7 + 1.3 * sin(p.zxy * 1.1 + uSeed)); return (p.x + p.y + p.z) / 3.0; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_ALPHATEST
        { vec2 t = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1.0 + 0.35 * max(0.0, 0.5 * log2(max(dot(dFdx(t), dFdx(t)), dot(dFdy(t), dFdy(t))))); } // small mips average the alpha away
        #endif
        vec2 dUv = vMapUv * uDetailK.x; dinoFade = vMask.x * smoothstep(0.55, 0.12, max(length(dFdx(dUv)), length(dFdy(dUv))));
        dinoDetail = texture2D(uDetail, dUv).xyz;
        diffuseColor.rgb *= mix(1.0, 0.55 + 0.75 * dinoDetail.z, dinoFade * uDetailK.z);
        diffuseColor.rgb *= mix(vec3(1.0), uTint * (1.0 + 0.10 * dinoNoise(vRest * 0.9 + uSeed)), 1.0 - vMask.z);
        diffuseColor.rgb *= 1.0 - 0.35 * uWet * (1.0 - vMask.z);
        // Wing skin (mask w = 0) gathers when the arm is folded: soft pleats along the bones, wider where the chord is squeezed against the finger; dull and thick, no light through it.
        dinoFold = (1.0 - vMask.w) * uFold; float tight = smoothstep(0.6, 1.2, abs(vRest.x)); dinoPleat = 0.5 + (0.5 - 0.25 * tight) * sin(vRest.z * (34.0 - 21.0 * tight) + 2.6 * dinoNoise(vRest * 3.0) + 1.2 * sin(vRest.x * 5.0)); dinoPleat *= 0.75 + 0.25 * dinoNoise(vRest * 11.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.6) * (0.40 + 0.45 * dinoPleat), dinoFold);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + dinoFade * (0.5 - dinoDetail.z) * 0.22, 0.03, 1.0); roughnessFactor *= 1.0 - 0.62 * uWet;`)
      .replace('#include <normal_fragment_maps>', chunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy += (dinoDetail.xy * 2.0 - 1.0) * dinoFade * uDetailK.y;') + `
        if (dinoFold > 0.01) { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1), h = dinoPleat * 0.022 * dinoFold;
          vec3 g = sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2); float l = length(g), m = abs(dt) * 1.1; normal = normalize(abs(dt) * normal - g * min(1.0, m / max(l, 1e-9))); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0 || NUM_SUN_LIGHTS > 0
        #if NUM_DIR_LIGHTS > 0
        #define DINO_SUN directionalLight.color
        #else
        #define DINO_SUN sunLight.color
        #endif
        { // light that enters skin: soft red-brown terminator, and glow through membranes
          float ndl = dot(normal, directLight.direction); vec3 base = diffuseColor.rgb * RECIPROCAL_PI * directLight.color;
          reflectedLight.directDiffuse += base * vec3(1.0, 0.50, 0.32) * 0.16 * (1.0 - vMask.z) * smoothstep(-0.35, 0.05, ndl) * smoothstep(0.45, 0.0, ndl);
          // thin skin (membrane vertices, or the blue channel of the ORM map). It lies in its own shadow, so the light behind it is taken unshadowed.
          float thin = max(vMask.y, texelRoughness.b) * (1.0 - dinoFold); reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * mix(directLight.color, DINO_SUN, 0.85) * vec3(0.92, 0.52, 0.38) * thin * (0.35 + 0.65 * saturate(-ndl)) * smoothstep(0.25, -0.35, ndl);
        }
        #endif
        { float f = 1.0 - saturate(dot(normal, geometryViewDir)); f *= f; reflectedLight.indirectDiffuse += irradiance * RECIPROCAL_PI * diffuseColor.rgb * f * f * 0.55; }`);
  };
  return m;
}

// Uploads wait their turn, about one 2048 px map per frame: all maps of a species in one go froze the ride for 190 ms.
let queue = Promise.resolve(), since = 0;
const frame = () => new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 100); });   // the timer serves hidden tabs
const prepTexture = (t, renderer) => (queue = queue.then(async () => {
  if (performance.now() - since > 5) { await frame(); since = performance.now(); }
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const img = t.image, h = 256; if (!(img instanceof ImageBitmap) || img.height < 1024) { renderer.initTexture(t); return; }
  // Large maps go up in strips: Chrome takes 30 ms (300 under load) for one 2048 px sRGB image, 0.3 ms for each of its 8 strips.
  const strips = await Promise.all(Array.from({ length: img.height / h }, (_, i) => createImageBitmap(img, 0, i * h, img.width, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })));
  t.source.dataReady = false; renderer.initTexture(t); t.source.dataReady = true;            // storage and pixel store settings only
  const gl = renderer.getContext(), id = renderer.properties.get(t).__webglTexture, format = t.format === THREE.RGFormat ? gl.RG : gl.RGBA;
  renderer.state.bindTexture(gl.TEXTURE_2D, id); strips.forEach((b, i) => { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * h, img.width, h, format, gl.UNSIGNED_BYTE, b); b.close(); }); gl.generateMipmap(gl.TEXTURE_2D);
}));
const prepMaterial = (m, renderer) => {
  if (m.normalMap) m.normalMap.format = THREE.RGFormat;                                    // z follows from xy: half the memory
  return Promise.all([m.map, m.normalMap, m.roughnessMap].filter(Boolean).map((t) => prepTexture(t, renderer)));
};

// Every animal throws the shadow of its LOD1, whatever the view shows: LOD0 in two cascades cost up to 420 k triangles per shadow frame.
// Shadow cameras are orthographic, so opposite frustum planes are parallel; that tells a shadow pass from the view.
const isShadow = (f) => f.planes[0].normal.dot(f.planes[1].normal) < -0.9999;
function inPass(mesh, sphere, test) {
  mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = sphere.clone(); mesh.computeBoundingSphere = () => {};
  mesh.intersectsFrustum = (f) => test(isShadow(f)) && f.intersectsObject(mesh);
}

export async function loadDinos(renderer, ids, onProgress = () => {}) {
  const loader = new GLTFLoader();
  const files = ids.flatMap((id) => (id === 'mount' ? ['mount', 'mount.lod1', 'mount_gear', 'mount_gear.lod1'] : [id, id + '.lod1']));
  let done = 0;
  const detail = await new THREE.TextureLoader().loadAsync(DIR + 'skin_detail.png');
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping; await prepTexture(detail, renderer);
  const find = (scene) => { let m; scene.traverse((o) => { if (o.isSkinnedMesh) m = o; }); return m; };
  const gltf = Object.fromEntries(await Promise.all(files.map(async (f) => { const g = await loader.loadAsync(DIR + f + '.glb'); onProgress(++done / files.length); return [f, g]; })));
  const leather = gltf.mount_gear && await new THREE.TextureLoader().loadAsync('/tex/brown_leather/nor.jpg');
  if (leather) { leather.wrapS = leather.wrapT = THREE.RepeatWrapping; await prepTexture(leather, renderer); await prepMaterial(find(gltf.mount_gear.scene).material, renderer); }
  // The baked wing beat squeezes the camber of the wing skin to -0.35 (mount) and 0.1 (pteranodon): the skin turns inside out or folds flat and its normals point down or sideways (torn pale strip on the upstroke).
  for (const id of ['mount', 'pteranodon']) for (const t of gltf[id]?.animations.find((c) => c.name === 'fly').tracks ?? []) if (/^web.*scale$/.test(t.name)) t.values = t.values.map((v, i) => (i % 3 === 1 && v < 1 ? (1 + v) / 2 : v));
  const kinds = {};
  for (const id of ids) {
    const g = gltf[id], g1 = gltf[id + '.lod1'], meta = { ...g.scene.userData };
    const mesh = find(g.scene), mesh1 = g1 && find(g1.scene);
    for (const m of [mesh, mesh1]) if (m) await prepMaterial(m.material, renderer);
    mesh.geometry.computeBoundingSphere();
    const sphere = mesh.geometry.boundingSphere.clone(); sphere.radius *= 1.3;            // room for any pose, so no per-frame bound update
    kinds[id] = { id, scene: g.scene, lod1: mesh1, clips: g.animations, meta, sphere, pool: [], mats: [mesh.material, mesh1?.material] };
  }

  const v = new THREE.Vector3();
  let count = 0;

  function build(kind) {
    const object = cloneSkinned(kind.scene), seed = (++count * 0.61803) % 1; object.name = kind.id;
    let mesh; object.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    const meshes = [mesh]; mesh.material = skinMaterial(kind.mats[0], kind.meta, detail, seed);
    if (kind.lod1) {                                                                       // LOD1 rides on the same skeleton, so one mixer drives both
      const l = new THREE.SkinnedMesh(kind.lod1.geometry, kind.mats[1].map ? skinMaterial(kind.mats[1], kind.meta, detail, seed) : mesh.material);   // no maps: a shadow caster only (mount)
      l.bind(mesh.skeleton, mesh.bindMatrix); mesh.parent.add(l); meshes.push(l);
    }
    inPass(mesh, kind.sphere, (shadow) => (shadow ? !meshes[1] : lod === 0)); if (meshes[1]) inPass(meshes[1], kind.sphere, (shadow) => shadow || lod === 1);
    const mixer = new THREE.AnimationMixer(object), actions = {};
    for (const c of kind.clips) { const a = (actions[c.name] = mixer.clipAction(c)); if (c.name === 'call' || c.name === 'jump' || c.name === 'duck') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    const weight = (n) => (actions[n]?.isScheduled() ? actions[n].getEffectiveWeight() : 0);
    let current = null, base = null, pending = 0, lod = 0;
    const d = {
      id: kind.id, object, meta: kind.meta, actions, mixer, skeleton: mesh.skeleton, bones: Object.fromEntries(mesh.skeleton.bones.map((b) => [b.name, b])),
      /** Cross-fade to a clip. One-shot clips (call, jump, duck) return to the last loop by themselves. */
      play(name, { fade = 0.3, rate = 1 } = {}) {
        const a = actions[name]; if (!a) return d;
        a.timeScale = rate; if (a === current && a.loop !== THREE.LoopOnce) return d;
        const once = a.loop === THREE.LoopOnce; a.reset(); if (!once) { a.time = current ? 0 : Math.random() * a.getClip().duration; base = name; }
        a.enabled = true; a.setEffectiveWeight(1); a.play();
        if (current && current !== a && fade > 0) { a.crossFadeFrom(current, fade, false); } else if (current && current !== a) current.stop();
        if (!current) mixer.update(0);                                                     // first clip after a spawn: never show the bind pose (open jaw)
        current = a; return d;
      },
      update(dt, camera) {
        pending += dt; let step = 0;
        if (camera) {
          v.setFromMatrixPosition(camera.matrixWorld); const e = object.matrixWorld.elements, dist = Math.max(1, Math.hypot(v.x - e[12], v.y - e[13], v.z - e[14]) - kind.sphere.radius * 0.5);
          const size = kind.sphere.radius / dist / Math.tan((camera.fov ?? 60) * Math.PI / 360);
          const want = size > LOD1_AT * (lod ? LOD_HYST : 1) * 2 || meshes.length < 2 ? 0 : 1;
          lod = want;
          step = size > 0.25 ? 0 : size > 0.08 ? 1 / 32 : 1 / 16;                          // far animals animate at 30 / 15 Hz
        }
        if (pending >= step) { mixer.update(pending); pending = 0; if (actions.glide) for (const m of meshes) m.material.uniforms.uFold.value = Math.max(0, 1 - weight('glide') - weight('fly') - 0.6 * weight('jump')); }
      },
      setLod(i) { lod = i; },
      release() { object.removeFromParent(); mixer.stopAllAction(); current = base = null; if (!kind.pool.includes(d)) kind.pool.push(d); },
    };
    mixer.addEventListener('finished', () => { if (base) { current.enabled = true; d.play(base, { fade: 0.35, rate: actions[base].timeScale }); } });
    return d;
  }

  const dinos = {
    ids: ids.filter((i) => i !== 'mount'), kinds,
    spawn(id) {
      const kind = kinds[id]; if (!kind) throw new Error('dino not loaded: ' + id);
      const d = kind.pool.pop() ?? build(kind); d.object.position.set(0, 0, 0); d.object.rotation.set(0, 0, 0); d.object.scale.setScalar(1); d.object.visible = true; return d;
    },
    /** The saddled Pteranodon under the player. Smoothed inputs: bank, pitch, lean -1..1, flap 0..1. */
    mount() { return createMount(build(kinds.mount), find(gltf.mount_gear.scene), find(gltf['mount_gear.lod1'].scene), leather, skinMaterial, inPass, kinds.mount.sphere); },
    dispose() { for (const k of Object.values(kinds)) for (const m of k.mats) if (m) for (const t of ['map', 'normalMap', 'roughnessMap']) m[t]?.dispose(); detail.dispose(); leather?.dispose(); },
  };
  return dinos;
}
