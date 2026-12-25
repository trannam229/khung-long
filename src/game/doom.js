// Rocks from the sky: meteors with tails, flashes, shock rings and glowing scars. Some come down far away, some beside the way, some on an animal.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth } from './physics.js';

const ROCKS = 44, TAILS = 60, MARKS = 72, FLASH = 0, RING = 1, SCAR = 2;
const NOISE = `float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }`;
const quads = (count, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const n of attrs) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return g; };
const over = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export function createDoom(root, env, fx, seed, { rockGeo, rockMat, layer, panic }) {
  const r = rng(seed ^ 0xd00d), R = (a, b) => lerp(a, b, r()), time = { value: 0 }, L = env.length;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCKS); rocks.frustumCulled = false; rocks.castShadow = false; rocks.count = 0; root.add(rocks);
  const tails = new THREE.Mesh(quads(TAILS, ['aP', 'aD']), new THREE.ShaderMaterial({ ...over, uniforms: { uTime: time },
    vertexShader: `attribute vec4 aP, aD; varying vec2 vQ; varying float vS, vFar; void main() { vQ = position.xy; vS = aD.w; float len = length(aD.xyz);
  vec3 c = aP.xyz + aD.xyz * (position.y * 1.06 - .06 * min(1., aP.w * 12. / len)), side = normalize(cross(aD.xyz, cameraPosition - aP.xyz)); vFar = distance(cameraPosition, aP.xyz);
  float w = aP.w * mix(1.7, 3.4, position.y) + vFar * .0016; gl_Position = projectionMatrix * viewMatrix * vec4(c + side * position.x * w, 1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vQ; varying float vS, vFar; ${NOISE}
void main() { float y = vQ.y, a = abs(vQ.x), t = uTime * 3.; vec2 q = vec2(vQ.x * 2.2 + vS * 31., y * 9. - t * 2.4); float f = n(q) * .6 + n(q * 2.3 + 3.) * .4;
  float wide = mix(.5, .85, y), body = smoothstep(wide, .0, a + (f - .5) * .5 * smoothstep(0., .3, y)), head = smoothstep(.0, .035, y), fire = body * head * pow(1. - y, 2.6) * (.55 + .9 * f), core = smoothstep(.32, 0., a) * head * pow(1. - y, 6.);
  float smoke = body * smoothstep(.12, .4, y) * smoothstep(1., .5, y) * (.25 + .7 * f) * .6 * smoothstep(700., 200., vFar);
  vec3 c = mix(vec3(2.2, .3, .03), vec3(6.5, 2.7, .6), clamp(core + fire * .6, 0., 1.)) * (fire + core * 1.6);
  gl_FragColor = vec4(c + vec3(.05, .035, .03) * smoke, smoke); }` }));
  const marks = new THREE.Mesh(quads(MARKS, ['aP', 'aD']), new THREE.ShaderMaterial({ ...over, uniforms: { uTime: time }, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, // aD: birth, life, kind, seed
    vertexShader: `attribute vec4 aP, aD; uniform float uTime; varying vec2 vQ; varying vec3 vK; void main() { float k = (uTime - aD.x) / aD.y; vQ = vec2(position.x, position.y * 2. - 1.); vK = vec3(k, aD.z, aD.w); vec3 w = aP.xyz;
  if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (aD.z < .5) { float s = aP.w * (4. + 5. * k); w += (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * vQ.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * vQ.y) * s; }
  else w += vec3(vQ.x, 0., vQ.y) * aP.w * (aD.z < 1.5 ? 2. + 9. * sqrt(k) : 3.2);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vK; ${NOISE}
void main() { float d = length(vQ), k = vK.x; if (d > 1.) discard; float f = n(vQ * 5. + vK.z * 40.) * .6 + n(vQ * 13. + vK.z * 9.) * .4;
  if (vK.y < .5) { float g = pow(1. - d, 2.) * pow(1. - k, 2.); gl_FragColor = vec4(mix(vec3(4., .9, .12), vec3(9., 6., 3.), g) * g * 1.6, 0.); }
  else if (vK.y < 1.5) { float w = smoothstep(.55, .92, d) * smoothstep(1., .94, d) * (1. - k) * (.4 + .9 * f); gl_FragColor = vec4(vec3(.26, .17, .115) * w + vec3(2.4, .5, .06) * w * pow(1. - k, 5.), w * .38); }
  else { float e = d + (f - .5) * .5, burnt = smoothstep(1., .45, e) * .85 * smoothstep(1., .8, k), hot = smoothstep(.62, .1, e) * (.3 + smoothstep(.45, .62, f)) * pow(1. - k, 1.6); gl_FragColor = vec4(vec3(.012, .009, .008) * burnt + vec3(3.4, .62, .06) * hot, burnt); } }` }));
  for (const m of [tails, marks]) { m.frustumCulled = false; m.layers.set(layer); root.add(m); } marks.renderOrder = 12; tails.renderOrder = 14;
  const tp = tails.geometry.attributes, mp = marks.geometry.attributes; mp.aD.array.fill(-99); marks.geometry.instanceCount = MARKS;
  const pool = Array.from({ length: ROCKS - 12 }, () => ({ on: false, rest: 0, to: new THREE.Vector3(), way: new THREE.Vector3(), axis: new THREE.Vector3(R(-1, 1), R(-1, 1), R(-1, 1)).normalize() }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), spot = new THREE.Object3D(); let nt = 0, nr = 0, mark = 0, near = 1, far = 0, hunt = 4, side = 1;
  root.add(spot);
  const put = (kind, x, y, z, size, life) => { mp.aP.setXYZW(mark, x, y, z, size); mp.aD.setXYZW(mark, time.value, life, kind, r()); mark = (mark + 1) % MARKS; mp.aP.needsUpdate = mp.aD.needsUpdate = true; };
  const doom = {
    // Drawn for one frame: a rock at x, y, z that moves along the unit vector dx, dy, dz.
    rock(x, y, z, size, axis, turn) { if (nr < ROCKS) rocks.setMatrixAt(nr++, M.compose(V.set(x, y, z), Q.setFromAxisAngle(axis, turn), S.setScalar(size))); },
    tail(x, y, z, dx, dy, dz, size, len, s = 0.3) { if (nt < TAILS) { tp.aP.setXYZW(nt, x, y, z, size); tp.aD.setXYZW(nt++, -dx * len, -dy * len, -dz * len, s); } },
    // It hits the ground, or an animal in the air.
    blast(x, y, z, size, ground = true, loud = 1) {
      put(FLASH, x, y + size * 0.5, z, size * 1.6, 0.45); if (ground) { put(RING, x, y + 0.35, z, size, 0.9); put(SCAR, x, y + 0.16, z, size * 1.25, 16); }
      fx.blast(x, y, z, size, ground); spot.position.set(x, y, z); spot.updateMatrixWorld(); if (loud) { fx.sound('blast', spot, loud); fx.shake(0.5 * Math.sqrt(size), spot.position); }
    },
    // Starts one: lands at `to` (an object whose x, y, z are read every frame, or a fixed place) after `secs`, from the direction `way` (metres it has come).
    fall(to, way, size, secs, on, fixed = true) { const m = pool.find((q) => !q.on && q.rest <= 0) ?? pool.find((q) => !q.on); if (!m) return; m.on = true; m.rest = 0; m.t = 0; m.secs = secs; m.size = size; m.at = fixed ? null : to; m.to.copy(to); m.way.copy(way); m.len = way.length(); m.hit = on; m.s = r(); },
    update(p, dt, herd, play) {
      time.value += dt; const fly = p.mode === 'fly', open = p.s < L - 40;
      if (panic && open) {
        if ((far -= dt) < 0) { far = R(0.12, 0.6); const s = p.s + R(170, 620), x = env.cx(clamp(s, 0, L)) + (r() < 0.5 ? -1 : 1) * R(50, 420), z = -s; doom.fall(V.set(x, env.groundY(x, z), z).clone(), S.set(R(-160, 160), R(190, 330), R(-150, 60)), R(1.2, 3.4), R(1.6, 3), null); }
        if ((near -= dt) < 0) { // beside the way, never on it
          near = R(1, 2.4) * (fly ? 0.8 : 1); side = r() < 0.75 ? -side : side; const s = p.s + p.speed * 1.5 + R(16, 48), u = side * (env.corridor(clamp(s, 0, L)).half + R(8, 34)), x = env.cx(s) + u, z = -s; if (s < L - 20) doom.fall(V.set(x, env.groundY(x, z), z).clone(), S.set(side * R(10, 55), R(75, 120), -R(20, 80)), R(0.7, 1.7), 1.5, true);
        }
        if (play !== null && (hunt -= dt) < 0) { const a = herd.victim(p); if (!a) hunt = 0.3; else { hunt = R(3.6, 6.4); a.doomed = true; const air = a.role === 'escort' || a.role === 'soar', k = a.side || Math.sign(a.u) || 1; doom.fall(a, S.set(k * R(12, 40), R(62, 90), -R(25, 60)), a.info.len > 6 ? R(1.1, 1.5) : 0.8, 1.25, () => herd.strike(a, k, air), false); } }
      }
      for (const m of pool) {
        if (m.rest > 0) { m.rest -= dt; if (-m.to.z < p.s - 12) m.rest = 0; else doom.rock(m.to.x, m.to.y + m.size * 0.15, m.to.z, m.size, m.axis, m.s * 9); }
        if (!m.on) continue; m.t += dt / m.secs; if (m.at) { m.to.set(m.at.x, m.at.y + (m.at.info?.len > 6 ? 1.6 : 0.5), m.at.z); if (!m.at.on) m.at = null; }
        const k = Math.max(0, 1 - m.t), x = m.to.x + m.way.x * k, y = m.to.y + m.way.y * k, z = m.to.z + m.way.z * k;
        if (m.t >= 1) { m.on = false; const up = m.to.y - env.groundY(m.to.x, m.to.z) > 4, d = -m.to.z - p.s; if (m.hit) { doom.blast(m.to.x, up ? m.to.y : env.groundY(m.to.x, m.to.z), m.to.z, m.size, !up, 1); if (typeof m.hit === 'function') m.hit(); else m.rest = 14; } else doom.blast(m.to.x, m.to.y, m.to.z, m.size * 2.4, true, d < 330 ? 0.5 : 0); continue; }
        doom.rock(x, y, z, m.size, m.axis, m.s * 9 + m.t * 7); doom.tail(x, y, z, -m.way.x / m.len, -m.way.y / m.len, -m.way.z / m.len, m.size, Math.min(m.len * 0.75, m.size * 26) * smooth(0, 0.15, m.t), m.s);
      }
      rocks.count = nr; rocks.instanceMatrix.needsUpdate = true; tails.geometry.instanceCount = nt; tp.aP.needsUpdate = tp.aD.needsUpdate = true; nt = nr = 0;
    },
    reset() { for (const m of pool) m.on = false, m.rest = 0; mp.aD.array.fill(-99); mp.aD.needsUpdate = true; hunt = 4; near = 1; },
    dispose() { rocks.dispose(); for (const m of [rocks, tails, marks, spot]) m.removeFromParent(); for (const m of [tails, marks]) { m.geometry.dispose(); m.material.dispose(); } rockGeo.dispose(); rockMat.dispose(); },
  };
  return doom;
}
