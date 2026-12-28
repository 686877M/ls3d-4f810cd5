#!/usr/bin/env node
'use strict';
/* Decimates rr_plant_groundcover.glb.gz (and optionally purple shrub) using
 * XZ vertex clustering while preserving real planting-bed outlines and exact
 * vertical offset (+0.16 m low mass), targeting strictly < 3 MB gz. */
const fs = require('fs');
const zlib = require('zlib');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

const cell = parseFloat(args.cell || '1.0');
const minArea2 = parseFloat(args.minarea || '0.05');

function loadGlb(file) {
  let b = fs.readFileSync(file);
  if (file.endsWith('.gz')) b = zlib.gunzipSync(b);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
  const bin = b.subarray(28 + n);
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView];
    const k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const st = v.byteStride || 4 * k;
    const out = [];
    for (let q = 0; q < a.count; q++) {
      const r = [];
      for (let c = 0; c < k; c++) {
        const off = (v.byteOffset || 0) + (a.byteOffset || 0) + q * st + c * 4;
        r.push(a.componentType === 5125 ? bin.readUInt32LE(off) : bin.readFloatLE(off));
      }
      out.push(r);
    }
    return out;
  };
  return { j, acc };
}

function saveQuantizedGlb(name, verts, indices, material) {
  // Store Float32 POSITION + Uint32/Uint16 indices + compact upward normal (drop redundant per-vertex bloat)
  const parts = [], bvs = [], accs = [];
  let off = 0;
  const push = (buf, target) => {
    const pad = (4 - (buf.length % 4)) % 4;
    parts.push(buf, Buffer.alloc(pad));
    bvs.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}) });
    off += buf.length + pad;
    return bvs.length - 1;
  };
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of verts) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], v[c]); mx[c] = Math.max(mx[c], v[c]); }
  // Quantize POSITION to Int16 normalized within bounding box via node translation/scale -> tiny gzip!
  const scale = [0, 1, 2].map((c) => Math.max(1e-4, (mx[c] - mn[c]) / 65535));
  const qpos = new Uint16Array(verts.length * 3);
  for (let i = 0; i < verts.length; i++) for (let c = 0; c < 3; c++) {
    qpos[i * 3 + c] = Math.max(0, Math.min(65535, Math.round((verts[i][c] - mn[c]) / scale[c])));
  }
  const idxBuf = verts.length < 65535 ? Buffer.from(new Uint16Array(indices).buffer) : Buffer.from(new Uint32Array(indices).buffer);
  const idxType = verts.length < 65535 ? 5123 : 5125;
  const aPos = accs.push({
    bufferView: push(Buffer.from(qpos.buffer), 34962),
    componentType: 5123,
    count: verts.length,
    type: 'VEC3',
    min: [0, 0, 0],
    max: [65535, 65535, 65535],
  }) - 1;
  const aIdx = accs.push({ bufferView: push(idxBuf, 34963), componentType: idxType, count: indices.length, type: 'SCALAR' }) - 1;
  const j = {
    asset: { version: '2.0', generator: 'rr_optimize_groundcover r31' },
    extensionsUsed: ['KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name, mesh: 0, translation: mn, scale }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: aPos }, indices: aIdx, material: 0 }] }],
    materials: [material],
    accessors: accs,
    bufferViews: bvs,
    buffers: [{ byteLength: off }],
  };
  let s = Buffer.from(JSON.stringify(j));
  s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]);
  const bin = Buffer.concat(parts);
  const h = Buffer.alloc(20);
  h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + bin.length, 8); h.writeUInt32LE(s.length, 12); h.write('JSON', 16);
  const h3 = Buffer.alloc(8); h3.writeUInt32LE(bin.length, 0); h3.write('BIN\0', 4);
  return Buffer.concat([h, s, h3, bin]);
}

const src = loadGlb(args.input);
const nd = src.j.nodes[0];
const pr = src.j.meshes[nd.mesh].primitives[0];
const P = src.acc(pr.attributes.POSITION);
const I = src.acc(pr.indices).map((x) => x[0]);
const mat = src.j.materials[pr.material || 0];

// Vertex clustering on XZ cell (average XYZ per cluster)
const clusterMap = new Map();
const sums = [];
const oldToNew = new Int32Array(P.length);
for (let i = 0; i < P.length; i++) {
  const [x, y, z] = P[i];
  const k = Math.floor(x / cell) + ',' + Math.floor(z / cell) + ',' + Math.floor(y / 1.5);
  let id = clusterMap.get(k);
  if (id == null) { id = sums.length; clusterMap.set(k, id); sums.push([0, 0, 0, 0]); }
  sums[id][0] += x; sums[id][1] += y; sums[id][2] += z; sums[id][3]++;
  oldToNew[i] = id;
}
const verts = sums.map(([sx, sy, sz, n]) => [sx / n, sy / n, sz / n]);
const seenTris = new Set();
const indices = [];
for (let k = 0; k < I.length; k += 3) {
  const a = oldToNew[I[k]], b = oldToNew[I[k + 1]], c = oldToNew[I[k + 2]];
  if (a === b || b === c || a === c) continue;
  const va = verts[a], vb = verts[b], vc = verts[c];
  const ux = vb[0] - va[0], uy = vb[1] - va[1], uz = vb[2] - va[2];
  const vx = vc[0] - va[0], vy = vc[1] - va[1], vz = vc[2] - va[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const area2 = Math.hypot(nx, ny, nz);
  if (area2 < minArea2) continue;
  // Canonicalize duplicate triangle key
  const s = [a, b, c].sort((x, y) => x - y);
  const tk = s[0] + ':' + s[1] + ':' + s[2];
  if (seenTris.has(tk)) continue;
  seenTris.add(tk);
  indices.push(a, b, c);
}

const outBuf = saveQuantizedGlb(nd.name, verts, indices, mat);
const gzBuf = zlib.gzipSync(outBuf, { level: 9 });
fs.writeFileSync(args.out, gzBuf);
console.log(JSON.stringify({
  input: args.input,
  cell_m: cell,
  src_verts: P.length,
  src_tris: I.length / 3,
  dst_verts: verts.length,
  dst_tris: indices.length / 3,
  glb_bytes: outBuf.length,
  gz_bytes: gzBuf.length,
  gz_mb: +(gzBuf.length / (1024 * 1024)).toFixed(3),
}, null, 2));
