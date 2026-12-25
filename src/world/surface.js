// Ground and rock material: MeshStandardMaterial with height-blended scanned layers, triplanar rock, moss, strata, wetness, lava glow.
import * as THREE from 'three';
import { U, pick } from './gfx.js';

const FRAG = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uCol, uNrm; uniform sampler2D uNoise, uCrown, uFarSh, uWaves; uniform vec4 uFarBox; uniform float uTime, uCloudSh, uWaterY, uMoss, uStreak, uStrata, uForestOn, uGlowOn, uDry;
uniform vec4 uA, uB, uC, uR; uniform vec3 uAt, uBt, uCt, uRt, uMossT, uForest, uSunDir; uniform vec4 uSat; uniform vec2 uWind;
varying vec3 vW; varying vec3 vWN; varying vec4 vM;
vec3 sN; float sR, sAO, sSun; vec3 sGlow;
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
  #ifndef ROCK_MESH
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
  sN = normalize(N + T - N * dot(T, N) * .5); sR = clamp(max(rough, uDry * (1. - wet)), .06, 1.); albedo = col;
}`;

export function surfaceMaterial(look, layers, waterY, rockMesh) {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1 });
  const l4 = (l) => ({ value: new THREE.Vector4(l.id, l.scale, 0, 0) }), c3 = (c) => ({ value: new THREE.Vector3(...c) });
  const u = {
    ...pick('uTime', 'uNoise', 'uWaves', 'uCrown', 'uFarSh', 'uFarBox', 'uCloudSh', 'uSunDir', 'uWind'), uCol: { value: layers.col }, uNrm: { value: layers.nrm },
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
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += sGlow;')
      .replace('#include <lights_fragment_begin>', lights)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= sAO; reflectedLight.indirectSpecular *= sAO * sAO;');
  };
  m.customProgramCacheKey = () => (rockMesh ? 'rock' : 'ground');
  return m;
}
