// Vegetation, rocks and dead wood. Every kind shares two texture arrays and one material, so a kind + LOD is one instanced draw.
// Assets: tools/blender/flora (bake.py -> textures.py -> plants.py) -> public/models/flora.
import * as THREE from 'three';
import { floraMaterial, impostorMaterial, bakeImpostors, shared } from './material.js';

const DIR = '/models/flora/';
const CHUNK = 40;
const REBUILD_MOVE = 1.5, REBUILD_COS = Math.cos(THREE.MathUtils.degToRad(2.5)), MARGIN = 5; // culling lists are refreshed when the camera moved this far

// d = LOD switch distances (m, instance scale 1), end = fade-out distance, imp = impostor cell size in px, used after the last mesh LOD, sh = shadow distance
// sway / flutter = metres at the top / at leaf tips in a fresh wind, moss = 0..1 on upward and low bark
const T = (d, sway, o) => ({ d, end: 4000, imp: 192, sh: 66, sway, flutter: .05, moss: 0, ...o });
const U = (d, end, sway, o) => ({ d, end, imp: 96, sh: 24, sway, flutter: .025, moss: 0, ...o });
const S = (d, end, o) => ({ d, end, imp: 0, sh: 42, sway: 0, flutter: 0, moss: 0, ...o });
const W = (d, end, swell, sh = 30) => ({ d, end, imp: 0, sh, sway: 0, flutter: -swell, moss: 0 });
const LOD = {
  tree_jungle_a: T([36, 96], .55, { moss: .8 }), tree_jungle_b: T([33, 86], .5, { moss: .8 }), banyan: T([40, 100], .3, { moss: .7 }), conifer: T([38, 96], .5, { moss: .25 }),
  banyan_arch: T([34, 100], .22, { moss: .85, gap: .6 }), aerial: T([22, 90], .2, { flutter: .1, sh: 40, moss: .3 }), snake_root: S([16], 90, { moss: .6, sh: 0 }),
  acacia: T([32, 90], .22), snag: T([34, 95], .05, { moss: -1, sh: 60 }), snag_b: T([34, 95], .04, { moss: -1, sh: 60 }), palm: T([32, 80], .6, { flutter: .09 }), tree_fern: T([24, 62], .22, { sh: 36, flutter: .07, moss: .3 }), cycad: T([18, 50], .03, { imp: 96, sh: 34, flutter: .04 }),
  vine: T([26, 75], 0, { imp: 96, end: 260, flutter: .06, sh: 50, wall: .3 }), // wall: scattered vines hang on rock, their depth is pressed to this share
  fern: U([13, 36], 150, .05), broadleaf: U([13, 36], 150, .06), shrub: U([14, 40], 170, .06), shrub_dry: U([14, 40], 170, .05),
  grass: { ...U([18], 70, .09), imp: 0, sh: 0 }, grass_dry: { ...U([20], 100, .14), imp: 0, sh: 0 },
  rock_a: S([22, 65], 420, { moss: .95 }), rock_b: S([22, 65], 420, { moss: .95 }), rock_c: S([20, 60], 380, { moss: .9 }), rock_d: S([20, 60], 380, { moss: .9 }),
  boulder: S([26, 75], 600, { moss: .75 }), boulder_dry: S([28, 80], 600), log_a: S([26, 75], 450, { moss: .55 }), log_b: S([24, 70], 400), stump: S([22, 65], 350, { moss: .5 }), root: S([28, 80], 400, { moss: .3 }),
  // sea floor (tools/blender/flora/sea.py): nothing is visible under water past 170 m, so no impostors; flutter < 0 = swell
  kelp: W([26, 62], 190, 1.5), crinoid: W([16, 42], 120, .16), sea_fan: W([26], 120, .10), sea_grass: W([18], 70, .16, 0), alga: W([18], 80, .07, 0),
  coral_stag: W([13, 36], 130, 0), coral_brain: W([18, 48], 140, 0), coral_table: W([18, 48], 150, 0), sponge: W([15, 42], 140, 0), rudist: W([13, 36], 130, 0),
};

async function pixels(url) {
  const bmp = await createImageBitmap(await (await fetch(url, { priority: 'low' })).blob(), { colorSpaceConversion: 'none' });
  const g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0); bmp.close();
  return g.getImageData(0, 0, g.canvas.width, g.canvas.height).data;
}

export async function loadFlora(renderer, onProgress = () => {}) {
  const shapes = fetch(DIR + 'flora.bin', { priority: 'low' }).then((r) => r.arrayBuffer()), meta = await fetch(DIR + 'flora.json').then((r) => r.json()); shapes.catch(() => {}); // awaited below
  const n = meta.layers.length, size = 1024, px = size * size;
  const A = new Uint8Array(px * 4 * n), B = new Uint8Array(px * 2 * n); // rgb + alpha|roughness, normal.xy
  let done = 0; await Promise.all(meta.layers.map(async (_, i) => {
    const [c, m] = await Promise.all([pixels(`${DIR}c_${i}.webp`), pixels(`${DIR}n_${i}.avif`)]);
    for (let k = 0, a = i * px * 4, b = i * px * 2; k < px * 4; k += 4, a += 4, b += 2) { A[a] = c[k]; A[a + 1] = c[k + 1]; A[a + 2] = c[k + 2]; A[a + 3] = m[k + 2]; B[b] = m[k]; B[b + 1] = m[k + 1]; }
    onProgress(++done / (n + 2));
  }));
  const array = (data, format, colorSpace) => {
    const t = new THREE.DataArrayTexture(data, size, size, n);
    Object.assign(t, { format, colorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
    renderer.initTexture(t); t.image.data = null; // the CPU copy (100 MB) is not needed again
    return t;
  };
  shared.uTexA.value = array(A, THREE.RGBAFormat, THREE.SRGBColorSpace);
  shared.uTexB.value = array(B, THREE.RGFormat, THREE.NoColorSpace);

  const bin = await shapes, kinds = {}, ids = Object.keys(meta.kinds);
  for (const id of ids) {
    const k = meta.kinds[id], cfg = LOD[id];
    kinds[id] = { id, class: k.class, radius: k.radius, trunk: k.trunk, height: k.height, min: k.min, max: k.max, cfg, row: -1 };
    kinds[id].geo = k.lods.map((l, i) => geometry(bin, l, k, cfg, i));
  }
  const material = floraMaterial(meta.leaf0), single = floraMaterial(meta.leaf0), impMaterial = impostorMaterial();
  const impKinds = ids.filter((id) => LOD[id].imp).map((id) => kinds[id]);
  await bakeImpostors(renderer, impKinds, meta.leaf0);
  onProgress(1);
  const quad = new THREE.PlaneGeometry(2, 2);

  const groups = new Map(), frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), sphere = new THREE.Sphere();

  function band(cfg, i, last) { // [fade-in start, end, fade-out start, end] of mesh LOD i
    const a = i ? cfg.d[i - 1] : 0, b = i < cfg.d.length ? cfg.d[i] : cfg.end;
    return [i ? a * .92 : -2, i ? a : -1, b * (last && !cfg.imp ? .8 : 1), b * (last && !cfg.imp ? 1 : 1.08)]; // the next level is complete before this one starts to leave
  }
  function geometry(buf, l, k, cfg, i) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, l.pos, l.n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, l.uv, l.n * 2), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, l.nor, l.n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(buf, l.col, l.n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, l.idx, l.i), 1));
    if (cfg.wall) { // +z faces away from the rock: the leaves are lit like the rock behind them, not by where each strand points
      const p = g.attributes.position.clone(), q = g.attributes.normal.clone(); g.setAttribute('position', p); g.setAttribute('normal', q);
      for (let v = 0; v < l.n; v++) { const x = q.getX(v) * .5, y = q.getY(v), s = 1 / Math.hypot(x, y, 1); p.setZ(v, p.getZ(v) * cfg.wall); q.setXYZ(v, x * s, y * s, s); }
    }
    // constants per draw, stored as attributes with a huge divisor so that all kinds can share one material
    g.setAttribute('aBand', new THREE.InstancedBufferAttribute(new Float32Array(band(cfg, i, i === k.lods.length - 1)), 4, false, 1e6));
    g.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array([1 / k.height, cfg.sway, cfg.flutter, cfg.moss]), 4, false, 1e6));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, k.height / 2, 0), Math.hypot(k.radius, k.height / 2));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...k.min), new THREE.Vector3(...k.max));
    return g;
  }
  const solid = (g) => { // same buffers, no distance fade (obstacles, shadow casters)
    const s = new THREE.BufferGeometry();
    for (const a of ['position', 'uv', 'normal', 'aCol', 'aKind']) s.setAttribute(a, g.attributes[a]);
    s.setIndex(g.index); s.setAttribute('aBand', new THREE.InstancedBufferAttribute(new Float32Array([-2, -1, 1e6, 2e6]), 4, false, 1e6));
    s.boundingSphere = g.boundingSphere; s.boundingBox = g.boundingBox;
    return s;
  };
  const holes = (g, share) => { // the roof trees leave gaps of a few metres in their shadow: sun patches and shafts in the hall
    const p = g.attributes.position.array, l = g.attributes.aCol.array, i = g.index.array, keep = [], h = (v) => Math.floor(v / 2.6);
    for (let k = 0; k < i.length; k += 3) { const a = i[k], q = Math.sin(h(p[a * 3]) * 127.1 + h(p[a * 3 + 2]) * 311.7) * 43758.5453; if (l[a * 4 + 3] < meta.leaf0 || q - Math.floor(q) > share) keep.push(i[k], i[k + 1], i[k + 2]); }
    const s = solid(g); s.setIndex(new THREE.BufferAttribute(new Uint16Array(keep), 1)); return s;
  };
  for (const id of ids) { const g = kinds[id].geo; kinds[id].solid = solid(LOD[id].wall ? geometry(bin, meta.kinds[id].lods[0], meta.kinds[id], { ...LOD[id], wall: 0 }, 0) : g[0]); const far = g[Math.min(1, g.length - 1)]; kinds[id].shadow = LOD[id].gap ? holes(far, LOD[id].gap) : solid(far); }

  function instanced(geo, mat, cap, group, extra) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.userData.range = { start: 0, count: 0 };
    if (extra) { m.geometry = geo.clone(); m.geometry.setAttribute('aRow', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage)); m.userData.row = { start: 0, count: 0 }; }
    group.add(m);
    return m;
  }
  function flush(m, count) {
    m.count = count; if (!count) return;
    const a = m.instanceMatrix, r = m.userData.range; r.count = count * 16; a.updateRanges.length = 0; a.updateRanges.push(r); a.needsUpdate = true;
    if (m.userData.row) { const b = m.geometry.attributes.aRow, q = m.userData.row; q.count = count; b.updateRanges.length = 0; b.updateRanges.push(q); b.needsUpdate = true; }
  }

  function scatter(group, kindId, arr) {
    const kind = kinds[kindId]; if (!kind) throw new Error('flora: unknown kind ' + kindId);
    const count = arr.length / 5 | 0;
    if (!count) return { kind: kindId, count };
    let G = groups.get(group); if (!G) groups.set(group, G = { items: new Map(), imp: null, impTotal: 0, dirty: true, eye: new THREE.Vector3(1e9, 0, 0), dir: new THREE.Vector3() });
    let it = G.items.get(kindId); if (!it) G.items.set(kindId, it = { kind, total: 0, cap: 0, chunks: [], mesh: [], shadow: null, n: [0, 0, 0] });
    const cells = new Map();
    for (let i = 0; i < count; i++) { const key = Math.floor(arr[i * 5] / CHUNK) + ',' + Math.floor(arr[i * 5 + 2] / CHUNK); let c = cells.get(key); if (!c) cells.set(key, c = []); c.push(i); }
    for (const list of cells.values()) {
      const M = new Float32Array(list.length * 16), I = new Float32Array(list.length); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, sm = 0;
      list.forEach((i, k) => {
        const x = arr[i * 5], y = arr[i * 5 + 1], z = arr[i * 5 + 2], a = arr[i * 5 + 3], s = arr[i * 5 + 4], c = Math.cos(a) * s, d = Math.sin(a) * s;
        M.set([c, 0, -d, 0, 0, s, 0, 0, d, 0, c, 0, x, y, z, 1], k * 16); I[k] = 1 / Math.min(1.25, Math.max(.4, s));
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y + kind.height * s); z0 = Math.min(z0, z); z1 = Math.max(z1, z); sm = Math.max(sm, s);
      });
      it.chunks.push({ M, I, n: list.length, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + kind.radius * sm });
    }
    it.chunks.sort((a, b) => b.z - a.z); // travel is toward -Z, so this is front to back
    it.total += count; G.dirty = true;
    if (it.total > it.cap) {
      it.cap = Math.max(it.total, Math.ceil(it.cap * 1.5));
      for (const m of it.mesh) { group.remove(m); m.dispose(); }
      if (it.shadow) { group.remove(it.shadow); it.shadow.dispose(); }
      it.mesh = kind.geo.map((g) => instanced(g, material, it.cap, group));
      if (kind.cfg.sh) {
        const s = it.shadow = instanced(kind.shadow, material, it.cap, group); // drawn in the shadow pass only
        s.castShadow = true; s.customDepthMaterial = material.userData.depth; s.name = 'flora-shadow';
        s.onBeforeShadow = (r, o, c, shadowCamera) => { s.count = shadowCamera.right > 160 ? s.userData.far : s.userData.n; }; s.onAfterShadow = () => { s.count = 0; };
        s.userData.n = s.userData.far = 0;
      }
    }
    if (kind.cfg.imp) {
      G.impTotal += count;
      if (!G.imp || G.impTotal > G.imp.instanceMatrix.count) {
        if (G.imp) { group.remove(G.imp); G.imp.geometry.dispose(); G.imp.dispose(); }
        G.imp = instanced(quad, impMaterial, Math.ceil(G.impTotal * 1.5), group, true); G.imp.receiveShadow = false;
      }
    }
    return { kind: kindId, count };
  }

  let nearM = new Float32Array(16 * 256); // casters that only the first cascade needs, appended after the others
  // Refill the instance lists: chunk frustum + distance test, then a LOD per instance. Bands overlap and dither in the shader.
  function rebuild(G, ls) {
    let ni = 0; const impM = G.imp?.instanceMatrix.array, impR = G.imp?.geometry.attributes.aRow.array;
    for (const it of G.items.values()) {
      const { kind } = it, { cfg } = kind, lods = it.mesh.length, n = it.n, end = cfg.end * ls * 1.25 + 3; let ns = 0, nn = 0; n[0] = n[1] = n[2] = 0;
      const shM = it.shadow?.instanceMatrix.array, sh = cfg.sh;
      for (const c of it.chunks) {
        const cx = c.x - eye.x, cy = c.y - eye.y, cz = c.z - eye.z, dc = Math.sqrt(cx * cx + cy * cy + cz * cz) - c.r;
        if (dc > end) continue;
        sphere.center.set(c.x, c.y, c.z); sphere.radius = c.r + MARGIN;
        const vis = frustum.intersectsSphere(sphere);
        if (!vis && dc > sh) continue;
        const M = c.M;
        for (let i = 0; i < c.n; i++) {
          const o = i * 16, dx = M[o + 12] - eye.x, dy = M[o + 13] - eye.y, dz = M[o + 14] - eye.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const q0 = d * c.I[i]; // small plants change level earlier
          if (shM && q0 < sh) {
            const near = d + kind.radius / c.I[i] < 46; let q = (near ? nn++ : ns++) * 16; // the second cascade starts about 50 m away
            if (near && q + 16 > nearM.length) { const a = new Float32Array(nearM.length * 2); a.set(nearM); nearM = a; }
            const dst = near ? nearM : shM; for (let k = 0; k < 16; k++) dst[q + k] = M[o + k];
          }
          if (!vis || d > end) continue;
          for (let l = 0; l < lods; l++) {
            if (l && q0 < cfg.d[l - 1] * .92 * ls - 3) break;
            if (l < cfg.d.length && q0 > cfg.d[l] * 1.08 * ls + 3) continue;
            const q = n[l]++ * 16, dst = it.mesh[l].instanceMatrix.array; for (let k = 0; k < 16; k++) dst[q + k] = M[o + k];
          }
          if (cfg.imp && q0 > cfg.d[cfg.d.length - 1] * .92 * ls - 3) { const q = ni * 16; for (let k = 0; k < 16; k++) impM[q + k] = M[o + k]; impR[ni++] = kind.row; }
        }
      }
      for (let l = 0; l < lods; l++) flush(it.mesh[l], n[l]);
      if (it.shadow) { for (let k = 0; k < nn * 16; k++) shM[ns * 16 + k] = nearM[k]; flush(it.shadow, ns + nn); it.shadow.userData.far = ns; it.shadow.userData.n = ns + nn; it.shadow.count = 0; it.shadow.visible = ns + nn > 0; }
    }
    if (G.imp) flush(G.imp, ni);
  }

  const flora = {
    kinds, scatter,
    materials: [material, single, impMaterial], // for whoever patches lighting or fog
    setStone(c, wood) { shared.uStone.value.set(...(c ?? [0, 0, 0]), c ? 1 : 0); shared.uWood.value.set(...(wood ?? [0, 0, 0]), wood ? 1 : 0); }, // scanned rocks take the colour of the local stone, dead wood that of sun-bleached trunks, linear rgb
    lodScale: 1, // < 1 pulls every LOD switch closer (adaptive quality)
    update(dt, camera, wind) { // wind: { x, z } in m/s, optional
      shared.uTime.value = (shared.uTime.value + dt) % 3600;
      const wx = wind?.x ?? 2.5, wz = wind?.z ?? 1.5; shared.uWind.value.set(wx / 8, wz / 8);
      camera.updateMatrixWorld(); eye.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir); shared.uEye.value.copy(eye);
      const ls = shared.uLod.value = flora.lodScale * Math.min(1.6, Math.max(.6, 1.73 / Math.tan((camera.fov ?? 60) * Math.PI / 360) / 3)); let ready = false;
      for (const [group, G] of groups) {
        if (!group.visible || !group.parent) continue;
        if (!G.dirty && G.ls === ls && G.eye.distanceToSquared(eye) < REBUILD_MOVE ** 2 && G.dir.dot(dir) > REBUILD_COS) continue;
        if (!ready) { frustum.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ready = true; }
        G.dirty = false; G.ls = ls; G.eye.copy(eye); G.dir.copy(dir); rebuild(G, ls);
      }
    },
    disposeGroup(group) {
      const G = groups.get(group); if (!G) return;
      for (const it of G.items.values()) { for (const m of it.mesh) { group.remove(m); m.dispose(); } if (it.shadow) { group.remove(it.shadow); it.shadow.dispose(); } }
      if (G.imp) { group.remove(G.imp); G.imp.geometry.dispose(); G.imp.dispose(); }
      groups.delete(group);
    },
    // Takes away the plants of a group between two world z: what they grew on is broken. on(x, y, z) for each.
    uproot(group, z0, z1, on) {
      const G = groups.get(group); if (!G) return;
      for (const it of G.items.values()) for (const c of it.chunks) { if (c.z + c.r < z0 || c.z - c.r > z1) continue; for (let i = 0; i < c.n; i++) { const o = i * 16, M = c.M, z = M[o + 14]; if (z > z0 && z < z1 && M[o + 5]) { on?.(M[o + 12], M[o + 13], z); M.fill(0, o, o + 11); G.dirty = true; } } }
    },
    obstacleMesh(kindId) {
      const m = new THREE.Mesh(kinds[kindId].solid, single); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = single.userData.depth; // own material: sharing one with the instanced meshes makes three switch programs every frame
      return m;
    },
  };
  return flora;
}
