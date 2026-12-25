// node simplify.mjs verts(f32 pos3 nor3 uv2) indices(u32) targetTris maxError out : meshoptimizer decimation for the scans
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from '../../../node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js';
await S.ready;
const [, , vf, inf, target, err, out] = process.argv;
const b = readFileSync(vf), v = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const c = readFileSync(inf), idx = new Uint32Array(c.buffer.slice(c.byteOffset, c.byteOffset + c.length));
const n = v.length / 8, pos = new Float32Array(n * 3), att = new Float32Array(n * 5);
for (let i = 0; i < n; i++) { pos.set(v.subarray(i * 8, i * 8 + 3), i * 3); att.set(v.subarray(i * 8 + 3, i * 8 + 8), i * 5); }
let [r, e] = S.simplifyWithAttributes(idx, pos, 3, att, 5, [.3, .3, .3, .2, .2], null, target * 3, +err);
if (r.length > target * 3.6) [r, e] = S.simplifyWithAttributes(idx, pos, 3, att, 5, [.02, .02, .02, .01, .01], null, target * 3, 1);
writeFileSync(out, r); console.log(`simplify ${idx.length / 3} -> ${r.length / 3} err ${e.toFixed(4)}`);
