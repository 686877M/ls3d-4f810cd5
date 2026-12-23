#!/usr/bin/env node
'use strict';
/* Builds the textured Section B sand GLB and cuts sand triangles out beneath
 * real planting-bed footprints so sand never sits under planting beds.
 * Uses only the local assets staged from projects/rr and regional_ring_road.toxp. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

// --- Minimal PNG encoder (RGB, no external dependencies) ---
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function makeSandPng(size = 128) {
  const raw = Buffer.alloc(size * (1 + size * 3));
  let seed = 133791;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 3);
    raw[row] = 0;
    const ripple = Math.sin((y / size) * Math.PI * 10) * 6;
    for (let x = 0; x < size; x++) {
      const wave = Math.sin(((x + y * 0.4) / size) * Math.PI * 6) * 4;
      const grain = (rnd() - 0.5) * 14;
      const d = ripple + wave + grain;
      const idx = row + 1 + x * 3;
      raw[idx] = Math.max(0, Math.min(255, Math.round(202 + d)));
      raw[idx + 1] = Math.max(0, Math.min(255, Math.round(166 + d * 0.85)));
      raw[idx + 2] = Math.max(0, Math.min(255, Math.round(112 + d * 0.65)));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function loadGlb(file) {
  let b = fs.readFileSync(file);
  if (file.endsWith('.gz')) b = zlib.gunzipSync(b);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
  const bin = b.subarray(28 + n);
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView];
    const k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const spec = {
      5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255],
      5122: ['readInt16LE', 2, 32767], 5123: ['readUInt16LE', 2, 65535],
      5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1],
    }[a.componentType];
    const st = v.byteStride || spec[1] * k;
    const out = [];
    for (let q = 0; q < a.count; q++) {
      const r = [];
      for (let c = 0; c < k; c++) {
        let x = bin[spec[0]]((v.byteOffset || 0) + (a.byteOffset || 0) + q * st + c * spec[1]);
        if (a.normalized) x = Math.max(-1, x / spec[2]);
        r.push(x);
      }
      out.push(r);
    }
    return out;
  };
  return { j, acc };
}

function saveGlb(prims, materials, pngBuf) {
  const parts = [], bvs = [], accs = [], nodes = [], meshes = [];
  let off = 0;
  const push = (buf, target) => {
    const pad = (4 - (buf.length % 4)) % 4;
    parts.push(buf, Buffer.alloc(pad));
    const bv = { buffer: 0, byteOffset: off, byteLength: buf.length };
    if (target) bv.target = target;
    bvs.push(bv);
    off += buf.length + pad;
    return bvs.length - 1;
  };
  for (const p of prims) {
    if (!p.tris.length) continue;
    const pos = new Float32Array(p.tris.length * 9);
    const nrm = new Float32Array(p.tris.length * 9);
    const uv = new Float32Array(p.tris.length * 6);
    const idx = new Uint32Array(p.tris.length * 3);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let t = 0; t < p.tris.length; t++) {
      const q = p.tris[t];
      const u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]];
      const v = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
      let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      for (let c = 0; c < 3; c++) {
        const pt = q[c], vi = t * 3 + c;
        pos[vi * 3] = pt[0]; pos[vi * 3 + 1] = pt[1]; pos[vi * 3 + 2] = pt[2];
        nrm[vi * 3] = nx; nrm[vi * 3 + 1] = ny; nrm[vi * 3 + 2] = nz;
        uv[vi * 2] = pt[0] / 8.0; uv[vi * 2 + 1] = pt[2] / 8.0;
        idx[vi] = vi;
        for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pt[k]); mx[k] = Math.max(mx[k], pt[k]); }
      }
    }
    const aPos = accs.push({ bufferView: push(Buffer.from(pos.buffer), 34962), componentType: 5126, count: p.tris.length * 3, type: 'VEC3', min: mn, max: mx }) - 1;
    const aNrm = accs.push({ bufferView: push(Buffer.from(nrm.buffer), 34962), componentType: 5126, count: p.tris.length * 3, type: 'VEC3' }) - 1;
    const aUv = accs.push({ bufferView: push(Buffer.from(uv.buffer), 34962), componentType: 5126, count: p.tris.length * 3, type: 'VEC2' }) - 1;
    const aIdx = accs.push({ bufferView: push(Buffer.from(idx.buffer), 34963), componentType: 5125, count: p.tris.length * 3, type: 'SCALAR' }) - 1;
    meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNrm, TEXCOORD_0: aUv }, indices: aIdx, material: p.mat }] });
    nodes.push({ name: p.name, mesh: meshes.length - 1 });
  }
  const j = {
    asset: { version: '2.0', generator: 'rr_quality_sand r30' },
    scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes, meshes, materials, accessors: accs, bufferViews: bvs, buffers: [{ byteLength: 0 }],
  };
  if (pngBuf) {
    const bvImg = push(pngBuf);
    j.images = [{ mimeType: 'image/png', bufferView: bvImg }];
    j.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
    j.textures = [{ source: 0, sampler: 0 }];
  }
  j.buffers[0].byteLength = off;
  let s = Buffer.from(JSON.stringify(j));
  s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]);
  const bin = Buffer.concat(parts);
  const h = Buffer.alloc(20);
  h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + bin.length, 8); h.writeUInt32LE(s.length, 12); h.write('JSON', 16);
  const h3 = Buffer.alloc(8); h3.writeUInt32LE(bin.length, 0); h3.write('BIN\0', 4);
  return Buffer.concat([h, s, h3, bin]);
}

// Build fast 2D spatial grid of real planting-bed triangles to carve sand out below beds
function pointInTri2D(px, pz, t) {
  const [a, b, c] = t;
  const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
  if (Math.abs(d) < 1e-8) return false;
  const u = ((b[2] - c[2]) * (px - c[0]) + (c[0] - b[0]) * (pz - c[2])) / d;
  const v = ((c[2] - a[2]) * (px - c[0]) + (a[0] - c[0]) * (pz - c[2])) / d;
  return u >= -0.001 && v >= -0.001 && u + v <= 1.001;
}

const CELL = 8;
const bedGrid = new Map();
const addBedTri = (t) => {
  const x0 = Math.floor(Math.min(t[0][0], t[1][0], t[2][0]) / CELL);
  const x1 = Math.floor(Math.max(t[0][0], t[1][0], t[2][0]) / CELL);
  const z0 = Math.floor(Math.min(t[0][2], t[1][2], t[2][2]) / CELL);
  const z1 = Math.floor(Math.max(t[0][2], t[1][2], t[2][2]) / CELL);
  for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) {
    const key = i + ',' + k;
    let arr = bedGrid.get(key);
    if (!arr) { arr = []; bedGrid.set(key, arr); }
    arr.push(t);
  }
};
const insideBed = (x, z) => {
  const list = bedGrid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
  if (!list) return false;
  for (let i = 0; i < list.length; i++) if (pointInTri2D(x, z, list[i])) return true;
  return false;
};

const plant = loadGlb(args.planting);
let bedTris = 0;
for (const nd of plant.j.nodes) {
  if (!nd.name || !nd.name.startsWith('حوض ')) continue;
  const p = plant.j.meshes[nd.mesh].primitives[0];
  const P = plant.acc(p.attributes.POSITION);
  const I = p.indices != null ? plant.acc(p.indices).map((x) => x[0]) : P.map((_, k) => k);
  for (let k = 0; k < I.length; k += 3) {
    const t = [P[I[k]], P[I[k + 1]], P[I[k + 2]]];
    // Skip tiny vertical faces when building horizontal bed footprint mask
    const area2 = Math.abs((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2]));
    if (area2 < 0.02) continue;
    addBedTri(t);
    bedTris++;
  }
}

const sec = loadGlb(args.section);
const outSand = [], outTie = [], outEmb = [], outEnd = [];
let removedForBeds = 0, keptSand = 0;
for (const nd of sec.j.nodes) {
  const p = sec.j.meshes[nd.mesh].primitives[0];
  const P = sec.acc(p.attributes.POSITION);
  const I = p.indices != null ? sec.acc(p.indices).map((x) => x[0]) : P.map((_, k) => k);
  for (let k = 0; k < I.length; k += 3) {
    const t = [P[I[k]], P[I[k + 1]], P[I[k + 2]]];
    if (nd.name === 'new_sand_strip') {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3;
      const cz = (t[0][2] + t[1][2] + t[2][2]) / 3;
      // Drop sand triangles whose centroid lies inside a real planting bed
      if (insideBed(cx, cz)) { removedForBeds++; continue; }
      keptSand++;
      outSand.push(t);
    } else if (nd.name === 'new_tie_in_estimated') {
      outTie.push(t);
    } else if (nd.name === 'new_embankment_1V2H_estimated') {
      outEmb.push(t);
    } else if (nd.name === 'new_end_slope_1V3H_estimated') {
      outEnd.push(t);
    }
  }
}

const sandPng = makeSandPng(128);
const materials = [
  { name: 'sand_desert_textured', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.96 }, doubleSided: true },
  { name: 'fill_estimated_1V3H_1V2H', pbrMetallicRoughness: { baseColorFactor: [0.68, 0.54, 0.35, 1], metallicFactor: 0, roughnessFactor: 0.97 }, doubleSided: true },
];
const glb = saveGlb([
  { name: 'section_b_sand_strip', tris: outSand, mat: 0 },
  { name: 'section_b_tie_in_estimated', tris: outTie, mat: 1 },
  { name: 'section_b_embankment_1V2H_estimated', tris: outEmb, mat: 1 },
  { name: 'section_b_end_slope_1V3H_estimated', tris: outEnd, mat: 1 },
], materials, sandPng);

fs.writeFileSync(args.out, glb);
fs.writeFileSync(args.out + '.gz', zlib.gzipSync(glb, { level: 9 }));
console.log(JSON.stringify({
  bed_footprint_tris: bedTris,
  sand_kept_tris: keptSand,
  sand_removed_under_planting_beds: removedForBeds,
  tie_in_tris: outTie.length,
  embankment_tris: outEmb.length,
  end_slope_tris: outEnd.length,
  glb_bytes: glb.length,
  gz_bytes: fs.statSync(args.out + '.gz').size,
}, null, 2));
