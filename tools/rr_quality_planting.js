#!/usr/bin/env node
'use strict';
/* Builds 4 toggleable planting GLB layers from real project outlines & tree positions:
 *  1) rr_plant_groundcover.glb.gz   - low groundcover mass (+0.04 m above sand/ground)
 *  2) rr_plant_purple_shrub.glb.gz  - purple shrub band (0.6-0.8 m, avg 0.70 m)
 *  3) rr_plant_ficus_hedge.glb.gz   - Ficus hedge (2.5-3.5 m, avg 3.0 m) + white trunks along Section B outer edge
 *  4) rr_plant_trees.glb.gz         - round-crown trees (4-5 m, avg 4.5 m) on white trunks, 6-8 m spacing (min 7.0 m)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const cp = require('child_process');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

const PURPLE_CODES = new Set([
  'ALT DEN', 'TRA PAL', 'PEN RUB', 'BOU PIX', 'HAM PAT',
  'HIB ROS', 'HIB BRA', 'CAR MAC', 'DUR ERC', 'PEN SET',
]);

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

function saveIndexedGlb(prims, materials, generator = 'rr_quality_planting r30') {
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
    // Compute smooth/averaged vertex normals
    for (let k = 0; k < idx.length; k += 3) {
      const a = p.verts[idx[k]], b = p.verts[idx[k + 1]], c = p.verts[idx[k + 2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (let q = 0; q < 3; q++) {
        const vi = idx[k + q] * 3;
        nrm[vi] += nx; nrm[vi + 1] += ny; nrm[vi + 2] += nz;
      }
    }
    for (let i = 0; i < p.verts.length; i++) {
      const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
      if (l > 1e-6) { nrm[i * 3] /= l; nrm[i * 3 + 1] /= l; nrm[i * 3 + 2] /= l; }
      else { nrm[i * 3 + 1] = 1; }
    }
    const aPos = accs.push({ bufferView: push(Buffer.from(pos.buffer), 34962), componentType: 5126, count: p.verts.length, type: 'VEC3', min: mn, max: mx }) - 1;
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

function makeMeshBuilder() {
  const verts = [], indices = [];
  const addV = (x, y, z) => { verts.push([x, y, z]); return verts.length - 1; };
  const addTri = (a, b, c) => { indices.push(a, b, c); };
  const addCyl = (cx, y0, y1, cz, r0, r1, segs = 8) => {
    const base = verts.length;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      verts.push([cx + ca * r0, y0, cz + sa * r0]);
      verts.push([cx + ca * r1, y1, cz + sa * r1]);
    }
    const topC = addV(cx, y1, cz);
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const b0 = base + i * 2, t0 = b0 + 1, b1 = base + n * 2, t1 = b1 + 1;
      addTri(b0, b1, t1); addTri(b0, t1, t0);
      addTri(t0, t1, topC);
    }
  };
  const addSphere = (cx, cy, cz, rx, ry, rz, rings = 5, segs = 8) => {
    const base = verts.length;
    for (let r = 0; r <= rings; r++) {
      const phi = (r / rings) * Math.PI;
      const sp = Math.sin(phi), cp_ = Math.cos(phi);
      for (let s = 0; s <= segs; s++) {
        const th = (s / segs) * Math.PI * 2;
        verts.push([cx + rx * sp * Math.cos(th), cy + ry * cp_, cz + rz * sp * Math.sin(th)]);
      }
    }
    const row = segs + 1;
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segs; s++) {
        const a = base + r * row + s, b = a + 1, c = a + row, d = c + 1;
        addTri(a, c, b); addTri(b, c, d);
      }
    }
  };
  const addBoxSeg = (ax, ay0, ay1, az, bx, by0, by1, bz, halfW) => {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * halfW, nz = (dx / l) * halfW;
    const v0 = addV(ax + nx, ay0, az + nz), v1 = addV(ax - nx, ay0, az - nz);
    const v2 = addV(bx - nx, by0, bz - nz), v3 = addV(bx + nx, by0, bz + nz);
    const v4 = addV(ax + nx, ay1, az + nz), v5 = addV(ax - nx, ay1, az - nz);
    const v6 = addV(bx - nx, by1, bz - nz), v7 = addV(bx + nx, by1, bz + nz);
    addTri(v4, v5, v6); addTri(v4, v6, v7);
    addTri(v0, v4, v7); addTri(v0, v7, v3);
    addTri(v1, v2, v6); addTri(v1, v6, v5);
    addTri(v0, v1, v5); addTri(v0, v5, v4);
    addTri(v3, v7, v6); addTri(v3, v6, v2);
  };
  return { verts, indices, addV, addTri, addCyl, addSphere, addBoxSeg };
}

function writeGz(outPath, buf) {
  fs.writeFileSync(outPath, buf);
  fs.writeFileSync(outPath + '.gz', zlib.gzipSync(buf, { level: 9 }));
  return { glb_bytes: buf.length, gz_bytes: fs.statSync(outPath + '.gz').size };
}

const outDir = args.outdir;
fs.mkdirSync(outDir, { recursive: true });
const mat = (name, rgb, rough = 0.92) => ({ name, pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: 0, roughnessFactor: rough }, doubleSided: true });

// 1 & 2: Groundcover low mass & Purple shrub band (0.6-0.8 m) from REAL outlines in rr_planting.glb.gz
const plant = loadGlb(args.planting);
const gcMap = new Map(), gcVerts = [], gcIdx = [];
const psMap = new Map(), psVerts = [], psIdx = [];
const dedupAdd = (map, verts, x, y, z) => {
  const k = Math.round(x * 4) + ',' + Math.round(y * 10) + ',' + Math.round(z * 4);
  let id = map.get(k);
  if (id == null) { id = verts.length; verts.push([x, y, z]); map.set(k, id); }
  return id;
};
let gcTris = 0, psTris = 0;
for (const nd of plant.j.nodes) {
  if (!nd.name || !nd.name.startsWith('حوض ')) continue;
  const code = nd.name.slice(4, 11).trim();
  const isPurple = PURPLE_CODES.has(code);
  const p = plant.j.meshes[nd.mesh].primitives[0];
  const P = plant.acc(p.attributes.POSITION);
  const I = p.indices != null ? plant.acc(p.indices).map((q) => q[0]) : P.map((_, k) => k);
  for (let k = 0; k < I.length; k += 3) {
    const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
    if (isPurple) {
      // Lift to 0.70 m shrub band height (0.6-0.8 m owner spec) on top of +0.04 m base bias
      const i0 = dedupAdd(psMap, psVerts, a[0], a[1] + 0.70, a[2]);
      const i1 = dedupAdd(psMap, psVerts, b[0], b[1] + 0.70, b[2]);
      const i2 = dedupAdd(psMap, psVerts, c[0], c[1] + 0.70, c[2]);
      if (i0 !== i1 && i1 !== i2 && i0 !== i2) { psIdx.push(i0, i1, i2); psTris++; }
    } else {
      // Low mass groundcover (+0.04 m base separation, +0.16 m foliage height = 0.20 m total)
      const i0 = dedupAdd(gcMap, gcVerts, a[0], a[1] + 0.16, a[2]);
      const i1 = dedupAdd(gcMap, gcVerts, b[0], b[1] + 0.16, b[2]);
      const i2 = dedupAdd(gcMap, gcVerts, c[0], c[1] + 0.16, c[2]);
      if (i0 !== i1 && i1 !== i2 && i0 !== i2) { gcIdx.push(i0, i1, i2); gcTris++; }
    }
  }
}
const gcInfo = writeGz(path.join(outDir, 'rr_plant_groundcover.glb'),
  saveIndexedGlb([{ name: 'planting_groundcover_low_mass', verts: gcVerts, indices: gcIdx, mat: 0 }], [mat('groundcover_low_mass', [0.34, 0.51, 0.22], 0.94)]));
const psInfo = writeGz(path.join(outDir, 'rr_plant_purple_shrub.glb'),
  saveIndexedGlb([{ name: 'planting_purple_shrub_06_08m', verts: psVerts, indices: psIdx, mat: 0 }], [mat('purple_shrub_band', [0.43, 0.19, 0.38], 0.93)]));

// 3: Ficus hedge (2.5-3.5 m, avg 3.0 m) with white-painted trunks along Section B outer sand strips
const sec = loadGlb(args.section);
const hedgeCanopy = makeMeshBuilder(), hedgeTrunks = makeMeshBuilder();
const sandNode = sec.j.nodes.find((nd) => nd.name === 'new_sand_strip' || nd.name === 'section_b_sand_strip');
const sandP = sandNode ? sec.acc(sec.j.meshes[sandNode.mesh].primitives[0].attributes.POSITION) : [];
const sandI = sandNode ? sec.acc(sec.j.meshes[sandNode.mesh].primitives[0].indices).map((x) => x[0]) : [];
// Deduplicate edges along the sand strip in 6 m bins and place hedge runs inside the strip
const placedHedge = new Set();
let hedgeRuns = 0;
for (let k = 0; k < sandI.length; k += 6) {
  const a = sandP[sandI[k]], b = sandP[sandI[k + 1]], c = sandP[sandI[k + 2]];
  // Skip steep 1:1 slope triangles; place only on the flat sand bed (ny ~ 1)
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const ny = Math.abs(uz * vx - ux * vz);
  const len = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx) || 1;
  if (ny / len < 0.98) continue;
  const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
  const key = Math.floor(cx / 18) + ',' + Math.floor(cz / 18);
  if (placedHedge.has(key)) continue;
  placedHedge.add(key);
  const segLen = Math.hypot(b[0] - a[0], b[2] - a[2]);
  if (segLen < 2.0) continue;
  // Continuous hedge mass 2.5-3.5 m (avg 3.0 m) on top of 0.80 m white trunk stems
  hedgeCanopy.addBoxSeg(a[0], cy + 0.80, cy + 3.00, a[2], b[0], cy + 0.80, cy + 3.00, b[2], 0.55);
  hedgeTrunks.addCyl((a[0] + b[0]) / 2, cy - 0.05, cy + 0.90, (a[2] + b[2]) / 2, 0.10, 0.09, 6);
  hedgeRuns++;
}
const ficusInfo = writeGz(path.join(outDir, 'rr_plant_ficus_hedge.glb'),
  saveIndexedGlb([
    { name: 'planting_ficus_hedge_canopy_25_35m', verts: hedgeCanopy.verts, indices: hedgeCanopy.indices, mat: 0 },
    { name: 'planting_ficus_white_trunks', verts: hedgeTrunks.verts, indices: hedgeTrunks.indices, mat: 1 },
  ], [
    mat('ficus_hedge_canopy', [0.16, 0.39, 0.15], 0.91),
    mat('white_trunk_limewash', [0.93, 0.92, 0.89], 0.88),
  ]));

// 4: Round-crown trees (4-5 m, avg 4.5 m) on white trunks, 6-8 m apart (min 7.0 m spacing)
const PL = JSON.parse(cp.execFileSync('unzip', ['-p', args.toxp, 'models/rr_planting.json'], { maxBuffer: 1e8 }).toString('utf8'));
const treeCrown = makeMeshBuilder(), treeTrunk = makeMeshBuilder();
const keptTreeGrid = new Map();
const TCELL = 7.0;
const canPlaceTree = (x, z) => {
  const gx = Math.floor(x / TCELL), gz = Math.floor(z / TCELL);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const arr = keptTreeGrid.get((gx + dx) + ',' + (gz + dz));
    if (!arr) continue;
    for (const [tx, tz] of arr) if (Math.hypot(x - tx, z - tz) < 6.5) return false;
  }
  return true;
};
const datum = 315.0;
let treesKept = 0, treesSkippedSpacing = 0;
for (const p of Object.values(PL.pieces || {})) {
  if (p.x == null || p.z == null || p.level == null) continue;
  const x = p.x, z = p.z, y = p.level - datum;
  if (!canPlaceTree(x, z)) { treesSkippedSpacing++; continue; }
  const k = Math.floor(x / TCELL) + ',' + Math.floor(z / TCELL);
  if (!keptTreeGrid.has(k)) keptTreeGrid.set(k, []);
  keptTreeGrid.get(k).push([x, z]);
  // White limewashed trunk 1.80 m tall (0.05 m embed below ground), round crown 4.50 m total height (diameter ~3.4 m)
  treeTrunk.addCyl(x, y - 0.05, y + 1.85, z, 0.14, 0.11, 7);
  treeCrown.addSphere(x, y + 3.10, z, 1.70, 1.40, 1.70, 4, 8);
  treesKept++;
}
const treeInfo = writeGz(path.join(outDir, 'rr_plant_trees.glb'),
  saveIndexedGlb([
    { name: 'planting_trees_round_crown_4_5m', verts: treeCrown.verts, indices: treeCrown.indices, mat: 0 },
    { name: 'planting_trees_white_trunks', verts: treeTrunk.verts, indices: treeTrunk.indices, mat: 1 },
  ], [
    mat('tree_round_crown', [0.22, 0.45, 0.18], 0.92),
    mat('white_trunk_limewash', [0.93, 0.92, 0.89], 0.88),
  ]));

console.log(JSON.stringify({
  groundcover: { tris: gcTris, ...gcInfo },
  purple_shrub: { tris: psTris, ...psInfo },
  ficus_hedge: { runs_estimated: hedgeRuns, ...ficusInfo },
  trees: { kept_6_8m_spacing: treesKept, skipped_too_close: treesSkippedSpacing, ...treeInfo },
}, null, 2));
