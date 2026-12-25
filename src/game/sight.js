// What the player really sees of each dinosaur: points on its skin are compared with the depth of the finished picture.
// Used for the name card (which must never name something hidden) and by tools/visibility.mjs.
// One occlusion query per point: unlike reading pixels back, their results arrive without the page ever waiting for the GPU.
import * as THREE from 'three';

const POINTS = 40, BODIES = 32, MAX = POINTS * BODIES;

export function createSight(renderer, camera, depthOf) {
  const gl = renderer.getContext(), queries = Array.from({ length: MAX }, () => gl.createQuery()), rt = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  const geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4); geo.setAttribute('position', at); // x, y on screen, distance, tolerance
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, nf: { value: new THREE.Vector2() } },
    vertexShader: 'precision highp float; uniform highp sampler2D t; uniform vec2 nf; in vec4 position; void main() { float z = textureLod(t, position.xy * .5 + .5, 0.).r, d = nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); gl_Position = vec4(d < position.z - position.w ? 3. : 0., 0., 0., 1.); gl_PointSize = 1.; }', fragmentShader: 'precision highp float; out vec4 c; void main() { c = vec4(1.); }' });
  const pts = new THREE.Points(geo, [mat]), scene = new THREE.Scene().add(pts), cam = new THREE.Camera(), v = new THREE.Vector3(); pts.frustumCulled = false;
  // Every point is a geometry group of its own, so three calls these around each one.
  pts.onBeforeRender = (r, s, c, g, m, group) => gl.beginQuery(gl.ANY_SAMPLES_PASSED, queries[group.start]); pts.onAfterRender = () => gl.endQuery(gl.ANY_SAMPLES_PASSED);
  function draw(n) {
    geo.clearGroups(); for (let i = 0; i < n; i++) geo.addGroup(i, 1, 0); at.needsUpdate = true; mat.uniforms.t.value = depthOf(); mat.uniforms.nf.value.set(camera.near, camera.far);
    const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; gl.flush();
  }
  draw(1); // compiles the program while the loading screen is up
  const skins = new WeakMap(); // body -> { mesh, picks }
  const skinOf = (o) => { let k = skins.get(o); if (!k) { let mesh = null; o.traverse((m) => { if (m.isSkinnedMesh && !mesh) mesh = m; }); if (!mesh) return null; const n = mesh.geometry.attributes.position.count; k = { mesh, picks: Array.from({ length: POINTS }, (_, i) => Math.floor((i + 0.5) * n / POINTS)) }; skins.set(o, k); } return k; };
  let last = Promise.resolve();
  return {
    // list: [{ id, object, len, waterY, long }] -> [{ id, of, x, height, width, clear, inside }]: height = share of the screen height covered by the visible part, x = its middle (-1..1),
    // clear = visible share of the points on screen, inside = share of points on screen, of = the list entry.
    look(list) { return (last = last.then(() => measure(list), () => measure(list))); },
  };
  async function measure(list) {
    const all = [], tan = Math.tan(camera.fov * Math.PI / 360), view = camera.matrixWorldInverse; let n = 0;
    for (const a of list) {
      const k = skinOf(a.object); if (!k || n + POINTS > MAX) continue; const from = n, thick = 0.14 * a.len * a.object.scale.x + 0.4;
      for (const i of k.picks) {
        k.mesh.getVertexPosition(i, v).applyMatrix4(k.mesh.matrixWorld); if (v.y < (a.waterY ?? -1e9) - 0.1) continue; v.applyMatrix4(view);
        const z = -v.z, x = v.x / (z * tan * camera.aspect), y = v.y / (z * tan); if (z > camera.near && Math.abs(x) <= 1 && Math.abs(y) <= 1) at.setXYZW(n++, x, y, z, thick);
      }
      all.push([a, from, n]);
    }
    if (n) { draw(n); while (!gl.isContextLost() && !gl.getQueryParameter(queries[n - 1], gl.QUERY_RESULT_AVAILABLE)) await new Promise((r) => setTimeout(r, 6)); }
    return all.map(([a, from, to]) => {
      let seen = 0, lo = 1, hi = -1, l = 1, r = -1;
      for (let i = from; i < to; i++) if (gl.getQueryParameter(queries[i], gl.QUERY_RESULT)) { const x = at.getX(i), y = at.getY(i); seen++; lo = Math.min(lo, y); hi = Math.max(hi, y); l = Math.min(l, x); r = Math.max(r, x); }
      const ok = seen > 2; return { id: a.id, of: a, x: ok ? (l + r) / 2 : 0, height: ok ? Math.max((hi - lo) / 2, a.long ? Math.sqrt((hi - lo) * (r - l) * 0.445) : 0) : 0, width: ok ? (r - l) / 2 : 0, clear: to > from ? seen / (to - from) : 0, inside: (to - from) / POINTS };
    });
  }
}
