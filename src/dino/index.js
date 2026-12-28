// Runtime for the sculpted animals (tools/blender/dino). Contract: docs/CONTRACT.md, module dino.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { createMount } from './mount.js';
import { SKINS } from '../skins.js';

const DIR = '/models/dino/';
const LOD1_AT = 0.16;          // switch to LOD1 when the animal is smaller than this share of the view height
const LOD_HYST = 1.12;
const RIDE = 'ride_';   // saddled animals: 'mount' (Pteranodon), 'mount_*' (built on its skeleton, same tack) and ride_<species>: a species plus <species>_gear.glb
const isMount = (id) => id === 'mount' || id.startsWith('mount_') || id.startsWith(RIDE);
const bodyOf = (id) => (id.startsWith(RIDE) ? id.slice(RIDE.length) : id), gearOf = (id) => (id.startsWith(RIDE) ? bodyOf(id) + '_gear' : 'mount_gear');
const chunk = THREE.ShaderChunk;

// Coats (src/skins.js), painted over the baked map in the same program: a coat is a change of uniforms, so nothing compiles when it is put on.
// Marks grow from the rest position, 12 units per animal. The baked map gives scales, creases and shade (its brightness against its own small mip); eyes, claws, teeth (mask z) and the pink of the mouth stay.
const NONE = new THREE.Color(), colors = Object.fromEntries(Object.entries(SKINS).map(([id, k]) => [id, [k.a, k.b, k.c].map((c) => (c ? new THREE.Color(c) : NONE))]));
function wear(m, id, meta) {
  const k = SKINS[id] ?? SKINS.natural, c = colors[id] ?? colors.natural, u = m.uniforms;
  u.uSkin.value.set(k.pattern, 12 * (k.fine ?? 1) / Math.max(meta.length ?? 6, (meta.span ?? 0) * 0.7), k.rough ?? 0, k.metal ?? 0); u.uSkinA.value.copy(c[0]); u.uSkinB.value.copy(c[1]); u.uSkinC.value.copy(c[2]);
}
const COAT = /* glsl */`
  uniform vec4 uSkin; uniform vec3 uSkinA, uSkinB, uSkinC; varying vec3 vRestN; vec3 dinoBase;
  float coatLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float coatHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float coatNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(coatHash(i), coatHash(i + vec3(1, 0, 0)), f.x), mix(coatHash(i + vec3(0, 1, 0)), coatHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(coatHash(i + vec3(0, 0, 1)), coatHash(i + vec3(1, 0, 1)), f.x), mix(coatHash(i + vec3(0, 1, 1)), coatHash(i + vec3(1)), f.x), f.y), f.z); }
  float coatFbm(vec3 p) { return (coatNoise(p) + 0.5 * coatNoise(p * 2.03 + 7.1) + 0.25 * coatNoise(p * 4.1 + 3.7)) / 1.75; }
  vec3 coatCells(vec3 p) { // nearest and second distance, id
    vec3 i = floor(p), f = p - i, r = vec3(9.0, 9.0, 0.0);
    for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec3 g = vec3(x, y, z), c = i + g; float h = coatHash(c); vec3 q = g + 0.15 + 0.7 * vec3(h, coatHash(c + 17.3), coatHash(c + 41.7)) - f; float d = dot(q, q); if (d < r.x) r = vec3(d, r.x, h); else if (d < r.y) r.y = d; }
    return vec3(sqrt(r.xy), r.z); }
  float coatEdge(float e, float x) { float w = max(fwidth(x), 0.012); return smoothstep(e - w, e + w, x); }
  void coat(inout vec3 col, inout float rough, inout float metal, inout vec3 glow, float baked, float ndv) {
    float size = log2(float(textureSize(map, 0).x)), local = max(coatLum(textureLod(map, vMapUv, size - 5.0).rgb), 0.012), relief = clamp(coatLum(dinoBase) / local, 0.3, 1.8), marks = clamp(coatLum(col) / max(coatLum(dinoBase), 0.004), 0.0, 1.6);
    #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    marks = clamp(marks / pow(max(coatLum(vColor.rgb), 0.02), 0.8), 0.0, 1.6);              // feathers carry their colour per vertex
    #endif
    vec3 p = vRest * uSkin.y + uSeed * 0.37, n = normalize(vRestN); float low = coatFbm(p * 0.8 + 5.0), under = smoothstep(0.05, -0.75, n.y + 0.5 * (low - 0.5)), r = uSkin.z, m = uSkin.w; vec3 c, g = vec3(0.0);
    if (uSkin.x < 1.5) {                                                                    // stripes: bent planes across the body, rings on legs, thinner and broken towards the belly
      float w = coatFbm(p * 1.3), s = p.z * 1.55 + (p.y - uSeed * 0.37) * 0.95 + 0.9 * sqrt(p.x * p.x * 0.2 + 0.05) + 1.5 * w, t = abs(fract(s) - 0.5) * 2.0, wide = (0.24 + 0.42 * coatNoise(p * vec3(1.7, 1.7, 0.7) + 11.0)) * (1.0 - 0.6 * under);
      float k = 1.0 - coatEdge(wide, t + 0.16 * (coatNoise(p * 9.0) - 0.5)), split = coatEdge(0.80, 1.0 - t + 0.3 * (coatNoise(p * 2.1) - 0.5)) * step(0.34, wide);
      c = mix(mix(uSkinB, uSkinB * vec3(1.25, 1.5, 1.6), low * 0.6), uSkinA, under * 0.9); c = mix(c, uSkinC, k * (1.0 - 0.75 * split));
    } else if (uSkin.x < 2.5) {                                                             // rosettes: broken rings round a darker heart, plain spots below
      vec3 v = coatCells(p * vec3(2.1, 2.1, 1.8) + 0.55 * coatNoise(p * 3.0)); float gap = coatNoise(p * 6.5 + 3.0), ring = coatEdge(0.27, v.x) * (1.0 - coatEdge(0.29 + 0.20 * (0.5 + 0.7 * gap), v.x)) * coatEdge(0.33, gap), spot = 1.0 - coatEdge(0.27, v.x + 0.1 * gap);
      c = mix(mix(uSkinA, uSkinB, smoothstep(0.2, 0.7, low + 0.25 * n.y)), uSkinA, under); c = mix(c, c * vec3(0.66, 0.58, 0.49), 1.0 - coatEdge(0.30, v.x)); c = mix(c, uSkinC, 0.92 * mix(ring, spot, smoothstep(0.3, 0.7, under)));
    } else if (uSkin.x < 3.5) {                                                             // blotches with round borders and drops between them, wet
      float b = coatFbm(p * 1.5 + 0.4 * coatNoise(p * 4.0)), k = coatEdge(0.53, b + 0.08 * (1.0 - under)); vec3 v = coatCells(p * 3.2); float drop = (1.0 - coatEdge(0.24 * v.z + 0.06, v.x)) * step(0.35, v.z);
      c = mix(uSkinB, uSkinA, smoothstep(0.25, 0.75, low + 0.35 * n.y)); c = mix(c, uSkinC, max(k, drop * (1.0 - under)));
    } else if (uSkin.x < 4.5) {                                                             // crust plates; the cracks are open, and hot, only here and there
      vec3 q = p + 0.35 * vec3(coatNoise(p * 2.7), coatNoise(p * 2.7 + 9.0), coatNoise(p * 2.7 + 19.0)), v = coatCells(q * 1.7), v2 = coatCells(q * 4.6); float e = v.y - v.x, e2 = v2.y - v2.x, hot = smoothstep(0.34, 0.68, coatFbm(p * 0.9 + 21.0)), open = 0.03 + 0.055 * hot;
      float a = 1.0 - smoothstep(open * 0.35, open, e), a2 = (1.0 - smoothstep(0.02, 0.09, e2)) * hot, fade = smoothstep(0.35, 0.06, fwidth(e)) * 0.8 + 0.2;
      c = mix(uSkinB, uSkinA, 0.25 * v.z + 0.55 * v2.z * low); c *= 0.45 + 0.55 * smoothstep(0.0, 0.16, e) * (0.6 + 0.4 * smoothstep(0.0, 0.2, e2));
      g = (uSkinC * a * (0.12 + 1.0 * hot) + vec3(1.0, 0.42, 0.08) * pow(a, 8.0) * hot * 0.7 + uSkinC * a2 * 0.22 + uSkinC * 0.035 * hot * smoothstep(0.35, 0.0, e)) * fade; r -= 0.25 * v2.z * (1.0 - a);
    } else if (uSkin.x < 5.5) {                                                             // beaten metal, dark patina in the creases
      float worn = coatFbm(p * 2.2), deep = 1.0 - smoothstep(0.45, 0.95, relief * (0.75 + 0.5 * worn)); c = mix(uSkinB, uSkinA, smoothstep(0.25, 0.75, worn)); c = mix(c, uSkinC, deep * 0.8); r += 0.35 * deep + 0.16 * (worn - 0.5); m *= 1.0 - 0.55 * deep; m *= 0.55 + 0.45 * vMask.w;
    } else {                                                                                // thin film: the colour turns with the angle of view
      float f = 0.34 + 0.20 * sin(p.z * 0.75 + p.y * 0.5) + 0.75 * (low - 0.5) + 0.55 * (1.0 - ndv) * (1.0 - ndv); vec3 film = mix(uSkinB, uSkinC, smoothstep(0.40, 0.72, f)); film = mix(film, vec3(0.80, 0.10, 0.42), smoothstep(0.80, 1.05, f)); film = mix(vec3(0.01, 0.16, 0.50), film, smoothstep(0.12, 0.38, f));
      float veil = smoothstep(0.25, 0.6, coatFbm(p * vec3(1.4, 0.5, 0.9) + 31.0)); c = mix(uSkinA * 1.6, film * 0.8, 0.25 + 0.75 * veil); m *= 0.55 + 0.45 * vMask.w; g = film * veil * 0.035;
    }
    float tone = mix(1.0, clamp(local / 0.10, 0.55, 1.5), 0.22); c *= tone * mix(1.0, relief, 0.85) * marks;
    float tissue = smoothstep(0.24, 0.42, (dinoBase.r - max(dinoBase.g, dinoBase.b)) / max(dinoBase.r, 0.01)) * smoothstep(0.46, 0.34, baked), on = (1.0 - smoothstep(0.012, 0.028, vMask.z)) * (1.0 - tissue);
    col = mix(col, c, on); rough = mix(rough, clamp(r + (baked - 0.6) * 0.45 + dinoFade * (0.5 - dinoDetail.z) * 0.2, 0.06, 1.0), on); metal = mix(metal, m, on); glow += g * on * (0.4 + 0.6 * min(relief, 1.0));
  }`;

/** MeshStandardMaterial + tiling scale detail, thin-skin transmission, wrapped terminator, rim. One program for every species. */
function skinMaterial(src, meta, detail, seed) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, metalnessMap: null, aoMap: src.aoMap, metalness: 0, roughness: 1, aoMapIntensity: 1,
    vertexColors: src.vertexColors, alphaTest: src.alphaTest, alphaToCoverage: src.alphaTest > 0 });                                       // feather cards: tint per vertex, cut-out alpha
  m.uniforms = {
    uDetail: { value: detail }, uDetailK: { value: new THREE.Vector3(meta.detail ?? 40, meta.detailNormal ?? 0.55, meta.detailColor ?? 0.35) },
    uTint: { value: new THREE.Vector3(1 + (seed - 0.5) * 0.10, 1 + (((seed * 7.31) % 1) - 0.5) * 0.05, 1 - (seed - 0.5) * 0.10).multiplyScalar(0.92 + ((seed * 3.17) % 1) * 0.16) }, uSeed: { value: seed * 40 }, uWet: { value: meta.wet ?? 0 }, uFold: { value: 0 },
    uSkin: { value: new THREE.Vector4() }, uSkinA: { value: new THREE.Color() }, uSkinB: { value: new THREE.Color() }, uSkinC: { value: new THREE.Color() },
  };
  m.envMapIntensity = 1;
  m.customProgramCacheKey = () => 'dino-skin';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _mask;\nvarying vec4 vMask;\nvarying vec3 vRest, vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = _mask; vRest = position; vRestN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uDetail; uniform vec3 uDetailK, uTint; uniform float uSeed, uWet, uFold; varying vec4 vMask; varying vec3 vRest; vec3 dinoDetail; float dinoFade, dinoFold, dinoPleat;
      float dinoNoise(vec3 p) { p = sin(p * 1.7 + 1.3 * sin(p.zxy * 1.1 + uSeed)); return (p.x + p.y + p.z) / 3.0; }`)
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + COAT)
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_ALPHATEST
        { vec2 t = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1.0 + 0.35 * max(0.0, 0.5 * log2(max(dot(dFdx(t), dFdx(t)), dot(dFdy(t), dFdy(t))))); } // small mips average the alpha away
        #endif
        dinoBase = diffuseColor.rgb;
        vec2 dUv = vMapUv * uDetailK.x; dinoFade = vMask.x * smoothstep(0.55, 0.12, max(length(dFdx(dUv)), length(dFdy(dUv))));
        dinoDetail = texture2D(uDetail, dUv).xyz;
        diffuseColor.rgb *= mix(1.0, 0.55 + 0.75 * dinoDetail.z, dinoFade * uDetailK.z);
        diffuseColor.rgb *= mix(vec3(1.0), uTint * (1.0 + 0.10 * dinoNoise(vRest * 0.9 + uSeed)), 1.0 - vMask.z);
        diffuseColor.rgb *= 1.0 - 0.35 * uWet * (1.0 - vMask.z);
        // Wing skin (mask w = 0) gathers when the arm is folded: soft pleats along the bones, wider where the chord is squeezed against the finger; dull and thick, no light through it.
        dinoFold = (1.0 - vMask.w) * uFold; float tight = smoothstep(0.6, 1.2, abs(vRest.x)); float phase = vRest.z * (34.0 - 21.0 * tight) + 2.6 * dinoNoise(vRest * 3.0) + 1.2 * sin(vRest.x * 5.0); /* pleats thinner than a few pixels fade out instead of flickering */ dinoPleat = 0.5 + (0.5 - 0.25 * tight) * (1.0 - smoothstep(0.8, 2.4, fwidth(phase))) * sin(phase); dinoPleat *= 0.75 + 0.25 * dinoNoise(vRest * 11.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.75) * (0.62 + 0.32 * dinoPleat), dinoFold);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + dinoFade * (0.5 - dinoDetail.z) * 0.22, 0.03, 1.0); roughnessFactor *= 1.0 - 0.62 * uWet;`)
      .replace('#include <normal_fragment_maps>', chunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy += (dinoDetail.xy * 2.0 - 1.0) * dinoFade * uDetailK.y;') + `
        if (dinoFold > 0.01) { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1), h = dinoPleat * 0.022 * dinoFold;
          vec3 g = sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2); float l = length(g), m = abs(dt) * 1.1; normal = normalize(abs(dt) * normal - g * min(1.0, m / max(l, 1e-9))); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uSkin.x > 0.5) coat(diffuseColor.rgb, roughnessFactor, metalnessFactor, totalEmissiveRadiance, texelRoughness.g, saturate(dot(normal, normalize(vViewPosition))));')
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

/** light: only the small files (LOD1, 512 px maps), always shown: a whole garden fits in memory. They cannot be ridden. tack: false leaves out saddle and rider: an animal to look at, not to ride. */
export async function loadDinos(renderer, ids, onProgress = () => {}, { light = false, tack = !light } = {}) {
  const loader = new GLTFLoader();
  const small = (id) => bodyOf(id) + (bodyOf(id).startsWith('mount') ? '.light' : '.lod1');     // the LOD1 of the winged mounts is a bare shadow caster
  const files = [...new Set(ids.flatMap((id) => (light ? [small(id)] : [bodyOf(id), bodyOf(id) + '.lod1', ...(tack && isMount(id) ? [gearOf(id), gearOf(id) + '.lod1'] : [])])))], gears = tack ? [...new Set(ids.filter(isMount).map(gearOf))] : [];
  let done = 0;
  const detail = await new THREE.TextureLoader().loadAsync(DIR + 'skin_detail.png');
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping; await prepTexture(detail, renderer);
  const find = (scene) => { let m; scene.traverse((o) => { if (o.isSkinnedMesh) m = o; }); return m; };
  const gltf = Object.fromEntries(await Promise.all(files.map(async (f) => { const g = await loader.loadAsync(DIR + f + '.glb'); onProgress(++done / files.length); return [f, g]; })));
  const leather = gears.length && await new THREE.TextureLoader().loadAsync('/tex/brown_leather/nor.avif');
  if (leather) { leather.wrapS = leather.wrapT = THREE.RepeatWrapping; await prepTexture(leather, renderer); for (const g of gears) await prepMaterial(find(gltf[g].scene).material, renderer); }
  // The baked wing beat squeezes the camber of the wing skin to -0.35 (mount) and 0.1 (pteranodon): the skin turns inside out or folds flat and its normals point down or sideways (torn pale strip on the upstroke).
  for (const id of ['mount', 'mount.light', 'pteranodon', ...(light ? ['pteranodon.lod1'] : [])]) for (const t of gltf[id]?.animations.find((c) => c.name === 'fly').tracks ?? []) if (/^web.*scale$/.test(t.name)) t.values = t.values.map((v, i) => (i % 3 === 1 && v < 1 ? (1 + v) / 2 : v));
  const kinds = {};
  for (const id of ids) {
    const g = gltf[light ? small(id) : bodyOf(id)], g1 = light ? null : gltf[bodyOf(id) + '.lod1'], meta = { ...g.scene.userData };
    const mesh = find(g.scene), mesh1 = g1 && find(g1.scene);
    for (const m of [mesh, mesh1]) if (m) await prepMaterial(m.material, renderer);
    mesh.geometry.computeBoundingSphere();
    const sphere = mesh.geometry.boundingSphere.clone(); sphere.radius *= 1.3;            // room for any pose, so no per-frame bound update
    kinds[id] = { id, scene: g.scene, geometry: mesh.geometry, lod1: mesh1, clips: g.animations, meta, sphere, pool: [], mats: [mesh.material, mesh1?.material] };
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
          v.setFromMatrixPosition(camera.matrixWorld); const e = object.matrixWorld.elements, rad = kind.sphere.radius * Math.hypot(e[0], e[1], e[2]), dist = Math.max(1, Math.hypot(v.x - e[12], v.y - e[13], v.z - e[14]) - rad * 0.5);
          const size = rad / dist / Math.tan((camera.fov ?? 60) * Math.PI / 360);
          const want = size > LOD1_AT * (lod ? LOD_HYST : 1) * 2 || !kind.mats[1]?.map ? 0 : 1;   // a bare LOD1 only throws shadows
          lod = want;
          step = size > 0.25 ? 0 : size > 0.08 ? 1 / 32 : 1 / 16;                          // far animals animate at 30 / 15 Hz
        }
        if (pending >= step) { mixer.update(pending); pending = 0; if (actions.glide) for (const m of meshes) m.material.uniforms.uFold.value = Math.max(0, 1 - weight('glide') - weight('fly') - 0.6 * weight('jump')); }
      },
      setLod(i) { lod = i; },
      /** Puts on a coat of src/skins.js; 'natural' or an unknown id is the baked look. */
      skin(id) { for (const m of meshes) wear(m.material, id, kind.meta); return d; },
      release() { d.skin('natural'); object.removeFromParent(); mixer.stopAllAction(); current = base = null; if (!kind.pool.includes(d)) kind.pool.push(d); },
    };
    mixer.addEventListener('finished', () => { if (base) { current.enabled = true; d.play(base, { fade: 0.35, rate: actions[base].timeScale }); } });
    return d;
  }

  const dinos = {
    ids: ids.filter((i) => !isMount(i)), kinds,
    spawn(id) {
      const kind = kinds[id]; if (!kind) throw new Error('dino not loaded: ' + id);
      const d = kind.pool.pop() ?? build(kind); d.object.position.set(0, 0, 0); d.object.rotation.set(0, 0, 0); d.object.scale.setScalar(1); d.object.visible = true; return isMount(id) ? d.play('idle') : d;             // a mount comes alone, without tack and rider
    },
    /** The saddled animal under the player: 'mount', 'mount_sea' or 'ride_<species>'. Smoothed inputs: bank, pitch, lean -1..1, flap 0..1. */
    mount(id = ids.find(isMount)) {
      const kind = kinds[id]; if (!tack || !kind || !isMount(id)) throw new Error('mount not loaded: ' + id);
      const gear = gearOf(id); return createMount(build(kind), find(gltf[gear].scene), find(gltf[gear + '.lod1'].scene), leather, skinMaterial, inPass, kind.sphere);
    },
    dispose() { for (const k of Object.values(kinds)) for (const g of [k.geometry, k.lod1?.geometry]) g?.dispose(); for (const k of Object.values(kinds)) for (const m of k.mats) if (m) for (const t of ['map', 'normalMap', 'roughnessMap']) m[t]?.dispose(); for (const g of gears) { const m = find(gltf[g].scene).material; for (const t of ['map', 'normalMap', 'roughnessMap']) m[t]?.dispose(); } detail.dispose(); if (leather) leather.dispose(); },
  };
  return dinos;
}
