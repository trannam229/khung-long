// Visuals for the obstacles of plan.js. buildObstacles() returns one object per obstacle: { o, group, update(player, dt, time) }.
// Rock shapes are displaced meshes with triplanar scanned textures; wood, vines and boulders come from flora.obstacleMesh.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, clamp, smooth } from './physics.js';
import { fallHeight, FALL_FROM, FALL_TO, LOW } from './plan.js';
import { makeGaze, makeBite, LENGTH, INFO } from './herd.js';
import { BIOMES } from '../biomes.js';
import { lavaMaterial as lavaRiver } from '../world/effects.js';
import { towerRadius } from '../world/layout.js';
import { snowPatch } from '../world/gfx.js';
import * as surface from '../world/surface.js';
import { ringTime } from './fx.js';

const N = new ImprovedNoise(), noise = (x, y, z) => N.noise(x, y, z);
const fbm = (x, y, z, o = 4) => { let a = 0.5, f = 1, v = 0; for (let i = 0; i < o; i++) { v += a * noise(x * f + i * 7.3, y * f, z * f); a *= 0.5; f *= 2.07; } return v; };
const ridge = (x, y, z, o = 4) => { let a = 0.5, f = 1, v = 0; for (let i = 0; i < o; i++) { v += a * (1 - 2 * Math.abs(noise(x * f, y * f + i * 3.1, z * f))); a *= 0.5; f *= 2.1; } return v; };

// Rock look per biome: scan, tint, moss amount on upward faces, metres per texture tile.
const ROCK = {
  jungle_river: ['mossy_rock', '#a9aa98', 0.85, 5], banyan: ['mossy_rock', '#9c9c8a', 0.9, 4], karst_lagoon: ['rock_face', '#cfc9b8', 0.6, 7],
  red_canyon: ['cliff_side', new THREE.Color(1.3, 1.6, 2.4), 0, 8], savanna: ['rock_face', '#fff0d2', 0, 6], cliff_caves: ['rock_face', '#bdb8aa', 0.5, 7],
  cloud_valley: ['mossy_rock', '#aeb0a4', 0.8, 6], volcano: ['cliff_side', '#4d4644', 0, 6],
  meteor_day: ['cliff_side', '#7a6353', 0, 6], polar_night: ['rock_face', '#c9d6e4', 0, 7], deep_sea: ['rock_face', '#9fb8a8', 0.45, 6],
};

const texCache = new Map();
export function tex(name, map, renderer) {
  const key = `${name}/${map}`;
  if (!texCache.has(key)) {
    const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}tex/${key}.avif`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (map === 'diff') t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
  }
  return texCache.get(key);
}

const matCache = new Map();
export function triplanar(name, tint, moss, tile, extra = {}) {
  const key = [name, tint, moss, tile, extra.key].join();
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 1, metalness: 0 });
  const u = { tDiff: { value: tex(name, 'diff') }, tNor: { value: tex(name, 'nor') }, tArm: { value: tex(name, 'arm') }, tMoss: { value: tex('aerial_grass_rock', 'diff') }, uTile: { value: 1 / tile }, uMoss: { value: moss }, uTime: extra.time ?? { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_INSTANCING\n vTn = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;\n#else\n vTn = mat3(modelMatrix) * objectNormal;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vTp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;\n#else\n vTp = (modelMatrix * vec4(position, 1.)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTp; varying vec3 vTn; uniform sampler2D tDiff, tNor, tArm, tMoss; uniform float uTile, uMoss, uTime;
vec3 tpW, tpArm; vec2 tpX, tpY, tpZ; float tpMoss;
vec3 tpS(sampler2D t, float k) { return texture2D(t, tpX * k).rgb * tpW.x + texture2D(t, tpY * k).rgb * tpW.y + texture2D(t, tpZ * k).rgb * tpW.z; }`)
      .replace('#include <map_fragment>', `
vec3 tpN = normalize(vTn); tpW = pow(abs(tpN), vec3(5.)); tpW /= dot(tpW, vec3(1.));
tpX = vTp.zy * uTile; tpY = vTp.xz * uTile; tpZ = vTp.xy * uTile;
vec3 tpD = tpS(tDiff, 1.) * mix(vec3(1.), tpS(tDiff, .173) * 2.2, .55);   // second scale breaks up tiling
tpArm = tpS(tArm, 1.);
float tpBreak = tpS(tDiff, .37).g;
tpMoss = uMoss * smoothstep(.25, .75, tpN.y + (tpBreak - .35) * 1.1);
diffuseColor.rgb *= tpD * mix(1., tpArm.r, .7);
diffuseColor.rgb *= 1. - .22 * smoothstep(.45, .7, tpS(tDiff, .061).r) * (1. - tpN.y);   // damp streaks on walls
diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(tMoss, tpY * 1.7).rgb * vec3(.62, .82, .36), tpMoss);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mix(clamp(tpArm.g * 1.05, .35, 1.), .95, tpMoss);')
      .replace('#include <normal_fragment_maps>', `
{ vec3 nx = texture2D(tNor, tpX).xyz * 2. - 1., ny = texture2D(tNor, tpY).xyz * 2. - 1., nz = texture2D(tNor, tpZ).xyz * 2. - 1.;
  vec3 wn = normalize(vTn), g = vec3(0., nx.y, nx.x) * tpW.x + vec3(ny.x, 0., ny.y) * tpW.y + vec3(nz.x, nz.y, 0.) * tpW.z;
  normal = normalize((viewMatrix * vec4(normalize(wn + g * 1.15), 0.)).xyz); }`);
    extra.patch?.(s);
    snowPatch(s);
  };
  m.customProgramCacheKey = () => 'tri' + (extra.key ?? '');
  matCache.set(key, m); return m;
}
export const rockMaterial = (biome) => triplanar(...ROCK[biome]);
// The rider always comes from the shaded side of the wood: pale bark with deep furrows along the grain, or it is a black slab.
export const woodMaterial = () => triplanar('palm_bark', new THREE.Color(2.5, 2.3, 2.05), 0.6, 1.5, { key: 'wood', patch: (s) => {
  s.fragmentShader = s.fragmentShader.replace('void main() {', `float wdH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float wdN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wdH(i), wdH(i + vec2(1, 0)), f.x), mix(wdH(i + vec2(0, 1)), wdH(i + vec2(1, 1)), f.x), f.y); }
void main() {`).replace('float roughnessFactor =', `{ vec2 q = vec2(vTp.x + vTp.z * .6, vTp.y + vTp.z * .5); q += vec2(.12, .05) * (vec2(wdN(q * vec2(4., 9.)), wdN(q * vec2(3., 8.) + 7.)) - .5) * 2.; float k = wdN(q * vec2(.9, 2.3) + 3.); q *= vec2(3.6, 21.); // plates longer along the trunk, cracks between them
  vec2 c = floor(q), w = fract(q); float a = 9., b = 9., id = 0.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 o = vec2(i, j), h = c + o; float l = length(o + .5 + .4 * (vec2(wdH(h), wdH(h + 5.3)) * 2. - 1.) - w); if (l < a) { b = a; a = l; id = wdH(h + 9.1); } else b = min(b, l); }
  float g = wdN(q * vec2(6., 5.)); diffuseColor.rgb *= mix(mix(.34, 1.15, smoothstep(-.02, .2 + .3 * k, b - a + .3 * (g - .5))) * (.72 + .22 * id + .4 * g), 1., tpMoss); }
float roughnessFactor =`);
} });

const lavaTime = { value: 0 };
// Dark crust with glowing veins. `flow` = share of open lava.
const lavaMaterial = (flow) => triplanar('burned_ground_01', '#5a504c', 0, 3, { key: 'lava' + flow, time: lavaTime, patch: (s) => {
  s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
{ vec3 q = vTp * ${flow > 0.5 ? '.55' : '1.3'}; float n = tpS(tDiff, .8).r + tpS(tArm, .33).g * .6 + .13 * sin(q.x * 1.7 + uTime * .5 + sin(q.z * 2.3 - uTime * .35) * 1.6);
  float heat = smoothstep(${flow > 0.5 ? '.95, .35' : '.62, .38'}, n);
  totalEmissiveRadiance += mix(vec3(.9, .06, .004), vec3(1.6, .62, .09), heat) * heat * ${flow > 0.5 ? '7.' : flow > 0 ? '1.6' : '4.'}; diffuseColor.rgb *= 1. - heat; }`);
} });

// ---- geometry -------------------------------------------------------------
function displaced(geo, fn) {
  const g = mergeVertices(geo.deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// Rock column with the same erosion shapes as the world's towers.
const TOWER = { red_canyon: 'mesa', savanna: 'mesa', volcano: 'basalt', meteor_day: 'basalt', cloud_valley: 'pillar' };
function pillarGeometry(r, h, seed, kind, step = 1) { // step 2: half as fine, for walls of many
  const t = { kind, r, h, seed: seed % 97 }, rows = clamp(Math.round(h / 0.62 / step), 24, 260 / step), cols = clamp(Math.round(r * 9 / step), 32 / step, 56 / step), pos = [], idx = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const k = 1 - Math.pow(1 - i / rows, 1.25), a = ((j % cols) / cols) * Math.PI * 2, d = lerp(r * (1.02 - 0.24 * k) * Math.sqrt(1 - Math.pow(k, 7)), towerRadius(t, a, k), clamp(r / 9, 0.5, 1)) * (1 + clamp(((1 - k) * h) / r - 8, 0, 26) * 0.035);
    pos.push(Math.cos(a) * d, k * h, Math.sin(a) * d);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const p = i * (cols + 1) + j, q = p + cols + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = mergeVertices(g, 1e-3); g.computeVertexNormals(); return g;
}
// Rock swept along an upside-down U. Displacement points away from the opening so that the hole stays as wide as it looks.
function archGeometry({ w, y1, top, leg }, u0, yFoot, depth, seed) {
  const fat = seed % 2 ? 1 : -1, o = (seed % 991) * 0.71, rows = 120, cols = 40, pos = [], idx = [];
  const H = y1 + top / 2 - yFoot, W = w + leg / 2;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, k = clamp(Math.abs(t - 0.5) * 2, 0, 1), sideSign = t < 0.5 ? -1 : 1, bend = 1 - k; // 0 at the feet, 1 on top
    // superellipse centre line
    const ang = Math.PI * t, ex = 0.62, cx = -Math.sign(Math.cos(ang)) * Math.pow(Math.abs(Math.cos(ang)), ex) * W, cy = Math.pow(Math.sin(ang), ex) * H;
    let nx = sideSign * smooth(0, 0.75, k), ny = smooth(0.15, 1, bend) + 1e-3; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
    const low = 1 + clamp((H - cy - 12) / 45, 0, 2.4), thick = lerp(leg, top, smooth(0.45, 0.8, bend)) / 2 * (1 + 0.4 * smooth(0.25, 0, bend)) * low * (sideSign === fat ? 1 + 0.7 * smooth(0.45, 0.95, k) : 1), deep = depth / 2 * (1 + 0.5 * smooth(0.3, 0, bend)) * low;
    for (let j = 0; j <= cols; j++) {
      const b = (j / cols) * Math.PI * 2, ca = Math.cos(b), sa = Math.sin(b), out = ca * thick, px = cx + nx * (out + (thick - leg / 2) * smooth(0.6, 0.9, k)), py = cy + ny * out, pz = sa * deep;
      const n = fbm(px * 0.2 + o, py * 0.17, pz * 0.2, 6) * 1.15 + ridge(px * 0.12 + o, py * 0.5, pz * 0.16, 3) * 0.3 + ridge(px * 0.55 + o, py * 0.22, pz * 0.55, 3) * 0.22, inner = ca < 0 ? 0.35 : 1;
      const d = n * 2.1 * inner + (ca < 0 ? 0 : 0.5);
      pos.push(u0 + px + nx * ca * d, yFoot + py + ny * ca * d, pz + sa * d);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = mergeVertices(g, 1e-3); g.computeVertexNormals(); return g;
}
function boulderGeometry(seed, detail = 4) {
  const o = (seed % 983) * 0.93;
  return displaced(new THREE.IcosahedronGeometry(1, detail * 3), (v) => { v.normalize(); const c = 1 - 0.32 * Math.max(0, noise(v.x * 1.3 + o, v.y * 1.3, v.z * 1.3)) ; v.multiplyScalar(c + ridge(v.x * 1.1 + o, v.y * 1.1, v.z * 1.1, 4) * 0.22 + fbm(v.x * 4 + o, v.y * 4, v.z * 4, 3) * 0.1); v.y *= 0.86; });
}
// Block broken out of a cliff: a lump cut flat by a dozen random planes, edges chipped.
function blockGeometry(seed, detail = 14) {
  const r = rng(seed), o = (seed % 983) * 0.93, cuts = Array.from({ length: 13 }, () => { const n = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); return [n, lerp(0.5, 0.78, r())]; });
  return displaced(new THREE.IcosahedronGeometry(1, detail), (v) => { v.normalize(); for (const [n, c] of cuts) { const d = v.dot(n) - c; if (d > 0) v.addScaledVector(n, -d); } v.multiplyScalar(1.22 * (1 + ridge(v.x * 2.2 + o, v.y * 2.2, v.z * 2.2, 3) * 0.05 + fbm(v.x * 6 + o, v.y * 6, v.z * 6, 3) * 0.06)); });
}
function stalactiteGeometry(r, len, seed) {
  const o = (seed % 977) * 0.77;
  return displaced(new THREE.CylinderGeometry(1, 0.02, 1, 22, 22, true), (v) => {
    const t = 0.5 - v.y, a = Math.atan2(v.z, v.x), k = Math.pow(1 - t, 0.75) * r * (1 + ridge(Math.cos(a) * 1.8 + o, t * 0.6, Math.sin(a) * 1.8, 3) * 0.35 + 0.12 * Math.sin(t * 26 + o)) + 0.04;
    v.set(Math.cos(a) * k * (1 + 0.9 * smooth(0.18, 0, t)), -t * len, Math.sin(a) * k * (1 + 0.9 * smooth(0.18, 0, t)));
  });
}
// Knotted limb along a list of points; radius tapers r0 -> r1.
function limbGeometry(points, r0, r1, seed, seg = 40, sides = 14) {
  const curve = new THREE.CatmullRomCurve3(points), o = (seed % 971) * 0.61, g = new THREE.TubeGeometry(curve, seg, 1, sides, false), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / seg; curve.getPointAt(t, c); v.fromBufferAttribute(p, i).sub(c);
    const r = lerp(r0, r1, Math.pow(t, 0.8)), a = ((i % (sides + 1)) % sides) / sides * 6.2832 + t * 2.5, flare = 1 + 1.1 * smooth(0.12, 0, t) * (r0 > 0.7 ? 0.6 + 0.6 * Math.sin(a * 4 + o) : 0);
    const bark = ridge(Math.cos(a) * 2.1 + o, t * seg * 0.09, Math.sin(a) * 2.1, 3) * 0.24 + ridge(c.x * 0.45 + o, c.y * 0.6, Math.cos(a) + c.z, 3) * 0.3 + noise(t * seg * 0.23, o, Math.sin(a)) * 0.22;
    p.setXYZ(i, ...v.multiplyScalar(r * flare * (1 + bark)).add(c).toArray());
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); return m;
}

// ---- builders -------------------------------------------------------------
// Scanned props of one obstacle are drawn together: one instanced mesh per shape, placed in world coordinates as flora's shader expects.
function batch(g, flora) {
  g.updateMatrixWorld(true); const by = new Map();
  g.traverse((m) => { if (m.isMesh && m.material === flora.materials?.[1]) by.get(m.geometry)?.push(m) ?? by.set(m.geometry, [m]); });
  for (const [geo, list] of by) {
    const im = new THREE.InstancedMesh(geo, list[0].material, list.length); im.customDepthMaterial = list[0].customDepthMaterial; im.userData.batch = true; im.position.copy(g.position).negate();
    list.forEach((q, i) => { im.setMatrixAt(i, q.matrixWorld); q.removeFromParent(); });
    g.add(im);
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const boxOf = new THREE.Box3(), sizeOf = new THREE.Vector3(), centreOf = new THREE.Vector3();
// Clone of a flora mesh, centred on x/z with its base on y = 0, long axis turned along x when `along`.
function prop(flora, kind, along) {
  const m = flora.obstacleMesh(kind), g = new THREE.Group(), inner = new THREE.Group(); inner.add(m); g.add(inner);
  boxOf.setFromObject(m).getSize(sizeOf); boxOf.getCenter(centreOf); m.position.x -= centreOf.x; m.position.z -= centreOf.z; m.position.y -= boxOf.min.y;
  if (along && sizeOf.z > sizeOf.x) { inner.rotation.y = Math.PI / 2; sizeOf.set(sizeOf.z, sizeOf.y, sizeOf.x); }
  g.userData.size = sizeOf.clone(); return g;
}
// aMat = what world/surface.js expects per vertex: moss (ledges and crown), unused, unused, ambient occlusion.
function withMat(g) {
  g.computeBoundingBox(); const p = g.attributes.position, nr = g.attributes.normal, n = p.count, a = new Uint8Array(n * 4), { min, max } = g.boundingBox, h = max.y - min.y;
  for (let i = 0; i < n; i++) { const y = p.getY(i) - min.y; a[i * 4] = 255 * Math.max(smooth(0.35, 0.8, nr.getY(i)), 0.8 * smooth(0.8, 1, y / h)); a[i * 4 + 3] = 255 * (0.62 + 0.28 * smooth(-0.7, 0.3, nr.getY(i))) * (0.6 + 0.4 * smooth(0, 7, y)); }
  g.setAttribute('aMat', new THREE.BufferAttribute(a, 4, true)); return g;
}
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.userData.own = true; return m; };

export async function buildObstacles(plan, env, biomeId, { flora, dinos, root, slice, leg, doom }) {
  // Standing rock uses the same shader as the world's cliffs; tumbling rock needs the rotation-aware one.
  const loose = rockMaterial(biomeId), rock = leg._?.owned?.find((m) => m.customProgramCacheKey() === 'rock') ?? loose, tumble = biomeId === 'savanna' ? rock : loose; // the plain's own sandstone
  const list = [], tower = TOWER[biomeId] ?? 'karst';
  const green = !['red_canyon', 'volcano', 'savanna', 'meteor_day', 'polar_night', 'deep_sea'].includes(biomeId);
  for (const o of plan.obstacles) {
    const g = new THREE.Group(), r = rng(o.seed), R = (a, b) => lerp(a, b, r());
    g.position.set(env.cx(o.s), 0, -o.s);
    const item = { o, group: g, update: null }, gy = env.groundY(env.cx(o.s), -o.s), ground = (u, ds) => env.groundY(env.cx(o.s + ds) + u, -o.s - ds);
    const at = (m, u, y, ds) => { m.position.set(u + env.cx(o.s + ds) - env.cx(o.s), y, -ds); g.add(m); return m; };
    const tops = []; // [kind, u, y, ds, scale]
    const tufts = (m, n, u, ds, s0, s1) => { const p = m.geometry.attributes.position, q = m.geometry.attributes.normal, up = []; let hi = -1e9; for (let i = 0; i < p.count; i++) hi = Math.max(hi, p.getY(i)); for (let i = 0; i < p.count; i++) if (q.getY(i) > 0.5 && p.getY(i) > hi - 4) up.push(i); // on the drawn rock, so none floats beside it
      for (let i = 0; i < n && up.length; i++) { const j = up[Math.floor(r() * up.length)], sc = R(s0, s1); tops.push([['shrub', 'fern', 'broadleaf'][i % 3], u + p.getX(j), m.position.y + p.getY(j) - 0.3 * sc, ds - p.getZ(j), sc]); } };
    const wood = (y0, it, sink) => { // logs laid end to end across the way
      let x = -it.w / 2; const kinds = ['log_a', 'log_b'];
      while (x < it.w / 2) { const m = prop(flora, kinds[Math.floor(r() * 2)], true), k = (it.h + sink) / m.userData.size.y, len = m.userData.size.x * k; m.scale.setScalar(k); m.rotation.y = R(-0.09, 0.09) + (r() < 0.5 ? Math.PI : 0); at(m, x + len / 2, Math.min(ground(clamp(x + len / 2, -5, 5), 0), y0 + 0.4) - sink, R(-0.25, 0.25)); x += len * 0.86; }
    };
    switch (o.kind) {
      case 'log': wood(gy, o.items[0], 0.12); break;
      case 'root': {
        const it = o.items[0], parts = [];
        for (let i = 0; i < 6; i++) { const z = R(-0.5, 0.5) * it.deep, pts = []; for (let k = 0; k <= 9; k++) { const u = lerp(-it.w / 2 - 4, it.w / 2 + 4, k / 9); pts.push(V(u, ground(clamp(u, -7, 7), 0) + (k % 2 ? R(0.2, 0.75) : R(-0.15, 0.3)) * it.h, z + R(-0.45, 0.45))); } if (i % 2) pts.reverse(); parts.push(limbGeometry(pts, R(0.32, 0.52), R(0.12, 0.2), o.seed + i, 72, 11)); }
        g.add(mesh(mergeGeometries(parts), woodMaterial()));
        for (let i = 0; i < 3; i++) tops.push(['fern', R(-6, 6), null, R(-1, 1), R(0.5, 0.8)]);
        break;
      }
      case 'branch_low': case 'branch_high': {
        const it = o.items[0], big = o.kind === 'branch_high', dir = r() < 0.5 ? -1 : 1, rad = big ? 1 : 0.42, pts = [], parts = [];
        // A tree that leans over the way: rooted on one bank, crossing level, crown rising on the other side.
        const half = env.corridor(o.s).half, foot = -(half + (big ? 9 : 5)), base = ground(dir * foot, 0) - 1, up = it.y - base;
        for (const [u, y] of [[foot, base], [foot + (big ? 1.5 : 0.7), base + up * 0.62], [-half - (big ? 1.5 : 0.6), it.y + 0.5], [-half * 0.4, it.y + 0.1], [half * 0.3, it.y + 0.05], [half * 0.9, it.y + 0.5], [half + 3, it.y + 2], [half + (big ? 9 : 6), it.y + (big ? 6 : 3.6)]]) pts.push(V(dir * u, y + R(0, 0.25) * rad, R(-0.4, 0.4) * rad));
        parts.push(limbGeometry(pts, rad * 1.8, rad * 0.45, o.seed, 96, 26)); if (green) for (const s of [1, -1]) tops.push([s > 0 ? 'tree_jungle_b' : 'tree_fern', dir * s * (half + (big ? 10 : 7)), null, R(-2, 2), s > 0 ? 0.7 : 1]);
        const curve = new THREE.CatmullRomCurve3(pts), thick = (t) => lerp(rad * 1.8, rad * 0.45, Math.pow(t, 0.8)) * 1.25, line = Array.from({ length: 61 }, (_, i) => { const c = curve.getPointAt(i / 60); return [c.x, c.y, thick(i / 60)]; });
        // Upper (+1) or lower (-1) face of the trunk near x, bark ridges included: plants sit on it or hang from it. Leaves that reached through the wood showed as pale scribbles on its dark side.
        const face = (x, w, up) => { let y = up > 0 ? -1e9 : 1e9; for (const [cx, cy, th] of line) if (Math.abs(cx - x) < w + 0.3) y = up > 0 ? Math.max(y, cy + th) : Math.min(y, cy - th); return Math.abs(y) < 1e9 ? y : it.y; };
        for (let i = 0, n = big ? 13 : 9; i < n; i++) { // side branches sweep up and along the trunk, each ends in foliage
          const p = curve.getPoint(lerp(0.3, 0.97, (i + r() * 0.7) / n)), k = big ? 1.9 : 1, q = p.clone().add(V(dir * R(0.6, 2.4) * k, R(0.8, 2.1) * k, (i % 2 ? 1 : -1) * R(0.7, 2) * k));
          parts.push(limbGeometry([p, p.clone().lerp(q, 0.4).add(V(0, 0.35 * k, 0)), q], rad * 0.34, rad * 0.05, o.seed + i, 16, 9));
          if (green) for (let j = 0; j < 3; j++) { const m = p.clone().lerp(q, 0.55 + j * 0.24), x = m.x + R(-0.4, 0.4) * k, z = R(-0.4, 0.4) * k, sc = R(0.55, 0.95) * k; tops.push([j === 1 ? 'broadleaf' : 'shrub', x, Math.max(m.y - 0.45 * k, face(x, sc * 0.7, 1) + (j === 1 ? 0.05 : 0.4) * sc), -m.z + z, sc]); }
        }
        if (green) for (let i = 0; i < (big ? 14 : 8); i++) { const p = curve.getPoint(R(0.18, 0.95)), z = R(-0.3, 0.3) * rad, sc = R(0.5, 0.95) * (big ? 1.2 : 0.8); tops.push(['fern', p.x, face(p.x, 0, 1) + 0.12 * sc, -p.z + z, sc]); }
        g.add(mesh(mergeGeometries(parts), woodMaterial()));
        for (let i = 0; i < (green ? (big ? 7 : 5) : 0); i++) { const v = prop(flora, 'vine'), p = pts[i % 8], len = big ? R(2, 4) : R(0.35, 0.6), x = p.x + R(-1, 1); v.rotation.set(0, r() * 6, 0); v.scale.set(big ? 0.8 : 0.45, len / v.userData.size.y, big ? 0.8 : 0.45); v.position.set(x, face(x, 0, -1) - len + 0.1, p.z); g.add(v); }
        break;
      }
      case 'rock': case 'stump': for (const it of o.items) {
        if (o.kind === 'rock' && !green) { // dry country: blocks of the cliffs' own stone with the pieces that broke off
          const parts = []; for (let k = 0; k < 9; k++) { const q = k ? it.r * R(0.1, 0.34) : it.r, u = k ? it.u + R(-1, 1) * it.r * 1.8 : it.u, ds = k ? it.ds + R(-1, 1) * it.r * 1.8 : it.ds; parts.push(blockGeometry(o.seed + Math.round(it.u * 31) + k, k ? 4 : 14).scale(q * R(1, 1.25), q * R(0.85, 1.05), q * R(0.95, 1.15)).rotateX(R(-0.25, 0.25)).rotateY(r() * 6.3).translate(u + env.cx(o.s + ds) - env.cx(o.s), ground(u, ds) + q * 0.45, -ds)); }
          g.add(mesh(mergeGeometries(parts), tumble)); continue;
        }
        const m = prop(flora, o.kind === 'stump' ? 'stump' : ['rock_a', 'rock_b', 'rock_c', 'rock_d', 'boulder'][Math.floor(r() * 5)]), sz = m.userData.size, k = 2 * it.r / Math.max(sz.x, sz.z);
        m.scale.set(k, Math.min(k * 1.6, Math.max(k, it.r * (o.kind === 'stump' ? 1.35 : 1.5) / sz.y)), k); m.rotation.y = r() * 6.3; at(m, it.u, it.y - 0.15 * it.r, it.ds);
        if (green) tops.push(['fern', it.u + R(-1, 1), null, it.ds - it.r, R(0.5, 0.9)]);
      } break;
      case 'vine': const limb = env.giant ? 13.5 : 8.5; /* well over the head of the rider */ for (const it of o.items) {
        const y0 = it.y0 ?? it.y + 0.6, y1 = it.y1 ?? it.y + limb, n = 9;
        for (let i = 0; i < n; i++) { if (biomeId === 'deep_sea') { const k = prop(flora, 'kelp'), u = it.u + R(-0.9, 0.9) * it.r, z = it.ds + R(-0.8, 0.8), foot = ground(u, z) - 0.3, h = (y1 - foot) * R(0.8, 1.05), w = Math.min(1.6, h / k.userData.size.y); k.scale.set(w, h / k.userData.size.y, w); k.rotation.y = r() * 6.3; at(k, u, foot, z); continue; } // a forest of kelp that grows from the floor
          const v = prop(flora, 'vine'), len = (y1 - y0) * (i < 3 ? R(0.92, 1.05) : R(0.45, 0.95)), w = R(0.4, 0.75) * it.r / Math.max(0.35, Math.max(v.userData.size.x, v.userData.size.z) / 2) * 0.8; v.scale.set(w, len / v.userData.size.y, w); v.rotation.y = r() * 6.3; at(v, it.u + R(-0.8, 0.8) * it.r, y1 - len, it.ds + R(-0.5, 0.5)); }
      }
        if (o.items.length && biomeId !== 'deep_sea') { // the limb the curtain hangs from
          const top = o.items[0].y1 ?? gy + limb, half = env.corridor(o.s).half + 5, dir = r() < 0.5 ? -1 : 1, base = ground(-dir * half, 0) - 1, pts = [V(-dir * half, base, 0), V(-dir * (half - 0.8), lerp(base, top, 0.6), 0.3), V(-dir * (half - 4), top - 0.3, 0)]; for (let k = 1; k <= 4; k++) pts.push(V(dir * lerp(4 - half, half + 4, k / 4), top + R(-0.2, 0.5) + k * 0.25, R(-0.4, 0.4)));
          const parts = [limbGeometry(pts, 0.95, 0.3, o.seed, 72, 14)], curve = new THREE.CatmullRomCurve3(pts); // the limb carries side branches and leaves, and both ends vanish in crowns
          for (let i = 0; i < 11; i++) {
            const p = curve.getPoint(lerp(0.3, 0.98, (i + r() * 0.7) / 11)), q = p.clone().add(V(dir * R(0.5, 2.6), R(-0.2, 2.2), (i % 2 ? 1 : -1) * R(0.8, 2.6))); parts.push(limbGeometry([p, p.clone().lerp(q, 0.45).add(V(0, 0.35, 0)), q], 0.24, 0.05, o.seed + i, 12, 8));
            for (let j = 0; j < 3; j++) { const m = p.clone().lerp(q, 0.4 + j * 0.3); tops.push([j === 1 ? 'broadleaf' : 'shrub', m.x + R(-0.5, 0.5), m.y - 0.5, -m.z + R(-0.5, 0.5), R(0.8, 1.6)]); }
          }
          for (const e of [-1, 1]) tops.push([e < 0 ? 'tree_jungle_b' : 'tree_jungle_a', dir * e * (half + 1.5), null, R(-1, 1), R(0.75, 1)]);
          g.add(mesh(mergeGeometries(parts), woodMaterial()));
        }
        break;
      case 'rockfall': case 'lava_bomb': {
        const bomb = o.kind === 'lava_bomb';
        for (const it of o.items) {
          const m = new THREE.Group(); let q;
          if (bomb) { q = mesh(boulderGeometry(o.seed + it.ds * 100, 4), lavaMaterial(0.3)); q.scale.setScalar(it.r); m.add(q); }
          else { q = mesh(blockGeometry(o.seed + Math.round(it.u * 31)), tumble); q.scale.set(it.r * R(1, 1.2), it.r * R(0.8, 1), it.r * R(0.95, 1.15)); m.add(q); }
          at(m, it.u, 0, it.ds); it.mesh = m; it.rest = it.y + it.r * 0.48; it.spin = V(r(), r(), r()).normalize(); it.turn = r() * 6; it.down = false; it.x0 = m.position.x; it.z0 = m.position.z;
          // Where it breaks loose: the rim of the wall on its side; a bomb comes in a high arc from the crater.
          it.side = it.u < 0 ? -1 : 1; it.reach = 15; it.from = 30;
          if (!bomb) for (let u = Math.abs(it.u) + 3; u < 60; u += 1.5) { const h = ground(it.side * u, it.ds) - it.y; if (h > 12) { it.reach = u - Math.abs(it.u); it.from = Math.min(h, 40); if (ground(it.side * (u + 3), it.ds) - it.y - h < 3) break; } }
        }
        item.update = (p, dt, fx) => {
          const d = o.s - p.s;
          for (const it of o.items) {
            const e = d + it.delay * 0.35 - 6, m = it.mesh, far = bomb ? 100 : FALL_FROM, t = clamp((e - FALL_TO) / (far - FALL_TO), 0, 1), roll = smooth(FALL_TO - 9, FALL_TO, e); // t: 1 at the start, 0 on the ground; then one short hop to its place
            const h = t > 0 ? (bomb ? it.from * t + 130 * t * (1 - t) : fallHeight(e, it.from)) : 0.7 * it.r * Math.sin(Math.PI * roll); m.visible = t < 1;
            m.position.x = it.x0 + it.side * ((bomb ? 95 : it.reach) * t + 1.3 * roll * (t > 0 ? 1 : roll)); m.position.z = it.z0 - (bomb ? 55 * t : 0); m.position.y = it.rest + h; if (!bomb && t > 0) m.position.y = Math.max(m.position.y, env.groundY(g.position.x + m.position.x, g.position.z + m.position.z) + it.r * 0.5);
            m.quaternion.setFromAxisAngle(it.spin, it.turn + (t * 9 + roll * 1.5) * it.side);
            if (!bomb && t === 1 && e < FALL_FROM + 18 && r() < dt * 14) fx.dustAt(g.position.x + it.x0 + it.side * it.reach, it.y + it.from, g.position.z + it.z0, 2, 0.8, 2.5); // pebbles and dust at the rim announce it
            if (t > 0) { if (t < 1) bomb ? fx.trail(m, it.r) : r() < dt * 12 && fx.dust(m, 1, 0.5); }
            else if (!it.down) { it.down = true; if (d > -5) fx.impact(m, it.r, bomb); }
          }
        };
        break;
      }
      case 'lava_crack': {
        const it = o.items[0], n = 64, w = it.w + 6, geo = new THREE.PlaneGeometry(w, 1, n, 10), p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i), t = p.getY(i) * 2, half = it.deep / 2 * (0.95 + fbm(u * 0.35 + o.seed % 50, t > 0 ? 3 : 9, 0, 3) * 0.7), ds = t * half + fbm(u * 0.2, 4, o.seed % 9, 2) * 0.8;
          p.setXYZ(i, u, ground(clamp(u, -9, 9), ds) + 0.05 + 0.05 * (1 - t * t), -ds);
        }
        const uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getY(i), p.getX(i)); // flows along the crack, like the world's lava rivers
        geo.computeVertexNormals(); const m = mesh(geo, (item.lava = lavaRiver(false))); m.castShadow = false; g.add(m);
        const chunk = boulderGeometry(o.seed, 2), im = new THREE.InstancedMesh(chunk, tumble, 70), M = new THREE.Matrix4(), q = new THREE.Quaternion();
        for (let i = 0; i < 70; i++) { const u = R(-w / 2, w / 2), side = r() < 0.5 ? -1 : 1, ds = side * (it.deep / 2 + R(-0.15, 0.55)), k = R(0.12, 0.42) * (r() < 0.2 ? 1.5 : 1); im.setMatrixAt(i, M.compose(V(u, ground(clamp(u, -9, 9), ds) + k * 0.1, -ds), q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), V(k * 1.5, k, k * 1.2))); }
        im.castShadow = im.receiveShadow = true; im.userData.own = true; im.computeBoundingSphere(); g.add(im);
        item.update = (pl, dt, fx) => { const d = o.s - pl.s; if (d < 90 && d > -5 && r() < dt * 14) fx.ember(g.position.x + R(-6, 6), gy + 0.2, -o.s + R(-1, 1)); };
        break;
      }
      case 'meteor': for (const it of o.items) { it.axis = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); it.x = env.cx(o.s + it.ds) + it.u; it.z = -o.s - it.ds; it.dx = R(-14, 30) * Math.sign(it.u - o.items[0].u || 1); }
        item.update = (p, dt, fx) => { // comes down on the line that the collision test knows (fallHeight), a little late for some of them
          for (const it of o.items) {
            const e = o.s - p.s + it.delay * 0.35 - 6, k = clamp((e - FALL_TO) / (100 - FALL_TO), 0, 1); if (e > 100) { it.down = false; continue; }
            if (k > 0) { const l = Math.hypot(it.dx, 90, 60), x = it.x + it.dx * k, y = it.y + 90 * k, z = it.z - 60 * k; doom.rock(x, y, z, it.r, it.axis, k * 9); doom.tail(x, y, z, -it.dx / l, -90 / l, 60 / l, it.r, 24 * it.r, it.delay); }
            else { doom.rock(it.x, it.y + it.r * 0.45, it.z, it.r, it.axis, 0); if (!it.down) { it.down = true; if (o.s - p.s > -5) doom.blast(it.x, it.y, it.z, it.r, true, 0.8); } if (r() < dt * 3) fx.ember(it.x, it.y + it.r, it.z); }
          }
        };
        break;
      case 'chasm': item.update = chasm(o, g, env, tumble, r, R, item); break;
      case 'log_low': {
        const it = o.items[0], W = it.w / 2, dip = env.corridor(o.s).half + 3; let x = -W; // a fallen giant: scanned trunks end to end, both ends on the banks
        while (x < W) { const m = prop(flora, r() < 0.65 ? 'log_a' : 'log_b', true), k = 2.3 * it.r / m.userData.size.y, len = m.userData.size.x * k, u = x + len / 2; m.scale.set(k * 1.15, k, k); m.rotation.y = r() < 0.5 ? Math.PI : 0; m.rotation.z = -Math.sign(u) * 0.1 * smooth(dip - 4, dip + 4, Math.abs(u)); at(m, u, it.y - it.r * 1.2 - 0.09 * Math.max(0, Math.abs(u) - dip), R(-0.2, 0.2)); x += len * 0.9; }
        for (let i = 0; i < 12; i++) tops.push([r() < 0.6 ? 'fern' : 'broadleaf', R(-W, W), it.y + it.r * 0.75, R(-0.4, 0.4), R(0.5, 1)]);
        for (let i = 0; i < 6; i++) { const v = prop(flora, 'vine'), len = R(1, 2.4); v.scale.set(0.6, len / v.userData.size.y, 0.6); at(v, R(-W, W) * 0.8, it.y - len - 0.5, R(-0.6, 0.6)); }
        break;
      }
      case 'rock_pillar': for (const it of o.items) {
        const foot = Math.min(ground(clamp(it.u, -20, 20), it.ds), env.waterY ?? 1e9) - 2.5, h = it.y1 - foot;
        const m = at(mesh(withMat(pillarGeometry(it.r * 0.92, h, o.seed + Math.round(it.u * 10), tower)), rock), it.u, foot, it.ds);
        if (green) tufts(m, 9, it.u, it.ds, 0.5, 0.95);
      } break;
      case 'arch': { const it = o.items[0], foot = Math.min(ground(clamp(it.u, -20, 20), 0), env.waterY ?? 1e9) - 3; const m = mesh(withMat(archGeometry(it, it.u, foot, 4.4, o.seed)), rock); g.add(m); if (green) tufts(m, 12, 0, 0, 0.7, 1.3); break; }
      case 'stalactite': {
        const c = env.corridor(o.s), W = c.half + 5, foot = Math.min(gy, env.waterY ?? 1e9) - 3;
        g.add(mesh(withMat(archGeometry({ w: W, y1: o.roof - 0.2, top: 4, leg: 5 }, 0, foot, 7, o.seed)), rock));
        const parts = [], hang = (r, l, seed, u, y, ds) => parts.push(withMat(stalactiteGeometry(r, l, seed)).translate(u, y, -ds));
        for (const it of o.items) hang(it.r * 1.25, it.len + 0.8, o.seed + Math.round(it.u * 9), it.u, it.y + 0.8, it.ds);
        for (let i = 0; i < 26; i++) { const u = R(-W, W) * 0.72, open = o.items.some((it) => it.len < 2.1 && Math.abs(it.u - u) < 3.4), l = open ? R(0.5, 1.4) : R(1.2, 3.4); hang(0.2 + l * 0.2, l + 0.6, o.seed + i, u, o.roof + 0.6, R(-2.6, 2.6)); }
        g.add(mesh(mergeGeometries(parts), rock));
        break;
      }
      case 'barrier': {
        if (o.beast) { guards(o, item, { env, dinos, ground, R, swim: BIOMES[biomeId].swim }); break; }
        const it = o.items[0], W = it.w / 2, tall = it.top - it.y, swim = BIOMES[biomeId].swim, air = !swim && biomeId !== 'jungle_river' && it.top > gy + 9 + (env.tall ?? 0); item.ice = swim || (biomeId === 'polar_night' && !air);
        if (air) { // in the air: columns of the region's own rock, shoulder to shoulder up to the ceiling and lower towards both ends
          const half = W - 3, low = Math.min(gy, env.waterY ?? 1e9) - 2.5, k = it.top - low > 90 ? 1.6 : 1, parts = []; item.stone = true; // k: from the floor of a deep valley fewer and thicker ones
          for (let row = 0; row < 2; row++) for (let u = -half - 7 + row * 2.7 * k; u < half + 8; u += 5.4 * k * R(0.9, 1.1)) { const top = it.top + R(0, 3) - Math.max(0, Math.abs(u) - half) * 3, foot = Math.min(low, ground(clamp(u, -20, 20), 0) - 2); parts.push(withMat(pillarGeometry(R(3.4, 4.2) * k, top - foot, o.seed + parts.length * 7, tower, 2)).translate(u, foot, (row - 0.5) * 3 + R(-0.3, 0.3))); }
          const m = mesh(mergeGeometries(parts), rock); g.add(m); if (green) tufts(m, 14, 0, 0, 0.7, 1.4);
          break;
        }
        if (item.ice) { // slabs of glacier ice side by side, the joints closed by smaller ones
          const parts = []; if (tall > 12) { // under water: ice broken off a berg, lump on lump up to the light
            for (let y = Math.min(it.y, ground(0, 0)), k = 0; y < it.top; y += 3.6, k++) for (let u = -W + (k % 2) * 2.4; u < W; u += 4.6) { const q = R(2.2, 4.4); parts.push(blockGeometry(o.seed + parts.length, 5).scale(q * 1.15, q * R(0.7, 1.3), q * R(0.5, 0.8)).rotateZ(R(-0.6, 0.6)).rotateY(R(-0.8, 0.8)).translate(u + R(-0.9, 0.9), y + R(-0.8, 0.8), R(-1.4, 1.2))); }
          } else for (let u = -W, i = 0; u < W; i++) { const w = R(1.3, 2.3) * (tall > 12 ? 1.8 : 1), foot = Math.min(ground(clamp(u, -9, 9), 0), it.y + 0.5), h = tall * R(0.82, 1.08) + it.y - foot; parts.push(blockGeometry(o.seed + i, 8).scale(w * 0.78, h * 0.6, R(0.7, 1.1)).rotateZ(R(-0.07, 0.07)).rotateY(R(-0.5, 0.5)).translate(u + w / 2, foot + h * 0.42, R(-0.35, 0.35))); if (i % 2) parts.push(blockGeometry(o.seed + 60 + i, 4).scale(R(0.5, 1), R(0.5, 1.3), R(0.5, 0.9)).translate(u, foot + 0.4, R(0.7, 1.4))); u += w; }
          g.add(mesh(mergeGeometries(parts), iceMat()));
        } else { // storm wood: whole trunks thrown across each other, up to over the rider's head
          const thick = tall > 9 ? 1.65 : 1; /* a jam as high as the river forest */ for (let k = 0, y = it.y; y < it.top - 0.5; k++) { let x = -W - R(0, 3); while (x < W) { const m = prop(flora, r() < 0.5 ? 'log_a' : 'log_b', true), h = R(0.95, 1.3) * thick, q = h / m.userData.size.y, len = m.userData.size.x * q; m.scale.setScalar(q); m.rotation.set(r() * 6.3, R(-0.12, 0.12) + (r() < 0.5 ? Math.PI : 0), R(-0.1, 0.1)); m.position.y = h * 0.5; const u = x + len / 2; at(m, u, Math.max(y, ground(clamp(u, -8, 8), 0)) - 0.1, R(-0.35, 0.35) + (k % 2) * 0.4); x += len * 0.8; } y += 0.88 * thick; }
          const parts = []; for (let i = 0; i < 11; i++) { const u = R(-W, W) * 0.8, y = lerp(it.y, it.top, R(0.2, 0.9)), side = r() < 0.5 ? -1 : 1; parts.push(limbGeometry([V(u, y, 0), V(u + R(-1, 1), y + R(0.2, 1), side * 0.9), V(u + R(-1.6, 1.6), y + R(0.5, 1.9), side * R(1.3, 2.1))], R(0.1, 0.2), 0.03, o.seed + i, 14, 8)); }
          if (thick > 1) for (const e of [-1, 1]) for (const q of [0.2, 0.62, 1]) { const u = e * (W - 3) * q, foot = Math.min(ground(clamp(u, -20, 20), 0), it.y) - 2; parts.push(limbGeometry([V(u, foot, 0.9), V(u - e * R(0, 1), lerp(foot, it.top, 0.5), 1), V(u - e * R(0.5, 2), it.top + R(0, 2), 0.8)], 0.75, 0.3, o.seed + parts.length, 40, 12)); } // standing trunks that hold the jam
          g.add(mesh(mergeGeometries(parts), woodMaterial())); if (green) for (let i = 0; i < 7; i++) tops.push([['fern', 'shrub'][i % 2], R(-W, W) * 0.7, null, R(-1.6, -0.9), R(0.5, 0.9)]);
        }
        break;
      }
      case 'treefall': {
        const it = o.items[0], half = env.corridor(o.s).half, dir = r() < 0.5 ? -1 : 1, foot = -(half + 3.5), base = ground(dir * foot, 0), len = 2 * half + 13, pivot = new THREE.Group(), pts = [], parts = []; let fell = false, creak = false;
        for (let i = 0; i <= 8; i++) { const x = (i / 8) * len; pts.push(V(dir * x, i ? Math.max(ground(clamp(dir * (foot + x), -8, 8), 0) - base + it.h * 0.45, -2) + R(-0.08, 0.08) : -0.6, R(-0.12, 0.12))); }
        parts.push(limbGeometry(pts, it.h * 0.62, it.h * 0.24, o.seed, 80, 18)); const curve = new THREE.CatmullRomCurve3(pts);
        for (let i = 0; i < 17; i++) { const p = curve.getPoint(lerp(0.42, 0.98, i / 16)), a = R(0.1, 3.04), l = R(1, 2.7), q = p.clone().add(V(dir * R(0.3, 1.5), Math.max(0.05, Math.sin(a) * l * (Math.abs(p.x + dir * foot) < half ? 0.35 : 1)), Math.cos(a) * l)); parts.push(limbGeometry([p, p.clone().lerp(q, 0.5).add(V(0, 0.15, 0)), q], 0.13, 0.025, o.seed + i, 12, 7)); }
        pivot.add(mesh(mergeGeometries(parts), woodMaterial())); pivot.position.set(dir * foot, base, 0); g.add(pivot);
        item.update = (p, dt, fx) => { // it leans, cracks, and lies across the way about 1.3 s before the rider is there
          const d = o.s - p.s, k = clamp((74 - d) / 48, 0, 1), a = 1 - k * k * k; pivot.rotation.z = dir * a * 1.42; if (d > 90) { fell = creak = false; }
          if (!creak && d < 72) { creak = true; fx.sound('timber', g, 0.9); }
          if (k > 0 && k < 1 && r() < dt * 30) fx.leaf(g.position.x + dir * (foot + Math.sin(k * 1.5) * len * r()), base + Math.cos(k * 1.5) * len * r() + 1, -o.s, R(-1, 1), R(-1, 1), R(-1, 1));
          if (!fell && k === 1) { fell = true; if (d > 0) { fx.sound('land', g, 1); fx.shake(0.45); for (let i = 0; i < 14; i++) fx.dustAt(g.position.x + lerp(-half, half, i / 13), base + 0.2, -o.s, 3, 1.5, 3); } }
        };
        break;
      }
      case 'geyser': {
        const parts = []; for (const it of o.items) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, q = R(0.22, 0.45); parts.push(blockGeometry(o.seed + i, 4).scale(q * 1.4, q, q).rotateY(-a).translate(env.cx(o.s + it.ds) - env.cx(o.s) + it.u + Math.cos(a) * it.r * 0.62, it.y + 0.05, -it.ds + Math.sin(a) * it.r * 0.62)); }
        g.add(mesh(mergeGeometries(parts), tumble)); const hot = biomeId === 'volcano';
        item.update = (p, dt, fx) => { const d = o.s - p.s; if (d > 75) { item.on = false; return; } if (d < -6) return;
          for (const it of o.items) { const x = env.cx(o.s + it.ds) + it.u, z = -o.s - it.ds, wait = d - 52 + it.delay; if (wait > 0) { if (r() < dt * 14) fx.steam(x, it.y, z, 2, 0.5); continue; } // it puffs first, then it blows
            if (!item.on) { item.on = true; fx.sound('steam', g, 1); fx.shake(0.25); }
            for (let i = Math.floor(dt * 46 + r()); i > 0; i--) { fx.steam(x + R(-0.3, 0.3), it.y + 0.2, z, R(9, 15), R(0.7, 1.2)); hot ? fx.ember(x + R(-0.4, 0.4), it.y + 0.3, z) : fx.drop(x, it.y + 0.4, z, R(-1.6, 1.6), R(8, 14), R(-1.6, 1.6), 0.09); } } };
        break;
      }
      case 'twister': {
        const it = o.items[0], sea = BIOMES[biomeId].swim, h = sea ? 34 : 60, geo = new THREE.CylinderGeometry(1, 1, 1, 48, 30, true), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const k = q.getY(i) + 0.5, w = it.r * (0.32 + 0.5 * k + 1.9 * k ** 4); q.setXYZ(i, q.getX(i) * w + Math.sin(k * 5) * 1.2 * k, k * h, q.getZ(i) * w + Math.cos(k * 4) * 1.2 * k); }
        const m = mesh(geo, item.glow = twisterMaterial(sea ? '#bfe6e2' : env.waterY != null ? '#dfe8ea' : '#cbb48e')); m.castShadow = m.receiveShadow = false; m.renderOrder = 14; g.add(m); const y0 = Math.max(it.y, sea ? -1e9 : env.waterY ?? -1e9, sea ? -1e9 : ground(clamp(it.u, -20, 20), 0) - 1);
        item.update = (p, dt, fx) => { const d = o.s - p.s, k = clamp(d, 0, 110); const u = it.u + it.side * Math.sin(k * 0.045) * k * 0.09; m.position.set(u, y0, 0); if (d > 130 || d < -10) return; if (!item.on && d < 70) { item.on = true; fx.whoosh?.(it.side * 0.8, it.side, 3, 0.9); }
          for (let i = Math.floor(dt * 34 + r()); i > 0; i--) { const a = r() * 6.283, k = r() ** 1.6, w = it.r * (0.4 + 0.5 * k + 1.9 * k ** 4), x = g.position.x + u + Math.cos(a) * w, z = g.position.z + Math.sin(a) * w; sea ? fx.foam(x, y0 + k * h, z, -Math.sin(a) * 4, Math.cos(a) * 4, 1.6) : env.waterY != null && k < 0.25 ? fx.steam(x, y0 + k * 8, z, R(1, 5), 2.2) : fx.dustAt(x, y0 + k * h, z, 1, 2.4, 3); }
          for (let i = Math.floor(dt * 40 + r()); i > 0; i--) { const a = r() * 6.283, w = it.r * R(0.6, 1.5), x = g.position.x + u + Math.cos(a) * w, z = g.position.z + Math.sin(a) * w, v = 9; sea ? fx.bubble(x, y0 + R(4, 26), z, R(0.05, 0.14), 3) : env.waterY != null && r() < 0.6 ? fx.drop(x, y0 + 0.5, z, -Math.sin(a) * v, R(3, 9), Math.cos(a) * v, 0.12) : r() < 0.5 ? fx.leaf(x, y0 + R(1, 22), z, -Math.sin(a) * v, R(1, 5), Math.cos(a) * v) : fx.dustAt(x, y0 + 0.5, z, 1, 1.6, 4); } };
        break;
      }
      case 'hunter': {
        const it = o.items[0], air = o.boxes[0].y0 > gy + 1 || BIOMES[biomeId].sections.find((x) => o.s < x.to).mode === 'fly', wet = BIOMES[biomeId].swim, id = hunterOf(BIOMES[biomeId], air), d = dinos.spawn(id), big = air ? (wet ? 1.1 : 2.1) : 1.12, S = it.side, gaze = makeGaze(d.object), bite = makeBite(d); it.d = d; d.id = id; let roared = false, t = 0, was = '';
        const act = (n, o2) => { if (was !== n) { was = n; d.play(n, o2); } };
        d.object.scale.setScalar(big); d.object.rotation.order = 'YXZ'; g.add(d.object); d.object.userData.air = air;
        item.update = (p, dt, fx, camera) => {
          const s = o.s - p.s; t += dt; let open = 0; if (s > 100) roared = false;
          if (air) { // dives in from its side, jaws first, and is through the gate when the rider gets there
            const k = clamp(s, -50, 110), far = Math.max(0, k), u = it.u + S * (2 + far * 0.32 + Math.min(0, k) * 0.5), z = -far * 0.28 - Math.min(0, k) * 0.2, yaw = -S * 0.95 + (wet ? 0 : 0.1 * Math.sin(t)); act(wet ? 'swim' : k > 26 ? 'fly' : 'glide', { fade: 0.4, rate: wet ? 1.6 : 1.3 });
            d.object.position.set(u, it.y + far * (wet ? 0.06 : 0.2) - 0.5, z); d.object.rotation.set(wet ? 0.1 : 0.28 * smooth(0, 60, far), yaw, S * (wet ? 0.3 : 0.4) * smooth(-10, 40, k)); open = smooth(40, 14, k) * (k > -2 ? 1 : 0); d.update(dt, camera); gaze(camera.position, yaw, 0.6, dt, 0.4);
            if (wet && s < 60 && s > -10 && r() < dt * 24) fx.bubble(g.position.x + u, it.y, g.position.z + z, R(0.06, 0.16), 2);
          } else { // beside the way, roars, then throws its weight across it
            const go = smooth(44, 15, s), u = it.u + S * (LENGTH[id] * big * 0.42 + 3.4 * (1 - go)), yaw = -S * Math.PI / 2 + S * 0.3 * (1 - go); act(s > 66 ? 'idle' : s > 40 ? 'call' : go < 1 ? 'walk' : 'idle', { fade: 0.25, rate: go < 1 && s < 40 ? 1.9 : 1 });
            d.object.position.set(u, ground(clamp(u, -20, 20), 0), 0); d.object.rotation.set(0.12 * go, yaw, 0); open = s < 34 ? Math.abs(Math.sin(t * 5.2)) * go : 0; d.update(dt, camera); gaze(camera.position, yaw, 0.75, dt, 0.85, 5, 1); if (go > 0 && go < 1 && r() < dt * 12) fx.dustAt(g.position.x + u, gy, g.position.z, 2, 1, 2.4);
          }
          bite(open); if (!roared && s < 64) { roared = true; fx.sound(air && !wet ? 'screech' : 'roar_big', d.object, 1); fx.shake(0.4); }
        };
        break;
      }
      case 'flock': for (const it of o.items) { const d = dinos.spawn(BIOMES[biomeId].flyer ?? 'pteranodon'); d.play('fly', { fade: 0, rate: R(0.9, 1.15) }); d.object.scale.setScalar(R(0.75, 0.95)); g.add(d.object); it.d = d; d.object.traverse((m) => { m.castShadow = false; }); d.object.userData.air = true; }
        item.update = (p, dt, fx, camera) => { const d = o.s - p.s, k = clamp(d, -60, 200) * o.approach; for (const it of o.items) { const x = it.ds + k; it.d.object.position.set(it.u + env.cx(o.s + x) - env.cx(o.s), it.y + Math.sin(p.phase * 2 + it.ph * 6) * 0.25 - 0.4, -x); it.d.update(dt, camera); } };
        break;
      case 'dino_crossing': {
        const it = o.items[0], id = env.crosser, d = dinos.spawn(id); it.d = d; d.object.rotation.y = it.dir * Math.PI / 2; g.add(d.object); let calm = false; d.play('walk', { fade: 0, rate: 1 });
        item.update = (p, dt, fx, camera) => { const u = it.u - it.dir * clamp(o.s - p.s, -40, 60) * 0.16; d.object.position.set(u, ground(u, 0), 0); d.update(dt, camera); if (!calm && o.s - p.s < 38) { calm = true; fx.sound(id === 'triceratops' ? 'roar_small' : 'bellow', d.object, 0.8); } };
        break;
      }
      case 'brachio_gate': {
        const it = o.items[0], d = dinos.spawn('brachiosaurus'), gaze = makeGaze(d.object), yaw = -it.side * Math.PI / 2, to = V(0, 0, 0); it.d = d; d.object.scale.setScalar(it.scale); d.object.rotation.y = yaw; d.play('idle', { fade: 0 }); d.object.position.set(it.u, it.y, 0); g.add(d.object); let called = false, t = 0;
        item.update = (p, dt, fx, camera) => {
          const near = o.s - p.s; t += dt; d.update(dt, camera); if (!called && near < 70) { called = true; d.play('call'); fx.sound('bellow', d.object, 1); }
          // The neck sweeps over the river and turns after the rider; it never comes lower than its rest pose.
          to.copy(camera.position); if (near > 34) to.set(g.position.x + it.u - it.side * 40, it.y + 16 + 5 * Math.sin(t * 0.4), g.position.z + 34 * Math.sin(t * 0.5)); else to.y = it.y + 13 * it.scale; g.updateMatrixWorld(true); gaze(to, yaw, 0.7, dt, 0.4);
          if (near < 90 && Math.random() < dt * 9) fx.drop(g.position.x + it.u + (Math.random() - 0.6) * 9, env.waterY + 0.05, g.position.z + (Math.random() - 0.5) * 3, Math.random() - 0.5, 0.6 + Math.random(), Math.random() - 0.5, 0.07);
        };
        break;
      }
    }
    // Plants on top, through flora's instanced scatter (world coordinates).
    const by = {}; for (const [k, u, y, ds, sc] of tops) (by[k] ??= []).push(env.cx(o.s + ds) + u, y ?? ground(u, ds), -o.s - ds, r() * 6.3, sc);
    for (const k in by) flora.scatter(root, k, new Float32Array(by[k]));
    g.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh) { m.castShadow = true; m.receiveShadow = true; } });
    batch(g, flora); g.visible = false; root.add(g); list.push(item);
    await slice();
  }
  return list;
}
// Big animals that stand in the way. They threaten whoever comes near and give way only to the skill: item.drive(p, how) throws them aside, then they run off.
// On foot two of them put their heads together, a crocodile lies across the way. In the air three spread their wings side by side, in the sea a large one turns its flank or two sharks circle; they keep themselves in front of the rider.
function guards(o, item, { env, dinos, ground, R, swim }) {
  const id = o.beast, g = item.group, half = env.corridor(o.s).half, air = o.boxes[0].y1 - o.boxes[0].y0 > 14, low = LOW.has(id), L = LENGTH[id], big = air ? (swim ? clamp(13 / L, 1.2, 1.8) : 2.6) : low ? clamp((2 * half + 1) / L, 1, 1.25) : clamp((half + 1.4) / (L * 0.62), 1.05, 1.45), first = R(0, 1) < 0.5 ? -1 : 1;
  let t = 0, k = -1, how = '', next = 0; const at = { u: 0, y: 0, set: false };
  const all = (low || (swim && L > 10) ? [0] : air && !swim ? [0, -1, 1] : [first, -first]).map((off, i) => {
    const S = off || first;
    const d = dinos.spawn(id), m = d.object, a = { d, m, S, i, u: air ? 0 : low ? S * (INFO[id].ends[0] + INFO[id].ends[1]) / 2 * big : S * Math.max(INFO[id].ends[1] * big, half) * 0.62, z: air ? 0 : low ? 0 : -1.6 - i * 0.8, off: air ? off : 0, yaw: air ? (swim ? -S * 1.2 : 0) : low ? -S * 1.45 : -S * 1.05, gaze: makeGaze(m), bite: makeBite(d), was: '', busy: 0 };
    d.id = id; m.scale.setScalar(big * (air && !swim && off ? 0.75 : 1)); m.rotation.order = 'YXZ'; m.userData.air = air; g.add(m); o.items.push({ u: a.u, side: S, d }); return a;
  });
  const play = (a, n, o2) => { if (a.was !== n) { a.was = n; a.d.play(n, o2); } }, still = low && all[0].d.actions?.rest ? 'rest' : 'idle';
  item.drive = (p, h) => { k = 0; how = h; for (const a of all) { a.S = low ? Math.sign(a.u - p.u) || a.S : a.S; a.u0 = a.m.position.x; a.y0 = a.m.position.y; a.z0 = a.m.position.z; a.yaw0 = a.yaw; a.was = ''; } };
  item.update = (p, dt, fx, camera) => {
    const s = o.s - p.s; t += dt; if (k >= 0) k += dt; if (k < 0 && s > 120) next = 0;
    if (k < 0 && s < (low ? 18 : 58) && s > 0 && t > next) { // the crocodile lies still until the rider is close
      next = t + (p.wall === o ? 2.6 : 3.4); for (const a of all) a.busy = t + 1.7 + a.i * 0.2; fx.sound(INFO[id].voice, all[0].m, 1); fx.shake(p.wall === o ? 0.35 : 0.2); }
    for (const a of all) {
      const { m, S, i } = a; let open = 0;
      if (k < 0) {
        const mad = a.busy > t ? Math.sin(Math.PI * clamp((a.busy - t) / 1.9, 0, 1)) : 0, near = smooth(70, 30, s);
        if (air) { // hangs in front of the rider, wherever he goes
          const y = clamp(p.y - (swim ? 0.5 : 1.5), o.boxes[0].y0 + 6, o.boxes[0].y1 - 3); if (!at.set) { at.set = true; at.u = 0; at.y = y; } const c = 1 - Math.exp(-3 * dt); at.u += (clamp(p.u, -half, half) - at.u) * c * near; at.y += (y - at.y) * c;
          play(a, swim ? 'swim' : 'fly', { rate: swim ? 1 : 1.25 }); m.position.set(at.u + a.off * (swim ? 1.5 : half * 0.4 + 5) + Math.sin(t * 0.7 + i) * 0.8, at.y + a.off * (swim ? 2.2 : 0.8) + Math.sin(t * 1.3 + i * 2) * 0.5, mad * 3 - (swim ? 0 : Math.abs(a.off) * 4)); a.yaw = (swim ? -S * (1.3 - 0.25 * near) : -a.off * 0.25) + 0.12 * Math.sin(t * 0.9 + i); m.rotation.set(swim ? 0 : -0.42, a.yaw, 0.06 * Math.sin(t)); open = Math.max(mad, 0.25 * near);
          if (swim && s < 70 && Math.random() < dt * 14) fx.bubble(g.position.x + m.position.x, m.position.y + 1, g.position.z + 3, R(0.05, 0.16), 2);
        } else { // steps forward with every threat
          play(a, a.busy > t ? 'call' : still, { fade: 0.25 }); const u = a.u, ds = -(a.z + mad * 1.1); m.position.set(u + env.cx(o.s + ds) - env.cx(o.s), ground(clamp(u, -14, 14), ds), -ds); m.rotation.set(0, a.yaw + S * 0.12 * mad * (low ? 0 : 1), 0);
          if (mad > 0.6 && Math.random() < dt * 16) fx.dustAt(g.position.x + u * 0.5, m.position.y, g.position.z + 1.5, 2, 0.9, 2.4);
        }
      } else { // the blow, a tumble to its own side, then it picks itself up and is gone
        const push = 1 - Math.exp(-6 * k), out = (air ? 13 : 5.5 + L * big * (low ? 0.6 : 0.3)) * push, back = (how === 'blow' ? 15 : how === 'throw' ? 5 : 8) * (1 - Math.exp(-3 * k)), hop = Math.max(0, (how === 'throw' ? 9 : 6) * k - 9 * k * k) * (low ? 0.6 : 1), up = air ? 1.1 : 0.8, run = Math.max(0, k - up), v = 9 * Math.min(1, run * 1.5), away = Math.atan2(S, -0.7), turn = smooth(up * 0.5, up + 0.7, k);
        const x = a.u0 + S * (out + v * run * 0.82), z = a.z0 - back - v * run * 0.57, roll = -S * (air ? 1.5 : low ? 0.7 : 0.55) * Math.sin(Math.PI * clamp(k / up, 0, 1));
        play(a, k < up ? 'call' : air ? (swim ? 'swim' : 'fly') : 'run', { fade: 0.15, rate: k < up ? 1.6 : 1.3 }); a.yaw = a.yaw0 + Math.atan2(Math.sin(away - a.yaw0), Math.cos(away - a.yaw0)) * turn; m.rotation.set(0, a.yaw, roll);
        m.position.set(x, air ? a.y0 + (swim ? -1 : 1) * (3 * push + 5 * run * run) : ground(clamp(x, -24, 24), -z) + hop, z); open = k < up ? 1 : 0; m.visible = k < 6;
        if (!air && k < 2.4 && (hop < 0.2 || k < 0.2) && Math.random() < dt * 40) fx.dustAt(g.position.x + x, m.position.y + 0.2, g.position.z + z, 3, 1.5, 4); else if (swim && k < 2 && Math.random() < dt * 50) fx.bubble(g.position.x + x, m.position.y, g.position.z + z, R(0.06, 0.2), 3);
      }
      a.d.update(dt, camera); g.updateMatrixWorld(true); if (k < 0 && s < 80) a.gaze(camera.position, a.yaw, low ? 0.35 : 0.8, dt, 0.5, 4, 1.1); if (s < 80) a.bite(open);
    }
  };
}
let ice = null; export const iceMat = () => (ice ??= surface.iceMaterial?.() ?? new THREE.MeshPhysicalMaterial({ color: '#9fd0ee', roughness: 0.18, clearcoat: 1 }));
// Who lies in wait: the region's own hunter on foot, a giant of its kind of flyer in the air, the mosasaur in the sea.
export const hunterOf = (b, air) => (b.swim ? 'mosasaurus' : air ? b.flyer ?? 'pteranodon' : b.chase ?? 'tyrannosaurus');
// A whirl of dust, spray or bubbles: streaks that wind up the funnel, thick at the rim where one looks through more of it.
const twisterMaterial = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: ringTime, uC: { value: new THREE.Color(c) } },
  vertexShader: 'varying vec2 vUv; varying float vD, vF; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying vec2 vUv; varying float vD, vF; uniform float uTime; uniform vec3 uC; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p, float w) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 j = vec2(mod(i.x + 1., w), i.y); i.x = mod(i.x, w); return mix(mix(h(i), h(j), f.x), mix(h(i + vec2(0, 1)), h(j + vec2(0, 1)), f.x), f.y); }
void main() { float sw = vUv.x + vUv.y * 1.3 - uTime * .55; float s = .5 * n(vec2(sw * 7., vUv.y * 9. - uTime * .8), 7.) + .32 * n(vec2(sw * 23., vUv.y * 30. - uTime * 1.6), 23.) + .18 * n(vec2(sw * 61., vUv.y * 90. - uTime * 2.4), 61.);
  float a = mix(.12, 1., smoothstep(.34, .62, s)) * smoothstep(.0, .75, vF) * smoothstep(0., .05, vUv.y) * (1. - smoothstep(.45, 1., vUv.y)) * smoothstep(3., 10., vD) * (1. - smoothstep(170., 260., vD)); gl_FragColor = vec4(uC * (.3 + .95 * s), a * .92); }` });
// The ground tears open across the way while the rider comes closer: a trench with its depth drawn per pixel, slabs of earth that tip at both rims.
function chasm(o, g, env, stone, r, R, item) {
  const it = o.items[0], w = it.w + 34, n = 120, m = 8, pos = [], edge = [], idx = [], X = (u, ds) => env.cx(o.s + ds) + u - env.cx(o.s), Y = (u, ds) => env.groundY(env.cx(o.s + ds) + u, -o.s - ds), q = o.seed % 97;
  const mid = (u) => fbm(u * 0.11, 4, q, 2) * 2.2 * smooth(3, 12, Math.abs(u)) + fbm(u * 0.5, 8, q, 2) * 0.5, half = (u) => it.deep / 2 * (0.92 + fbm(u * 0.4 + q, 3, 0, 3) * 0.55) * smooth(w / 2, w / 2 - 9, Math.abs(u));
  for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * w, c = mid(u), h = half(u); for (let j = 0; j <= m; j++) { const ds = c + (j / m * 2 - 1) * (h + 0.5); pos.push(X(u, ds), Y(u, ds) + 0.07, -ds); edge.push(u, ds, c - h, c + h); if (i && j) { const p = i * (m + 1) + j; idx.push(p - m - 2, p - 1, p, p - m - 2, p, p - m - 1); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aE', new THREE.Float32BufferAttribute(edge, 4)); geo.setIndex(idx);
  const open = { value: 0 }, mat = item.lava = new THREE.ShaderMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uOpen: open, uTime: lavaTime, tRock: { value: tex('cliff_side', 'diff') } },
    vertexShader: 'attribute vec4 aE; varying vec4 vE; varying vec3 vW; void main() { vE = aE; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
    fragmentShader: `uniform float uOpen, uTime; uniform sampler2D tRock; varying vec4 vE; varying vec3 vW;
void main() { vec3 V = normalize(vW - cameraPosition); float c = (vE.z + vE.w) * .5, jag = (texture2D(tRock, vec2(vE.x * .21, .3)).g - .4) * .9, h = (vE.w - vE.z) * .5 * uOpen + jag * min(1., uOpen * 3.) * .5, s = vE.y - c;
  if (abs(s) > h) discard; float D = 7.5, fwd = -V.z, down = max(-V.y, .02), tw = fwd > 0. ? (h - s) / max(fwd, .001) : (h + s) / max(-fwd, .001), tb = D / down, t = min(tw, tb), y = down * t; vec3 P = vW + V * t; float k = clamp(y / D, 0., 1.);
  vec3 rock = pow(texture2D(tRock, vec2(P.x, P.y) * .23).rgb, vec3(2.2)) * vec3(.62, .46, .36) * mix(1., .4, texture2D(tRock, vec2(P.x * .05, P.y * .6)).g);
  vec3 col = rock * (1.1 * exp(-y * .75) + .02) + rock * vec3(9., 1.5, .15) * exp(-(D - y) * .55) + vec3(1.1, .16, .012) * exp(-(D - y) * 1.1);
  if (tb < tw) { vec2 q = P.xz * .4; float f = texture2D(tRock, q * .5 + uTime * .012).g + .3 * sin(q.x * 3. + uTime + 2. * sin(q.y * 2.)); col = mix(vec3(1.4, .14, .01), vec3(7., 2.8, .5), smoothstep(.25, .75, f)); }
  gl_FragColor = vec4(col, 1.); }` });
  const mesh0 = mesh(geo, mat); mesh0.frustumCulled = false; g.add(mesh0);
  // Light and heat that rise from the gap: what the rider sees of it from far away.
  const gp = [], gu = [], gi = []; for (let i = 0; i <= 40; i++) { const u = (i / 40 - 0.5) * (w - 6), ds = mid(u); for (const v of [0, 1]) gp.push(X(u, ds), Y(u, ds) + v * 5.5 - 0.3, -ds), gu.push(i / 40, v); if (i) { const p = i * 2; gi.push(p - 2, p, p - 1, p - 1, p, p + 1); } }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); gg.setIndex(gi);
  const glow = mesh(gg, item.glow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOpen: open, uTime: lavaTime, tRock: { value: tex('cliff_side', 'diff') } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uOpen, uTime; uniform sampler2D tRock; varying vec2 vUv; void main() { float n = texture2D(tRock, vec2(vUv.x * 2.2, vUv.y * .25 - uTime * .16)).g * .6 + texture2D(tRock, vec2(vUv.x * 5.1 + .3, vUv.y * .5 - uTime * .31)).g * .6; float a = pow(1. - vUv.y, 2.6) * smoothstep(.0, .1, vUv.x) * smoothstep(1., .9, vUv.x) * smoothstep(.15, .8, n + .25 * (1. - vUv.y)); gl_FragColor = vec4(vec3(1.5, .34, .04) * a * uOpen * 3.2, 1.); }' })); glow.castShadow = glow.receiveShadow = false; glow.frustumCulled = false; g.add(glow);
  const N = 74, slab = blockGeometry(o.seed, 3), im = new THREE.InstancedMesh(slab, stone, N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Euler(), list = [];
  for (let i = 0; i < N; i++) { const u = (i / N - 0.5) * (w - 8) + R(-0.4, 0.4), side = i % 2 ? 1 : -1, big = r() < 0.6; list.push({ u, side, off: R(0.1, 0.5), size: V(R(0.6, 1.4), R(0.12, 0.24), R(0.5, 0.95)).multiplyScalar(big ? 1 : 0.45), tilt: R(0.3, 0.75), yaw: R(-0.4, 0.4), roll: R(-0.15, 0.15) }); }
  im.castShadow = im.receiveShadow = true; im.userData.own = true; im.frustumCulled = false; g.add(im); let was = -1;
  return (p, dt, fx) => {
    const d = o.s - p.s, k = smooth(66, 27, d) * (d < 66 ? 1 : 0); if (d > 66) item.cracked = false;
    if (d < 66 && d > 20 && !item.cracked) { item.cracked = true; fx.sound('crack', g, 1); fx.shake(0.5); }
    if (k !== was) { was = k; open.value = 0.035 + 0.965 * k; for (let i = 0; i < N; i++) { const b = list[i], ds = mid(b.u) + b.side * (half(b.u) * open.value + b.off * k + 0.12); M.compose(V(X(b.u, ds), Y(b.u, ds) - 0.25 + 0.42 * k * b.size.z, -ds), Q.setFromEuler(e.set(-b.side * b.tilt * k, b.yaw, b.roll * k)), b.size); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; }
    if (k > 0.02 && k < 0.98) { fx.shake(dt * 1.5); for (let i = Math.floor(dt * 60 + r()); i > 0; i--) { const u = R(-w / 2, w / 2) * 0.8, ds = mid(u) + (r() < 0.5 ? -1 : 1) * half(u) * k; fx.dustAt(g.position.x + X(u, ds), Y(u, ds), g.position.z - ds, 1, 0.9, 2.4); } }
    if (d < 70 && d > -5 && r() < dt * 26) { const u = R(-9, 9); fx.ember(g.position.x + X(u, 0), Y(u, 0), g.position.z - mid(u)); }
  };
}
export const doomRock = () => [boulderGeometry(7, 2), lavaMaterial(0.3)];
export const tickLava = (dt) => { lavaTime.value += dt; };
export function disposeObstacles(list) {
  for (const i of list) { i.lava?.dispose(); i.glow?.dispose(); }
  for (const { o, group } of list) { for (const it of o.items) it.d?.release(); group.traverse((m) => { if (m.userData.own) { m.geometry.dispose(); m.isInstancedMesh && m.dispose(); } else if (m.userData.batch) m.dispose(); }); group.removeFromParent(); }
}
