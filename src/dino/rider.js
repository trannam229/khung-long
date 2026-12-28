// The rider's own body: only seen from outside, while a skill is filmed. Gloves and sleeves up to the elbow belong to the tack; everything here starts there. Metres, origin at the eyes, + z ahead, + x left.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TWILL = '#5d573f', VEST = '#53321d', LEGS = '#4c4636', BOOT = '#241912', CAP = '#4a2c19', CANVAS = '#77684a', ROLL = '#4f5442', DARK = '#17120e', SKIN = '#b98262', SCARF = '#9c2318';
const ELBOW = [0.50, -0.42, -0.13], SEGMENTS = 9;

/** A closed skin over rings [x, y, z, half width, half depth]; side: the direction of the width. rough: how deep cloth folds are. */
function tube(rings, color, { side = [1, 0, 0], n = 16, m = 5, rough = 0.03, seed = 0 } = {}) {
  const at = (i, k) => rings[Math.min(rings.length - 1, Math.max(0, i))][k], cr = (i, f, k) => { const a = at(i - 1, k), b = at(i, k), c = at(i + 1, k), d = at(i + 2, k); return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
  const rows = (rings.length - 1) * m + 1, pos = [], uv = [], index = [], col = [], c = new THREE.Color(color), T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), ref = new THREE.Vector3(...side), here = [], shade = [];
  for (let r = 0; r < rows; r++) { const i = Math.min(rings.length - 2, Math.floor(r / m)), f = r / m - i; here.push([0, 1, 2, 3, 4].map((k) => cr(i, f, k))); }
  for (let r = 0; r < rows; r++) {
    const [x, y, z, a, b] = here[r], p = here[Math.max(0, r - 1)], q = here[Math.min(rows - 1, r + 1)]; T.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); S.copy(ref).addScaledVector(T, -ref.dot(T)).normalize(); U.crossVectors(S, T);
    for (let j = 0; j <= n; j++) { const w = (j % n) / n * Math.PI * 2, fold = 1 + rough * (Math.sin(r * 1.7 + 3 * Math.sin(w * 2 + seed) + seed) + 0.6 * Math.sin(r * 0.9 - w * 3 + seed * 2)), ca = Math.cos(w) * a * fold, sa = Math.sin(w) * b * fold; pos.push(x + S.x * ca + U.x * sa, y + S.y * ca + U.y * sa, z + S.z * ca + U.z * sa); uv.push(j / n * 2, r / m * 0.6); shade.push((fold - 1) * 5); }
  }
  for (let r = 0; r < rows - 1; r++) for (let j = 0; j < n; j++) { const a = r * (n + 1) + j, b = a + n + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const s of shade) { const k = Math.max(0.5, 0.92 + s); col.push(c.r * k, c.g * k, c.b * k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const ball = ([x, y, z], [a, b, c], color, o = {}) => tube([[x, y - b, z, 0.001, 0.001], [x, y - b * 0.8, z, a * 0.6, c * 0.6], [x, y - b * 0.3, z, a * 0.95, c * 0.95], [x, y + b * 0.25, z, a * 0.97, c * 0.97], [x, y + b * 0.8, z, a * 0.6, c * 0.6], [x, y + b, z, 0.001, 0.001]], color, { rough: 0, m: 3, ...o });

let shared;
function figure() {
  const parts = [
    // hips, vest, collar
    tube([[0, -0.80, -0.24, 0.02, 0.02], [0, -0.77, -0.24, 0.165, 0.135], [0, -0.66, -0.25, 0.168, 0.125], [0, -0.58, -0.245, 0.15, 0.11]], LEGS),
    tube([[0, -0.63, -0.25, 0.165, 0.122], [0, -0.55, -0.245, 0.152, 0.112], [0, -0.40, -0.205, 0.172, 0.122], [0, -0.27, -0.165, 0.185, 0.118], [0, -0.195, -0.14, 0.15, 0.09], [0, -0.155, -0.125, 0.075, 0.07], [0, -0.12, -0.115, 0.066, 0.066]], VEST, { rough: 0.022 }),
    tube([[0, -0.605, -0.25, 0.17, 0.127], [0, -0.555, -0.246, 0.166, 0.124]], DARK, { rough: 0 }),
    // pack with a blanket on top
    tube([[0, -0.60, -0.385, 0.02, 0.02], [0, -0.585, -0.39, 0.125, 0.062], [0, -0.45, -0.375, 0.138, 0.078], [0, -0.33, -0.33, 0.128, 0.066], [0, -0.30, -0.32, 0.02, 0.02]], CANVAS, { rough: 0.03, seed: 2 }),
    tube([[-0.20, -0.255, -0.315, 0.01, 0.01], [-0.195, -0.255, -0.315, 0.06, 0.06], [0, -0.262, -0.32, 0.063, 0.063], [0.195, -0.255, -0.315, 0.06, 0.06], [0.20, -0.255, -0.315, 0.01, 0.01]], ROLL, { side: [0, 1, 0], rough: 0.02, seed: 4 }),
    // head: face, cap with flaps, goggles pushed up, scarf round the neck
    ball([0, -0.012, -0.085], [0.074, 0.112, 0.094], SKIN), ball([0, 0.03, -0.1], [0.088, 0.102, 0.104], CAP, { rough: 0.012 }), tube([[0, 0.052, -0.098, 0.092, 0.109], [0, 0.078, -0.1, 0.088, 0.104]], DARK, { rough: 0 }),
    tube([[0, -0.165, -0.13, 0.082, 0.082], [0, -0.135, -0.118, 0.098, 0.1], [0, -0.1, -0.105, 0.085, 0.092]], SCARF, { rough: 0.06, seed: 1 }),
  ];
  for (const e of [1, -1]) {
    parts.push(tube([[e * 0.09, -0.225, -0.15, 0.05, 0.05], [e * 0.17, -0.232, -0.155, 0.074, 0.07], [e * 0.30, -0.31, -0.165, 0.063, 0.06], [e * 0.43, -0.395, -0.15, 0.064, 0.062], [e * ELBOW[0], ELBOW[1], ELBOW[2], 0.066, 0.064], [e * 0.525, -0.425, -0.105, 0.05, 0.05]], TWILL, { side: [0, 0, 1], seed: e, rough: 0.035 }));
    parts.push(tube([[e * 0.06, -0.72, -0.23, 0.07, 0.07], [e * 0.16, -0.74, -0.14, 0.092, 0.092], [e * 0.31, -0.765, 0.03, 0.079, 0.079], [e * 0.40, -0.79, 0.13, 0.066, 0.068], [e * 0.425, -0.87, 0.12, 0.062, 0.066], [e * 0.43, -1.0, 0.04, 0.058, 0.064]], LEGS, { side: [0, 1, 0], seed: 3 * e, rough: 0.03 }));
    parts.push(tube([[e * 0.428, -0.94, 0.08, 0.07, 0.073], [e * 0.43, -1.0, 0.04, 0.064, 0.07], [e * 0.43, -1.13, -0.02, 0.052, 0.056], [e * 0.43, -1.2, -0.03, 0.05, 0.062], [e * 0.43, -1.235, 0.03, 0.046, 0.05], [e * 0.44, -1.245, 0.13, 0.042, 0.032], [e * 0.44, -1.245, 0.175, 0.01, 0.01]], BOOT, { side: [1, 0, 0], rough: 0.012 }));
  }
  return mergeGeometries(parts);
}

/** scarf: two tails that stream behind the neck; the wave runs through them in update(). */
export function createRider(leather) {
  shared ??= figure();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, normalMap: leather, normalScale: new THREE.Vector2(0.6, 0.6), side: THREE.DoubleSide }), body = new THREE.Mesh(shared, mat), tails = new THREE.BufferGeometry(), p = new Float32Array(SEGMENTS * 4 * 3), index = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < SEGMENTS - 1; i++) { const a = (k * SEGMENTS + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tails.setAttribute('position', new THREE.BufferAttribute(p, 3)); tails.setIndex(index); const cloth = new THREE.Mesh(tails, new THREE.MeshStandardMaterial({ color: SCARF, roughness: 0.9, side: THREE.DoubleSide }));
  const object = new THREE.Group(); object.name = 'rider'; object.add(body, cloth); object.visible = false; for (const m of [body, cloth]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
  let t = 0;
  return { object, update(dt) {
    t += dt; for (let k = 0; k < 2; k++) for (let i = 0; i < SEGMENTS; i++) { const f = i / (SEGMENTS - 1), len = k ? 0.62 : 0.85, w = 0.055 * (1 - 0.25 * f), sway = Math.sin(t * 11 - f * 5 + k * 1.7) * 0.10 * f, lift = Math.sin(t * 8.3 - f * 4 + k * 2.3) * 0.07 * f, o = (k * SEGMENTS + i) * 6, x = (k ? 0.035 : -0.03) + sway, y = -0.12 - 0.10 * f * f + lift + (k ? 0.02 : 0), z = -0.19 - len * f; p[o] = x; p[o + 1] = y + w; p[o + 2] = z; p[o + 3] = x + 0.02; p[o + 4] = y - w; p[o + 5] = z + 0.02; }
    tails.attributes.position.needsUpdate = true; tails.computeVertexNormals();
  } };
}
