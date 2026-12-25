// Ground and rock material: MeshStandardMaterial with height-blended scanned layers, triplanar rock, moss, strata, wetness, lava glow.
import * as THREE from 'three';
import { U, pick, snowPatch } from './gfx.js';

const FRAG = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uCol, uNrm; uniform sampler2D uNoise, uCrown, uFarSh, uWaves; uniform vec4 uFarBox; uniform float uTime, uCloudSh, uWaterY, uMoss, uStreak, uStrata, uForestOn, uGlowOn, uDry, uIceZ, uIceOn, uReef;
uniform vec4 uA, uB, uC, uR; uniform vec3 uAt, uBt, uCt, uRt, uMossT, uForest, uSunDir; uniform vec4 uSat; uniform vec2 uWind;
varying vec3 vW; varying vec3 vWN; varying vec4 vM;
vec3 sN; float sR, sAO, sSun, sDrift = 1.; vec3 sGlow; uniform vec3 uSunColS;
vec3 sat(vec3 c, float s){ return mix(vec3(dot(c, vec3(.3, .6, .1))), c, s); }
void tap(float id, vec2 uv, vec2 dx, vec2 dy, out vec4 c, out vec4 n){ c = textureGrad(uCol, vec3(uv, id), dx, dy); n = textureGrad(uNrm, vec3(uv, id), dx, dy); }
// Two taps at unrelated scales hide the tiling.
void layer(vec4 L, vec2 p, vec2 dx, vec2 dy, float m, out vec4 c, out vec4 n){
  vec2 a = p / L.y; tap(L.x, a, dx / L.y, dy / L.y, c, n);
  mat2 r = mat2(.8, .6, -.6, .8) / (L.y * 3.1); vec4 c2, n2; tap(L.x, r * p + .37, r * dx, r * dy, c2, n2);
  float k = smoothstep(.35, .65, m); c = mix(c, c2, k * .75); n = mix(n, n2, k * .75);
}
void surface(inout vec3 albedo){
  vec3 N = normalize(vWN), P = vW; vec2 g = P.xz, dx = dFdx(g), dy = dFdy(g); vec3 Px = dFdx(P), Py = dFdy(P); float dist = length(vViewPosition);
  vec4 n1 = texture2D(uNoise, g / 61.), n2 = texture2D(uNoise, g / 9.7 + .2), n3 = texture2D(uNoise, vec2(g.x + g.y, P.y * 1.7) / 23.);
  vec4 cA, nA, cB, nB, cC, nC; float rough; vec3 T = vec3(0.), col; float ao = 1.;
  #ifdef ROCK_MESH
    float up = smoothstep(.62, .86, N.y + (n2.r - .5) * .5);
    float rockW = 1. - up * clamp(uMoss + uStrata, 0., 1.);
  #else
    float rockW = smoothstep(.80, .62, N.y + (n2.r - .5) * .22);
  #endif
  vec3 gc = vec3(0.); vec3 gn = vec3(0., 0., .9);
  if (rockW < .995) {
    layer(uA, g, dx, dy, n1.a, cA, nA); layer(uB, g + 13., dx, dy, n1.r, cB, nB); tap(uC.x, g / uC.y, dx / uC.y, dy / uC.y, cC, nC);
    #ifdef ROCK_MESH
      float wb = .5 + .5 * vM.x, wc = 0.;
    #else
      float wb = vM.x, wc = vM.y;
    #endif
    float hA = dot(cA.rgb, vec3(.33)) + cA.a * .4, hB = dot(cB.rgb, vec3(.33)) + cB.a * .4, hC = dot(cC.rgb, vec3(.33)) + cC.a * .4;
    wb = smoothstep(.38, .62, wb + (hB - hA) * .55 + (n2.b - .5) * .3); wc = smoothstep(.36, .64, wc + (hC - mix(hA, hB, wb)) * .5 + (n2.b - .5) * .35);
    vec3 a = sat(pow(cA.rgb, vec3(2.2)), uSat.x) * uAt, b = sat(pow(cB.rgb, vec3(2.2)), uSat.y) * uBt, c = sat(pow(cC.rgb, vec3(2.2)), uSat.z) * uCt;
    gc = mix(mix(a, b, wb), c, wc); vec4 nn = mix(mix(nA, nB, wb), nC, wc); gn = vec3(nn.xy * 2. - 1., nn.b); ao = mix(mix(cA.a, cB.a, wb), cC.a, wc);
    gc *= .72 + .56 * n1.r; gc *= .85 + .3 * n1.b;
  }
  col = gc; T = vec3(gn.x, 0., gn.y) * 1.1; rough = gn.z;
  float crown = uForestOn * vM.z;
  #ifndef ROCK_MESH
  if (crown > .01) { // distant canopy
    vec4 cr = texture2D(uCrown, g / 74.), c2 = texture2D(uCrown, g / 41. + .5); cr = mix(cr, c2, smoothstep(.45, .6, n1.a));
    float w = smoothstep(.35, .7, crown + (cr.b - .5) * .4) * smoothstep(.45, .62, N.y);
    vec3 f = uForest * (.35 + 1.25 * cr.b * cr.b) * mix(vec3(.75, .9, .8), vec3(1.35, 1.12, .8), cr.a) * (.7 + .6 * n1.r);
    col = mix(col, f, w); T = mix(T, vec3(cr.x - .5, 0., cr.y - .5) * 2.6, w); rough = mix(rough, .75, w); ao = mix(ao, .25 + .75 * cr.b, w); rockW *= 1. - w * .8;
  }
  #endif
  if (rockW > .005) {
    vec3 w = pow(abs(N), vec3(5.)); w /= w.x + w.y + w.z; float s = uR.y; vec4 c = vec4(0.), n; vec4 ct; vec3 rt = vec3(0.); float rr = 0.;
    if (w.x > .02) { tap(uR.x, P.zy / s, Px.zy / s, Py.zy / s, ct, n); c += ct * w.x; vec2 q = n.xy * 2. - 1.; rt += vec3(0., q.y, q.x) * w.x; rr += n.b * w.x; }
    if (w.y > .02) { tap(uR.x, P.xz / s, Px.xz / s, Py.xz / s, ct, n); c += ct * w.y; vec2 q = n.xy * 2. - 1.; rt += vec3(q.x, 0., q.y) * w.y; rr += n.b * w.y; }
    if (w.z > .02) { tap(uR.x, P.xy / s + .31, Px.xy / s, Py.xy / s, ct, n); c += ct * w.z; vec2 q = n.xy * 2. - 1.; rt += vec3(q.x, q.y, 0.) * w.z; rr += n.b * w.z; }
    vec2 mu = w.x > w.z ? P.zy : P.xy; float farT = step(45., dist), s2 = s * mix(.21, 5.3, farT); vec4 mc = textureGrad(uCol, vec3(mu / s2, uR.x), (w.x > w.z ? Px.zy : Px.xy) / s2, (w.x > w.z ? Py.zy : Py.xy) / s2), mn = textureGrad(uNrm, vec3(mu / s2, uR.x), (w.x > w.z ? Px.zy : Px.xy) / s2, (w.x > w.z ? Py.zy : Py.xy) / s2);
    float near = smoothstep(45., 8., dist), fw = clamp(smoothstep(45., 260., dist) * (1. + (n3.r - .5) * 3.) + smoothstep(200., 500., dist) * .5, 0., 1.); // patches of a much larger scale break the repeat
    c.rgb = mix(c.rgb, mc.rgb, fw * .85); vec3 r = sat(pow(c.rgb, vec3(2.2)), uSat.w) * uRt; r *= mix(1., .45 + 1.1 * dot(mc.rgb, vec3(.33)) * 1.6, near * .7);
    vec2 dq = (mn.xy * 2. - 1.) * near * .8; rt += w.x > w.z ? vec3(0., dq.y, dq.x) : vec3(dq.x, dq.y, 0.);
    // Vertical weathering streaks and stains, horizontal beds.
    float st = texture2D(uNoise, vec2((mu.x) / 17., P.y / 190.)).r, st2 = texture2D(uNoise, vec2(mu.x / 5.3, P.y / 120. + .4)).b;
    float dark = smoothstep(.5, .68, st) * .7 + smoothstep(.52, .7, st2) * .45; r *= 1. - uStreak * dark * .62 * (1. - w.y);
    r = mix(r, r * vec3(1.25, .95, .68), uStreak * smoothstep(.56, .72, n3.a) * .7);
    float bed = P.y + 2.2 * (n1.r - .5) * 2.; float b1 = texture2D(uNoise, vec2(.5, bed / 71.)).r, b2 = texture2D(uNoise, vec2(.2, bed / 13.)).b;
    vec3 band = mix(vec3(.72, .5, .46), vec3(1.5, 1.32, 1.12), smoothstep(.36, .64, b1)) * (.72 + .56 * b2); r *= mix(vec3(1.), band, uStrata);
    r *= .75 + .5 * n3.r;
    #ifdef ROCK_MESH
      float ms = uMoss * smoothstep(.3, .62, vM.x * .8 + N.y * .35 + (n2.r - .5) * .9 + (n3.b - .5) * .5) * (1. - uStrata * .7);
    #else
      float ms = uMoss * smoothstep(.1, .5, N.y * .8 + (n2.r - .5) * 1. - .2);
    #endif
    vec2 lu = w.y > .5 ? P.xz : mu; vec4 lf = mix(texture2D(uCrown, lu / 31.), texture2D(uCrown, lu.yx / 8.3 + .4), .5); vec3 mo = uMossT * (.05 + .75 * lf.b * lf.b) * mix(vec3(.8, .95, .7), vec3(1.25, 1.08, .8), lf.a) * (.6 + .8 * n2.b); r = mix(r, mo, ms); rr = mix(rr, .95, ms); ao *= mix(1., .3 + .7 * lf.b, ms); rt = mix(rt, w.x > w.z ? vec3(0., lf.y - .5, lf.x - .5) * 1.7 : vec3(lf.x - .5, lf.y - .5, 0.) * 1.7, ms);
    col = mix(col, r, rockW); T = mix(T, rt * 1.5, rockW); rough = mix(rough, rr, rockW); ao = mix(ao, c.a, rockW * (1. - ms));
  }
  sGlow = vec3(0.);
  if (uReef > 0. && rockW > .05) { // life on the reef rock: crusts of pink algae, orange and cream sponge, olive turf in patches of many sizes
    vec2 m = abs(N.y) > .7 ? P.xz : abs(N.x) > abs(N.z) ? P.zy : P.xy; vec4 e1 = texture2D(uNoise, m / 47.), e2 = texture2D(uNoise, m / 17. + .3), e3 = texture2D(uNoise, m / 3.1);
    float g1 = e1.r * .55 + e2.r * .3 + e3.r * .15, g2 = e1.b * .5 + e2.b * .35 + e3.b * .15, l = clamp(dot(col, vec3(.4, .5, .1)) * 3.2, .25, 1.5);
    vec3 k = mix(vec3(.30, .17, .155), vec3(.185, .175, .085), smoothstep(.44, .56, g2)); k = mix(k, vec3(.44, .235, .085), smoothstep(.555, .60, g1) * .8); k = mix(k, vec3(.40, .35, .26), smoothstep(.43, .39, g1) * .8);
    float q = smoothstep(.36, .60, g2 * .6 + g1 * .4 + (e3.a - .5) * .4 + .06 * N.y) * rockW; col = mix(col, k * l * (.75 + .5 * e3.g), q * .8); rough = mix(rough, .9, q); }
  #ifdef ROCK_MESH
    float ice = smoothstep(uIceZ + 14., uIceZ - 6., P.z + (n2.r - .5) * 16.); // glacier ice: white and scoured outside, deep blue where light has gone far through it
    if (ice > 0.) { vec2 m = abs(N.x) > abs(N.z) ? P.zy : P.xy; vec4 v1 = texture2D(uNoise, m / vec2(9., 74.) + n3.r * .12), v2 = texture2D(uNoise, m / vec2(2.3, 17.)), v3 = texture2D(uNoise, vec2(m.x / 90., (P.y + 3. * n1.r) / 6.5)), v4 = texture2D(uWaves, m / 21. + v1.r * .1);
      float deep = clamp(.92 - vM.w * 1.1 + smoothstep(.48, .74, v1.r) * .5 + smoothstep(.5, .75, v3.b) * .25, 0., 1.), crack = smoothstep(.55, .85, v4.a) * smoothstep(140., 30., dist), rough_ = smoothstep(.35, .7, v2.b);
      vec3 c = mix(vec3(.60, .72, .80), vec3(.05, .27, .45), deep) * (.8 + .4 * v2.b); c = mix(c, vec3(.75, .84, .90), .55 * rough_ * (1. - deep)); c = mix(c, vec3(.02, .15, .30), crack * .2); c *= mix(vec3(1.), vec3(.55, .60, .66), smoothstep(.66, .8, v3.r) * .6); // dirt bands
      col = mix(col, c, ice); rough = mix(rough, mix(.16, .5, rough_), ice); T = mix(T, T * .25 + vec3(v2.r - .5, v1.b - .5, v2.a - .5) * 1.0, ice); sGlow += vec3(.012, .085, .15) * (.12 + .8 * deep) * ice * dot(uSunColS, vec3(.22)); ao = mix(ao, 1., ice * .7); }
  #endif
  #ifndef ROCK_MESH
  if (uIceOn > 0. && vM.z > .01) { // frozen water: dark clear ice, white cracks and bubbles, snow blown over it
    float w = smoothstep(.4, .6, vM.z + (n2.r - .5) * .3) * smoothstep(.80, .92, N.y); vec4 k1 = texture2D(uWaves, g / 19. + n1.ra * .1), k2 = texture2D(uWaves, g.yx / 6.1 + .3); float dr = smoothstep(.50, .64, n1.a * .6 + n2.a * .4);
    vec3 c = mix(vec3(.018, .075, .105), vec3(.07, .20, .25), n1.r) + vec3(.34, .44, .5) * (smoothstep(.6, .9, k1.a) + .6 * smoothstep(.65, .9, k2.a) * smoothstep(60., 10., dist)) * .8 + .05 * n2.b; c = mix(c, vec3(.66, .74, .84), dr * .9); float ri = mix(.07 + .1 * n2.b, .7, dr), slide = smoothstep(.55, .9, vM.y);
    if (slide > 0.) { // polished chute: clear blue, scratched along the fall line (noise smeared downhill), powder left in streaks
      float ac = vM.x * 24.; vec4 q1 = texture2D(uNoise, vec2(ac / 1.3, g.y / 23.)), q2 = texture2D(uNoise, vec2(ac / 3.1 + .4, g.y / 61.)), q3 = texture2D(uNoise, vec2(ac / 11. + .7, g.y / 37.)); // vM.x = place across the lane
      float fine = smoothstep(.56, .74, q1.b * .6 + q2.a * .4) * smoothstep(70., 10., dist), pow_ = smoothstep(.50, .66, q3.r * .5 + q2.r * .2 + n2.b * .16 + n1.a * .14 + .16 * smoothstep(4., 6., abs(ac - 12.))); vec3 b = mix(vec3(.012, .10, .18), vec3(.06, .29, .42), smoothstep(.3, .7, n1.r)) + vec3(.25, .36, .42) * smoothstep(.66, .95, k1.a) * .35;
      b = mix(b, vec3(.50, .66, .76), .4 * fine); b = mix(b, vec3(.72, .79, .87), .7 * pow_); c = mix(c, b, slide); ri = mix(ri, .05 + .22 * fine + .5 * pow_, slide); sGlow += vec3(.006, .055, .09) * slide * w * (1. - pow_) * dot(uSunColS, vec3(.16)); }
    col = mix(col, c, w); rough = mix(rough, ri, w); T *= 1. - .92 * w; ao = mix(ao, 1., w); sDrift = 1. - w; }
  if (uIceOn > 0. && P.z < uIceZ) { float e = smoothstep(.86, .62, N.y); col = mix(col, mix(vec3(.10, .36, .50), vec3(.50, .66, .76), n2.b), e); rough = mix(rough, .35, e); T *= 1. - .7 * e; } // broken edge of a floe
  if (uGlowOn > 0.) { // cooled crust: cracks with heat below, grey ash blown into the hollows
    vec2 cq = g + (n2.ra - .5) * 1.5; vec4 k1 = texture2D(uWaves, cq / 21.), k2 = texture2D(uWaves, cq.yx / 8.3 + .3); float gl = vM.z * vM.z, flat_ = smoothstep(.7, .92, N.y);
    float cr = smoothstep(.52, .8, k1.a + (n2.b - .5) * .1), fine = smoothstep(.55, .85, k2.a) * smoothstep(60., 15., dist), ash = smoothstep(.50, .66, n1.r * .75 + n1.a * .25 + (n2.r - .5) * .35) * flat_ * (1. - gl) * (1. - cr * .55);
    float heat = clamp(smoothstep(.55, .8, texture2D(uNoise, g / 83. + .13).a) * (1. - ash) * (1. - .4 * vM.y) + gl, 0., 1.), pulse = .75 + .25 * sin(uTime * .8 + g.x * .23 + g.y * .17);
    col *= 1. - .72 * cr - .4 * fine * (1. - ash); T += vec3(k1.x - .5, 0., k1.y - .5) * cr * .5; col = mix(col, vec3(.115, .108, .108) * (.7 + .5 * n2.b), ash * .85); T *= 1. - .6 * ash; ao *= 1. - .5 * cr;
    sGlow = vec3(1., .19, .022) * ((cr * cr * .8 + fine * cr * .5) * heat * heat * pulse * flat_ + gl * gl * .22 * ao * (.4 + 1.2 * n2.b)); col *= 1. - .4 * gl;
  }
  #endif
  float wetY = P.y - uWaterY + (n2.r - .5) * .9, wet = smoothstep(1.1, .1, wetY);
  col *= mix(1., .42, wet); rough = mix(rough, mix(.9, .46 + rough * .25, smoothstep(-.15, .15, wetY)), wet * step(-5000., uWaterY));
  vec2 fs = texture2D(uFarSh, (g - uFarBox.xy) / uFarBox.zw).rg;
  sSun = smoothstep(-4., 5., P.y - fs.x);
  float cl = texture2D(uNoise, g / 900. + uWind * uTime * .006).r; sSun *= 1. - uCloudSh * smoothstep(.5, .72, cl);
  sAO = vM.w * mix(1., ao, .85) * mix(1., fs.y, .7); if (vM.w < .3) sSun *= smoothstep(.02, .3, vM.w);
  sN = normalize(N + T - N * dot(T, N) * .5); sR = clamp(max(rough, uDry * (1. - wet) * sDrift), .06, 1.); albedo = col;
}`;

export function surfaceMaterial(look, layers, waterY, rockMesh) {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1 });
  const l4 = (l) => ({ value: new THREE.Vector4(l.id, l.scale, 0, 0) }), c3 = (c) => ({ value: new THREE.Vector3(...c) });
  const u = {
    ...pick('uTime', 'uNoise', 'uWaves', 'uCrown', 'uFarSh', 'uFarBox', 'uCloudSh', 'uSunDir', 'uWind'), uSunColS: U.uSunCol, uIceZ: { value: look.ice ?? -1e6 }, uIceOn: { value: +(look.far === 'ice') }, uReef: { value: +!!look.sea }, uCol: { value: layers.col }, uNrm: { value: layers.nrm },
    uA: l4(look.A), uB: l4(look.B), uC: l4(look.C), uR: l4(look.rock), uAt: c3(look.A.tint), uBt: c3(look.B.tint), uCt: c3(look.C.tint), uRt: c3(look.rock.tint),
    uSat: { value: new THREE.Vector4(look.A.sat, look.B.sat, look.C.sat, look.rock.sat) }, uMossT: c3(look.mossTint), uForest: c3(look.forest), uMoss: { value: look.moss }, uStreak: { value: look.streak }, uStrata: { value: look.strata },
    uForestOn: { value: +(look.far === 'forest') }, uDry: { value: look.dry ?? 0.5 }, uGlowOn: { value: +(look.far === 'glow') }, uWaterY: { value: waterY ?? -1e4 },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec3 vW; varying vec3 vWN; varying vec4 vM;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normal; vM = aMat;');
    const lights = THREE.ShaderChunk.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color *= sSun;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (rockMesh ? '#define ROCK_MESH\n' : '') + FRAG)
      .replace('#include <map_fragment>', 'surface(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(sN, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += sGlow;\n#include <emissivemap_fragment>')
      .replace('#include <lights_fragment_begin>', lights)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= sAO; reflectedLight.indirectSpecular *= sAO * sAO;');
    snowPatch(s, rockMesh ? '(uIceZ > -1e5 ? -.12 : 0.)' : '.18 - 2. * (1. - sDrift) - .62 * vM.y * smoothstep(.12, .0, vM.z)');
  };
  m.customProgramCacheKey = () => (rockMesh ? 'rock' : 'ground');
  return m;
}

// Glacier ice for things on their own (pillars, walls, blocks and the pieces they break into): plain or instanced meshes with only position and normal. The pattern sits in object space at metre scale, so it stays on a flying piece.
export function iceMaterial() {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.2, envMapIntensity: 1.25 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, pick('uNoise', 'uSunDir'), { uSunColS: U.uSunCol });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIP, vIN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 k = modelMatrix; vIN = normal; vec3 off = vec3(0.);
      #ifdef USE_INSTANCING
        k = k * instanceMatrix; off = vec3(float(gl_InstanceID % 17) * 3.7, 0., float(gl_InstanceID % 11) * 5.3);
      #endif
      vIP = position * vec3(length(k[0].xyz), length(k[1].xyz), length(k[2].xyz)) + off; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vIP, vIN; uniform sampler2D uNoise; uniform vec3 uSunDir, uSunColS; vec3 iceGlow, iceT; float iceR;
      vec4 tri(sampler2D t, vec3 p, vec3 w, vec2 k){ return texture2D(t, p.zy / k) * w.x + texture2D(t, p.xz / k.xx) * w.y + texture2D(t, p.xy / k) * w.z; }
      float cut(float x, float t){ x = abs(fract(x) - .5); return smoothstep(t * 1.8, t * .5, x); }
      float cracks(vec3 p, vec4 a, vec4 b, float t){ // long planes at odd angles, bent and broken off by noise
        vec3 q = p + (a.rgb - .5) * .22 + (b.rgb - .5) * .035; return max(max(cut(dot(q, vec3(.52, .33, .21)), t) * smoothstep(.45, .55, a.g), cut(dot(q, vec3(-.37, .55, .29)) + .3, t * .8) * smoothstep(.46, .54, a.b)), cut(dot(q, vec3(.16, -.42, .63)) + .7, t * .6) * smoothstep(.55, .47, a.r)); }`)
      .replace('#include <map_fragment>', `{
        vec3 N = normalize(vIN), w = pow(abs(N), vec3(4.)); w /= w.x + w.y + w.z; vec3 V = normalize(vViewPosition), Nv = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.); float dist = length(vViewPosition);
        vec4 a = tri(uNoise, vIP, w, vec2(3.1, 6.4)), b = tri(uNoise, vIP + 1.7, w, vec2(.72, 1.5)), e = tri(uNoise, vIP.zxy, w, vec2(.27, .5));
        // The fractures are looked up twice: on the face, and .5 m behind it, so the inner ones move against the outer ones as the camera passes.
        vec3 in_ = (vec4(-V + Nv * dot(V, Nv) * .6, 0.) * viewMatrix).xyz; float f1 = cracks(vIP, a, b, .012 + dist * .0007), f2 = cracks(vIP * .8 + in_ * .4 + 3.1, a.brga, b, .05);
        float face = clamp(dot(Nv, V), 0., 1.), deep = clamp(.25 + .95 * smoothstep(.28, .68, a.r * .8 + b.g * .2) * (.3 + .7 * face), 0., 1.), frost = smoothstep(.44, .80, a.b * .5 + b.r * .22 + e.g * .2 + .26 * max((vec4(Nv, 0.) * viewMatrix).y, 0.) + .1 * (1. - face));
        vec3 col = mix(vec3(.26, .46, .58), vec3(.018, .13, .24), deep) * (.8 + .4 * b.b); col = mix(col, vec3(.22, .46, .60), f2 * .55); col += vec3(.10, .14, .16) * smoothstep(.62, .8, e.a) * (1. - deep) * smoothstep(20., 5., dist); // bubbles
        col = mix(col, vec3(.68, .80, .87), clamp(f1, 0., 1.) * .8); col = mix(col, vec3(.66, .75, .83) * (.8 + .4 * e.b), frost * .85);
        diffuseColor.rgb = col; iceR = clamp(mix(.07 + .12 * b.b, .65, frost) + .3 * f1, .05, 1.); iceT = vec3(b.r - .5, a.g - .5, b.a - .5) * (.45 + .3 * frost) + vec3(e.r - .5, e.b - .5, e.a - .5) * (.12 + .5 * frost);
        vec3 L = (viewMatrix * vec4(uSunDir, 0.)).xyz; float thru = pow(clamp(dot(-L, V) * .5 + .5, 0., 1.), 2.); // light that comes through the block
        iceGlow = (vec3(.008, .07, .12) * (.25 + .75 * deep) * (.3 + 1.1 * thru) + vec3(.05, .09, .11) * (f1 + .5 * f2) * .4) * (1. - .7 * frost) * dot(uSunColS, vec3(.2)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = iceR;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(iceT - vIN * dot(iceT, vIN), 0.)).xyz * .8);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += iceGlow;');
  };
  m.customProgramCacheKey = () => 'ice-prop'; return m;
}
