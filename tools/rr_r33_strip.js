#!/usr/bin/env node
'use strict';
/* Rev 33 Main-line cross-section + Outer Hedge + Loop Strips:
 *  1) Updates `ring_median_barrier` height in rr_ring_continuous.glb.gz to 0.80 m
 *     (per owner rev 33 item 1 spec; rev 30/32 was 1.00 m).
 *  2) Main-line Section B strip (rr_sand_r33.glb.gz): bare textured sand ONLY
 *     for the first 3-5 m (0-1 m flat kerb apron, 1-2 m 1:1 slope, 2-6 m sand),
 *     plus 1-2 m sand edging along interchange loops/slip roads. Beyond 5 m
 *     on the main line is planted soil base (23 real bed species sit cleanly on top).
 *  3) Main-line outer edge (rr_outer_hedge_r33.glb.gz): ONE continuous clipped
 *     hedge 3.0-3.5 m tall (avg 3.25 m), NO gaps, pale thin stems at base,
 *     blocking views into roundabouts. Tagged "from owner spec (no hedge line in CAD,
 *     site photos not found on disk)" unless CAD hedge line is supplied.
 *  4) Loops/slip roads (rr_loops_planting_r33.glb.gz): 1-2 m sand, low green band
 *     (0.22 m), dark purple clipped band (0.70 m), hedge 2.5-3.0 m (avg 2.75 m)
 *     with white-limewashed trunks — strictly clear of all paved lanes & kerbs.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

global.window = global;
const MD = ((m) => global.MeshoptDecoder || m.MeshoptDecoder || m)(require(path.resolve(args.decoder)));

// Minimal RGB PNG encoder for crisp sand texture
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
  let seed = 330917;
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
      raw[idx] = Math.max(0, Math.min(255, Math.round(205 + d)));
      raw[idx + 1] = Math.max(0, Math.min(255, Math.round(170 + d * 0.85)));
      raw[idx + 2] = Math.max(0, Math.min(255, Math.round(115 + d * 0.65)));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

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
  return { j, acc, bin };
}

function mkBuilder() {
  const verts = [], indices = [], uvs = [];
  const addV = (x, y, z, u = 0, v = 0) => { verts.push([x, y, z]); uvs.push([u, v]); return verts.length - 1; };
  const addTri = (a, b, c) => { indices.push(a, b, c); };
  const addQuad = (a, b, c, d) => { addTri(a, b, c); addTri(a, c, d); };
  const addBoxSeg = (ax, ay0, ay1, az, bx, by0, by1, bz, halfW) => {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * halfW, nz = (dx / l) * halfW;
    const v0 = addV(ax + nx, ay0, az + nz), v1 = addV(ax - nx, ay0, az - nz);
    const v2 = addV(bx - nx, by0, bz - nz), v3 = addV(bx + nx, by0, bz + nz);
    const v4 = addV(ax + nx, ay1, az + nz), v5 = addV(ax - nx, ay1, az - nz);
    const v6 = addV(bx - nx, by1, bz - nz), v7 = addV(bx + nx, by1, bz + nz);
    addQuad(v4, v5, v6, v7);
    addQuad(v0, v4, v7, v3);
    addQuad(v1, v2, v6, v5);
    addQuad(v0, v1, v5, v4);
    addQuad(v3, v7, v6, v2);
  };
  const addCyl = (cx, y0, y1, cz, r0, r1, segs = 6) => {
    const base = verts.length;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
      addV(cx + ca * r0, y0, cz + sa * r0);
      addV(cx + ca * r1, y1, cz + sa * r1);
    }
    const topC = addV(cx, y1, cz);
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const b0 = base + i * 2, t0 = b0 + 1, b1 = base + n * 2, t1 = b1 + 1;
      addQuad(b0, b1, t1, t0);
      addTri(t0, t1, topC);
    }
  };
  return { verts, indices, uvs, addV, addTri, addQuad, addBoxSeg, addCyl };
}

function saveIndexedGlb(prims, materials, pngBuf = null, generator = 'rr_r33_strip') {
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
    const attrs = {
      POSITION: accs.push({ bufferView: push(Buffer.from(pos.buffer), 34962), componentType: 5126, count: p.verts.length, type: 'VEC3', min: mn.map((x) => +x.toFixed(3)), max: mx.map((x) => +x.toFixed(3)) }) - 1,
      NORMAL: accs.push({ bufferView: push(Buffer.from(nrm.buffer), 34962), componentType: 5126, count: p.verts.length, type: 'VEC3' }) - 1,
    };
    if (p.uvs && p.withUv) {
      const uv = new Float32Array(p.uvs.length * 2);
      for (let i = 0; i < p.uvs.length; i++) { uv[i * 2] = p.uvs[i][0]; uv[i * 2 + 1] = p.uvs[i][1]; }
      attrs.TEXCOORD_0 = accs.push({ bufferView: push(Buffer.from(uv.buffer), 34962), componentType: 5126, count: p.uvs.length, type: 'VEC2' }) - 1;
    }
    const aIdx = accs.push({ bufferView: push(Buffer.from(idx.buffer), 34963), componentType: 5125, count: idx.length, type: 'SCALAR' }) - 1;
    meshes.push({ name: p.name, primitives: [{ attributes: attrs, indices: aIdx, material: p.mat }] });
    nodes.push({ name: p.name, mesh: meshes.length - 1 });
  }
  const j = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors: accs, bufferViews: bvs, buffers: [{ byteLength: off }] };
  if (pngBuf) {
    const bvImg = push(pngBuf);
    j.images = [{ mimeType: 'image/png', bufferView: bvImg }];
    j.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
    j.textures = [{ sampler: 0, source: 0 }];
    j.buffers[0].byteLength = off;
  }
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
  const outDir = args.outdir;
  fs.mkdirSync(outDir, { recursive: true });

  // 1) Load exact paved road triangle grid (excludes embankment/slope/ground/mark/curb)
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
  const pavedFiles = [
    'rr_ring_continuous.glb.gz',
    'rr_ic_IN04.glb.gz', 'rr_ic_IN05.glb.gz', 'rr_ic_IN06.glb.gz', 'rr_ic_IN08.glb.gz', 'rr_ic_X1.glb.gz',
    'rr_in05_roads.glb.gz', 'rr_in05_ramps.glb.gz',
  ];
  for (const f of pavedFiles) {
    const fp = path.join(rr, f);
    if (!fs.existsSync(fp)) continue;
    const g = loadGlb(fp);
    for (const nd of g.j.nodes) {
      const nm = nd.name || '';
      if (nd.mesh == null) continue;
      if (/embank|slope|ground|mark|guard|nj|wall|barrier|curb|median_plant|pier|abut|girder|border/i.test(nm)) continue;
      if (!/driving|shoulder/i.test(nm) && !((f.includes('in05_roads') || f.includes('in05_ramps')) && /asph|road|ramp|lane|slip|loop|pave/i.test(nm))) continue;
      const p = g.j.meshes[nd.mesh].primitives[0];
      const P = g.acc(p.attributes.POSITION);
      const s = nd.scale || [1, 1, 1], t = nd.translation || [0, 0, 0];
      const I = p.indices != null ? g.acc(p.indices).map((x) => x[0]) : P.map((_, i) => i);
      for (let k = 0; k < I.length; k += 3) {
        const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
        if (!a || !b || !c) continue;
        addRoadTri(a[0] * s[0] + t[0], a[2] * s[2] + t[2], b[0] * s[0] + t[0], b[2] * s[2] + t[2], c[0] * s[0] + t[0], c[2] * s[2] + t[2]);
      }
    }
  }

  // 2) Update ring_median_barrier height from 1.00 m -> 0.80 m in rr_ring_continuous.glb.gz
  const ringRaw = zlib.gunzipSync(fs.readFileSync(path.join(rr, 'rr_ring_continuous.glb.gz')));
  const rN = ringRaw.readUInt32LE(12);
  const rJ = JSON.parse(ringRaw.subarray(20, 20 + rN).toString('utf8').replace(/[\0 ]+$/, ''));
  const rBin = Buffer.from(ringRaw.subarray(28 + rN));
  let barrierVertsLowered = 0;
  for (const nd of rJ.nodes) {
    if (nd.name !== 'ring_median_barrier') continue;
    const pr = rJ.meshes[nd.mesh].primitives[0];
    const a = rJ.accessors[pr.attributes.POSITION];
    const bv = rJ.bufferViews[a.bufferView];
    const st = bv.byteStride || 12, off0 = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const pts = [];
    for (let i = 0; i < a.count; i++) {
      const o = off0 + i * st;
      pts.push([rBin.readFloatLE(o), rBin.readFloatLE(o + 4), rBin.readFloatLE(o + 8)]);
    }
    // Bin base Y in 2 m cells
    const bmap = new Map();
    for (const p of pts) {
      const k = Math.round(p[0] / 2) + ',' + Math.round(p[2] / 2);
      const cur = bmap.get(k);
      if (cur == null || p[1] < cur) bmap.set(k, p[1]);
    }
    let mnY = Infinity, mxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const k = Math.round(p[0] / 2) + ',' + Math.round(p[2] / 2);
      const y0 = bmap.get(k);
      if (p[1] - y0 > 0.30) {
        p[1] = y0 + 0.80; // owner rev 33 item 1: ~0.8 m concrete barrier
        rBin.writeFloatLE(p[1], off0 + i * st + 4);
        barrierVertsLowered++;
      }
      mnY = Math.min(mnY, p[1]); mxY = Math.max(mxY, p[1]);
    }
    a.min[1] = +mnY.toFixed(3);
    a.max[1] = +mxY.toFixed(3);
  }
  // Extract ring centerline (for exact main-line offset classification & outer hedge line!)
  const clBins = new Map();
  for (const nd of rJ.nodes) {
    if (nd.name !== 'ring_median_barrier') continue;
    const pr = rJ.meshes[nd.mesh].primitives[0];
    const a = rJ.accessors[pr.attributes.POSITION];
    const bv = rJ.bufferViews[a.bufferView];
    const st = bv.byteStride || 12, off0 = (bv.byteOffset || 0) + (a.byteOffset || 0);
    for (let i = 0; i < a.count; i++) {
      const o = off0 + i * st;
      const x = rBin.readFloatLE(o), y = rBin.readFloatLE(o + 4), z = rBin.readFloatLE(o + 8);
      const k = Math.round(z / 20);
      let b = clBins.get(k); if (!b) { b = [0, 0, 0, 0]; clBins.set(k, b); }
      b[0] += x; b[1] += y; b[2] += z; b[3]++;
    }
  }
  const cl = [...clBins.values()].map(([sx, sy, sz, c]) => [sx / c, sy / c, sz / c]).sort((a, b) => b[2] - a[2]);
  const nearCL = (x, z) => {
    let bestD = Infinity, bestIdx = 0;
    for (let i = 0; i < cl.length; i++) {
      const d = Math.hypot(cl[i][0] - x, cl[i][2] - z);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    const a = cl[Math.max(0, bestIdx - 1)], c = cl[Math.min(cl.length - 1, bestIdx + 1)];
    const tx = c[0] - a[0], tz = c[2] - a[2], tl = Math.hypot(tx, tz) || 1;
    const cross = (tx * (z - cl[bestIdx][2]) - tz * (x - cl[bestIdx][0])) / tl;
    return { dist: bestD, side: cross >= 0 ? 'right' : 'left', idx: bestIdx, tx: tx / tl, tz: tz / tl, nx: -tz / tl, nz: tx / tl };
  };

  let rS = Buffer.from(JSON.stringify(rJ));
  rS = Buffer.concat([rS, Buffer.alloc((4 - rS.length % 4) % 4, 32)]);
  const rH = Buffer.alloc(20);
  rH.write('glTF'); rH.writeUInt32LE(2, 4); rH.writeUInt32LE(28 + rS.length + rBin.length, 8); rH.writeUInt32LE(rS.length, 12); rH.write('JSON', 16);
  const rH3 = Buffer.alloc(8); rH3.writeUInt32LE(rBin.length, 0); rH3.write('BIN\0', 4);
  const ringGz = zlib.gzipSync(Buffer.concat([rH, rS, rH3, rBin]), { level: 9 });
  fs.writeFileSync(path.join(outDir, 'rr_ring_continuous.glb.gz'), ringGz);

  // 3) Main-line sand strip (first 3-5 m ONLY = bare sand; 6-25 m = dark planting soil) + continuous outer hedge
  const sec = loadGlb(args.section);
  const sandB = mkBuilder(), soilB = mkBuilder(), slopeB = mkBuilder();
  const hedgeBins = { left: new Map(), right: new Map() };
  let sandRemovedOnRoad = 0;

  for (const nd of sec.j.nodes) {
    const nm = nd.name || '';
    if (nd.mesh == null) continue;
    const p = sec.j.meshes[nd.mesh].primitives[0];
    const P = sec.acc(p.attributes.POSITION);
    const I = p.indices != null ? sec.acc(p.indices).map((x) => x[0]) : P.map((_, i) => i);
    const isSand = /sand/i.test(nm);
    for (let k = 0; k < I.length; k += 3) {
      const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
      const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
      if (isSand) {
        if (onRoad(cx, cz)) { sandRemovedOnRoad++; continue; }
        const n = nearCL(cx, cz);
        // Compute signed radial distance from CL (approx main-line half-width ~ 25 m incl shoulder)
        // Track min & max distance per 12 m longitudinal bin on each side to find true inner & outer strip edge
        const bk = Math.floor(n.idx / 1);
        const hmap = hedgeBins[n.side];
        let entry = hmap.get(bk);
        if (!entry) { entry = { minD: Infinity, maxD: -Infinity, pts: [] }; hmap.set(bk, entry); }
        entry.minD = Math.min(entry.minD, n.dist);
        entry.maxD = Math.max(entry.maxD, n.dist);
        entry.pts.push([cx, cy, cz, n.dist]);
        // Keep triangle tagged to classify bare sand (<=5 m from inner edge) vs planting soil (5..25 m)
      } else {
        const i0 = slopeB.addV(a[0], a[1], a[2]), i1 = slopeB.addV(b[0], b[1], b[2]), i2 = slopeB.addV(c[0], c[1], c[2]);
        slopeB.addTri(i0, i1, i2);
      }
    }
  }
  // Second pass over sand triangles: bare sand strictly in first 4.5 m (3-5 m spec), planting soil 4.5..25 m
  for (const nd of sec.j.nodes) {
    if (nd.mesh == null || !/sand/i.test(nd.name || '')) continue;
    const p = sec.j.meshes[nd.mesh].primitives[0];
    const P = sec.acc(p.attributes.POSITION);
    const I = p.indices != null ? sec.acc(p.indices).map((x) => x[0]) : P.map((_, i) => i);
    for (let k = 0; k < I.length; k += 3) {
      const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
      const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
      if (onRoad(cx, cz)) continue;
      const n = nearCL(cx, cz);
      const entry = hedgeBins[n.side].get(Math.floor(n.idx / 1));
      const rel = entry ? (n.dist - entry.minD) : 0;
      const tgt = rel <= 4.5 ? sandB : soilB; // 3-5 m bare sand, then planted soil bed to 25 m
      const i0 = tgt.addV(a[0], a[1], a[2], a[0] * 0.08, a[2] * 0.08);
      const i1 = tgt.addV(b[0], b[1], b[2], b[0] * 0.08, b[2] * 0.08);
      const i2 = tgt.addV(c[0], c[1], c[2], c[0] * 0.08, c[2] * 0.08);
      tgt.addTri(i0, i1, i2);
    }
  }

  // 4) Build ONE continuous main-line outer clipped hedge (3.0-3.5 m, avg 3.25 m, NO gaps, pale thin stems)
  const hCanopy = mkBuilder(), hStems = mkBuilder();
  const mainTreeAnchors = []; // irregular young main-line trees go in front of the hedge!
  let hedgeSegs = 0, hedgeSkippedRoad = 0;
  let rng = 337711;
  const rnd = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };

  for (const side of ['left', 'right']) {
    const keys = [...hedgeBins[side].keys()].sort((a, b) => a - b);
    const linePts = [];
    for (const k of keys) {
      const e = hedgeBins[side].get(k);
      // Outer edge (~23-24 m from road kerb edge)
      const targetD = e.maxD - 1.2;
      const best = e.pts.reduce((acc, q) => Math.abs(q[3] - targetD) < Math.abs(acc[3] - targetD) ? q : acc, e.pts[0]);
      if (best && !onRoad(best[0], best[2])) linePts.push(best);
    }
    let treeDistAcc = 12 + rnd() * 14;
    for (let i = 0; i < linePts.length - 1; i++) {
      const a = linePts[i], b = linePts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (L > 55 || L < 1.5) continue; // bridge opening only
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
      if (onRoad(mx, mz)) { hedgeSkippedRoad++; continue; }
      const hTop = 3.25 + (rnd() - 0.5) * 0.20; // 3.0-3.5 m continuous clipped hedge
      hCanopy.addBoxSeg(a[0], a[1] + 0.55, a[1] + hTop, a[2], b[0], b[1] + 0.55, b[1] + hTop, b[2], 0.58);
      // Pale thin stems along the base (every ~2.8 m)
      const ns = Math.max(1, Math.round(L / 2.8));
      for (let q = 0; q < ns; q++) {
        const u = (q + 0.5) / ns;
        const sx = a[0] + (b[0] - a[0]) * u, sy = a[1] + (b[1] - a[1]) * u, sz = a[2] + (b[2] - a[2]) * u;
        hStems.addCyl(sx, sy - 0.05, sy + 0.65, sz, 0.048, 0.040, 5);
      }
      hedgeSegs++;
      // Irregular young main-line tree anchor IN FRONT of the hedge (2.8 m toward road!)
      treeDistAcc -= L;
      if (treeDistAcc <= 0) {
        const n = nearCL(mx, mz);
        const dirToCLx = (cl[n.idx][0] - mx), dirToCLz = (cl[n.idx][2] - mz);
        const dl = Math.hypot(dirToCLx, dirToCLz) || 1;
        const tx = mx + (dirToCLx / dl) * (2.5 + rnd() * 2.0);
        const tz = mz + (dirToCLz / dl) * (2.5 + rnd() * 2.0);
        if (!onRoad(tx, tz)) {
          mainTreeAnchors.push({ x: +tx.toFixed(2), y: +((a[1] + b[1]) / 2).toFixed(2), z: +tz.toFixed(2), h: +(3.1 + rnd() * 1.9).toFixed(2), side });
        }
        treeDistAcc = 22 + rnd() * 22; // irregular 22-44 m spacing (NO regular 6-8 m grid!)
      }
    }
  }

  // 5) Loops / slip roads: 1-2 m sand, low green band, dark purple clipped band (~0.7 m), hedge 2.5-3.0 m w/ white-limewashed trunks + deduplicated 8 m tree row
  const loopData = JSON.parse(fs.readFileSync(args.edges, 'utf8'));
  const loopSandB = mkBuilder(), loopLowB = mkBuilder(), loopPurpB = mkBuilder(), loopHedgeB = mkBuilder(), loopTrunkB = mkBuilder();
  const loopTreeAnchors = [];
  const loopBandGrid = new Set();
  const loopTrunkGrid = new Set();
  const loopTreeGrid = new Map();
  const canPlace = (gridMap, x, z, minD) => {
    const gx = Math.floor(x / minD), gz = Math.floor(z / minD);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = gridMap.get((gx + dx) + ',' + (gz + dz));
      if (!arr) continue;
      for (const [tx, tz] of arr) if (Math.hypot(x - tx, z - tz) < minD) return false;
    }
    const k = gx + ',' + gz;
    let a = gridMap.get(k); if (!a) { a = []; gridMap.set(k, a); } a.push([x, z]);
    return true;
  };
  let loopSegs = 0, loopSkippedRoad = 0, loopDeduped = 0;
  for (const e of loopData.edges) {
    // Check outward offsets stay completely off paved roads/ramps
    const mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2;
    const my = (e.ay + e.by) / 2;
    if (onRoad(mx + e.nx * 1.5, mz + e.nz * 1.5) || onRoad(mx + e.nx * 4.5, mz + e.nz * 4.5)) { loopSkippedRoad++; continue; }
    // Keep only curved interchange/ramp/slip-road edges clearly outside the straight main-line corridor
    const ncl = nearCL(mx, mz);
    if (ncl.dist < 38) { loopDeduped++; continue; }
    const bKey = Math.floor(mx / 5) + ',' + Math.floor(mz / 5);
    if (loopBandGrid.has(bKey)) { loopDeduped++; continue; }
    loopBandGrid.add(bKey);
    const p1x = e.ax + e.nx * 0.25, p1z = e.az + e.nz * 0.25;
    const p2x = e.ax + e.nx * 1.75, p2z = e.az + e.nz * 1.75;
    const q1x = e.bx + e.nx * 0.25, q1z = e.bz + e.nz * 0.25;
    const q2x = e.bx + e.nx * 1.75, q2z = e.bz + e.nz * 1.75;
    // 1-2 m sand edging (0.25 -> 1.75 m outside kerb)
    const s0 = loopSandB.addV(p1x, e.ay + 0.02, p1z, p1x * 0.1, p1z * 0.1);
    const s1 = loopSandB.addV(p2x, e.ay + 0.02, p2z, p2x * 0.1, p2z * 0.1);
    const s2 = loopSandB.addV(q2x, e.by + 0.02, q2z, q2x * 0.1, q2z * 0.1);
    const s3 = loopSandB.addV(q1x, e.by + 0.02, q1z, q1x * 0.1, q1z * 0.1);
    loopSandB.addQuad(s0, s1, s2, s3);
    // Low green band (1.75 -> 2.75 m, height 0.22 m)
    loopLowB.addBoxSeg(e.ax + e.nx * 2.25, e.ay, e.ay + 0.22, e.az + e.nz * 2.25, e.bx + e.nx * 2.25, e.by, e.by + 0.22, e.bz + e.nz * 2.25, 0.50);
    // Dark purple clipped band (~0.70 m at 3.25 m offset)
    loopPurpB.addBoxSeg(e.ax + e.nx * 3.25, e.ay, e.ay + 0.70, e.az + e.nz * 3.25, e.bx + e.nx * 3.25, e.by, e.by + 0.70, e.bz + e.nz * 3.25, 0.45);
    // Loop hedge (2.5-3.0 m, avg 2.75 m) with white-limewashed trunks (at 4.6 m offset)
    if (!onRoad(mx + e.nx * 5.2, mz + e.nz * 5.2)) {
      loopHedgeB.addBoxSeg(e.ax + e.nx * 4.60, e.ay + 0.75, e.ay + 2.75, e.az + e.nz * 4.60, e.bx + e.nx * 4.60, e.by + 0.75, e.by + 2.75, e.bz + e.nz * 4.60, 0.48);
      const sx = mx + e.nx * 4.60, sz = mz + e.nz * 4.60;
      const tKey = Math.floor(sx / 6) + ',' + Math.floor(sz / 6);
      if (!loopTrunkGrid.has(tKey)) {
        loopTrunkGrid.add(tKey);
        loopTrunkB.addCyl(sx, my - 0.05, my + 0.85, sz, 0.09, 0.08, 6);
      }
      // Regular row of round-crown trees (4-5 m) spaced >= 8.0 m apart along loop edges
      const tx = mx + e.nx * 6.0, tz = mz + e.nz * 6.0;
      if (!onRoad(tx, tz) && canPlace(loopTreeGrid, tx, tz, 9.5)) {
        loopTreeAnchors.push({ x: +tx.toFixed(2), y: +my.toFixed(2), z: +tz.toFixed(2), h: +(4.2 + (rnd() * 0.8)).toFixed(2), ic: e.ic });
      }
    }
    loopSegs++;
  }

  // Write GLBs
  const sandPng = makeSandPng(128);
  const sandGlb = saveIndexedGlb([
    { name: 'mainline_bare_sand_3_5m', verts: sandB.verts, indices: sandB.indices, uvs: sandB.uvs, withUv: true, mat: 0 },
    { name: 'loop_sand_edging_1_2m', verts: loopSandB.verts, indices: loopSandB.indices, uvs: loopSandB.uvs, withUv: true, mat: 0 },
    { name: 'mainline_planting_soil_6_25m', verts: soilB.verts, indices: soilB.indices, uvs: soilB.uvs, withUv: false, mat: 1 },
    { name: 'section_b_tie_in_slopes', verts: slopeB.verts, indices: slopeB.indices, uvs: slopeB.uvs, withUv: false, mat: 2 },
  ], [
    { name: 'bare_sand_textured_r33', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.96 }, doubleSided: true },
    { name: 'planting_soil_base_r33', pbrMetallicRoughness: { baseColorFactor: [0.46, 0.37, 0.25, 1], metallicFactor: 0, roughnessFactor: 0.98 }, doubleSided: true },
    { name: 'fill_slopes_estimated', pbrMetallicRoughness: { baseColorFactor: [0.62, 0.47, 0.29, 1], metallicFactor: 0, roughnessFactor: 0.96 }, doubleSided: true },
  ], sandPng, 'rr_r33_strip sand');
  fs.writeFileSync(path.join(outDir, 'rr_sand_r33.glb.gz'), zlib.gzipSync(sandGlb, { level: 9 }));

  const hedgeGlb = saveIndexedGlb([
    { name: 'outer_hedge_continuous_30_35m', verts: hCanopy.verts, indices: hCanopy.indices, mat: 0 },
    { name: 'outer_hedge_pale_thin_stems', verts: hStems.verts, indices: hStems.indices, mat: 1 },
  ], [
    { name: 'clipped_hedge_dark_green_r33', pbrMetallicRoughness: { baseColorFactor: [0.13, 0.34, 0.13, 1], metallicFactor: 0, roughnessFactor: 0.93 }, doubleSided: true },
    { name: 'hedge_pale_thin_stems_r33', pbrMetallicRoughness: { baseColorFactor: [0.74, 0.68, 0.58, 1], metallicFactor: 0, roughnessFactor: 0.92 }, doubleSided: true },
  ], null, 'rr_r33_strip outer hedge (from owner spec; not drawn in CAD, photos not on disk)');
  fs.writeFileSync(path.join(outDir, 'rr_outer_hedge_r33.glb.gz'), zlib.gzipSync(hedgeGlb, { level: 9 }));

  const loopGlb = saveIndexedGlb([
    { name: 'loop_low_green_band', verts: loopLowB.verts, indices: loopLowB.indices, mat: 0 },
    { name: 'loop_dark_purple_band_07m', verts: loopPurpB.verts, indices: loopPurpB.indices, mat: 1 },
    { name: 'loop_hedge_25_30m', verts: loopHedgeB.verts, indices: loopHedgeB.indices, mat: 2 },
    { name: 'loop_hedge_white_trunks', verts: loopTrunkB.verts, indices: loopTrunkB.indices, mat: 3 },
  ], [
    { name: 'loop_low_green_r33', pbrMetallicRoughness: { baseColorFactor: [0.24, 0.44, 0.18, 1], metallicFactor: 0, roughnessFactor: 0.94 }, doubleSided: true },
    { name: 'loop_dark_purple_r33', pbrMetallicRoughness: { baseColorFactor: [0.32, 0.12, 0.28, 1], metallicFactor: 0, roughnessFactor: 0.93 }, doubleSided: true },
    { name: 'loop_hedge_green_r33', pbrMetallicRoughness: { baseColorFactor: [0.16, 0.39, 0.15, 1], metallicFactor: 0, roughnessFactor: 0.92 }, doubleSided: true },
    { name: 'white_limewash_trunks_r33', pbrMetallicRoughness: { baseColorFactor: [0.93, 0.92, 0.89, 1], metallicFactor: 0, roughnessFactor: 0.88 }, doubleSided: true },
  ], null, 'rr_r33_strip loop bands');
  fs.writeFileSync(path.join(outDir, 'rr_loops_planting_r33.glb.gz'), zlib.gzipSync(loopGlb, { level: 9 }));

  if (args.anchorsout) fs.writeFileSync(args.anchorsout, JSON.stringify({ mainTreeAnchors, loopTreeAnchors }));
  console.log(JSON.stringify({
    barrier_height_m: 0.80,
    barrier_verts_updated: barrierVertsLowered,
    mainline_bare_sand_tris: Math.round(sandB.indices.length / 3),
    mainline_planting_soil_tris: Math.round(soilB.indices.length / 3),
    sand_tris_removed_on_road: sandRemovedOnRoad,
    outer_hedge_segs: hedgeSegs,
    outer_hedge_skipped_road: hedgeSkippedRoad,
    mainline_irregular_tree_anchors: mainTreeAnchors.length,
    loop_segs: loopSegs,
    loop_skipped_road: loopSkippedRoad,
    loop_tree_anchors: loopTreeAnchors.length,
    sizes_gz: {
      ring: ringGz.length,
      sand: fs.statSync(path.join(outDir, 'rr_sand_r33.glb.gz')).size,
      outer_hedge: fs.statSync(path.join(outDir, 'rr_outer_hedge_r33.glb.gz')).size,
      loops_planting: fs.statSync(path.join(outDir, 'rr_loops_planting_r33.glb.gz')).size,
    },
  }, null, 2));
})();
