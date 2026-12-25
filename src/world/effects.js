// Moving set dressing: airborne particles, distant flocks, lava, waterfalls, the volcano's plume.
import * as THREE from 'three';
import { COMMON, COMMON_U, pick } from './gfx.js';
import { towerRadius, wallFace } from './layout.js';

export const LATE = 2; // layer drawn after the water, depth tested, before fog and volumetrics

// Particle box that wraps around the camera, so the count stays constant everywhere.
export function makeDust(d) {
  const n = d.n, g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
  const ember = d.kind === 'ember', dust = d.kind === 'dust';
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: ember ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...COMMON_U, uC: { value: new THREE.Vector3(...d.color) }, uSize: { value: d.size }, uH: { value: 900 } },
    vertexShader: `uniform float uTime, uSize, uH; uniform vec3 uCam, uSunDir; attribute vec4 aR; varying float vA; varying float vS;
      void main(){ vec3 B = vec3(46., 22., 46.); vec3 v = ${ember ? 'vec3(.7, 1.6 + aR.w * 2., .5)' : dust ? 'vec3(1.8, .15, .7)' : 'vec3(.35, -.08, .2)'}; vec3 p = aR.xyz * B + v * uTime + vec3(sin(uTime * (.4 + aR.w) + aR.x * 40.), sin(uTime * (.5 + aR.y) + aR.z * 40.) * .6, cos(uTime * (.45 + aR.z) + aR.y * 40.)) * ${ember ? '.9' : '.5'};
        p = mod(p - uCam + B * .5, B) - B * .5; float r = length(p); vec4 q = projectionMatrix * viewMatrix * vec4(uCam + p, 1.); gl_Position = q;
        float s = uSize * (.4 + 1.6 * aR.w * aR.w) * projectionMatrix[1][1] * uH / max(q.w, .1); gl_PointSize = clamp(s, 1.2, 26.); vA = smoothstep(23., 12., r) * smoothstep(.6, 2.5, r) * min(1., s / 1.2) * min(1., 14. / s);
        vS = .35 + 1.8 * pow(max(dot(normalize(p), uSunDir), 0.), 4.); }`,
    fragmentShader: `uniform vec3 uC, uSunCol; varying float vA; varying float vS; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .1, d) * vA; gl_FragColor = ${ember ? 'vec4(uC * 9. * a, a)' : 'vec4(uC * uSunCol * .22 * vS, a * .5)'}; }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.layers.set(LATE); return o;
}

// Distant pterosaur flocks: two flapping triangles per wing, instanced, circling slowly.
export function makeFlock(n = 60) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.55, .45, 0, .1, 0, 0, .3, .45, 0, .1, 0, 0, -.55, .5, 0, -.35, .5, 0, -.35, 1.5, 0, .1, .45, 0, .1, 0, 0, -.55, 0, 0, .3, -.45, 0, .1, -.45, 0, .1, -.5, 0, -.35, 0, 0, -.55, -.5, 0, -.35, -.45, 0, .1, -1.5, 0, .1, -.06, 0, -.5, .06, 0, -.5, 0, 0, -1.25], 3));
  const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const f = i % 6; a[i * 4] = f; a[i * 4 + 1] = Math.random(); a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = Math.random(); }
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...COMMON_U }, vertexShader: `uniform float uTime; uniform vec3 uCam; attribute vec4 aR; varying float vL;
      void main(){ float f = aR.x, R = 60. + 26. * f, w = 8. / R * (mod(f, 2.) < 1. ? 1. : -1.), th = uTime * w + aR.y * 1.1 + f * 2.1; vec2 c = vec2((mod(f * 97.3, 7.) - 3.) * 85., -190. - f * 75.); vec2 cell = vec2(900., 900.);
        vec3 b = vec3(c.x + cos(th) * (R + aR.z * 26.), 55. + f * 9. + aR.w * 22. + sin(uTime * .3 + aR.y * 9.) * 4., c.y + sin(th) * (R + aR.w * 26.)); b.xz = mod(b.xz - uCam.xz + cell * .5, cell) - cell * .5 + uCam.xz; b.y += max(uCam.y - 25., 0.);
        float flap = sin(uTime * (4.5 + aR.z * 2.) + aR.w * 30.) * smoothstep(-.3, .5, sin(uTime * .5 + aR.y * 20.)); vec3 p = position * 2.4; p.y += abs(p.x) * (flap * .55 + .12); float h = -th + (w > 0. ? 0. : 3.14159); p = vec3(cos(h) * p.x + sin(h) * p.z, p.y, -sin(h) * p.x + cos(h) * p.z);
        vL = .5 + .5 * flap; gl_Position = projectionMatrix * viewMatrix * vec4(b + p, 1.); }`,
    fragmentShader: 'varying float vL; uniform vec3 uSunCol; void main(){ gl_FragColor = vec4(vec3(.05, .042, .038) * (uSunCol * .25 + .4) * (.7 + .6 * vL), 1.); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

const LAVA = COMMON + /* glsl */`uniform sampler2D uNoise, uWaves; uniform float uSpd, uLake; varying vec3 vW; varying vec2 vUvL;
  void main(){ float f = uTime * uSpd; vec2 g = vW.xz; vec2 w = (texture2D(uNoise, g / 21. + vec2(0., -f * .04)).ra - .5) * 1.6;
    float k = uLake > .5 ? 58. : 17.; vec2 q = g / k + w * .06 + vec2(0., -f / k); float pl = texture2D(uNoise, q).g, p2 = texture2D(uNoise, q * 3.3 + .2).g, fi = texture2D(uNoise, g / 5.3 + vec2(0., -f / 5.3)).b;
    float cr = smoothstep(.46, .27, pl * .8 + p2 * .2 + (fi - .5) * .16); float edge = uLake > .5 ? 0. : smoothstep(.34, .5, abs(vUvL.x - .5)); cr = clamp(cr + .3 * smoothstep(.5, .72, texture2D(uNoise, g / 47. + vec2(0., -f * .02)).a) * smoothstep(.52, .38, abs(p2 - .5) * 3. + fi * .6) - edge * .5, 0., 1.);
    vec3 hot = mix(vec3(.75, .045, .004), mix(vec3(2.6, .55, .05), vec3(5.5, 2.4, .5), smoothstep(.55, 1., cr)), smoothstep(.15, .6, cr)) * cr * sqrt(cr) * 1.9;
    vec3 crust = vec3(.018, .014, .013) * (uSunCol * .3 + .3) * (.5 + fi) + vec3(.07, .006, .001) * (1. - edge) * fi; gl_FragColor = vec4(crust * (1. - cr) + hot * (.85 + .15 * sin(uTime * .9 + g.y * .11 + g.x * .07)), 1.); }`;
export const lavaMaterial = (lake) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...COMMON_U, ...pick('uNoise', 'uWaves'), uSpd: { value: lake ? 0.25 : 1.4 }, uLake: { value: +lake } }, vertexShader: 'varying vec3 vW; varying vec2 vUvL; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; vUvL = uv; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }', fragmentShader: LAVA });

// Waterfall: three loose curtains that follow the rock from ledge to ledge, plus one mesh of mist puffs, thrown drops and a foam ring at the foot.
export function makeFall(L, f) {
  const p = [], uv = [], lay = [], ix = [], NX = 14, base = f.base, H = f.top - base, N = Math.max(12, Math.round(H / 1.1)), foot = [0, 0, 0], cx = L.cx(f.s), face = (s, y) => {
    if (f.wall) return wallFace(f.wall, s, y);
    const t = f.tower, off = s - t.s, h = (y - t.y0) / (t.y1 - t.y0), an = f.side > 0 ? Math.PI : 0; return Math.abs(t.x - cx) - Math.sqrt(Math.max(0, towerRadius(t, an + Math.atan2(off, t.r) * (f.side > 0 ? 1 : -1), h) ** 2 - off * off));
  };
  for (let l = 0; l < 3; l++) {
    const n0 = p.length / 3, w = f.w * [1, 1.18, 0.8][l], run = new Float32Array(NX + 1).fill(1e9), v = new Float32Array(NX + 1);
    for (let j = 0; j <= N; j++) { const y = f.top - H * j / N, k = j / N;
      for (let i = 0; i <= NX; i++) {
        const a = i / NX - 0.5, s = f.s + a * w * (1 + 0.3 * k) + (l - 1) * 0.3, d = face(s, y) - 0.25 - l * 0.35 * Math.min(1, k * 6);
        // Water leaves a ledge with some speed and only slowly comes back to the rock.
        if (d < run[i]) { v[i] = Math.max(v[i], Math.min(0.5, (run[i] - d) * 0.35)); run[i] = d; } else { run[i] = Math.min(d, run[i] + 0.10) - v[i] * 0.5; v[i] *= 0.8; }
        p.push(cx + f.side * run[i], y, -s); uv.push(i / NX, H * k); lay.push(l); if (j === N && i === NX / 2 && !l) foot.splice(0, 3, p.at(-3), base, p.at(-1));
        if (i && j) { const q = n0 + j * (NX + 1) + i; ix.push(q - NX - 2, q - NX - 1, q, q - NX - 2, q, q - 1); }
      } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(lay, 1)); g.setIndex(ix); g.computeBoundingSphere();
  const LIT = `uniform sampler2D uNoise, uFarSh; uniform vec4 uFarBox; uniform float uLen, uW;
    vec3 lit(vec3 w){ vec2 fs = texture2D(uFarSh, (w.xz - uFarBox.xy) / uFarBox.zw).rg; float sv = smoothstep(-3., 4., w.y - fs.x), mu = max(dot(normalize(w - uCam), uSunDir), 0.); vec3 sk = textureLod(uSkyLow, vec2(.5, .9), 4.).rgb; return uSunCol * (.085 + .16 * mu * mu * mu) * sv + mix(vec3(dot(sk, vec3(.3, .5, .2))), sk, .4) * .85; }`;
  const uniforms = { ...COMMON_U, ...pick('uNoise', 'uFarSh', 'uFarBox'), uLen: { value: H }, uW: { value: f.w } };
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms, vertexShader: 'attribute float aL; varying vec2 vU; varying vec3 vW; varying float vL; void main(){ vU = uv; vL = aL; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: COMMON + LIT + `varying vec2 vU; varying vec3 vW; varying float vL; void main(){
      float x = vU.x * uW, y = vU.y, k = y / uLen, fall = sqrt(y * .204 + .05) - uTime * (1. + .07 * vL), sd = vL * 7.31; // time since the lip: streaks stretch as the water speeds up
      float wob = (texture2D(uNoise, vec2(x * .05 + sd, y * .02)).r - .5) * 1.4 * k, xx = x + wob;
      float big = texture2D(uNoise, vec2(xx * .06 + sd, fall * .16)).r, mid = texture2D(uNoise, vec2(xx * .19 + sd, fall * .34)).a, fine = texture2D(uNoise, vec2(xx * .16 - sd, fall * .15)).b, drops = texture2D(uNoise, vec2(xx * .55 + sd, fall * 1.1)).b;
      float rockCut = smoothstep(.50, .64, texture2D(uNoise, vec2(x * .035 + uLen * .7 + sd * .1, y * .016)).r) * smoothstep(.04, .2, k); // the sheet parts around bulges
      float edge = pow(abs(vU.x * 2. - 1.), 1.7), th = .30 + .42 * edge + .10 * vL + .20 * rockCut + .10 * k; float dens = big * .42 + mid * .30 + fine * .42 + (drops - .5) * .18;
      float a = smoothstep(th, th + .30, dens) * smoothstep(1., .8, abs(vU.x * 2. - 1.)) * smoothstep(0., .6 + vL, y); a = max(a, smoothstep(.86, 1., k) * smoothstep(1., .3, edge) * .45 * mid * 2.);
      float white = smoothstep(.36, .74, fine * .7 + mid * .35 + k * .12); vec3 c = lit(vW) * mix(vec3(.42, .56, .60), vec3(1.02, 1.05, 1.06), white) * (.62 + .55 * drops);
      gl_FragColor = vec4(c, a * mix(.86, .55, step(.5, vL))); }` });
  // Quads: aP = kind (0 mist, 1 drop, 2 foam ring), seed, seed, seed; animated in the vertex shader.
  const q = [], aP = [], qi = [], P = f.w > 6.5 ? 34 : 24, D = 46;
  for (let i = 0; i < P + D + 1; i++) { const kind = i < P ? 0 : i < P + D ? 1 : 2, r = [Math.random(), Math.random(), Math.random()], b = q.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.push(x, y, 0); aP.push(kind, ...r); } qi.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g2.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 4)); g2.setIndex(qi); g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(...foot), f.w * 3 + 8);
  const m2 = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { ...uniforms, uFoot: { value: new THREE.Vector4(...foot, -f.side) } }, vertexShader: `attribute vec4 aP; uniform float uTime, uW; uniform vec4 uFoot; varying vec2 vQ; varying vec4 vP; varying vec3 vW; varying float vT;
      void main(){ vQ = position.xy; vP = aP; vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), o = uFoot.xyz + vec3(uFoot.w * .8, 0., (aP.y - .5) * uW * 1.1), w; float s;
        if (aP.x < .5) { float t = vT = fract(uTime * (.10 + .08 * aP.z) + aP.w); o += vec3(uFoot.w * (1. + 6. * aP.z) * t, .6 + (3. + 5. * aP.w) * t, (aP.y - .5) * 7. * t); s = uW * (.28 + .5 * t); w = o + (rt * position.x + up * position.y) * s; }
        else if (aP.x < 1.5) { float t = vT = fract(uTime * (.75 + .5 * aP.z) + aP.w), T = t * 1.25; vec3 v = vec3(uFoot.w * (1. + 3.5 * aP.w), 2.5 + 4.5 * aP.z, (aP.y - .5) * 4.); o += v * T - vec3(0., 4.9 * T * T, 0.); s = .05 + .12 * aP.w; w = o + rt * position.x * s + up * position.y * s * 1.8; }
        else { vT = 0.; w = uFoot.xyz + vec3(position.x, 0., position.y) * uW * 1.5 + vec3(0., .56, 0.); }
        vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: COMMON + LIT + `uniform vec4 uFoot; varying vec2 vQ; varying vec4 vP; varying vec3 vW; varying float vT; void main(){ float r = length(vQ), a; if (r > 1.) discard; float low = smoothstep(.3, 1.8, vW.y - uFoot.y);
      if (vP.x < .5) { float n = texture2D(uNoise, vQ * .16 + vP.yz * 3. + vec2(0., -uTime * .02)).r * .7 + texture2D(uNoise, vQ * .4 + vP.zw * 5. - vec2(0., uTime * .03)).a * .3; float f = 1. - r; a = f * f * smoothstep(.25, .75, n) * sin(vT * 3.1416) * .62 * low; }
      else if (vP.x < 1.5) a = (1. - r) * (1. - vT) * .8;
      else { vec2 o = normalize(vQ + 1e-4); vec2 g = vW.xz * .13; float ph = fract(uTime * .12), n = mix(texture2D(uNoise, g - o * ph * .5).b, texture2D(uNoise, g + .37 - o * fract(ph + .5) * .5).b, abs(ph * 2. - 1.)), n2 = texture2D(uNoise, vW.xz * .16 + uTime * .03).g; a = smoothstep(.38, .75, n * .62 + n2 * .3 + .5 * (1. - r) - .16) * smoothstep(1., .5, r) * .8; }
      if (a < .003) discard; gl_FragColor = vec4(lit(vW) * (vP.x < .5 ? .92 : 1.05), a); }` });
  return [new THREE.Mesh(g, m), new THREE.Mesh(g2, m2)].map((o) => { o.layers.set(LATE); return o; });
}

// Ash column: camera-facing card with lit fbm smoke rising from the crater.
export function makePlume(x, y, z) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...COMMON_U, ...pick('uNoise') },
    vertexShader: 'varying vec2 vU; varying float vSd; uniform vec3 uCam, uSunDir; void main(){ vU = uv; vec3 c = modelMatrix[3].xyz; vec3 r = normalize(cross(vec3(0., 1., 0.), c - uCam)) * -1.; vSd = dot(r, uSunDir); vec3 w = c + r * position.x + vec3(0., position.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: COMMON + `uniform sampler2D uNoise; varying vec2 vU; varying float vSd;
      float D(vec2 u){ float h = u.y, x = u.x - .5 - .22 * h * h; float w = .05 + .42 * pow(h, .8); float t = uTime * .012; vec2 q = vec2(x / (w + .12) * .55, pow(h, .7) * 1.6 - t); vec2 wq = (texture2D(uNoise, q * .4 + .5).ra - .5) * .35; float n = texture2D(uNoise, q * .5 + wq).r * .62 + texture2D(uNoise, q * 1.1 + wq * 1.4 + .3).a * .34 + texture2D(uNoise, q * 2.3 + wq * 2.).r * .16; return smoothstep(.0, .5, n - .25 - pow(abs(x) / w, 2.) * .55) * smoothstep(1., .62, h); }
      void main(){ float d = D(vU); if (d < .004) discard; vec2 s = vec2(vSd, uSunDir.y + .25) * .035; float l = clamp(D(vU) - D(vU + s) * .8 + .28, 0., 1.); vec3 c = (uSunCol * l * .1 + textureLod(uSkyLow, vec2(.5, .85), 4.).rgb * .12) * vec3(.62, .55, .6) + vec3(3.2, .55, .08) * exp(-vU.y * 15.) * (1. - l * .5); gl_FragColor = vec4(c, d * .97); }` });
  const g = new THREE.PlaneGeometry(1500, 1500); g.translate(0, 720, 0); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.frustumCulled = false; o.layers.set(LATE); return o;
}

// Steam and smoke from cracks in the ground: soft puffs, all vents in one draw.
export function makeVents(L, n = 34) {
  const p = [], a = [], v = [], ix = [], PUFF = 9, r = (() => { let q = L.seed * 7 + 3; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0, t = 0; i < n && t < n * 20; t++) {
    const s = 20 + r() * (L.length + 60), u = (r() < 0.5 ? -1 : 1) * (L.corridor(s).half + 3 + r() * r() * 46), x = L.cx(s) + u, y = Math.max(L.terrainY(x, -s), L.lava && s > 604 ? L.lava.lakeY : -1e9), w = 0.7 + r() * 1.5;
    if (Math.abs(u) < L.open(s, u) + 4 || L.near(x, -s).some((q) => Math.hypot(q.x - x, q.s - s) < q.r)) continue; i++;
    for (let k = 0; k < PUFF; k++) { const b = p.length / 3, q = r(); for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(cx, cy, 0); v.push(x, y, -s, w); a.push((k + q * 0.6) / PUFF, q); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 2)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...COMMON_U, ...pick('uNoise') },
    vertexShader: `attribute vec4 aV; attribute vec2 aS; uniform float uTime; uniform vec3 uCam; varying vec2 vQ, vS; varying float vT; varying vec3 vW; varying float vH;
      void main(){ float t = vT = fract(uTime * .13 + aS.x + aV.x * .37); vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vQ = position.xy; vS = aS;
        vec3 o = aV.xyz + vec3(1.9 * t * t + sin(aS.y * 40. + t * 5.) * .35 * t, 0., .9 * t * t) * aV.w * 2.2; o.y += aV.w * (.2 + 7.5 * t); float s = aV.w * (.35 + 2.3 * t); vec3 w = o + (rt * position.x + up * position.y) * s; vH = w.y - aV.y; vW = w; if (distance(uCam, aV.xyz) > 320.) w = vec3(0., -1e4, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: COMMON + `uniform sampler2D uNoise; varying vec2 vQ, vS; varying float vT; varying vec3 vW; varying float vH; void main(){ float r = dot(vQ, vQ); if (r > 1.) discard; float f = 1. - r;
      vec2 q = vQ * .13 + vS * 7.; float n = texture2D(uNoise, q - vec2(0., uTime * .015)).r * .7 + texture2D(uNoise, q * 2.3 + uTime * .02).a * .3; float a = f * f * smoothstep(.22, .72, n) * smoothstep(0., .08, vT) * pow(1. - vT, 1.2) * .8 * smoothstep(0., .7, vH) * smoothstep(1.5, 6., distance(vW, uCam));
      if (a < .003) discard; float mu = max(dot(normalize(vW - uCam), uSunDir), 0.); vec3 sk = textureLod(uSkyLow, vec2(.5, .9), 4.).rgb; vec3 c = uSunCol * (.11 + .2 * mu * mu) * (.7 + .25 * vQ.y + .3 * n) + sk * 1.1 + vec3(1.1, .2, .03) * exp(-vH * 1.6); gl_FragColor = vec4(c, a); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.layers.set(LATE); return o;
}
