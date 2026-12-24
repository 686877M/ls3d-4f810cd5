#!/usr/bin/env node
'use strict';
/* Rev 33 Slip-road / junction kerb & road-boundary pass:
 *  - Decodes all paved carriageways, shoulders, slip roads, and ramps across
 *    rr_ring_continuous + rr_ic_IN04/IN05/IN06/IN08/X1 + rr_in05_roads/ramps
 *    using vendor/meshopt_decoder.js.
 *  - Extracts free outer paved edges of interchange slip roads & turning lanes,
 *    builds continuous concrete kerbs (0.20 m wide x 0.15 m tall, -0.05 m embed)
 *    to projects/rr/rr_slip_kerbs_r33.glb.gz.
 *  - Exports a compact JSON report of widths/joins + loop boundary segments
 *    (used by rr_r33_strip.js for loop 1-2 m sand, purple band, hedge, and trees).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

global.window = global;
const MD = ((m) => global.MeshoptDecoder || m.MeshoptDecoder || m)(require(path.resolve(args.decoder)));

function loadGlb(f) {
  let b = fs.readFileSync(f);
  if (f.endsWith('.gz')) b = zlib.gunzipSync(b);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
  const bin = b.subarray(28 + n);
  const bv = {};
  const view = (i) => {
    if (bv[i]) return bv[i];
    const v = j.bufferViews[i], m = v.extensions && v.extensions.EXT_meshopt_compression;
    if (!m) return (bv[i] = { d: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), s: v.byteStride });
    const t = new Uint8Array(m.count * m.byteStride);
    MD.decodeGltfBuffer(t, m.count, m.byteStride, bin.subarray(m.byteOffset || 0, (m.byteOffset || 0) + m.byteLength), m.mode, m.filter);
    return (bv[i] = { d: Buffer.from(t.buffer), s: m.byteStride });
  };
  const acc = (i) => {
    const a = j.accessors[i], v = view(a.bufferView);
    const k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const [sz, rd, nm] = {
      5120: [1, 'readInt8', 127], 5121: [1, 'readUInt8', 255],
      5122: [2, 'readInt16LE', 32767], 5123: [2, 'readUInt16LE', 65535],
      5125: [4, 'readUInt32LE', 1], 5126: [4, 'readFloatLE', 1],
    }[a.componentType];
    const st = v.s || sz * k, o = [];
    for (let q = 0; q < a.count; q++) {
      const r = [];
      for (let c = 0; c < k; c++) {
        let x = v.d[rd]((a.byteOffset || 0) + q * st + c * sz);
        if (a.normalized) x = Math.max(-1, x / nm);
        r.push(x);
      }
      o.push(r);
    }
    return o;
  };
  return { j, acc };
}

function saveIndexedGlb(prims, materials, generator = 'rr_r33_slip_roads') {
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
      for (let q = 0; q < 3; q++) {
        const vi = idx[k + q] * 3;
        nrm[vi] += nx; nrm[vi + 1] += ny; nrm[vi + 2] += nz;
      }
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

(async () => {
  await MD.ready;
  const rr = args.rrdir;

  // Build spatial grid of ALL paved road triangles (excludes embankment, slope, ground, mark, wall, barrier, curb)
  const CELL = 15;
  const roadGrid = new Map();
  const addRoadTri = (x0, z0, x1, z1, x2, z2) => {
    const mx = Math.min(x0, x1, x2), Mx = Math.max(x0, x1, x2);
    const mz = Math.min(z0, z1, z2), Mz = Math.max(z0, z1, z2);
    for (let gx = Math.floor(mx / CELL); gx <= Math.floor(Mx / CELL); gx++) {
      for (let gz = Math.floor(mz / CELL); gz <= Math.floor(Mz / CELL); gz++) {
        const k = gx + ',' + gz;
        let arr = roadGrid.get(k);
        if (!arr) { arr = []; roadGrid.set(k, arr); }
        arr.push([x0, z0, x1, z1, x2, z2]);
      }
    }
  };
  const inTri = (px, pz, x0, z0, x1, z1, x2, z2) => {
    const d1 = (px - x1) * (z0 - z1) - (x0 - x1) * (pz - z1);
    const d2 = (px - x2) * (z1 - z2) - (x1 - x2) * (pz - z2);
    const d3 = (px - x0) * (z2 - z0) - (x2 - x0) * (pz - z0);
    return !(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0)));
  };
  const onRoad = (x, z) => {
    const arr = roadGrid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
    if (!arr) return false;
    for (const t of arr) if (inTri(x, z, t[0], t[1], t[2], t[3], t[4], t[5])) return true;
    return false;
  };

  // Load ring + all interchanges + in05 ramps/roads for exact paved footprint
  const pavedFiles = [
    'rr_ring_continuous.glb.gz',
    'rr_ic_IN04.glb.gz', 'rr_ic_IN05.glb.gz', 'rr_ic_IN06.glb.gz', 'rr_ic_IN08.glb.gz', 'rr_ic_X1.glb.gz',
    'rr_in05_roads.glb.gz', 'rr_in05_ramps.glb.gz',
  ];
  const isPavedNode = (file, nm) => {
    if (/embank|slope|ground|mark|guard|nj|wall|barrier|curb|median_plant|pier|abut|girder|border/i.test(nm)) return false;
    if (/driving|shoulder/i.test(nm)) return true;
    if ((file.includes('in05_roads') || file.includes('in05_ramps')) && /asph|road|ramp|lane|slip|loop|pave/i.test(nm)) return true;
    return false;
  };

  const icBoundaryTris = {};
  for (const f of pavedFiles) {
    const fp = path.join(rr, f);
    if (!fs.existsSync(fp)) continue;
    const g = loadGlb(fp);
    const icKey = (f.match(/ic_(IN\d+|X\d+)/) || [])[1];
    if (icKey) icBoundaryTris[icKey] = icBoundaryTris[icKey] || [];
    for (const nd of g.j.nodes) {
      if (nd.mesh == null || !isPavedNode(f, nd.name || '')) continue;
      const p = g.j.meshes[nd.mesh].primitives[0];
      const P = g.acc(p.attributes.POSITION);
      const s = nd.scale || [1, 1, 1], t = nd.translation || [0, 0, 0];
      const I = p.indices != null ? g.acc(p.indices).map((x) => x[0]) : P.map((_, i) => i);
      for (let k = 0; k < I.length; k += 3) {
        const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
        if (!a || !b || !c) continue;
        const A = [a[0] * s[0] + t[0], a[1] * s[1] + t[1], a[2] * s[2] + t[2]];
        const B = [b[0] * s[0] + t[0], b[1] * s[1] + t[1], b[2] * s[2] + t[2]];
        const C = [c[0] * s[0] + t[0], c[1] * s[1] + t[1], c[2] * s[2] + t[2]];
        addRoadTri(A[0], A[2], B[0], B[2], C[0], C[2]);
        if (icKey) icBoundaryTris[icKey].push([A, B, C]);
      }
    }
  }

  // Extract outer free edges per interchange (shared-edge count === 1)
  const vKey = (p) => Math.round(p[0] * 10) + ',' + Math.round(p[2] * 10);
  const kerbVerts = [], kerbIdx = [];
  const addV = (x, y, z) => { kerbVerts.push([x, y, z]); return kerbVerts.length - 1; };
  const addKerbSeg = (a, b, nx, nz) => {
    const hw = 0.10, y0 = -0.05, y1 = 0.15;
    const v0 = addV(a[0], a[1] + y0, a[2]);
    const v1 = addV(a[0] + nx * hw * 2, a[1] + y0, a[2] + nz * hw * 2);
    const v2 = addV(b[0] + nx * hw * 2, b[1] + y0, b[2] + nz * hw * 2);
    const v3 = addV(b[0], b[1] + y0, b[2]);
    const v4 = addV(a[0], a[1] + y1, a[2]);
    const v5 = addV(a[0] + nx * hw * 2, a[1] + y1, a[2] + nz * hw * 2);
    const v6 = addV(b[0] + nx * hw * 2, b[1] + y1, b[2] + nz * hw * 2);
    const v7 = addV(b[0], b[1] + y1, b[2]);
    kerbIdx.push(v4, v5, v6, v4, v6, v7, v0, v4, v7, v0, v7, v3, v1, v2, v6, v1, v6, v5);
  };

  const loopEdges = [];
  const report = {};
  for (const [ic, tris] of Object.entries(icBoundaryTris)) {
    const edgeMap = new Map();
    for (const [A, B, C] of tris) {
      for (const [p, q, opp] of [[A, B, C], [B, C, A], [C, A, B]]) {
        const ka = vKey(p), kb = vKey(q);
        if (ka === kb) continue;
        const ek = ka < kb ? ka + '|' + kb : kb + '|' + ka;
        const cur = edgeMap.get(ek);
        if (!cur) edgeMap.set(ek, { p, q, opp, count: 1 });
        else cur.count++;
      }
    }
    let kept = 0, lenM = 0;
    for (const e of edgeMap.values()) {
      if (e.count !== 1) continue;
      const dx = e.q[0] - e.p[0], dz = e.q[2] - e.p[2];
      const L = Math.hypot(dx, dz);
      if (L < 0.8 || L > 45) continue;
      // Outward normal pointing away from the triangle's opposite vertex
      let nx = -dz / L, nz = dx / L;
      const mx = (e.p[0] + e.q[0]) / 2, mz = (e.p[2] + e.q[2]) / 2;
      if ((e.opp[0] - mx) * nx + (e.opp[2] - mz) * nz > 0) { nx = -nx; nz = -nz; }
      // Check outward side isn't immediately inside another paved road triangle (i.e. real outer kerb!)
      if (onRoad(mx + nx * 1.2, mz + nz * 1.2)) continue;
      addKerbSeg(e.p, e.q, nx, nz);
      kept++; lenM += L;
      // Keep sampled loop edge segments for loop sand/purple/hedge/tree planting
      if (L >= 2.0) {
        loopEdges.push({ ic, ax: +e.p[0].toFixed(2), ay: +e.p[1].toFixed(2), az: +e.p[2].toFixed(2), bx: +e.q[0].toFixed(2), by: +e.q[1].toFixed(2), bz: +e.q[2].toFixed(2), nx: +nx.toFixed(4), nz: +nz.toFixed(4), len: +L.toFixed(2) });
      }
    }
    report[ic] = { paved_tris: tris.length, outer_kerb_segs: kept, outer_kerb_len_m: Math.round(lenM) };
  }

  const kerbGlb = saveIndexedGlb(
    [{ name: 'slip_road_kerbs_20x15cm', verts: kerbVerts, indices: kerbIdx, mat: 0 }],
    [{ name: 'concrete_kerb_r33', pbrMetallicRoughness: { baseColorFactor: [0.76, 0.75, 0.71, 1], metallicFactor: 0, roughnessFactor: 0.9 }, doubleSided: true }]
  );
  const gz = zlib.gzipSync(kerbGlb, { level: 9 });
  fs.writeFileSync(args.out, gz);
  if (args.edgesout) fs.writeFileSync(args.edgesout, JSON.stringify({ edges: loopEdges, report }));
  console.log(JSON.stringify({ kerb_glb_bytes: kerbGlb.length, kerb_gz_bytes: gz.length, total_loop_edges: loopEdges.length, report }, null, 2));
})();
