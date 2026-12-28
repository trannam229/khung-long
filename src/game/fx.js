// Particles (one draw call, motion computed on the GPU), coins, food, wind rings, updrafts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, clamp, smooth } from './physics.js';

const CAP = 2600;
const KIND = { dust: 0, spark: 1, leaf: 2, drop: 3, smoke: 4 };

export function createFx(scene, sound, layer = 0) {
  const geo = new THREE.BufferGeometry(), A = {};
  for (const [n, k] of [['position', 3], ['aVel', 3], ['aLife', 4] /* birth, duration, kind, seed */, ['aLook', 4] /* rgb, size */]) { A[n] = new THREE.BufferAttribute(new Float32Array(CAP * k), k).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, A[n]); }
  A.aLife.array.fill(-99);
  const uniforms = { uTime: { value: 0 }, uPx: { value: 900 } /* 0.6 x picture height x projection, set every frame */, uLight: { value: new THREE.Color('#fff') }, uWind: { value: new THREE.Vector3(0.6, 0, 0.3) } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aVel; attribute vec4 aLife, aLook; uniform float uTime, uPx; uniform vec3 uWind; varying vec4 vC; varying vec3 vK; varying float vS;
void main() { float t = uTime - aLife.x, k = t / aLife.y, kind = aLife.z; vK = vec3(k, kind, aLife.w);
  if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  float drag = kind < .5 ? 2.2 : kind > 3.5 ? 1.2 : kind > 1.5 && kind < 2.5 ? 1.1 : .35, g = kind < .5 ? -.25 : kind < 1.5 ? 3. : kind < 2.5 ? .7 : kind < 3.5 ? 9.8 : -1.4;
  vec3 p = position + aVel * (1. - exp(-drag * t)) / drag + uWind * t * (kind > 2.5 && kind < 3.5 ? .1 : .8); p.y -= .5 * g * t * t * (kind > 1.5 && kind < 2.5 ? .8 : 1.);
  if (kind > 1.5 && kind < 2.5) p += vec3(sin(t * 3. + aLife.w * 40.), sin(t * 2.1 + aLife.w * 9.) * .4, cos(t * 2.6 + aLife.w * 20.)) * .35;
  vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  float grow = kind > 4.5 ? 1. + k * .4 : kind < .5 || kind > 3.5 ? 1. + k * 2.6 : 1.; vS = aLook.w; gl_PointSize = min(uPx * aLook.w * grow / max(.3, -mv.z), uPx * .47);
  float fade = kind < .5 || kind > 3.5 ? smoothstep(0., .12, k) * pow(1. - k, 1.6) : smoothstep(0., .05, k) * (1. - smoothstep(.75, 1., k));
  fade *= smoothstep(.6, 2.6, -mv.z); vC = vec4(aLook.rgb, fade); }`,
    fragmentShader: `uniform vec3 uLight; uniform float uTime; varying vec4 vC; varying vec3 vK; varying float vS;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), a; vec3 c = vC.rgb;
  if (vK.y < .5 || (vK.y > 3.5 && vK.y < 4.5)) { float s = vK.z * 50.; float f = n(q * 1.8 + s) * .6 + n(q * 4.2 + s + vK.x) * .4; a = smoothstep(1., .15, r + (f - .5) * .95) * (vK.y > 3.5 ? .5 : .32); c *= uLight * (.72 + .5 * f - .22 * q.y); }
  else if (vK.y < 1.5) { a = smoothstep(1., 0., r); gl_FragColor = vec4(c * a * vC.a * (1.5 + 3. * a), a * .2 * vC.a); return; }
  else if (vK.y < 2.5) { float w = uTime * (2. + vK.z * 4.) + vK.z * 30.; vec2 p = mat2(cos(w), -sin(w), sin(w), cos(w)) * q; p.x *= 1.9 + 1.6 * abs(sin(w * 1.3)); a = step(length(p), .85 - .25 * abs(p.y)); c *= uLight * (.7 + .4 * p.x); }
  else if (vK.y > 4.5) { a = smoothstep(1., .88, r) * (.1 + .7 * smoothstep(.5, .95, r)) + smoothstep(.3, .1, length(q - vec2(-.35, -.4))); c *= .55 + .45 * uLight; }
  else { a = smoothstep(1., .3, r) * .55; c *= uLight * (.8 - .5 * q.y); }
  a *= vC.a; if (a < .004) discard; gl_FragColor = vec4(c * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 20; pts.layers.set(layer); scene.add(pts);
  let head = 0, first = CAP, last = -1, time = 0;
  const col = new THREE.Color(), wp = new THREE.Vector3(), rand = (a, b) => a + Math.random() * (b - a);
  function add(kind, x, y, z, vx, vy, vz, life, size, r, g, b) {
    const i = head; head = (head + 1) % CAP;
    A.position.setXYZ(i, x, y, z); A.aVel.setXYZ(i, vx, vy, vz); A.aLife.setXYZW(i, time, life, kind, Math.random()); A.aLook.setXYZW(i, r, g, b, size);
    first = Math.min(first, i); last = Math.max(last, i);
  }
  const fx = {
    points: pts, sound, dustColor: new THREE.Color('#8a7a62'), uniforms,
    burst(kind, x, y, z, n, speed, life, size, color, up = 0.5) { col.set(color); for (let i = 0; i < n; i++) { const a = rand(0, 6.283), v = speed * Math.sqrt(Math.random()); add(KIND[kind], x, y, z, Math.cos(a) * v, rand(0, 1) * speed * up, Math.sin(a) * v, life * rand(0.6, 1.2), size * rand(0.6, 1.3), col.r, col.g, col.b); } },
    dust(obj, n, size) { obj.getWorldPosition(wp); const c = fx.dustColor; for (let i = 0; i < n; i++) add(0, wp.x + rand(-1, 1) * size, wp.y + 0.15, wp.z + rand(-1, 1) * size, rand(-1.4, 1.4), rand(0.3, 1.6), rand(-1.4, 1.4), rand(0.9, 1.9), size * rand(0.8, 1.5), c.r, c.g, c.b); },
    dustAt(x, y, z, n, size, speed = 1.5) { const c = fx.dustColor; for (let i = 0; i < n; i++) add(0, x + rand(-0.5, 0.5) * size, y + 0.1, z + rand(-0.5, 0.5) * size, rand(-1, 1) * speed, rand(0.2, 1) * speed, rand(-1, 1) * speed, rand(0.8, 1.7), size * rand(0.7, 1.4), c.r, c.g, c.b); },
    ember(x, y, z) { add(1, x, y, z, rand(-0.7, 0.7), rand(2.5, 6), rand(-0.7, 0.7), rand(0.8, 2), rand(0.04, 0.1), 1, 0.34, 0.06); },
    trail(m, r) { m.getWorldPosition(wp); add(4, wp.x, wp.y + r * 0.4, wp.z, rand(-0.6, 0.6), rand(1, 3), rand(-0.6, 0.6), rand(0.8, 1.6), r * rand(1.2, 2), 0.12, 0.1, 0.09); if (Math.random() < 0.7) add(1, wp.x + rand(-r, r) * 0.6, wp.y + rand(0, r), wp.z + rand(-r, r) * 0.6, rand(-1, 1), rand(1, 4), rand(-1, 1), rand(0.4, 1), rand(0.1, 0.28), 1, 0.36, 0.05); },
    impact(m, r, hot) { m.getWorldPosition(wp); fx.dustAt(wp.x, wp.y - r * 0.3, wp.z, 14, r * 1.3, 4); if (hot) for (let i = 0; i < 26; i++) add(1, wp.x, wp.y, wp.z, rand(-6, 6), rand(2, 9), rand(-6, 6), rand(0.5, 1.4), rand(0.06, 0.2), 1, 0.36, 0.05); sound('rockfall', m, 0.8); fx.shake?.(0.35 * r, wp); },
    // An explosion of `r` metres: dirt thrown up, sparks, a ball of smoke that rises.
    blast(x, y, z, r, ground) {
      const c = fx.dustColor, big = Math.min(r, 3); for (let i = 0; i < 9; i++) add(4, x + rand(-1, 1) * r, y + rand(0.2, 1.6) * r, z + rand(-1, 1) * r, rand(-3, 3) * big, rand(2, 7) * big, rand(-3, 3) * big, rand(1.6, 3.2), r * rand(1.6, 2.8), 0.1, 0.08, 0.07);
      for (let i = 0; i < 34; i++) add(1, x, y + r * 0.3, z, rand(-10, 10) * big, rand(3, 15) * big, rand(-10, 10) * big, rand(0.5, 1.5), rand(0.07, 0.24) * big, 1, 0.38, 0.06);
      if (ground) for (let i = 0; i < 26; i++) { const a = rand(0, 6.283), v = rand(3, 11) * Math.sqrt(big), k = rand(0.4, 1); if (i < 12) add(0, x + Math.cos(a) * r, y + 0.4, z + Math.sin(a) * r, Math.cos(a) * v * 1.4, rand(1, 4), Math.sin(a) * v * 1.4, rand(1.2, 2.4), r * rand(1.1, 2), c.r, c.g, c.b); else add(3, x, y + 0.3, z, Math.cos(a) * v * 0.8, rand(6, 15) * Math.sqrt(big), Math.sin(a) * v * 0.8, rand(1.2, 2.2), rand(0.1, 0.34) * big, c.r * k * 0.5, c.g * k * 0.5, c.b * k * 0.5); }
    },
    leaf(x, y, z, vx, vy, vz) { const k = Math.random(); add(2, x, y, z, vx, vy, vz, rand(1.6, 3.4), rand(0.06, 0.13), 0.12 + k * 0.24, 0.2 + k * 0.1, 0.05); },
    shard(x, y, z, vx, vy, vz) { Math.random() < 0.6 ? add(4, x, y, z, vx, vy, vz, rand(0.3, 0.7), rand(0.25, 0.7), 1.5, 1.6, 1.7) : add(3, x, y, z, vx * 1.4, vy * 1.5, vz, rand(0.4, 0.8), rand(0.03, 0.08), 1.2, 1.5, 1.8); }, // powder and splinters off the ice
    steam(x, y, z, v, size) { add(4, x, y, z, rand(-0.8, 0.8), v, rand(-0.8, 0.8), rand(0.7, 1.4), size * rand(0.8, 1.4), 1.25, 1.3, 1.36); },
    foam(x, y, z, vx, vz, size) { add(0, x, y, z, vx, rand(0.1, 0.35), vz, rand(0.9, 1.9), size, 1.5, 1.6, 1.65); }, // white water that spreads and dies on the surface
    bubble(x, y, z, size = 0.06, v = 0.4) { add(5, x, y, z, rand(-v, v), rand(0.4, 1.4), rand(-v, v), rand(1.2, 2.6), size, 0.8, 0.95, 1); },
    drop(x, y, z, vx, vy, vz, size = 0.07) { add(3, x, y, z, vx, vy, vz, rand(0.5, 1.1), size, 0.86, 0.93, 0.97); },
    update(dt) {
      time += dt; uniforms.uTime.value = time;
      if (last >= 0) { for (const n in A) { const a = A[n]; a.clearUpdateRanges(); a.addUpdateRange(first * a.itemSize, (last - first + 1) * a.itemSize); a.needsUpdate = true; } first = CAP; last = -1; }
    },
  };
  return fx;
}

// ---- pickups --------------------------------------------------------------
// Ancient coin: hammered gold, a three-toed footprint struck into both faces, worn high spots and dark dirt in the hollows.
let coinTex = null;
function coinMaps() {
  if (coinTex) return coinTex; const S = 256, make = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, relief = make(), g = relief.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#777'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.lineCap = g.lineJoin = 'round'; g.filter = 'blur(1.6px)';
  g.strokeStyle = '#e8e8e8'; g.lineWidth = 13; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.stroke(); g.fillStyle = '#d8d8d8'; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.beginPath(); g.arc(Math.cos(a) * 96, Math.sin(a) * 96, 4, 0, 7); g.fill(); }
  g.fillStyle = '#efefef'; const toe = (a, l, w) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-w * 0.55, 16); g.bezierCurveTo(-w, -l * 0.4, -w * 0.7, -l * 0.8, 0, -l); g.bezierCurveTo(w * 0.7, -l * 0.8, w, -l * 0.4, w * 0.55, 16); g.fill(); g.restore(); };
  g.translate(0, 20); toe(0, 88, 19); toe(-0.72, 74, 17); toe(0.72, 74, 17); g.beginPath(); g.ellipse(0, 20, 24, 27, 0, 0, 7); g.fill();
  const r = rng(11), d = g.getImageData(0, 0, S, S), color = make(), cg = color.getContext('2d'), out = cg.createImageData(S, S), rough = make(), rg = rough.getContext('2d'), ro = rg.createImageData(S, S); let spot = Array.from({ length: 60 }, () => [r() * S, r() * S, 4 + r() * 22, r() - 0.5]);
  for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0; let w = 0; for (const [a, b, q, k] of spot) { const e = 1 - Math.hypot(x - a, y - b) / q; if (e > 0) w += k * e; } const h = d.data[i * 4] / 255, v = clamp((h - 0.42) * 1.7 + w * 0.5 + (r() - 0.5) * 0.1, 0, 1);
    out.data.set([lerp(74, 255, v), lerp(44, 205, v), lerp(16, 104, v), 255], i * 4); const q = lerp(200, 66, v); ro.data.set([255, q, 255, 255], i * 4); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = clamp(d.data[i * 4] + w * 26, 0, 255); }
  g.putImageData(d, 0, 0); cg.putImageData(out, 0, 0); rg.putImageData(ro, 0, 0);
  const t = (c, srgb) => { const x = new THREE.CanvasTexture(c); x.anisotropy = 4; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; }; return (coinTex = { bump: t(relief), map: t(color, true), rough: t(rough) });
}
function coinGeometry() {
  const g = new THREE.CylinderGeometry(1, 1, 0.17, 44, 1).rotateX(Math.PI / 2), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; // uneven edge of a hand-struck coin; the side wears the gold of the rim
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.025 * Math.sin(a * 3 + 1) + 0.014 * Math.sin(a * 7), side = Math.abs(n.getZ(i)) < 0.5; if (side) uv.setXY(i, 0.5 + 0.437 * Math.cos(a), 0.5 + 0.437 * Math.sin(a)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i)); }
  return g;
}
export const coinGlow = { value: 0.6 };
let coinGeo, coinMat, foodKit;
const coin = () => { coinGeo ??= coinGeometry(); if (coinMat) return; const { map, bump, rough } = coinMaps(); coinMat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 5, roughnessMap: rough, metalnessMap: rough, metalness: 1, roughness: 1, emissive: '#ffb648', emissiveMap: map }); };
// One coin, for the garden and other places outside a ride.
export function coinMesh() { coin(); return new THREE.Mesh(coinGeo, coinMat); }
// A haunch of meat on the bone and a cluster of ripe cycad fruit.
function food() {
  if (foodKit) return foodKit; const V = (x, y) => new THREE.Vector2(x, y), hue = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(k, p.getX(i), p.getY(i), p.getZ(i)); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const lump = (g, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + a * (Math.sin(x * 5 + y * 3) * Math.cos(z * 6 + y * 2) + 0.5 * Math.sin(y * 11 + x * 7)); p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals(); return g; };
  const flesh = hue(lump(new THREE.LatheGeometry([[0, -1], [0.34, -0.96], [0.6, -0.78], [0.74, -0.45], [0.7, -0.1], [0.52, 0.25], [0.33, 0.5], [0.2, 0.62], [0.13, 0.66]].map(([x, y]) => V(x, y)), 36), 0.045), (c, x, y, z) => { const f = 0.5 + 0.5 * Math.sin(y * 13 + Math.sin(x * 6) * 2 + z * 5); c.set('#7d2018').lerp(new THREE.Color('#e7b9a0'), (y < -0.75 ? 0.75 : 0) + 0.3 * smooth(0.8, 1, f)).multiplyScalar(0.8 + 0.3 * f); });
  const bone = hue(lump(new THREE.LatheGeometry([[0.12, 0.5], [0.105, 0.8], [0.12, 1.05], [0.23, 1.16], [0.25, 1.28], [0.16, 1.38], [0, 1.36]].map(([x, y]) => V(x, y)), 20), 0.03), (c, x, y) => c.set('#e9dcc0').multiplyScalar(y < 0.65 ? 0.6 : 1));
  const parts = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.55 - i * 0.14, k = 0.52 * Math.sin((i + 1.4) / 10.4 * Math.PI); parts.push(hue(lump(new THREE.SphereGeometry(0.36, 18, 14), 0.03), (c, x, yy) => c.set('#c8280f').lerp(new THREE.Color('#ff9a1e'), smooth(-0.3, 0.35, yy + 0.12 * Math.sin(x * 20 + i)))).translate(Math.cos(a) * k, y, Math.sin(a) * k)); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257, l = new THREE.PlaneGeometry(0.34, 1, 2, 5), p = l.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) + 0.5; p.setXYZ(j, p.getX(j) * Math.sin(Math.PI * Math.min(0.96, t + 0.1)), 0.6 + t * 0.5 - t * t * 0.5, t * 0.95 - Math.abs(p.getX(j)) * 0.1); } l.computeVertexNormals(); parts.push(hue(l.rotateY(a), (c, x, y) => c.set('#2f6a1c').multiplyScalar(0.7 + y * 0.5))); }
  const mat = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, clearcoat: 0.6, clearcoatRoughness: 0.35, emissive: '#ff8a4a', emissiveIntensity: 0.07, ...o });
  return (foodKit = { meat: [mergeGeometries([flesh, bone]), mat({ roughness: 0.42 })], fruit: [mergeGeometries(parts), mat({ roughness: 0.3 })] });
}
let ringMat, ringGeo, draftMat;
const windTime = { value: 0 }; export const ringTime = windTime;
const windShader = (body) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: windTime },
  vertexShader: 'varying vec2 vUv; varying float vD, vF; void main() { vUv = uv; vF = abs(normalize(normalMatrix * normal).z); vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying vec2 vUv; varying float vD, vF; uniform float uTime; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p, float w) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 j = vec2(mod(i.x + 1., w), i.y); i.x = mod(i.x, w); return mix(mix(h(i), h(j), f.x), mix(h(i + vec2(0, 1)), h(j + vec2(0, 1)), f.x), f.y); }
void main() { float a; ${body} a *= smoothstep(2.5, 9., vD) * (1. - smoothstep(90., 170., vD)); gl_FragColor = vec4(vec3(1.7, 1.85, 2.) * a, a); }` });

// A ring of streaming air, 1 m in radius: wind gates and the shock waves of the skills.
export const ringMaterial = () => ringMat ??= windShader('float r = abs(vUv.y - .5) * 2.; float s = n(vec2(vUv.x * 26. - uTime * 5., vUv.y * 5. + 3.), 26.) * n(vec2(vUv.x * 9. - uTime * 2.2, vUv.y * 11.), 9.); a = pow(max(0., 1. - r), 1.4) * smoothstep(.12, .62, s) * 1.15;');
export const ringGeometry = () => { if (ringGeo) return ringGeo; ringGeo = new THREE.RingGeometry(0.8, 1.12, 72, 3); const uv = ringGeo.attributes.uv, p = ringGeo.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (i % 73) / 72, (Math.hypot(p.getX(i), p.getY(i)) - 0.8) / 0.32); return ringGeo; };

export function createPickups(plan, env, root, layer = 0) {
  coin(); coinMat.emissiveIntensity = 0.3 * coinGlow.value;
  ringMaterial(); ringGeometry();
  draftMat ??= windShader('float sw = vUv.x + vUv.y * .55 + uTime * .05; float s = n(vec2(sw * 12., vUv.y * 4. - uTime * 1.5), 12.) * n(vec2(sw * 27., vUv.y * 9. - uTime * 2.1), 27.); a = smoothstep(.2, .7, s) * smoothstep(0., .25, vUv.y) * smoothstep(1., .5, vUv.y) * smoothstep(.12, .75, vF) * .38;');

  const n = plan.coins.length, im = new THREE.InstancedMesh(coinGeo, coinMat, Math.max(1, n)), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), k = new THREE.Vector3();
  const AX = plan.coins.map((a) => env.cx(a.s) + a.u);
  im.frustumCulled = false; im.count = 0; root.add(im); // only the lumps near the player are written and drawn; their shadow is a speck nobody can see
  const wind = [], meals = [];
  for (const r of plan.rings) { const g = new THREE.Group(), s2 = 1 / 0.96; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(ringGeo, ringMat); m.scale.setScalar(r.r * s2 * (1 + i * 0.07)); m.position.z = (i - 1) * 0.5; m.rotation.z = i * 2; g.add(m); } g.position.set(env.cx(r.s) + r.u, r.y, -r.s); g.renderOrder = 15; root.add(g); wind.push({ s: r.s, g }); }
  for (const d of plan.updrafts) { const g = new THREE.Group(), h = d.y1 - d.y0; for (const f of [1, 0.6]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(d.r * f * 1.15, d.r * f * 0.8, h, 40, 1, true), draftMat); m.position.y = h / 2; g.add(m); } g.position.set(env.cx(d.s) + d.u, d.y0, -d.s); root.add(g); wind.push({ s: d.s, g, draft: d }); }
  for (const f of plan.food ?? []) { const g = new THREE.Group(), m = new THREE.Mesh(...food()[f.kind]), a = new THREE.Mesh(ringGeo, ringMat); m.scale.setScalar(0.42); m.rotation.z = f.kind === 'meat' ? 0.6 : 0; a.scale.setScalar(0.95); a.renderOrder = 15; if (layer) a.layers.set(layer); g.add(m, a); g.position.set(env.cx(f.s) + f.u, f.y, -f.s); root.add(g); meals.push({ s: f.s, g, m, a, y: f.y, kind: f.kind }); }
  if (layer) { for (const w of wind) w.g.traverse((m) => m.layers.set(layer)); }
  let from = 0; const dpos = new THREE.Vector3();
  return {
    // Collects what the player touches; on(kind, x, y, z) reports it.
    update(p, dt, t, fx, on) {
      windTime.value = t;
      while (from > 0 && plan.coins[from - 1].s > p.s - 6) from--; while (from < n && plan.coins[from].s < p.s - 6) from++;
      let shown = 0;
      const px = env.cx(p.s) + p.u, py = p.y + (p.mode === 'fly' ? 0.2 : 1.5 + (env.giant ? p.tall : 0)), reach = p.mode === 'fly' ? 2.7 : 2;
      for (let i = from; i < n && plan.coins[i].s < p.s + 130; i++) {
        const a = plan.coins[i];
        if (a.got) { a.got += dt * 4.5; if (a.got >= 1) continue; }
        const ds = a.s - p.s, y0 = a.y + Math.sin(t * 2.2 + i) * 0.08; let x = AX[i], y = y0, z = -a.s;
        // Within reach it drifts towards the rider and is taken well ahead of the eye; then it drops into the saddle bag.
        const near = Math.abs(x - px) < reach + 1 && Math.abs(y - py) < reach + 1.2; if (near && ds < 15) { const m = smooth(15, 4, ds) * 0.75; x = lerp(x, px, m); y = lerp(y, py - 0.5, m); }
        if (!a.got && (a.pull || (p.pull > ds && ds > 0))) { a.pull = Math.min(1, (a.pull ?? 0) + dt * 1.7); const m = a.pull ** 2; x = lerp(x, px, m); y = lerp(y, py - 0.5, m); z = lerp(z, -p.s - 3.4, m); if (a.pull === 1) { a.got = 0.01; a.x = x; a.y1 = y; on('coin', x, y, z); } } // a skill draws it in from afar
        if (!a.got && near && ds < 3.6 && ds > -1) { a.got = 0.01; a.x = x; a.y1 = y; on('coin', x, y, z); }
        v.set(x, y, z); if (a.got) { const g = a.got; v.set(lerp(a.x, px, g), lerp(a.y1, py - 1.25, g * g), lerp(-p.s - 3.6, -p.s - 0.9, g)); }
        const far = Math.hypot(v.x - px, v.y - py, v.z + p.s), sc = 0.27 * clamp((130 - ds) / 25, 0, 1) * (a.got ? 1 - a.got * 0.8 : smooth(1.2, 3.2, far)); // never a blob in front of the eye
        if (sc > 1e-3) im.setMatrixAt(shown++, M.compose(v, q.setFromEuler(e.set(0.12 * Math.sin(t * 1.3 + i), t * 2.6 + a.s * 0.12, 0.1 * Math.sin(t * 0.7 + i * 2))), k.setScalar(sc)));
      }
      im.count = shown; im.instanceMatrix.needsUpdate = true;
      for (const f of meals) { const ds = f.s - p.s; f.g.visible = !f.got && ds > -3 && ds < 150; if (!f.g.visible) continue; f.m.rotation.y = t * 1.2; f.a.rotation.z = -t; f.g.position.y = f.y + 0.12 * Math.sin(t * 2 + f.s);
        const x = f.g.position.x, near = Math.abs(x - px) < reach + 1.1 && Math.abs(f.y - py) < reach + 1.6; if (ds < 3.4 && (near || p.pull > 0)) { f.got = true; on(f.kind, x, f.y, -f.s); } }
      p.inUpdraft = 0;
      for (const w of wind) {
        const ds = w.s - p.s; w.g.visible = ds > -8 && ds < 170;
        if (!w.g.visible) continue;
        if (w.draft) {
          const d = w.draft; if (Math.abs(ds) < d.r + 1.5 && Math.abs(d.u - p.u) < d.r) p.inUpdraft = 1;
          if (Math.random() < dt * 22) { const a = Math.random() * 6.28; fx.leaf(w.g.position.x + Math.cos(a) * d.r * 0.8, d.y0 + Math.random() * 8 + 2, w.g.position.z + Math.sin(a) * d.r * 0.8, -Math.sin(a) * 4, 6 + Math.random() * 5, Math.cos(a) * 4); }
        } else {
          w.g.rotation.z = -t * 0.6;
          if (!w.done && ds < 0.8) { w.done = true; if (Math.hypot(w.g.position.x - px, w.g.position.y - p.y) < 4.6) { on('ring', w.g.position.x, w.g.position.y, w.g.position.z); w.g.visible = false; } }
        }
      }
    },
    dispose() { im.dispose(); im.removeFromParent(); for (const w of wind) { if (w.draft) w.g.traverse((m) => m.geometry?.dispose()); w.g.removeFromParent(); } },
  };
}
