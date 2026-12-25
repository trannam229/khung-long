// Particles (one draw call, motion computed on the GPU), amber, wind rings, updrafts.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth } from './physics.js';

const CAP = 1400;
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
  float grow = kind < .5 || kind > 3.5 ? 1. + k * 2.6 : 1.; vS = aLook.w; gl_PointSize = min(uPx * aLook.w * grow / max(.3, -mv.z), uPx * .47);
  float fade = kind < .5 || kind > 3.5 ? smoothstep(0., .12, k) * pow(1. - k, 1.6) : smoothstep(0., .05, k) * (1. - smoothstep(.75, 1., k));
  fade *= smoothstep(.6, 2.6, -mv.z); vC = vec4(aLook.rgb, fade); }`,
    fragmentShader: `uniform vec3 uLight; uniform float uTime; varying vec4 vC; varying vec3 vK; varying float vS;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), a; vec3 c = vC.rgb;
  if (vK.y < .5 || vK.y > 3.5) { float s = vK.z * 50.; float f = n(q * 1.8 + s) * .6 + n(q * 4.2 + s + vK.x) * .4; a = smoothstep(1., .15, r + (f - .5) * .95) * (vK.y > 3.5 ? .5 : .32); c *= uLight * (.72 + .5 * f - .22 * q.y); }
  else if (vK.y < 1.5) { a = smoothstep(1., 0., r); gl_FragColor = vec4(c * a * vC.a * (1.5 + 3. * a), a * .2 * vC.a); return; }
  else if (vK.y < 2.5) { float w = uTime * (2. + vK.z * 4.) + vK.z * 30.; vec2 p = mat2(cos(w), -sin(w), sin(w), cos(w)) * q; p.x *= 1.9 + 1.6 * abs(sin(w * 1.3)); a = step(length(p), .85 - .25 * abs(p.y)); c *= uLight * (.7 + .4 * p.x); }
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
    sound, dustColor: new THREE.Color('#8a7a62'), uniforms,
    burst(kind, x, y, z, n, speed, life, size, color, up = 0.5) { col.set(color); for (let i = 0; i < n; i++) { const a = rand(0, 6.283), v = speed * Math.sqrt(Math.random()); add(KIND[kind], x, y, z, Math.cos(a) * v, rand(0, 1) * speed * up, Math.sin(a) * v, life * rand(0.6, 1.2), size * rand(0.6, 1.3), col.r, col.g, col.b); } },
    dust(obj, n, size) { obj.getWorldPosition(wp); const c = fx.dustColor; for (let i = 0; i < n; i++) add(0, wp.x + rand(-1, 1) * size, wp.y + 0.15, wp.z + rand(-1, 1) * size, rand(-1.4, 1.4), rand(0.3, 1.6), rand(-1.4, 1.4), rand(0.9, 1.9), size * rand(0.8, 1.5), c.r, c.g, c.b); },
    dustAt(x, y, z, n, size, speed = 1.5) { const c = fx.dustColor; for (let i = 0; i < n; i++) add(0, x + rand(-0.5, 0.5) * size, y + 0.1, z + rand(-0.5, 0.5) * size, rand(-1, 1) * speed, rand(0.2, 1) * speed, rand(-1, 1) * speed, rand(0.8, 1.7), size * rand(0.7, 1.4), c.r, c.g, c.b); },
    ember(x, y, z) { add(1, x, y, z, rand(-0.7, 0.7), rand(2.5, 6), rand(-0.7, 0.7), rand(0.8, 2), rand(0.04, 0.1), 1, 0.34, 0.06); },
    trail(m, r) { m.getWorldPosition(wp); add(4, wp.x, wp.y + r * 0.4, wp.z, rand(-0.6, 0.6), rand(1, 3), rand(-0.6, 0.6), rand(0.8, 1.6), r * rand(1.2, 2), 0.12, 0.1, 0.09); if (Math.random() < 0.7) add(1, wp.x + rand(-r, r) * 0.6, wp.y + rand(0, r), wp.z + rand(-r, r) * 0.6, rand(-1, 1), rand(1, 4), rand(-1, 1), rand(0.4, 1), rand(0.1, 0.28), 1, 0.36, 0.05); },
    impact(m, r, hot) { m.getWorldPosition(wp); fx.dustAt(wp.x, wp.y - r * 0.3, wp.z, 14, r * 1.3, 4); if (hot) for (let i = 0; i < 26; i++) add(1, wp.x, wp.y, wp.z, rand(-6, 6), rand(2, 9), rand(-6, 6), rand(0.5, 1.4), rand(0.06, 0.2), 1, 0.36, 0.05); sound('rockfall', m, 0.8); fx.shake?.(0.35 * r, wp); },
    leaf(x, y, z, vx, vy, vz) { const k = Math.random(); add(2, x, y, z, vx, vy, vz, rand(1.6, 3.4), rand(0.06, 0.13), 0.12 + k * 0.24, 0.2 + k * 0.1, 0.05); },
    foam(x, y, z, vx, vz, size) { add(0, x, y, z, vx, rand(0.1, 0.35), vz, rand(0.9, 1.9), size, 1.5, 1.6, 1.65); }, // white water that spreads and dies on the surface
    drop(x, y, z, vx, vy, vz, size = 0.07) { add(3, x, y, z, vx, vy, vz, rand(0.5, 1.1), size, 0.86, 0.93, 0.97); },
    update(dt) {
      time += dt; uniforms.uTime.value = time;
      if (last >= 0) { for (const n in A) { const a = A[n]; a.clearUpdateRanges(); a.addUpdateRange(first * a.itemSize, (last - first + 1) * a.itemSize); a.needsUpdate = true; } first = CAP; last = -1; }
    },
  };
  return fx;
}

// ---- pickups --------------------------------------------------------------
function amberGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.sin(v.x * 2.1 + 1) * Math.cos(v.y * 1.7) * 0.17 + Math.sin(v.z * 3.1 + v.x * 2) * 0.09 - 0.1 * Math.max(0, Math.sin(v.y * 5 + v.x * 3)); v.multiplyScalar(1 + a); v.y *= 1.3; v.z *= 0.82; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// A mosquito in silhouette, drawn once.
export const amberGlow = { value: 0.6 };
let bugTex = null;
function insect() {
  if (bugTex) return bugTex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); g.rotate(0.5); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = 'round';
  const oval = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  oval(0, 26, 9, 34); oval(0, -14, 13, 15); oval(0, -36, 8, 8); g.lineWidth = 3; g.beginPath(); g.moveTo(0, -42); g.lineTo(3, -70); g.stroke(); g.lineWidth = 2.6;
  for (const s of [-1, 1]) { for (const [y, dx, dy, ex, ey] of [[-20, 34, -26, 52, -58], [-12, 44, 2, 74, 26], [-4, 32, 30, 50, 76]]) { g.beginPath(); g.moveTo(s * 9, y); g.lineTo(s * dx, y + dy * 0.6); g.lineTo(s * ex, ey); g.stroke(); } g.beginPath(); g.moveTo(s * 3, -42); g.quadraticCurveTo(s * 14, -60, s * 24, -66); g.stroke(); g.globalAlpha = 0.36; oval(s * 26, 22, 12, 44, -s * 0.5); g.globalAlpha = 1; }
  bugTex = new THREE.CanvasTexture(c); bugTex.anisotropy = 4; return bugTex;
}
let amberGeo, amberMat, ringMat, ringGeo, draftMat;
const windTime = { value: 0 };
const windShader = (body) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: windTime },
  vertexShader: 'varying vec2 vUv; varying float vD, vF; void main() { vUv = uv; vF = abs(normalize(normalMatrix * normal).z); vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying vec2 vUv; varying float vD, vF; uniform float uTime; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p, float w) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 j = vec2(mod(i.x + 1., w), i.y); i.x = mod(i.x, w); return mix(mix(h(i), h(j), f.x), mix(h(i + vec2(0, 1)), h(j + vec2(0, 1)), f.x), f.y); }
void main() { float a; ${body} a *= smoothstep(2.5, 9., vD) * (1. - smoothstep(90., 170., vD)); gl_FragColor = vec4(vec3(1.7, 1.85, 2.) * a, a); }` });

export function createPickups(plan, env, root, layer = 0) {
  amberGeo ??= amberGeometry();
  // Translucent resin: the ray through the lump gets warmer with its length, daylight from behind glows at the thin rim, and a trapped insect floats in the middle.
  const inner = `{ vec3 rd = normalize(vEye), po = vRaw / vec3(1., 1.3, .82), ro = rd / vec3(1., 1.3, .82); rd = normalize(rd - .33 * normalize(vNo)); // bent towards the inside
    float chord = clamp(-dot(po, ro) * 2. / dot(ro, ro), .05, 2.6); vec3 T = exp(-vec3(.12, .78, 3.1) * chord);
    vec3 mid = vRaw + rd * chord * .5; float swirl = .5 + .5 * sin(mid.y * 5. + sin(mid.x * 3.7 + 1.) * 1.8 + mid.z * 2.); T *= mix(vec3(1.), vec3(.86, .66, .45), swirl * .6);
    float up = .55 + .45 * dot(normalize(vNo), normalize(vUp)); vec3 glow = T * mix(vec3(1.05, .98, .9), vec3(1.5, 1.4, 1.2), up);
    float k = -vRaw.z / (abs(rd.z) < .08 ? .08 : rd.z); vec2 q = (vRaw + rd * k).xy; vec4 bug = texture2D(uBug, q * .62 + .5); if (abs(q.x) < .75 && abs(q.y) < .75) glow = mix(glow, vec3(.05, .018, .006), bug.a * .92);
    vec3 c = fract(vRaw * 3.1) - .5; glow += .5 * T * smoothstep(.13, .05, length(c + .22 * sin(floor(vRaw * 3.1) * 7.))); // air bubbles
    totalEmissiveRadiance = glow * uGlow; diffuseColor.rgb = vec3(.16, .055, .01); }`;
  amberMat ??= Object.assign(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, emissive: '#ffffff' }), { onBeforeCompile(s) {
    s.uniforms.uBug = { value: insect() }; s.uniforms.uGlow = amberGlow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRaw, vEye, vNo, vUp;').replace('#include <begin_vertex>', `#include <begin_vertex>
vRaw = position; vNo = normal; { mat3 im = mat3(modelMatrix) * mat3(instanceMatrix); float k = 1. / max(dot(im[0], im[0]), 1e-9); vEye = transpose(im) * ((modelMatrix * instanceMatrix * vec4(position, 1.)).xyz - cameraPosition) * k; vUp = transpose(im) * vec3(0., 1., 0.) * k; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRaw, vEye, vNo, vUp; uniform sampler2D uBug; uniform float uGlow;').replace('#include <emissivemap_fragment>', inner); } });
  ringMat ??= windShader('float r = abs(vUv.y - .5) * 2.; float s = n(vec2(vUv.x * 26. - uTime * 5., vUv.y * 5. + 3.), 26.) * n(vec2(vUv.x * 9. - uTime * 2.2, vUv.y * 11.), 9.); a = pow(max(0., 1. - r), 1.4) * smoothstep(.12, .62, s) * 1.15;');
  ringGeo ??= new THREE.RingGeometry(0.8, 1.12, 72, 3);
  if (ringGeo.userData.uv !== 1) { const uv = ringGeo.attributes.uv, p = ringGeo.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (i % 73) / 72, (Math.hypot(p.getX(i), p.getY(i)) - 0.8) / 0.32); ringGeo.userData.uv = 1; }
  draftMat ??= windShader('float sw = vUv.x + vUv.y * .55 + uTime * .05; float s = n(vec2(sw * 12., vUv.y * 4. - uTime * 1.5), 12.) * n(vec2(sw * 27., vUv.y * 9. - uTime * 2.1), 27.); a = smoothstep(.2, .7, s) * smoothstep(0., .25, vUv.y) * smoothstep(1., .5, vUv.y) * smoothstep(.12, .75, vF) * .38;');

  const n = plan.amber.length, im = new THREE.InstancedMesh(amberGeo, amberMat, Math.max(1, n)), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), k = new THREE.Vector3();
  const AX = plan.amber.map((a) => env.cx(a.s) + a.u);
  im.frustumCulled = false; im.count = 0; root.add(im); // only the lumps near the player are written and drawn; their shadow is a speck nobody can see
  const wind = [];
  for (const r of plan.rings) { const g = new THREE.Group(), s2 = 1 / 0.96; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(ringGeo, ringMat); m.scale.setScalar(r.r * s2 * (1 + i * 0.07)); m.position.z = (i - 1) * 0.5; m.rotation.z = i * 2; g.add(m); } g.position.set(env.cx(r.s) + r.u, r.y, -r.s); g.renderOrder = 15; root.add(g); wind.push({ s: r.s, g }); }
  for (const d of plan.updrafts) { const g = new THREE.Group(), h = d.y1 - d.y0; for (const f of [1, 0.6]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(d.r * f * 1.15, d.r * f * 0.8, h, 40, 1, true), draftMat); m.position.y = h / 2; g.add(m); } g.position.set(env.cx(d.s) + d.u, d.y0, -d.s); root.add(g); wind.push({ s: d.s, g, draft: d }); }
  if (layer) { for (const w of wind) w.g.traverse((m) => m.layers.set(layer)); }
  let from = 0; const dpos = new THREE.Vector3();
  return {
    // Collects what the player touches; on(kind, x, y, z) reports it.
    update(p, dt, t, fx, on) {
      windTime.value = t;
      while (from > 0 && plan.amber[from - 1].s > p.s - 6) from--; while (from < n && plan.amber[from].s < p.s - 6) from++;
      let shown = 0;
      const px = env.cx(p.s) + p.u, py = p.y + (p.mode === 'fly' ? 0.2 : 1.5), reach = p.mode === 'fly' ? 2.7 : 2;
      for (let i = from; i < n && plan.amber[i].s < p.s + 130; i++) {
        const a = plan.amber[i];
        if (a.got) { a.got += dt * 4.5; if (a.got >= 1) continue; }
        const ds = a.s - p.s, y0 = a.y + Math.sin(t * 2.2 + i) * 0.08; let x = AX[i], y = y0, z = -a.s;
        // Within reach it drifts towards the rider and is taken well ahead of the eye; then it drops into the saddle bag.
        const near = Math.abs(x - px) < reach + 1 && Math.abs(y - py) < reach + 1.2; if (near && ds < 15) { const m = smooth(15, 4, ds) * 0.75; x = lerp(x, px, m); y = lerp(y, py - 0.5, m); }
        if (!a.got && near && ds < 3.6 && ds > -1) { a.got = 0.01; a.x = x; a.y1 = y; on('amber', x, y, z); }
        v.set(x, y, z); if (a.got) { const g = a.got; v.set(lerp(a.x, px, g), lerp(a.y1, py - 1.25, g * g), lerp(-p.s - 3.6, -p.s - 0.9, g)); }
        const far = Math.hypot(v.x - px, v.y - py, v.z + p.s), sc = 0.17 * clamp((130 - ds) / 25, 0, 1) * (a.got ? 1 - a.got * 0.8 : smooth(1.2, 3.2, far)); // never a blob in front of the eye
        if (sc > 1e-3) im.setMatrixAt(shown++, M.compose(v, q.setFromEuler(e.set(0.2 * Math.sin(t * 1.3 + i), 0.75 * Math.sin(t * 0.9 + i), 0.25 * Math.sin(t * 0.7 + i * 2))), k.setScalar(sc)));
      }
      im.count = shown; im.instanceMatrix.needsUpdate = true;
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
