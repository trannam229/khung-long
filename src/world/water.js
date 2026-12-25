// Water surface: refraction of the opaque pass, screen-space reflection with sky fallback, absorption, foam, caustics, sun glitter.
import * as THREE from 'three';
import { U, COMMON, COMMON_U, pick } from './gfx.js';

export function createWater() {
  // Polar grid centred under the camera: fine near, reaching the horizon.
  const p = [], ix = [], RINGS = 90, SEG = 96;
  for (let j = 0; j <= RINGS; j++) { const r = j ? 0.8 * Math.pow(1.105, j) - 0.5 : 0; for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (j) { const q = j * SEG + i, n = j * SEG + (i + 1) % SEG; ix.push(q - SEG, n - SEG, n, q - SEG, n, q); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const uniforms = {
    ...COMMON_U, ...pick('uWaves', 'uNoise', 'uFarSh', 'uFarBox'), tCol: { value: null }, tDep: { value: null }, uVP: { value: new THREE.Matrix4() }, uIVP: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() },
    uDeep: { value: new THREE.Vector3() }, uShallow: { value: new THREE.Vector3() }, uAbs: { value: new THREE.Vector3() }, uUnder: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector4() }, uSea: { value: 0 }, uNF: { value: new THREE.Vector2() }, uSteps: { value: 28 },
  };
  const m = new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, vertexShader: /* glsl */`
      uniform float uTime, uSea; uniform vec3 uCam; uniform sampler2D uWaves; uniform vec4 uP; varying vec3 vW; varying float vH;
      void main(){ vec3 w = (modelMatrix * vec4(position, 1.)).xyz; float r = length(position.xz), k = uSea * uP.x * smoothstep(400., 20., r);
        float h = (textureLod(uWaves, w.xz / 63. + uTime * vec2(.012, .017), 1.).b + textureLod(uWaves, w.zx / 41. - uTime * vec2(.015, .01), 1.).b - 1.); w.y += h * 2.2 * k; vH = h; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: COMMON + /* glsl */`
      uniform sampler2D uWaves, uNoise, tCol, tDep, uFarSh; uniform vec4 uFarBox; uniform mat4 uVP, uIVP; uniform vec2 uRes, uNF; uniform vec3 uDeep, uShallow, uAbs, uUnder; uniform vec4 uP; uniform float uSea, uSteps; varying vec3 vW; varying float vH;
      vec3 wpos(vec2 uv, float z){ vec4 q = uIVP * vec4(uv * 2. - 1., z * 2. - 1., 1.); return q.xyz / q.w; }
      float lin(float z){ return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
      vec3 wv(vec2 q){ return textureGrad(uWaves, q, dFdx(q), dFdy(q)).rga * vec3(2., 2., 1.) - vec3(1., 1., 0.); }
      void main(){
        vec2 suv = gl_FragCoord.xy / uRes; vec3 V = vW - uCam; float t = length(V); V /= t; vec2 g = vW.xz;
        // Layered normals; rivers drift toward the rider (+z), two phases hide the stretching.
        float f = uP.y * uTime; vec2 n = vec2(0.); vec3 a1 = wv(g / 7.3 + vec2(.03, -f * .11)), a2 = wv(g.yx / 4.1 + vec2(-f * .17, .05 * uTime)), a3 = wv(g / 23. + vec2(uTime * .012, -f * .03)), a4 = wv(g / 1.7 + vec2(.06 * uTime, -f * .38)), a5 = wv(g / 71. + uTime * .006);
        float gust = .45 + 1.1 * smoothstep(.35, .7, texture2D(uNoise, g / 140. + uTime * .004).r);
        n = (a1.xy * .8 + a2.yx * .5 + a3.xy * .9 + a4.xy * .3 * smoothstep(40., 4., t) + a5.xy * .8 * uSea) * uP.x * gust;
        n *= mix(1., .32, smoothstep(30., 600., t)); vec3 N = normalize(vec3(n.x, 1., n.y));
        float z0 = texture2D(tDep, suv).r; vec3 bed = wpos(suv, z0); float th = z0 < 1. ? length(bed - uCam) - t : 400.;
        if (th < -.02) discard;
        // Refraction, rejecting samples that lie in front of the surface.
        vec2 off = n * .055 * clamp(th * .5, 0., 1.) * clamp(12. / t, .05, 1.); vec2 ruv = clamp(suv + off, .001, .999); float z1 = texture2D(tDep, ruv).r; if (lin(z1) < lin(gl_FragCoord.z)) { ruv = suv; z1 = z0; }
        vec3 b2 = wpos(ruv, z1); float path = z1 < 1. ? max(length(b2 - uCam) - t, 0.) : 400.; float depth = max(vW.y - b2.y, 0.);
        vec3 refr = min(textureLod(tCol, ruv, 0.).rgb, vec3(12.));
        vec2 fs = texture2D(uFarSh, (g - uFarBox.xy) / uFarBox.zw).rg; float sunV = smoothstep(-3., 4., vW.y - fs.x);
        // Caustics on the bed.
        vec2 cq = b2.xz + uSunDir.xz / max(uSunDir.y, .2) * depth; float ca = min(texture2D(uWaves, cq / 5.2 + uTime * .021).a, texture2D(uWaves, cq / 4.1 - uTime * .026 + .4).a);
        refr *= 1. + 2.6 * pow(ca, 1.6) * sunV * smoothstep(0., .5, depth) * exp(-depth * .35) * smoothstep(90., 15., t);
        vec3 T = exp(-uAbs * (path * .55 + depth * .9)); vec3 body = mix(uShallow, uDeep, 1. - exp(-depth * .22)) * (.35 + .65 * sunV) * (dot(uSunCol, vec3(.12)) + .35);
        vec3 c = refr * T + body * (1. - T);
        c += uShallow * uSunCol * .10 * uSea * max(vH, 0.) * pow(max(dot(V, uSunDir), 0.) * .5 + .5, 3.) * sunV;
        // Reflection.
        vec3 Nr = normalize(vec3(n.x * .55, 1., n.y * .55)), R = reflect(V, Nr); R.y = abs(R.y) + .003; R = normalize(R);
        vec3 sky = textureLod(uSkyLow, dirUv(R), 0.).rgb; vec3 refl = mix(uUnder * (.6 + .6 * sunV) * 2., sky, smoothstep(.0, .22, R.y - .28 * (1. - fs.y)));
        float hit = 0.; vec3 hc; float jit = ign(gl_FragCoord.xy); float st = .25 + t * .03, d = st * jit, dp = 0.; 
        for (float i = 0.; i < uSteps; i++) {
          vec3 q = vW + R * d; vec4 h = uVP * vec4(q, 1.); if (h.w < .1) break; vec3 s = h.xyz / h.w * .5 + .5; if (s.x < 0. || s.x > 1. || s.y > 1. || s.y < 0.) break;
          float zd = lin(textureLod(tDep, s.xy, 0.).r), zr = h.w;
          if (zd < zr && zr - zd < st * 2.5 + 2.) { float a = dp, b = d; for (int k = 0; k < 5; k++) { float md = (a + b) * .5; vec4 hh = uVP * vec4(vW + R * md, 1.); vec2 u = hh.xy / hh.w * .5 + .5; if (lin(textureLod(tDep, u, 0.).r) < hh.w) b = md; else a = md; s.xy = u; }
            vec2 ed = smoothstep(vec2(0.), vec2(.09, .06), s.xy) * smoothstep(vec2(0.), vec2(.09, .12), 1. - s.xy); hit = ed.x * ed.y; hc = applyFog(min(textureLod(tCol, s.xy, 0.).rgb, vec3(12.)), vW, R, b); break; }
          dp = d; d += st; st *= 1.16;
        }
        refl = mix(refl, hc, hit);
        float cosT = max(dot(-V, Nr), 0.); float F = .02 + .98 * pow(1. - cosT, 5.); F = min(F, .92);
        c = mix(c, refl, F);
        // Sun glitter, dimmed where the reflected ray is blocked.
        vec3 Ns = normalize(vec3(n.x, 1., n.y)), H = normalize(uSunDir - V); float nh = max(dot(Ns, H), 0.), ro = mix(.035, .11, smoothstep(10., 500., t)), a22 = ro * ro, dn = nh * nh * (a22 * a22 - 1.) + 1.;
        c += uSunCol * min(a22 * a22 / (3.14 * dn * dn) * .25 * (F + .02), 14.) * sunV * (1. - hit * .9) * step(0., uSunDir.y);
        // Foam: shoreline lines, wave crests, rapids behind rocks.
        float fp = texture2D(uNoise, g / 3.3 + n * .1 + vec2(0., -f * .2)).b * .75 + texture2D(uNoise, g / 1.3 + n * .1 + vec2(0., -f * .4)).g * .45 + max(a1.z, a2.z) * .12; float fn = texture2D(uNoise, g / 11. + vec2(0., -f * .035)).r;
        float sw = mix(.16, .55, uSea); float shore = smoothstep(sw, .0, depth + (fn - .5) * sw - sw * .22 * sin(uTime * .9 + fn * 9.)) * step(z0, .9999999); float lap = smoothstep(.12, .0, abs(depth - .5 - .35 * sin(uTime * .55 + fn * 14.))) * smoothstep(1.6, .4, depth) * uSea;
        float cap = texture2D(uNoise, g / 6.1 + uTime * .012).g; float crest = uSea * smoothstep(.42, .8, vH + (fn - .5) * .5 + (cap - .5) * .55) * .45 * uP.x;
        shore *= mix(.6 * smoothstep(.47, .6, texture2D(uNoise, g / 5.3).g * .5 + fn * .5), 1., uSea); float fo = clamp((shore * 1.1 + lap * .7) * (.2 + fp) + crest * smoothstep(.5, .8, fp), 0., 1.) * uP.z * smoothstep(500., 60., t);
        c = mix(c, vec3(.82, .87, .88) * (uSunCol * .20 * sunV * max(uSunDir.y, .25) + textureLod(uSkyLow, vec2(.5, .95), 4.).rgb * .75), clamp(fo, 0., .92));
        c = mix(textureLod(tCol, suv, 0.).rgb, c, smoothstep(0., .10, th)); // soft waterline
        gl_FragColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(1); mesh.visible = false;
  mesh.setLook = (w, y) => {
    mesh.visible = !!w && y !== null; if (!mesh.visible) return; mesh.position.y = y; const u = uniforms;
    u.uDeep.value.set(...w.deep); u.uShallow.value.set(...w.shallow); u.uAbs.value.set(...w.absorb); u.uUnder.value.set(...w.under); u.uP.value.set(w.wave, w.flow, w.foam, 0); u.uSea.value = +(w.kind === 'sea');
  };
  return mesh;
}
