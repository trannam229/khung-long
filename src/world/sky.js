// HDRI sky dome, matching sun, image-based light with coloured ground bounce, low-res sky for fog tint.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { U, COMMON, COMMON_U, fsMat, fsDraw, rt } from './gfx.js';

const SKY = /* glsl */`
uniform sampler2D tHdr; uniform vec2 uRot; uniform vec3 uTint; uniform float uSatS, uGain; uniform vec3 uBounce; uniform float uClampS, uWarp;
vec3 skyRaw(vec3 d){
  float e = asin(clamp(d.y, -1., 1.)); // stretch the low sky when the light sits higher than the photographed sun
  e = e > 0. ? e * mix(uWarp, 1., smoothstep(0., .9, e)) : e;
  vec2 h = normalize(d.xz + 1e-6); vec3 q = vec3(h.x * uRot.x - h.y * uRot.y, e, h.x * uRot.y + h.y * uRot.x);
  vec2 uv = vec2(atan(q.z, q.x) * .15915494 + .5, 1. - (.5 - e * .31830989));
  // Smooth bicubic-ish fetch: the 2k panorama is magnified about four times.
  vec2 sz = vec2(textureSize(tHdr, 0)), p = uv * sz - .5, f = fract(p); p = (floor(p) + .5 + f*f*(3.-2.*f)) / sz;
  vec3 c = min(textureLod(tHdr, p, 0.).rgb, vec3(uClampS)); float l = dot(c, vec3(.25, .65, .1));
  return max(mix(vec3(l), c, uSatS), 0.) * uTint * uGain;
}`;

export function createSky(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer), loader = new HDRLoader(), cache = new Map();
  const su = { tHdr: { value: null }, uRot: { value: new THREE.Vector2(1, 0) }, uTint: { value: new THREE.Vector3() }, uSatS: { value: 1 }, uGain: { value: 1 }, uBounce: { value: new THREE.Vector3() }, uClampS: { value: 60 }, uWarp: { value: 1 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...su, ...COMMON_U, uNoise: U.uNoise },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: COMMON + SKY + `varying vec3 vD; uniform sampler2D uNoise;
      void main(){ vec3 d = normalize(vD); vec3 c = skyRaw(vec3(d.x, max(d.y, .0), d.z));
        float hz = exp(-max(d.y, 0.) * 26.); c = mix(c, fogColor(d), hz * .75 + .25 * step(d.y, 0.) * hz);
        gl_FragColor = vec4(c, 1.); }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = 1000; // after opaque geometry, only uncovered pixels are shaded
  const lowMat = fsMat(SKY + 'void main(){ float a = (vUv.x - .5) * 6.2831853, e = (vUv.y - .5) * 3.14159265; vec3 d = vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); vec3 c = vec3(0.); for (int i = 0; i < 16; i++){ float t = float(i) * 2.4, r = sqrt(float(i) / 16.) * .12; vec3 q = normalize(d + r * vec3(cos(t), sin(t * 1.3) * .6, sin(t))); q.y = abs(q.y); c += min(skyRaw(q), vec3(3.)); } gl_FragColor = vec4(c / 16., 1.); }', su);
  // Scene for PMREM: sky above, tinted ground bounce below.
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: su, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: SKY + 'varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 s = skyRaw(vec3(d.x, max(d.y, .02), d.z)); s = mix(vec3(dot(s, vec3(.3, .6, .1))), s, .6); gl_FragColor = vec4(mix(uBounce, min(s, vec3(8.)), smoothstep(-.12, .06, d.y)), 1.); }' })));

  function load(name) {
    if (!cache.has(name)) cache.set(name, loader.setDataType(THREE.HalfFloatType).loadAsync(`/hdri/${name}.hdr`).then((t) => {
      // Sun = brightest texel (dusk panorama: centre of the brightest area).
      const { width: w, height: h, data: d } = t.image, f = THREE.DataUtils.fromHalfFloat; let max = 0, mu = 0, mv = 0, n = 0;
      for (let i = 0; i < w * h; i++) max = Math.max(max, d[i * 4 + 1]); // half floats order like integers when positive
      const lim = f(max) * 0.9;
      for (let i = 0; i < w * h; i++) if (f(d[i * 4 + 1]) >= lim) { mu += i % w; mv += (i / w) | 0; n++; }
      t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; renderer.initTexture(t);
      return { tex: t, sunAz: ((mu / n + 0.5) / w - 0.5) * Math.PI * 2, sunEl: Math.PI / 2 - (mv / n + 0.5) / h * Math.PI, max: f(max) };
    }));
    return cache.get(name);
  }
  // Direction to the sun for a look. az is measured from the heading (-Z), positive to the right.
  function sunDir(look, sky, out) {
    const el = look.sun.elev !== undefined ? THREE.MathUtils.degToRad(look.sun.elev) : sky.sunEl, az = THREE.MathUtils.degToRad(look.sun.az);
    return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  }
  function bind(look, sky) {
    const el = look.sun.elev !== undefined ? THREE.MathUtils.degToRad(look.sun.elev) : sky.sunEl, want = Math.atan2(-Math.cos(THREE.MathUtils.degToRad(look.sun.az)), Math.sin(THREE.MathUtils.degToRad(look.sun.az)));
    const r = sky.sunAz - want; su.tHdr.value = sky.tex; su.uRot.value.set(Math.cos(r), Math.sin(r)); su.uTint.value.set(...look.sky.tint); su.uSatS.value = look.sky.sat; su.uGain.value = look.sky.gain; su.uBounce.value.set(...look.bounce);
    su.uWarp.value = Math.max(0.15, sky.sunEl / el);
  }
  // Built while loading a leg; swapping on activate is then only pointer changes.
  function prepare(look, sky) {
    bind(look, sky); const low = rt(128, 64, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping });
    fsDraw(renderer, lowMat, low); const env = pmrem.fromScene(envScene, 0, 0.1, 100); renderer.setRenderTarget(null);
    return { env, low };
  }
  return { dome, load, sunDir, bind, prepare };
}
