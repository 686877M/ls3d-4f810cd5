#!/usr/bin/env node
'use strict';
/* Rev 34 F681-3153 loop infield correction + IN08 white gravel & rip-rap:
 *  - Per F681-3153 (2022-07-21):
 *      * IN02 & IN05 = full cloverleafs -> loop infields UNPLANTED in Phase 1
 *      * IN04 = parclo -> loop infields UNPLANTED in Phase 1
 *      * IN06 = ONLY interchange with two real roundabouts
 *      * IN08 = parclo -> loop infields FULLY PLANTED + 100 mm white gravel
 *               (20-40 mm) + rip-rap
 *  - Filters loop planting bands strictly to IN08 bounds (removes invented
 *    Phase 1 loop bands from IN02/IN04/IN05/X1).
 *  - Builds toggleable IN08 white gravel (100 mm thick, 20-40 mm aggregate color)
 *    & rip-rap rock layer along IN08 outer edges clear of paved roads/kerbs.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

// IN08 bounding box from rr_ic_IN08.glb.gz (x: 942..3414, z: -6279..-4376)
const IN08_BBOX = { x0: 940, x1: 3420, z0: -6285, z1: -4370 };
const inIN08 = (x, z) => x >= IN08_BBOX.x0 && x <= IN08_BBOX.x1 && z >= IN08_BBOX.z0 && z <= IN08_BBOX.z1;

function loadGlb(f) {
  let b = fs.readFileSync(f);
  if (f.endsWith('.gz')) b = zlib.gunzipSync(b);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
  const bin = b.subarray(28 + n);
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView];
    const k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const spec = { 5125: ['readUInt32LE', 4], 5126: ['readFloatLE', 4] }[a.componentType];
    const st = v.byteStride || spec[1] * k, o = [];
    for (let q = 0; q < a.count; q++) {
      const r = [];
      for (let c = 0; c < k; c++) r.push(bin[spec[0]]((v.byteOffset || 0) + (a.byteOffset || 0) + q * st + c * spec[1]));
      o.push(r);
    }
    return o;
  };
  return { j, acc };
}

function saveIndexedGlb(prims, materials, generator = 'rr_r34_infields_gravel') {
  const parts = [], bvs = [], accs = [], nodes = [], meshes = [];
  let off = 0;
  const push = (buf, target) => {
    const pad = (4 - (buf.length % 4)) % 4;
    parts.push(buf, Buffer.alloc(pad));
    bvs.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}) });
    off += buf.length + pad;
    return bvs.length - 1;
  };
  for (const p of prims) {
    if (!p.indices.length) continue;
    const pos = new Float32Array(p.verts.length * 3);
    const nrm = new Float32Array(p.verts.length * 3);
    const idx = new Uint32Array(p.indices);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.verts.length; i++) {
      const v = p.verts[i];
      pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2];
      for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], v[c]); mx[c] = Math.max(mx[c], v[c]); }
    }
    for (let k = 0; k < idx.length; k += 3) {
      const a = p.verts[idx[k]], b = p.verts[idx[k + 1]], c = p.verts[idx[k + 2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (let q = 0; q < 3; q++) { const vi = idx[k + q] * 3; nrm[vi] += nx; nrm[vi + 1] += ny; nrm[vi + 2] += nz; }
    }
    for (let i = 0; i < p.verts.length; i++) {
      const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
      if (l > 1e-6) { nrm[i * 3] /= l; nrm[i * 3 + 1] /= l; nrm[i * 3 + 2] /= l; } else { nrm[i * 3 + 1] = 1; }
    }
    const aPos = accs.push({ bufferView: push(Buffer.from(pos.buffer), 34962), componentType: 5126, count: p.verts.length, type: 'VEC3', min: mn.map((x) => +x.toFixed(3)), max: mx.map((x) => +x.toFixed(3)) }) - 1;
    const aNrm = accs.push({ bufferView: push(Buffer.from(nrm.buffer), 34962), componentType: 5126, count: p.verts.length, type: 'VEC3' }) - 1;
    const aIdx = accs.push({ bufferView: push(Buffer.from(idx.buffer), 34963), componentType: 5125, count: idx.length, type: 'SCALAR' }) - 1;
    meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNrm }, indices: aIdx, material: p.mat }] });
    nodes.push({ name: p.name, mesh: meshes.length - 1 });
  }
  const j = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors: accs, bufferViews: bvs, buffers: [{ byteLength: off }] };
  let s = Buffer.from(JSON.stringify(j));
  s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]);
  const bin = Buffer.concat(parts);
  const h = Buffer.alloc(20);
  h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + bin.length, 8); h.writeUInt32LE(s.length, 12); h.write('JSON', 16);
  const h3 = Buffer.alloc(8); h3.writeUInt32LE(bin.length, 0); h3.write('BIN\0', 4);
  return Buffer.concat([h, s, h3, bin]);
}

const outDir = args.outdir;
fs.mkdirSync(outDir, { recursive: true });

// 1) Filter rr_loops_planting_r33.glb.gz strictly to IN08 (only interchange w/ fully planted Phase 1 loop infields)
const src = loadGlb(args.loops);
const prims = [];
const keptByNode = {}, droppedByNode = {};
for (const nd of src.j.nodes) {
  const p = src.j.meshes[nd.mesh].primitives[0];
  const P = src.acc(p.attributes.POSITION);
  const I = src.acc(p.indices).map((x) => x[0]);
  const vmap = new Map(), verts = [], indices = [];
  const addV = (i) => { let id = vmap.get(i); if (id == null) { id = verts.length; verts.push(P[i]); vmap.set(i, id); } return id; };
  let kept = 0, dropped = 0;
  for (let k = 0; k < I.length; k += 3) {
    const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
    const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
    if (inIN08(cx, cz)) { indices.push(addV(I[k]), addV(I[k + 1]), addV(I[k + 2])); kept++; }
    else dropped++;
  }
  keptByNode[nd.name] = kept; droppedByNode[nd.name] = dropped;
  prims.push({ name: 'IN08_' + nd.name, verts, indices, mat: p.material });
}
const loopsGz = zlib.gzipSync(saveIndexedGlb(prims, src.j.materials, 'rr_r34_infields_gravel (IN08 Phase 1 planted only)'), { level: 9 });
fs.writeFileSync(path.join(outDir, 'rr_loops_in08_r34.glb.gz'), loopsGz);

// 2) Build IN08 white gravel (100 mm thick, 20-40 mm aggregate) & rip-rap bands along IN08 outer edges
const edgeData = JSON.parse(fs.readFileSync(args.edges, 'utf8'));
const gVerts = [], gIdx = [], rVerts = [], rIdx = [];
const addSeg = (V, I, ax, ay, az, bx, by, bz, nx, nz, off0, off1, h0, h1) => {
  const base = V.length;
  V.push(
    [ax + nx * off0, ay + h0, az + nz * off0],
    [ax + nx * off1, ay + h0, az + nz * off1],
    [bx + nx * off1, by + h0, bz + nz * off1],
    [bx + nx * off0, by + h0, bz + nz * off0],
    [ax + nx * off0, ay + h1, az + nz * off0],
    [ax + nx * off1, ay + h1, az + nz * off1],
    [bx + nx * off1, by + h1, bz + nz * off1],
    [bx + nx * off0, by + h1, bz + nz * off0],
  );
  I.push(base+4, base+5, base+6, base+4, base+6, base+7, base+0, base+4, base+7, base+0, base+7, base+3, base+1, base+2, base+6, base+1, base+6, base+5);
};
let gSegs = 0, rSegs = 0;
const seen = new Set();
for (const e of edgeData.edges) {
  if (e.ic !== 'IN08') continue;
  const mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2;
  const k = Math.floor(mx / 6) + ',' + Math.floor(mz / 6);
  if (seen.has(k)) continue; seen.add(k);
  // 100 mm white gravel (20-40 mm) band estimated outside kerb (0.25..1.85 m)
  addSeg(gVerts, gIdx, e.ax, e.ay, e.az, e.bx, e.by, e.bz, e.nx, e.nz, 0.25, 1.85, 0.00, 0.10);
  gSegs++;
  // Rip-rap stone apron along outer embankment toe (estimated 5.2..6.6 m outside edge)
  addSeg(rVerts, rIdx, e.ax, e.ay, e.az, e.bx, e.by, e.bz, e.nx, e.nz, 5.20, 6.60, -0.15, 0.12);
  rSegs++;
}
const grGz = zlib.gzipSync(saveIndexedGlb([
  { name: 'IN08_white_gravel_100mm_20_40mm_est', verts: gVerts, indices: gIdx, mat: 0 },
  { name: 'IN08_riprap_estimated', verts: rVerts, indices: rIdx, mat: 1 },
], [
  { name: 'white_gravel_20_40mm_100mm', pbrMetallicRoughness: { baseColorFactor: [0.89, 0.88, 0.85, 1], metallicFactor: 0, roughnessFactor: 0.96 }, doubleSided: true },
  { name: 'riprap_stone_in08', pbrMetallicRoughness: { baseColorFactor: [0.58, 0.56, 0.53, 1], metallicFactor: 0, roughnessFactor: 0.95 }, doubleSided: true },
], 'rr_r34_infields_gravel (IN08 white gravel + rip-rap, extent estimated)'), { level: 9 });
fs.writeFileSync(path.join(outDir, 'rr_in08_gravel_riprap_r34.glb.gz'), grGz);

console.log(JSON.stringify({
  in08_loops_kept_tris: keptByNode,
  non_in08_loops_removed_tris: droppedByNode,
  loops_in08_gz_bytes: loopsGz.length,
  in08_white_gravel_segs: gSegs,
  in08_riprap_segs: rSegs,
  gravel_riprap_gz_bytes: grGz.length,
}, null, 2));
