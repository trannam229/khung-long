// Frame graph: opaque HDR (MSAA) -> copy + water/late transparents -> AO + volumetric light -> fog compose -> bloom -> grade.
import * as THREE from 'three';
import { U, COMMON, COMMON_U, pick, fsMat, fsDraw, rt } from './gfx.js';

const DEPTH = /* glsl */`
uniform sampler2D tDep; uniform mat4 uIVP; uniform vec2 uNF;
vec3 wpos(vec2 uv, float z){ vec4 q = uIVP * vec4(uv * 2. - 1., z * 2. - 1., 1.); return q.xyz / q.w; }
float lin(float z){ return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
`;

export function createPost(renderer, scene, camera, sun, water, quality) {
  const Q = { low: { msaa: 0, vol: 0.33, steps: 20, ao: 0, bloom: 4 }, medium: { msaa: 2, vol: 0.4, steps: 26, ao: 1, bloom: 5 }, high: { msaa: 2, vol: 0.5, steps: 34, ao: 1, bloom: 6 } }[quality] ?? {};
  const uIVP = { value: new THREE.Matrix4() }, uNF = { value: new THREE.Vector2(0.1, 4000) }, tDep = { value: null };
  let W = 0, H = 0, A, B, C, V0, V1, O0, O1, bl = [];
  const D = { tDep, uIVP, uNF };

  const mCopy = fsMat('uniform sampler2D tCol, tDep; void main(){ vec3 c = texture2D(tCol, vUv).rgb; gl_FragColor = vec4(any(isnan(c)) ? vec3(0.) : clamp(c, 0., 60.), 1.); gl_FragDepth = texture2D(tDep, vUv).r; }', { tCol: { value: null }, tDep: { value: null } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
  const mAO = fsMat(COMMON + DEPTH + /* glsl */`uniform vec2 uPx; uniform float uProjY;
    vec2 sn(vec2 u){ vec2 r = 2. / uPx; return (floor(u * r) + .5) / r; } // depth texel centres, else flat ground at grazing angles self-occludes
    void main(){ vec2 vUv = sn(vUv); float z = texture2D(tDep, vUv).r; if (z >= 1.){ gl_FragColor = vec4(1.); return; } vec3 P = wpos(vUv, z); float d = lin(z);
      vec3 r = wpos(vUv + vec2(uPx.x, 0.), texture2D(tDep, vUv + vec2(uPx.x, 0.)).r) - P, l = P - wpos(vUv - vec2(uPx.x, 0.), texture2D(tDep, vUv - vec2(uPx.x, 0.)).r), u = wpos(vUv + vec2(0., uPx.y), texture2D(tDep, vUv + vec2(0., uPx.y)).r) - P, b = P - wpos(vUv - vec2(0., uPx.y), texture2D(tDep, vUv - vec2(0., uPx.y)).r);
      vec3 N = normalize(cross(dot(r, r) < dot(l, l) ? r : l, dot(u, u) < dot(b, b) ? u : b)), Vd = normalize(uCam - P); if (dot(N, Vd) < 0.) N = -N;
      float R = clamp(d * .09, .5, 5.), rad = min(R * uProjY / d, .22), j = ign(gl_FragCoord.xy), occ = 0.;
      for (int i = 0; i < 4; i++){ float a = (float(i) + j) * 1.5708; vec2 dir = vec2(cos(a) * uPx.y / uPx.x > 0. ? cos(a) * uPx.x / uPx.y : cos(a) * uPx.x / uPx.y, sin(a)); float hz = 0.;
        for (int k = 1; k <= 4; k++){ float f = (float(k) - .5 + .5 * fract(j * 7.13)) / 4.; vec2 q = sn(vUv + dir * rad * f * f); vec3 v = wpos(q, texture2D(tDep, q).r) - P; float L = length(v); hz = max(hz, (dot(v, N) / max(L, 1e-4) - .1) * smoothstep(R, R * .35, L)); } occ += hz; }
      gl_FragColor = vec4(clamp(1. - occ * .42, 0., 1.)); }`, { ...COMMON_U, ...D, uPx: { value: new THREE.Vector2() }, uProjY: { value: 1 } });

  const uSh = { value: null };
  const mVol = fsMat(COMMON + DEPTH + /* glsl */`
    precision highp sampler2DShadow; uniform sampler2DShadow uSh; uniform mat4 uShM[2]; uniform vec4 uShC[2]; uniform sampler3D uNoise3; uniform sampler2D uFarSh; uniform vec4 uFarBox, uV1, uV2, uGate; uniform vec3 uFwd, uV3; uniform float uSteps, uMaxD; uniform vec2 uWind; uniform sampler2D uNoise;
    // Waves bundle the sun into shafts that slant down through the water.
    float rays(vec3 p){ vec2 q = p.xz + uSunDir.xz / max(uSunDir.y, .3) * (uAbyss.x - p.y); float n = textureLod(uNoise, q / 47. + uTime * vec2(.0035, .005), 0.).r * .55 + textureLod(uNoise, q / 16. - uTime * vec2(.007, .004), 0.).r * .45; return mix(1., pow(smoothstep(.36, .74, n), 2.) * 4.2, uAbyss.z); }
    float shadow(vec3 p, float vz){ int i = vz < uShC[0].y ? 0 : 1; if (vz > uShC[1].y) return 1.; vec4 q = uShM[i] * vec4(p, 1.); return texture(uSh, vec3(q.xy, q.z - .0006)); }
    float cl(vec3 p){ vec3 w = vec3(uWind.x, 0., uWind.y) * uTime; return textureLod(uNoise3, (p + w * 1.2) / (uV1.w * 4.) , 0.).r * .72 + textureLod(uNoise3, (p + w * 2.2).zyx / (uV1.w * 1.13), 0.).r * .28; }
    // x mist, y cloud (clouds self shadow)
    vec2 dens(vec3 p){
      float n = cl(p * vec3(1., 1.7, 1.)), m = uV1.x * exp(-max(p.y - uV1.z, -.25 * uV1.y) / uV1.y); m *= mix(1., smoothstep(.38, .72, n) * 1.9, uV2.x);
      float c = 0.;
      if (uV3.x > 0.) { float h = (p.y - uV3.y) / uV3.z; c = uV3.x * smoothstep(0., .16, n - uV2.z - .34 * h * h - .05 * h); }
      float gz = uGate.x - p.z; if (gz > -60.) { float g = smoothstep(-20., 85., gz + (n - .5) * 120.) * smoothstep(uGate.y + 25., uGate.y - 60., p.y - (textureLod(uNoise3, p.xzx / 520., 0.).r - .5) * 190. + (n - .5) * 70.); c += uGate.w * g * g * smoothstep(.12, .5, n + g * .45 - .1); }
      return vec2(m, c); }
    void main(){
      float z = texture2D(tDep, vUv).r; vec3 P = wpos(vUv, z), d = P - uCam; float t = z >= 1. ? 1e6 : length(d); d = normalize(d); if (uAbyss.w > 0. && d.y > 0.) t = min(t, (uAbyss.x - uCam.y) / d.y); float vz = dot(d, uFwd), tm = min(t, uMaxD), mu = dot(d, uSunDir);
      float ph = .22 + .55 * pow(max(mu, 0.), 6.) + 1.1 * pow(max(mu, 0.), 40.) , phc = .5 + .35 * pow(max(mu, 0.), 5.) + .5 * pow(max(mu, 0.), 30.); vec3 amb = textureLod(uSkyLow, vec2(.5, .9), 4.).rgb * .55 + textureLod(uSkyLow, dirUv(vec3(d.x, .1, d.z)), 4.).rgb * .45;
      amb = mix(vec3(dot(amb, vec3(.33))), amb, .45); vec3 S = vec3(0.); float T = 1., j = ign(gl_FragCoord.xy), prev = 0.;
      for (float i = 0.; i < uSteps; i++){ float f = (i + j) / uSteps, s = tm * pow(f, 2.1); float ds = s - prev; prev = s; vec3 p = uCam + d * s; vec2 m = dens(p); float e = m.x + m.y; if (e < 1e-6) continue;
        vec2 fs = texture2D(uFarSh, (p.xz - uFarBox.xy) / uFarBox.zw).rg; float sh = smoothstep(-4., 5., p.y - fs.x) * shadow(p, s * vz); sh = mix(sh, 1., .85 * smoothstep(-20., 60., uGate.x - p.z)); if (uAbyss.w > 0.) sh *= rays(p) * exp(-s * .006); float self = 1.;
        if (m.y > .001) { float a = dens(p + uSunDir * 9.).y + dens(p + uSunDir * 26.).y * 1.5; self = exp(-a * 9.) * .85 + .15; }
        vec3 L = (uSunCol * sh * (m.x * uV2.y * ph + m.y * self * phc * .34) + amb * (m.x * uV2.w + m.y * (.45 + .75 * self))) / e; if (uAbyss.w > 0.) { vec3 q = exp(-s * .4 * uFogH.xyz); L = L * uFogTint * 3. * q + seaColor(d) * (1. - q) * .9; } float a = exp(-e * ds); S += T * (1. - a) * L; T *= a; if (T < .01) { T = 0.; break; } }
      gl_FragColor = vec4(min(S, vec3(40.)), T); }`,
  { ...COMMON_U, ...D, ...pick('uNoise3', 'uFarSh', 'uFarBox', 'uGate', 'uWind', 'uNoise'), uSh, uShM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uShC: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uV1: { value: new THREE.Vector4() }, uV2: { value: new THREE.Vector4() }, uV3: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uSteps: { value: Q.steps }, uMaxD: { value: 1100 } });
  // Depth-aware 4x4 blur, removes the interleaved noise pattern.
  const blur = () => fsMat(DEPTH + 'uniform sampler2D tIn; uniform vec2 uDir; void main(){ float z = lin(texture2D(tDep, vUv).r); vec4 s = vec4(0.); float w = 0.; for (int i = -3; i <= 3; i++){ vec2 q = vUv + uDir * float(i); float zz = lin(texture2D(tDep, q).r); float k = exp(-float(i * i) * .12) * exp(-abs(zz - z) / (z * .04 + .05)); s += texture2D(tIn, q) * k; w += k; } gl_FragColor = s / w; }', { ...D, tIn: { value: null }, uDir: { value: new THREE.Vector2() } });
  const mBlur = blur();

  const mComp = fsMat(COMMON + DEPTH + /* glsl */`uniform sampler2D tCol, tAO, tVol, uWaves, uFarSh; uniform vec4 uFarBox; uniform vec2 uVpx; uniform float uAO;
    // Net of light that the waves throw on everything below: ground, rock, plants and animals alike.
    vec3 caustic(vec3 c, vec3 P, float t){ vec3 N = normalize(cross(dFdx(P), dFdy(P))); if (dot(N, uCam - P) < 0.) N = -N; vec2 q = P.xz + uSunDir.xz / max(uSunDir.y, .3) * (uAbyss.x - P.y); float l = max(0., log2(t * .06)), w = uTime;
      float a = min(textureLod(uWaves, q / 7.9 + w * vec2(.021, .013), l).a, textureLod(uWaves, q.yx / 6.3 - w * vec2(.017, .024) + .4, l).a), s = smoothstep(-4., 5., P.y - texture2D(uFarSh, (P.xz - uFarBox.xy) / uFarBox.zw).r);
      return c * (1. + uAbyss.y * s * smoothstep(-.35, .55, N.y) * (3.4 * pow(a, 1.35) - .30) * exp(-t * .012)); }
    vec4 up(sampler2D t, float z){ vec4 s = vec4(0.); float w = 0.; for (int i = 0; i < 4; i++){ vec2 q = vUv + (vec2(i & 1, i >> 1) - .5) * uVpx; float k = 1. / (.02 * z + .05 + abs(lin(texture2D(tDep, q).r) - z)); s += texture2D(t, q) * k; w += k; } return s / w; }
    void main(){ float z = texture2D(tDep, vUv).r, l = lin(z); vec3 c = texture2D(tCol, vUv).rgb; 
      if (z < 1.) { vec3 P = wpos(vUv, z), d = P - uCam; float t = length(d); d /= t;
        if (uAO > 0.) { float a = up(tAO, l).r; float lum = dot(c, vec3(.3, .6, .1)); a = mix(a, 1., clamp(lum * .35, 0., .6)); c *= mix(vec3(1.), pow(vec3(a), vec3(1., 1.12, 1.18)), smoothstep(260., 90., t)); }
        if (uAbyss.w > 0.) c = caustic(c, P, t);
        c = applyFog(c, uCam, d, t); }
      else if (uAbyss.w > 0.) { vec2 h = uVpx * .5; float n = min(min(texture2D(tDep, vUv + vec2(h.x, 0.)).r, texture2D(tDep, vUv - vec2(h.x, 0.)).r), min(texture2D(tDep, vUv - vec2(0., h.y)).r, texture2D(tDep, vUv + vec2(0., h.y)).r)); if (n < 1. && lin(n) > 50.) c = min(c, seaColor(normalize(wpos(vUv, .9999) - uCam)) * 1.15); } // antialiased rim of far ground, still without its fog
      vec4 v = up(tVol, l); c = c * v.a + v.rgb; gl_FragColor = vec4(any(isnan(c)) ? vec3(0.) : max(c, 0.), 1.); }`, { ...COMMON_U, ...D, ...pick('uWaves', 'uFarSh', 'uFarBox'), tCol: { value: null }, tAO: { value: null }, tVol: { value: null }, uVpx: { value: new THREE.Vector2() }, uAO: { value: Q.ao } });

  const mDown = fsMat('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; return first > 0. ? c / (1. + max(c.r, max(c.g, c.b)) * .12) : c; } void main(){ vec3 c = s(vec2(0.)) * .125 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .0625 + (s(vec2(-2., -2.)) + s(vec2(2., -2.)) + s(vec2(-2., 2.)) + s(vec2(2., 2.))) * .03125; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const mUp = fsMat('uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, vUv).rgb * .25; c += (texture2D(t, vUv + px * vec2(1., 0.)).rgb + texture2D(t, vUv - px * vec2(1., 0.)).rgb + texture2D(t, vUv + px * vec2(0., 1.)).rgb + texture2D(t, vUv - px * vec2(0., 1.)).rgb) * .125; c += (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb) * .0625; gl_FragColor = vec4(c * k, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });

  const mFinal = fsMat(DEPTH + /* glsl */`uniform sampler2D tCol, tBloom; uniform vec2 px; uniform float uExp, uCon, uSatG, uSpeed, uFade, uHurt, uT, uBloom; uniform vec3 uTintG, uLift, uFadeC;
    vec3 aces(vec3 c){ c *= 1. / .6; c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; vec3 a = c * (c + .0245786) - .000090537, b = c * (.983729 * c + .4329510) + .238081; c = a / b; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
    void main(){ vec2 d = vUv - vec2(.5, .52); float r2 = dot(d, d); vec3 c = texture2D(tCol, vUv).rgb;
      if (uSpeed > .01) { float near = smoothstep(3., 9., lin(texture2D(tDep, vUv).r)); float k = uSpeed * near * smoothstep(.03, .5, r2) * .085; if (k > .0005) { float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); vec3 s = vec3(0.); for (int i = 0; i < 8; i++) s += min(texture2D(tCol, vUv - d * k * (float(i) + j) / 8. * 2.).rgb, vec3(12.)); c = mix(c, s / 8., smoothstep(.0005, .004, k)); } }
      else { vec3 n = texture2D(tCol, vUv + vec2(px.x, 0.)).rgb + texture2D(tCol, vUv - vec2(px.x, 0.)).rgb + texture2D(tCol, vUv + vec2(0., px.y)).rgb + texture2D(tCol, vUv - vec2(0., px.y)).rgb; vec3 h = c - n * .25; c += clamp(h, -.12 * (c + .02), .12 * (c + .02)) * .9; }
      c = mix(c, texture2D(tBloom, vUv).rgb, uBloom) * uExp;
      c *= uTintG; c = aces(c); c = pow(c, vec3(1. / 2.2));
      c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, uSatG); c = clamp((c - .5) * uCon + .5 + uLift * 4. * (1. - c), 0., 1.);
      c *= 1. - .22 * smoothstep(.2, .7, r2); c = mix(c, vec3(.42, .0, .01), uHurt * smoothstep(.05, .5, r2) * .85);
      c = mix(c, uFadeC, uFade); c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016;
      gl_FragColor = vec4(c, 1.); }`,
  { ...D, tCol: { value: null }, tBloom: { value: null }, px: { value: new THREE.Vector2() }, uExp: { value: 1 }, uCon: { value: 1 }, uSatG: { value: 1 }, uSpeed: { value: 0 }, uFade: { value: 0 }, uHurt: { value: 0 }, uT: { value: 0 }, uBloom: { value: 0.055 }, uTintG: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() }, uFadeC: { value: new THREE.Color(0, 0, 0) } });

  function resize(w, h, dpr = 1) {
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); W = Math.floor(w * dpr); H = Math.floor(h * dpr);
    for (const t of [A, B, C, V0, V1, O0, O1, ...bl]) t?.dispose(), t?.depthTexture?.dispose();
    const depth = () => { const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
    A = rt(W, H, { depthBuffer: true, samples: Q.msaa, depthTexture: depth() }); B = rt(W, H, { depthBuffer: true, depthTexture: depth() }); C = rt(W, H);
    const vw = Math.ceil(W * Q.vol), vh = Math.ceil(H * Q.vol); V0 = rt(vw, vh); V1 = rt(vw, vh); O0 = rt(W >> 1, H >> 1, { type: THREE.UnsignedByteType, format: THREE.RedFormat }); O1 = rt(W >> 1, H >> 1, { type: THREE.UnsignedByteType, format: THREE.RedFormat });
    bl = []; for (let i = 0, a = W >> 1, b = H >> 1; i < Q.bloom; i++, a >>= 1, b >>= 1) bl.push(rt(Math.max(2, a), Math.max(2, b), { type: THREE.HalfFloatType }));
    mCopy.uniforms.tCol.value = A.texture; mCopy.uniforms.tDep.value = A.depthTexture; tDep.value = B.depthTexture;
    mAO.uniforms.uPx.value.set(2 / W, 2 / H); mComp.uniforms.uVpx.value.set(1 / vw, 1 / vh);
    mComp.uniforms.tCol.value = B.texture; mComp.uniforms.tAO.value = O0.texture; mComp.uniforms.tVol.value = V0.texture; mFinal.uniforms.tCol.value = C.texture; mFinal.uniforms.tBloom.value = bl[0].texture; mFinal.uniforms.px.value.set(1 / W, 1 / H);
    const wu = water.material.uniforms; wu.tCol.value = A.texture; wu.tDep.value = A.depthTexture; wu.uRes.value.set(W, H);
  }

  const vp = new THREE.Matrix4(), black = new THREE.Color(0, 0, 0);
  let frame = 0;
  function render(dt) {
    if (!A) { const s = renderer.getSize(new THREE.Vector2()); resize(s.x, s.y, renderer.getPixelRatio()); }
    camera.updateMatrixWorld(); vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); uIVP.value.copy(vp).invert(); uNF.value.set(camera.near, camera.far); U.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    const wu = water.material.uniforms; wu.uVP.value.copy(vp); wu.uIVP.value.copy(uIVP.value); wu.uNF.value.copy(uNF.value); if (quality === 'low') wu.uSteps.value = 16;
    mAO.uniforms.uProjY.value = camera.projectionMatrix.elements[5] * 0.5; mFinal.uniforms.uT.value = (frame % 61) * 1.7;
    const layers = camera.layers.mask, autoClear = renderer.autoClear, info = renderer.info; info.autoReset = false; info.reset();
    // The shadow map refreshes every second frame; matrices and map always belong together.
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = frame++ % 2 === 0 || !sun.shadow.map;
    renderer.autoClear = true; renderer.setClearColor(black, 1); renderer.setRenderTarget(A); camera.layers.set(0); renderer.render(scene, camera);
    renderer.autoClear = false; fsDraw(renderer, mCopy, B);
    camera.layers.set(1); renderer.setRenderTarget(B); renderer.shadowMap.needsUpdate = false; renderer.render(scene, camera); camera.layers.set(2); renderer.render(scene, camera);
    camera.layers.mask = layers;
    if (Q.ao) { fsDraw(renderer, mAO, O0); const b = mBlur.uniforms; b.tIn.value = O0.texture; b.uDir.value.set(2 / W, 0); fsDraw(renderer, mBlur, O1); b.tIn.value = O1.texture; b.uDir.value.set(0, 2 / H); fsDraw(renderer, mBlur, O0); }
    const v = mVol.uniforms; v.uSh.value = sun.shadow.map?.depthTexture ?? null; if (v.uSh.value) for (let i = 0; i < 2; i++) { v.uShM.value[i].copy(sun.shadow.getMatrix(i)); v.uShC.value[i].copy(sun.shadow._cascadeData[i]); }
    camera.getWorldDirection(v.uFwd.value); fsDraw(renderer, mVol, V0);
    { const b = mBlur.uniforms; b.tIn.value = V0.texture; b.uDir.value.set(1 / V0.width, 0); fsDraw(renderer, mBlur, V1); b.tIn.value = V1.texture; b.uDir.value.set(0, 1 / V0.height); fsDraw(renderer, mBlur, V0); }
    fsDraw(renderer, mComp, C);
    let src = C; for (let i = 0; i < bl.length; i++) { mDown.uniforms.t.value = src.texture; mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); mDown.uniforms.first.value = i ? 0 : 1; fsDraw(renderer, mDown, bl[i]); src = bl[i]; }
    for (let i = bl.length - 1; i > 0; i--) { mUp.uniforms.t.value = bl[i].texture; mUp.uniforms.px.value.set(1 / bl[i].width, 1 / bl[i].height); mUp.uniforms.k.value = i === bl.length - 1 ? 0.5 : 0.62; fsDraw(renderer, mUp, bl[i - 1]); }
    fsDraw(renderer, mFinal, null);
    renderer.autoClear = autoClear;
  }
  function setLook(k) {
    const v = mVol.uniforms, o = k.vol; v.uV1.value.set(o.density, o.h, o.y, o.scale); v.uV2.value.set(o.noise, o.shaft, o.cover ?? 0.47, o.amb ?? 1); v.uV3.value.set(o.cloud, o.cy, o.ch); v.uMaxD.value = o.cloud ? 1700 : 1000;
    const f = mFinal.uniforms, g = k.grade; f.uExp.value = g.exposure; f.uCon.value = g.contrast; f.uSatG.value = g.sat; f.uTintG.value.set(...g.tint); f.uLift.value.set(...g.lift);
  }
  function setFx({ speed, fade, fadeColor, hurt }) { const f = mFinal.uniforms; if (speed !== undefined) f.uSpeed.value = speed; if (fade !== undefined) f.uFade.value = fade; if (hurt !== undefined) f.uHurt.value = hurt; if (fadeColor !== undefined) f.uFadeC.value.set(fadeColor); }
  return { resize, render, setLook, setFx, target: () => A, _: { mCopy, mAO, mVol, mBlur, mComp, mFinal } }; // `_` for the inspection page
}
