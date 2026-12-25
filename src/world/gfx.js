// Shared GPU helpers: uniforms used by every world shader, fullscreen passes, packed texture arrays, generated noise.
import * as THREE from 'three';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const color = (r = 1, g = 1, b = 1) => ({ value: v3(r, g, b) });
// One object per uniform, referenced by all materials, so activating a leg updates every shader at once.
export const U = {
  uTime: { value: 0 }, uCam: { value: v3() }, uSunDir: { value: v3(0, 1, 0) }, uSunCol: color(),
  uSkyLow: { value: null }, uNoise: { value: null }, uNoise3: { value: null }, uWaves: { value: null }, uCrown: { value: null },
  uFarSh: { value: null }, uFarBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  uFogH: { value: new THREE.Vector4(0.002, 30, 0, 0.0004) }, // density, scale height, base y, aerial density
  uFogTint: color(), uFogSun: { value: 0.5 }, uCloudSh: { value: 0.4 }, uWind: { value: new THREE.Vector2(1, 0.4) },
  uGate: { value: new THREE.Vector4(-1e5, 100, 0, 1) }, // z where the end bank starts, top y, bottom y, density
  uAbyss: { value: new THREE.Vector4() }, // under water: height of the surface, caustics, light shafts, on. uFogH then holds the absorption per metre (rgb)
  uSnow: { value: 0 }, // snow on upward faces 0..1, see snowPatch
};

export const COMMON = /* glsl */`
precision highp sampler2DArray; precision highp sampler3D;
uniform float uTime; uniform vec3 uCam, uSunDir, uSunCol; uniform sampler2D uSkyLow; uniform vec4 uFogH, uAbyss; uniform vec3 uFogTint; uniform float uFogSun;
vec2 dirUv(vec3 d){ return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1., 1.)) * 0.31830989 + 0.5); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// Under water: light scattered towards the eye, bright above, deep blue below, a glow around the sun.
vec3 seaColor(vec3 d){ float u = d.y, m = max(dot(d, uSunDir), 0.);
  vec3 c = uFogTint * mix(vec3(.10, .26, .42), vec3(1.), smoothstep(-.75, .12, u)) * (1. + 1.5 * pow(max(u, 0.), 1.4)); c.r += c.g * .3 * smoothstep(.1, .9, u);
  return c + uSunCol * uFogSun * (.05 * m * m * m + .11 * pow(m, 12.)); }
// Height fog + aerial perspective. d normalised, t distance.
vec3 fogColor(vec3 d){
  if (uAbyss.w > 0.) return seaColor(d);
  vec3 q = normalize(vec3(d.x, max(d.y, 0.) * .55 + 0.055, d.z));
  vec3 c = textureLod(uSkyLow, dirUv(q), 3.).rgb; c = c / (1. + max(c.b - .55, 0.) * .9) * uFogTint;
  float m = max(dot(d, uSunDir), 0.);
  return c + uSunCol * uFogSun * (0.035 * m * m + 0.11 * pow(m, 9.));
}
vec3 applyFog(vec3 c, vec3 ro, vec3 d, float t){
  if (uAbyss.w > 0.) { vec3 T = exp(-t * uFogH.xyz); return c * T + seaColor(d) * (1. - T); }
  float k = d.y / uFogH.y; k = abs(k) < 1e-5 ? 1e-5 : k;
  float od = uFogH.x * exp(-clamp((ro.y - uFogH.z) / uFogH.y, -.3, 40.)) * clamp((1. - exp(-clamp(k * t, -30., 30.))) / k, 0., 1e6);
  float ae = t * uFogH.w;
  vec3 T = exp(-od - ae * vec3(.72, 1., 1.42));
  return c * T + fogColor(d) * (1. - T);
}`;
export const pick = (...n) => Object.fromEntries(n.map((k) => [k, U[k]]));
export const COMMON_U = pick('uTime', 'uCam', 'uSunDir', 'uSunCol', 'uSkyLow', 'uFogH', 'uFogTint', 'uFogSun', 'uAbyss');

// Snow on everything that looks up. Call in onBeforeCompile of any MeshStandardMaterial, after its own edits (the token emissivemap_fragment must still be there). Does nothing where U.uSnow is 0.
// bias: GLSL float added to the upward facing (more or less snow), after: GLSL run with snK = cover 0..1.
export function snowPatch(s, bias = '0.', after = '') {
  s.uniforms.uSnow = U.uSnow; s.uniforms.uSnowN = U.uNoise;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow; uniform sampler2D uSnowN;').replace('#include <emissivemap_fragment>', `
if (uSnow > 0.) { vec3 snP = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz, snN = normalize((vec4(normal, 0.) * viewMatrix).xyz); vec4 sn1 = texture2D(uSnowN, (snP.xz + snP.y * .37) / 2.7), sn2 = texture2D(uSnowN, (snP.xz - snP.y * .23) / .61);
  float snK = uSnow * smoothstep(.34, .56, snN.y + (sn1.r - .5) * .8 + (sn2.b - .5) * .35 + (${bias}));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .88) * (.86 + .22 * sn2.b), snK); roughnessFactor = mix(roughnessFactor, .82, snK); normal = normalize(mix(normal, (viewMatrix * vec4(normalize(snN + vec3(0., .9, 0.)), 0.)).xyz, snK * .6)); ${after} }
#include <emissivemap_fragment>`);
}

// Fullscreen triangle.
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsMesh = new THREE.Mesh(tri), fsScene = new THREE.Scene();
fsMesh.frustumCulled = false; fsScene.add(fsMesh); fsScene.matrixWorldAutoUpdate = false;
export function fsMat(fragmentShader, uniforms, extra) {
  return new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
}
export function fsDraw(renderer, mat, target, layer = 0) { fsMesh.material = mat; renderer.setRenderTarget(target, layer); renderer.render(fsScene, fsCam); }
export const rt = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: THREE.HalfFloatType, ...o });

export const LAYERS = ['aerial_grass_rock', 'brown_mud_leaves_01', 'burned_ground_01', 'cliff_side', 'coast_sand_01', 'forest_ground_04', 'mossy_rock', 'river_small_rocks', 'rock_face'];
// Packs the scanned sets into two arrays: colour (sRGB encoded) + ao, normal.xy + roughness.
export async function loadLayers(renderer, onProgress) {
  const n = LAYERS.length, opt = { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 };
  const col = new THREE.WebGLArrayRenderTarget(1024, 1024, n, opt), nrm = new THREE.WebGLArrayRenderTarget(1024, 1024, n, opt);
  const u = { a: { value: null }, b: { value: null } };
  const m1 = fsMat('uniform sampler2D a, b; void main(){ gl_FragColor = vec4(texture(a, vUv).rgb, texture(b, vUv).r); }', u);
  const m2 = fsMat('uniform sampler2D a, b; void main(){ gl_FragColor = vec4(texture(a, vUv).rg, texture(b, vUv).g, 1.); }', u);
  const load = async (url) => createImageBitmap(await (await fetch(url, { priority: 'low' })).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); let done = 0; // decodes beside the main thread, after what the open menu needs
  await Promise.all(LAYERS.map(async (name, i) => {
    const [d, no, arm] = await Promise.all(['diff', 'nor', 'arm'].map((f) => load(`/tex/${name}/${f}.avif`).then((b) => Object.assign(new THREE.Texture(b), { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true }))));
    u.a.value = d; u.b.value = arm; fsDraw(renderer, m1, col, i); u.a.value = no; fsDraw(renderer, m2, nrm, i);
    for (const t of [d, no, arm]) { t.dispose(); t.image.close(); }
    onProgress?.(++done / n);
  }));
  renderer.setRenderTarget(null); m1.dispose(); m2.dispose();
  return { col: col.texture, nrm: nrm.texture };
}

const HASH = /* glsl */`
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`;
export function makeNoise(renderer) {
  const o = { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping };
  const one = (size, frag, extra) => { const t = new THREE.WebGLRenderTarget(size, size, { ...o, ...extra }); const m = fsMat(HASH + frag, {}); fsDraw(renderer, m, t); m.dispose(); return t.texture; };
  // R fbm, G inverted cells, B fine fbm, A second fbm. All tile.
  U.uNoise.value = one(512, /* glsl */`
    float g(vec2 p, float n){ vec2 i = floor(p), f = p - i, w = f*f*f*(f*(f*6.-15.)+10.); float r[4]; for (int k = 0; k < 4; k++){ vec2 o = vec2(k & 1, k >> 1); float a = h2(mod(i + o, n) + n).x * 6.2831; r[k] = dot(vec2(cos(a), sin(a)), f - o); } return mix(mix(r[0], r[1], w.x), mix(r[2], r[3], w.x), w.y); }
    float fb(vec2 u, float n){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * g(u * n, n); n *= 2.; a *= .55; } return s * 1.25 + .5; }
    float ce(vec2 u, float n){ vec2 p = u * n, i = floor(p), f = p - i; float d = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 o = vec2(x, y); d = min(d, length(o + h2(mod(i + o, n) + 7.) - f)); } return 1. - min(d, 1.); }
    void main(){ gl_FragColor = vec4(fb(vUv, 4.), ce(vUv, 10.) * .65 + ce(vUv, 23.) * .35, fb(vUv + .3, 32.), fb(vUv + .7, 6.)); }`);
  // Tree crowns seen from afar: normal.xy, height, id.
  U.uCrown.value = one(512, /* glsl */`
    float leaf(vec2 u){ float s = 0., a = .5, n = 40.; for (int i = 0; i < 3; i++){ vec2 p = u * n, c = floor(p), f = p - c; float d = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 o = vec2(x, y); d = min(d, length(o + h2(mod(c + o, n) + 3.) - f)); } s += a * (1. - d); a *= .5; n *= 2.; } return s; }
    vec2 H(vec2 u){ float n = 9.; vec2 p = u * n, i = floor(p), f = p - i; float best = 0., id = 0.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){ vec2 o = vec2(x, y), q = mod(i + o, n), r = h2(q + 11.); float rad = .55 + .45 * h2(q + 51.).x; float d = length(o + r - f) / rad; float h = sqrt(max(0., 1. - d * d)) * (.55 + .45 * h2(q + 77.).y); if (h > best){ best = h; id = h2(q + 5.).x; } } return vec2(best + .22 * leaf(u), id); }
    void main(){ vec2 e = vec2(1. / 512., 0.); vec2 c = H(vUv); float dx = H(fract(vUv + e.xy)).x - H(fract(vUv - e.xy + 1.)).x, dy = H(fract(vUv + e.yx)).x - H(fract(vUv - e.yx + 1.)).x; gl_FragColor = vec4(clamp(-vec2(dx, dy) * 5. + .5, 0., 1.), c.x * .85, c.y); }`);
  // Water: normal.xy, height, foam pattern, from directional sine waves with integer wave vectors.
  U.uWaves.value = one(512, /* glsl */`
    void main(){ vec2 n = vec2(0.); float h = 0.; for (int i = 0; i < 70; i++){ float fi = float(i); vec2 r = h2(vec2(fi, 3.7)), r2 = h2(vec2(fi, 91.3)); float k = 2. + 34. * r.x * r.x; float a = (r.y - .5) * 4.2; vec2 w = floor(k * vec2(cos(a), sin(a)) + .5); float l = max(length(w), 1.); float amp = pow(l, -1.25); float ph = dot(w, vUv) * 6.2831853 + r2.x * 6.28; h += amp * sin(ph); n += -amp * cos(ph) * w * .055; }
      float f = 0., m = 14.; for (int o = 0; o < 2; o++){ vec2 p = vUv * m, c = floor(p), q = p - c; float d1 = 9., d2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); float d = length(g + h2(mod(c + g, m) + 19.) - q); if (d < d1){ d2 = d1; d1 = d; } else d2 = min(d2, d); } f += (1. - smoothstep(0., .34, d2 - d1)) * (o == 0 ? .6 : .4); m = 31.; }
      gl_FragColor = vec4(clamp(n * .5 + .5, 0., 1.), clamp(h * .22 + .5, 0., 1.), f); }`, { anisotropy: 8 });
  // Tiling 3D: R fluffy density, G fine detail.
  const N = 64, t3 = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false, minFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
  t3.texture.wrapR = t3.texture.wrapS = t3.texture.wrapT = THREE.RepeatWrapping;
  const uz = { z: { value: 0 } };
  const m3 = fsMat(HASH + /* glsl */`uniform float z;
    float vn(vec3 p, float n){ vec3 i = floor(p), f = p - i; f = f*f*(3.-2.*f); float r[8]; for (int k = 0; k < 8; k++) r[k] = h3(mod(i + vec3(k & 1, (k >> 1) & 1, k >> 2), n) + n).x; return mix(mix(mix(r[0], r[1], f.x), mix(r[2], r[3], f.x), f.y), mix(mix(r[4], r[5], f.x), mix(r[6], r[7], f.x), f.y), f.z); }
    float wo(vec3 p, float n){ vec3 i = floor(p), f = p - i; float d = 9.; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++){ vec3 o = vec3(a, b, c); vec3 q = o + h3(mod(i + o, n) + 3.) - f; d = min(d, dot(q, q)); } return 1. - sqrt(min(d, 1.)); }
    void main(){ vec3 p = vec3(vUv, z); float pe = vn(p * 4., 4.) * .5 + vn(p * 8., 8.) * .3 + vn(p * 16., 16.) * .2; float w = wo(p * 4., 4.) * .6 + wo(p * 9., 9.) * .4; gl_FragColor = vec4(clamp(pe * .55 + w * .6 - .12, 0., 1.), wo(p * 14., 14.) * .6 + vn(p * 32., 32.) * .4, pe, 1.); }`, uz);
  for (let i = 0; i < N; i++) { uz.z.value = (i + 0.5) / N; fsDraw(renderer, m3, t3, i); }
  m3.dispose(); renderer.setRenderTarget(null); U.uNoise3.value = t3.texture;
}
