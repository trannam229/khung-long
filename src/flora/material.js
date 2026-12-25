// Shaders for flora: one lit material over texture arrays (bark, rock and leaves), its depth twin, and the impostor bake + material.
import * as THREE from 'three';
import { snowPatch } from '../world/gfx.js';

export const shared = {
  uTexA: { value: null }, uTexB: { value: null }, uImpA: { value: null }, uImpB: { value: null },
  uTime: { value: 0 }, uWind: { value: new THREE.Vector2(.3, .2) }, uEye: { value: new THREE.Vector3() }, uLod: { value: 1 }, uLeaf0: { value: 0 },
  uImpBox: { value: [] }, uImpUv: { value: [] }, uImpBand: { value: [] }, uChar: { value: 0 }, uStone: { value: new THREE.Vector4() }, uWood: { value: new THREE.Vector4() },
};
const KMAX = 20, AZ = 8, EL = [0, 32, 66];

const VERT_PARS = /* glsl */`
attribute vec4 aCol; attribute vec4 aBand; attribute vec4 aKind;
uniform float uTime, uLod; uniform vec2 uWind; uniform vec3 uEye;
varying vec2 vUvF; varying vec4 vCol; varying vec2 vFade; varying vec3 vObj; varying float vMoss, vFar;
#ifdef USE_INSTANCING
  #define FMAT instanceMatrix
#else
  #define FMAT modelMatrix
#endif
float floraHash(vec2 p) { return fract(sin(dot(floor(p * 7.), vec2(12.9898, 78.233))) * 43758.5453); }
`;
const VERT = /* glsl */`
vec3 transformed = position;
{
  vec3 org = FMAT[3].xyz; mat3 fm = mat3(FMAT); float s2 = dot(fm[0], fm[0]);
  float d = distance(uEye, org) / (uLod * clamp(sqrt(s2), .4, 1.25)); vFade = vec2(smoothstep(aBand.x, aBand.y, d), smoothstep(aBand.z, aBand.w, d));
  vUvF = uv; vCol = aCol; vObj = vec3(floraHash(org.xz), floraHash(org.zx + 3.1), position.y * aKind.x); vMoss = aKind.w; vFar = smoothstep(44., 64., d);
  float ph = dot(org.xz, vec2(.09, .06)), str = length(uWind) + .001, h = max(vObj.z, 0.);
  float gust = .55 + .45 * sin(uTime * .37 + ph * .8) * sin(uTime * .23 - ph * .5 + 1.);
  vec3 w = transpose(fm) * vec3(uWind.x, 0., uWind.y) / s2;
  transformed += w * h * h * aKind.y * gust * (.7 + .5 * sin(uTime * 1.15 + ph * 3.) + .15 * sin(uTime * 2.7 + ph * 5.));
  float lf = aCol.z * max(aKind.z, 0.) * str * (1. + gust);
  transformed += lf * vec3(sin(uTime * 1.9 + position.y * .9 + ph), sin(uTime * 2.6 + position.x * 1.3 + position.z + ph) * .8, cos(uTime * 1.7 + position.x * .8 + ph));
  if (aKind.z < 0.) { float q = -aKind.z * h * (.6 + .4 * h); transformed += vec3(sin(uTime * .55 + ph * 5. - h * 3.4), 0., cos(uTime * .43 + ph * 4. - h * 2.9)) * q + aCol.z * .06 * vec3(sin(uTime * 1.3 + position.y * 2.1 + ph), cos(uTime * 1.1 + position.x * 3.), sin(uTime * 1.2 + position.y * 1.7)); } // sea life rocks in the swell
  transformed += normal * lf * .45 * sin(uTime * 7.3 + dot(position, vec3(5.1, 3.3, 4.7)));
}
`;
const FRAG_PARS = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uTexA, uTexB; uniform float uLeaf0; uniform vec4 uStone, uWood; // mean colour of the local rock and of dead wood, w = on
varying vec2 vUvF; varying vec4 vCol; varying vec2 vFade; varying vec3 vObj; varying float vMoss, vFar;
float gLay, gLeaf, gThin;
void floraFade(float id) { // LOD change: whole leaves appear and vanish one by one (id 0..1), bark dithers per pixel
  if (vFade.x < 1. || vFade.y > 0.) { float n = (id >= 0. ? id : fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) * .998 + .001; if (n >= vFade.x || n < vFade.y) discard; }
}
float leafAlpha(float a, vec2 uv) { // keep coverage in the lower mips
  vec2 dx = dFdx(uv) * 1024., dy = dFdy(uv) * 1024.; return a * (1. + .15 * clamp(.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0., 3.5));
}
vec3 seaTint(vec3 c, float t, vec2 rnd) { // grey texture of corals, sponges, sea fans: cream, ochre, orange, pink, crimson, violet; rnd shifts it per instance
  if (t < .03) return c * 1.35 * (.75 + .5 * rnd.y); t = clamp(t + (rnd.x - .5) * .26, .02, 1.) * 6.;
  vec3 p = mix(vec3(.62, .55, .38), vec3(.60, .40, .10), smoothstep(0., 1.4, t)); p = mix(p, vec3(.78, .26, .06), smoothstep(1.4, 2.4, t)); p = mix(p, vec3(.80, .20, .26), smoothstep(2.4, 3.4, t)); p = mix(p, vec3(.70, .12, .11), smoothstep(3.4, 4.1, t)); p = mix(p, vec3(.60, .33, .46), smoothstep(4.1, 5.4, t));
  return p * pow(c, vec3(1.35)) * 1.9 * (.75 + .45 * rnd.y);
}
vec3 leafTint(vec3 c, float t, vec2 rnd) { // t < .5 dries the leaf out, > .5 freshens it; rnd varies the instance
  float l = dot(c, vec3(.3, .6, .1)); t += (rnd.x - .5) * .14;
  c = mix(c, l * vec3(2.15, 1.55, .72), clamp((.5 - t) * 2., 0., .92)); c *= mix(vec3(1.), vec3(1.12, 1.22, .8), clamp((t - .5) * 3., 0., 1.));
  c = max(mix(vec3(dot(c, vec3(.3, .6, .1))), c, 1.08), 0.); return c * (.74 + .3 * rnd.y);
}
`;
// Back-lit leaves: light that enters the far side and leaves toward the eye, yellow-green shifted.
const TRANSLUCENT = /* glsl */`
#include <lights_physical_pars_fragment>
void RE_Direct_Flora(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  if (gLeaf > 0.) {
    float nl = dot(geometryNormal, directLight.direction), v = saturate(dot(geometryViewDir, -normalize(directLight.direction + geometryNormal * .3)));
    vec3 through = material.diffuseContribution * vec3(1.3, 1.36, .62);
    reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * through * gLeaf * gThin * (.62 * saturate(.45 - nl) + 1.3 * v * v * v);
  }
}
#undef RE_Direct
#define RE_Direct RE_Direct_Flora
`;
const AO = /* glsl */`
{ float ao = vCol.x; reflectedLight.indirectDiffuse *= gLeaf > 0. ? (.2 + .8 * ao) * vec3(1.36, 1.42, 1.16) : vec3(ao); // leaves also pass skylight from behind
  reflectedLight.indirectSpecular *= ao * ao * (1. - .45 * gLeaf); reflectedLight.directSpecular *= ao * (1. - .6 * gLeaf); reflectedLight.directDiffuse *= (.4 + .6 * ao) * (1. - .5 * gLeaf * vFar); } // past the shadow distance crowns no longer shade themselves
`;

function patch(material, extra, vert, frag, more) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, extra);
    for (const [k, v] of vert) s.vertexShader = s.vertexShader.replace(k, v);
    for (const [k, v] of frag) s.fragmentShader = s.fragmentShader.replace(k, v);
    more?.(s);
  };
}

export function floraMaterial(leaf0) {
  shared.uLeaf0.value = leaf0 - .5;
  const vert = [['#include <common>', '#include <common>\n' + VERT_PARS], ['#include <begin_vertex>', VERT]];
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, alphaTest: .45, alphaToCoverage: true, roughness: 1, metalness: 0 });
  m.name = 'flora';
  patch(m, shared, vert, [
    ['#include <common>', '#include <common>\n' + FRAG_PARS],
    ['#include <map_fragment>', /* glsl */`
      gLay = floor(vCol.w * 255. + .5); bool sea = gLay > uLeaf0 + 5.9; gLeaf = sea && gLay < uLeaf0 + 7. ? 0. : step(uLeaf0, gLay); gThin = 1. - .65 * vFar; floraFade(gLeaf > 0. ? fract(vCol.y * 157.7 + vObj.x) : -1.);
      vec4 fA = texture(uTexA, vec3(vUvF, gLay)); vec2 fN = texture(uTexB, vec3(vUvF, gLay)).xy * 2. - 1.; float stone = uStone.w * (step(2.5, gLay) * step(gLay, 5.5) + step(9.5, gLay) * step(gLay, 10.5)); // scanned rocks: layers boulder, moss1, moss2, dry
      vec3 tone = uStone.rgb; if (gLay > 5.5 && gLay < 8.5) { stone = uWood.w; tone = uWood.rgb; } // logs and stumps
      if (stone > 0.) { float g = dot(fA.rgb, vec3(.33)) / max(dot(textureLod(uTexA, vec3(.5, .5, gLay), 10.).rgb, vec3(.33)), .01); fA.rgb = tone * clamp(.35 + .65 * g, .3, 1.9); } // the scan gives the detail, the biome the colour
      diffuseColor = vec4(sea ? seaTint(fA.rgb, vCol.y, vObj.xy) : gLeaf > 0. ? leafTint(fA.rgb, vCol.y, vObj.xy) : fA.rgb * (.86 + .28 * vObj.y), 1.);
      if (gLeaf > 0.) { diffuseColor.a = leafAlpha(fA.a, vUvF); if (gLay < uLeaf0 + 2.) diffuseColor.a *= smoothstep(.02, .26, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition)))); } // cluster cards vanish when seen edge-on`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = gLeaf > 0. ? .66 : max(fA.a, .35);'],
    ['#include <normal_fragment_begin>', /* glsl */`#include <normal_fragment_begin>
      if (gLeaf > 0.) { normal = normalize(vNormal); vec3 V = normalize(vViewPosition); normal = normalize(normal + V * max(0., .25 - dot(normal, V))); } // crown-shaped normals: same on both faces, never turned away from the eye (white Fresnel rims)
      {
        vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 t1 = dFdx(vUvF), t2 = dFdy(vUvF);
        vec3 q1 = cross(p2, normal), q0 = cross(normal, p1), tt = q1 * t1.x + q0 * t2.x, bb = -(q1 * t1.y + q0 * t2.y); float det = max(dot(tt, tt), dot(bb, bb));
        float k = (det == 0. ? 0. : inversesqrt(det)) * (gLeaf > 0. ? .55 : 1.1);
        normal = normalize((tt * fN.x + bb * fN.y) * k + normal * sqrt(max(.05, 1. - dot(fN, fN))));
        if (vMoss < 0.) { float g = dot(fA.rgb, vec3(.33)); diffuseColor.rgb = mix(vec3(.012, .011, .011), vec3(.1, .092, .088), smoothstep(.12, .5, g) * (.35 + .65 * vObj.y)); roughnessFactor = .92; } // charred
        if (vMoss > 0. && gLeaf == 0. && stone == 0.) { // moss grows on the upper side and near the ground
          float up = normalize((vec4(normal, 0.) * viewMatrix).xyz).y, g = dot(fA.rgb, vec3(.4));
          float mo = vMoss * smoothstep(.2, .75, up * .62 + .5 * exp(-vObj.z * 14.) + (g - .2) * 1.6 + .16 * sin(vUvF.x * 23. + 2. * sin(vUvF.y * 17.)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .13, .025) * (.55 + g * 2.2), mo); roughnessFactor = mix(roughnessFactor, .95, mo);
        }
      }`],
    ['#include <lights_physical_pars_fragment>', TRANSLUCENT],
    ['#include <aomap_fragment>', AO],
  ], (s) => snowPatch(s, 'gLeaf > 0. ? -.24 + .6 * (fract(vCol.y * 157.7 + vObj.x) - .5) : .1', 'gLeaf *= 1. - snK;'));
  const d = m.userData.depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, alphaTest: .45 });
  patch(d, shared, vert, [
    ['#include <common>', '#include <common>\n' + FRAG_PARS],
    ['#include <map_fragment>', 'gLay = floor(vCol.w * 255. + .5); if (gLay > uLeaf0) { diffuseColor.a = leafAlpha(texture(uTexA, vec3(vUvF, gLay)).a, vUvF); vec2 h = floor(vUvF * 34.); if (gLay < uLeaf0 + 3. && fract(sin(dot(h, vec2(12.9898, 78.233)) + vCol.y * 91.) * 43758.5453) < .4) discard; }' /* light gaps: shadow LOD cards are coarser than the crown they stand for */],
  ]);
  return m;
}

// ------------------------------------------------------------ impostors: AZ x EL views per kind, baked from LOD0 at load time
export async function bakeImpostors(renderer, kinds, leaf0) {
  const W = 3072; let x = 0, y = 0, rowH = 0; const cells = [];
  for (const k of [...kinds].sort((a, b) => b.cfg.imp - a.cfg.imp)) {
    const c = k.cfg.imp, w = c * AZ, h = c * EL.length; if (x + w > W) { x = 0; y += rowH; rowH = 0; } cells.push({ k, c, x, y }); rowH = Math.max(rowH, h); x += w;
  }
  const H = y + rowH, opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace, count: 2 };
  const raw = new THREE.WebGLRenderTarget(W, H, { ...opt, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const out = new THREE.WebGLRenderTarget(W, H, { ...opt, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  for (const t of out.textures) t.anisotropy = 2;
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: shared,
    vertexShader: `precision highp float; in vec3 position, normal; in vec2 uv; in vec4 aCol; uniform mat4 modelViewMatrix, projectionMatrix; out vec2 vUvF; out vec4 vCol; out vec3 vN, vP;
      void main() { vP = position; vUvF = uv; vCol = aCol; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uTexA, uTexB; uniform float uLeaf0, uChar; in vec2 vUvF; in vec4 vCol; in vec3 vN, vP; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      ${FRAG_PARS.slice(FRAG_PARS.indexOf('float leafAlpha'))}
      void main() { float l = floor(vCol.w * 255. + .5); vec4 t = texture(uTexA, vec3(vUvF, l)); bool leaf = l > uLeaf0; if (leaf && leafAlpha(t.a, vUvF) < .3 + .35 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) discard; // stochastic: a hard test would turn small cards into solid quads
       
        vec3 c = (leaf ? leafTint(t.rgb, vCol.y, vec2(.5)) : mix(t.rgb, vec3(.012) + .07 * smoothstep(.12, .5, t.g), uChar)) * (leaf ? .16 + .9 * vCol.x : .3 + .7 * vCol.x); o0 = vec4(sqrt(c), 1.); vec3 n = normalize(vN), p1 = dFdx(vP), p2 = dFdy(vP); vec2 t1 = dFdx(vUvF), t2 = dFdy(vUvF), m = texture(uTexB, vec3(vUvF, l)).xy * 2. - 1.; vec3 q1 = cross(p2, n), q0 = cross(n, p1), tt = q1 * t1.x + q0 * t2.x, bb = -(q1 * t1.y + q0 * t2.y);
        n = normalize(n + (tt * m.x + bb * m.y) * .7 * inversesqrt(max(max(dot(tt, tt), dot(bb, bb)), 1e-12))); o1 = vec4(n * .5 + .5, leaf ? 1. : .5); }`,
  });
  const fill = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { a: { value: raw.textures[0] }, b: { value: raw.textures[1] } },
    vertexShader: 'in vec3 position; out vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; uniform sampler2D a, b; in vec2 v; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      void main() { float al = textureLod(a, v, 0.).a; for (float l = 0.; l < 7.; l++) { vec4 c = textureLod(a, v, l); if (c.a > .02 || l == 6.) { vec4 n = textureLod(b, v, l); float q = max(c.a, .001); o0 = vec4(c.rgb / q, al); o1 = n / q; return; } } }`,
  });
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(undefined, mat), cam = new THREE.OrthographicCamera(); mesh.frustumCulled = false; scene.add(mesh);
  mesh.geometry = kinds[0].geo[0]; { const was = renderer.getRenderTarget(); renderer.setRenderTarget(raw); const ready = renderer.compileAsync(scene, cam); renderer.setRenderTarget(was); await ready; }
  // The graphics card still has 120 MB of leaves to swallow; the first draw of a new shader would stop the page until that is done.
  { const gl = renderer.getContext(), done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (gl.getSyncParameter(done, gl.SYNC_STATUS) === gl.UNSIGNALED) await new Promise((r) => setTimeout(r, 8)); gl.deleteSync(done); }
  const old = { rt: renderer.getRenderTarget(), auto: renderer.autoClear, col: renderer.getClearColor(new THREE.Color()), al: renderer.getClearAlpha(), sh: renderer.shadowMap.autoUpdate };
  renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0); raw.scissorTest = true; raw.viewport.set(0, 0, W, H); raw.scissor.set(0, 0, W, H); renderer.setRenderTarget(raw); renderer.clear(); renderer.autoClear = false;
  cells.forEach(({ k, c, x: cx, y: cy }, row) => {
    const hh = (k.max[1] - k.min[1]) / 2, mid = (k.max[1] + k.min[1]) / 2; let hv = 0;
    for (const e of EL) { const a = THREE.MathUtils.degToRad(e); hv = Math.max(hv, hh * Math.cos(a) + k.radius * Math.sin(a) * .9); }
    k.row = row; const hw = k.radius * 1.03; hv *= 1.03;
    shared.uImpBox.value[row] = new THREE.Vector4(hw, hv, mid, 0); shared.uImpUv.value[row] = new THREE.Vector4(cx / W, cy / H, c / W, c / H);
    const s = k.cfg.d[k.cfg.d.length - 1]; shared.uImpBand.value[row] = new THREE.Vector4(s * .92, s, k.cfg.end * .85, k.cfg.end);
    Object.assign(cam, { left: -hw, right: hw, top: hv, bottom: -hv, near: .1, far: 200 }); cam.updateProjectionMatrix(); mesh.geometry = k.geo[0]; shared.uChar.value = +(k.cfg.moss < 0);
    EL.forEach((e, j) => { for (let i = 0; i < AZ; i++) {
      const a = i / AZ * Math.PI * 2, b = THREE.MathUtils.degToRad(e); cam.position.set(Math.sin(a) * Math.cos(b) * 100, mid + Math.sin(b) * 100, Math.cos(a) * Math.cos(b) * 100); cam.lookAt(0, mid, 0);
      raw.viewport.set(cx + i * c, cy + j * c, c, c); raw.scissor.copy(raw.viewport); renderer.setRenderTarget(raw); renderer.render(scene, cam);
    } });
  });
  for (let i = cells.length; i < KMAX; i++) for (const u of [shared.uImpBox, shared.uImpUv, shared.uImpBand]) u.value[i] = new THREE.Vector4();
  // mips of the last render are complete now: spread leaf colour into the empty texels
  mesh.material = fill; mesh.geometry = new THREE.PlaneGeometry(2, 2); renderer.setRenderTarget(out); renderer.render(scene, cam);
  renderer.setRenderTarget(old.rt); renderer.setClearColor(old.col, old.al); renderer.autoClear = old.auto; renderer.shadowMap.autoUpdate = old.sh;
  mesh.geometry.dispose(); mat.dispose(); fill.dispose(); raw.dispose();
  shared.uImpA.value = out.textures[0]; shared.uImpB.value = out.textures[1];
}

// Impostors stand beyond the shadow distance: without this the unused shadow lookup costs up to a quarter of the frame on their many layers of overdraw.
const NOSHADOW = '#undef USE_SHADOWMAP\n';
export function impostorMaterial() {
  const m = new THREE.MeshStandardMaterial({ alphaTest: .4, alphaToCoverage: true, roughness: .8, metalness: 0 });
  m.name = 'flora-impostor'; m.customProgramCacheKey = () => 'flora-impostor';
  patch(m, shared, [
    ['#include <common>', `${NOSHADOW}#include <common>
      attribute float aRow; uniform vec4 uImpBox[${KMAX}], uImpUv[${KMAX}], uImpBand[${KMAX}]; uniform vec3 uEye; uniform float uLod;
      varying vec4 vUvAz, vUvB; varying vec2 vMix; varying vec2 vFade; varying vec4 vRot;
      float floraHash(vec2 p) { return fract(sin(dot(floor(p * 7.), vec2(12.9898, 78.233))) * 43758.5453); }`],
    ['#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);'],
    ['#include <project_vertex>', /* glsl */`
      vec4 mvPosition;
      {
        int r = int(aRow + .5); vec4 bx = uImpBox[r], uu = uImpUv[r], bd = uImpBand[r]; mat3 fm = mat3(instanceMatrix); float s = length(fm[0]); vec3 c = instanceMatrix[3].xyz + vec3(0., bx.z * s, 0.);
        vec3 v = uEye - c; float d = distance(uEye, instanceMatrix[3].xyz) / (uLod * clamp(s, .4, 1.25)); v = normalize(v); vFade = vec2(smoothstep(bd.x, bd.y, d), smoothstep(bd.z, bd.w, d));
        vec3 rt = normalize(cross(vec3(0., 1., 0.), v)), up = cross(v, rt); vec3 o = transpose(fm) * v;
        float az = fract(atan(o.x, o.z) / 6.2831853 + 1.) * ${AZ}., el = degrees(asin(clamp(v.y, 0., 1.))); float a0 = floor(az), a1 = mod(a0 + 1., ${AZ}.); a0 = mod(a0, ${AZ}.);
        float e = el < ${EL[1]}. ? el / ${EL[1]}. : 1. + min(1., (el - ${EL[1]}.) / ${EL[2] - EL[1]}.); float e0 = min(floor(e), 1.);
        vec2 q = position.xy * .5 + .5; vUvAz = vec4(uu.xy + (q + vec2(a0, e0)) * uu.zw, uu.xy + (q + vec2(a1, e0)) * uu.zw); vUvB = vUvAz + vec4(0., uu.w, 0., uu.w);
        vMix = vec2(smoothstep(.2, .8, fract(az)), smoothstep(.2, .8, e - e0)); vRot = vec4(fm[2].x, fm[2].z, floraHash(instanceMatrix[3].xz), floraHash(instanceMatrix[3].zx + 3.1)); vRot.xy /= s;
        transformed = c + (rt * position.x * bx.x + up * position.y * bx.y) * s; mvPosition = modelViewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;
      }`],
    ['#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * vec4(transformed, 1.);'],
  ], [
    ['#include <common>', `${NOSHADOW}#include <common>
      uniform sampler2D uImpA, uImpB; varying vec4 vUvAz, vUvB; varying vec2 vMix; varying vec2 vFade; varying vec4 vRot; float gLeaf, gThin; // gThin: share of light that gets through, a whole crown is denser than a leaf
      ${FRAG_PARS.slice(FRAG_PARS.indexOf('void floraFade'), FRAG_PARS.indexOf('float leafAlpha'))} ${FRAG_PARS.slice(FRAG_PARS.indexOf('vec3 leafTint'))}
      vec4 imp4(sampler2D t) { return mix(mix(texture2D(t, vUvAz.xy, -1.), texture2D(t, vUvAz.zw, -1.), vMix.x), mix(texture2D(t, vUvB.xy, -1.), texture2D(t, vUvB.zw, -1.), vMix.x), vMix.y); }`],
    ['#include <map_fragment>', /* glsl */`
      floraFade(fract(sin(dot(floor(vUvAz.xy * 1536.), vec2(12.9898, 78.233)) + vRot.z * 9.) * 4375.85)); vec4 iA = imp4(uImpA), iN = imp4(uImpB); gLeaf = (iN.a * 2. - 1.) * .55; gThin = .5; vec3 ic = iA.rgb * iA.rgb;
      diffuseColor = vec4(mix(ic * (.86 + .28 * vRot.w), leafTint(ic, .53, vRot.zw), iN.a * 2. - 1.), iA.a);`],
    ['#include <normal_fragment_begin>', /* glsl */`#include <normal_fragment_begin>
      { vec3 n = iN.xyz * 2. - 1.; n = vec3(n.x * vRot.y + n.z * vRot.x, n.y, -n.x * vRot.x + n.z * vRot.y); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); vec3 V = normalize(vViewPosition); normal = normalize(normal + V * max(0., .25 - dot(normal, V))); }`],
    ['#include <lights_physical_pars_fragment>', TRANSLUCENT],
    ['#include <aomap_fragment>', '{ reflectedLight.indirectDiffuse *= mix(vec3(.85), vec3(.8, .92, .62), max(gLeaf, 0.) * 1.8); reflectedLight.indirectSpecular *= .3; reflectedLight.directDiffuse *= mix(.8, .55, max(gLeaf, 0.) * 1.8); reflectedLight.directSpecular *= .4; }'],
  ], (s) => snowPatch(s, '-.2', 'gLeaf *= 1. - snK;'));
  return m;
}
