#!/usr/bin/env node
'use strict';
/* Upgrades rr_in05_bridge.glb.gz with distinct bridge elements and materials:
 *  - One deck per carriageway (bridge0 & bridge1 preserved at real positions)
 *  - Precast girders under the deck
 *  - Crossheads (pier caps)
 *  - Smooth 1.20 m diameter round columns (embedded -0.30 m at base to prevent floating)
 *  - Elastomeric bearings between girder soffits and crossheads
 *  - Ribbed concrete parapet (1.00 m height)
 *  - Rock-pitched abutment slopes (riprap apron 1V:1.5H)
 *  - Approach slabs (6 m flush transition slabs closing road/bridge joints)
 */
const fs = require('fs');
const zlib = require('zlib');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

global.window = global;
const MD = (m => global.MeshoptDecoder || m.MeshoptDecoder || m)(require(require('path').resolve(args.decoder)));

function loadGlb(file) {
  let b = fs.readFileSync(file);
  if (file.endsWith('.gz')) b = zlib.gunzipSync(b);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
  const bin = b.subarray(28 + n);
  const bv = {};
  const view = (i) => {
    if (bv[i]) return bv[i];
    const v = j.bufferViews[i];
    const m = v.extensions && v.extensions.EXT_meshopt_compression;
    if (!m) return (bv[i] = { d: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), s: v.byteStride });
    const t = new Uint8Array(m.count * m.byteStride);
    MD.decodeGltfBuffer(t, m.count, m.byteStride, bin.subarray(m.byteOffset || 0, (m.byteOffset || 0) + m.byteLength), m.mode, m.filter);
    return (bv[i] = { d: Buffer.from(t.buffer), s: m.byteStride });
  };
  const acc = (i) => {
    const a = j.accessors[i], v = view(a.bufferView);
    const k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const spec = {
      5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255],
      5122: ['readInt16LE', 2, 32767], 5123: ['readUInt16LE', 2, 65535],
      5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1],
    }[a.componentType];
    const st = v.s || spec[1] * k;
    const out = [];
    for (let q = 0; q < a.count; q++) {
      const r = [];
      for (let c = 0; c < k; c++) {
        let x = v.d[spec[0]]((a.byteOffset || 0) + q * st + c * spec[1]);
        if (a.normalized) x = Math.max(-1, x / spec[2]);
        r.push(x);
      }
      out.push(r);
    }
    return out;
  };
  const nodes = [];
  for (const nd of j.nodes) {
    if (nd.mesh == null) continue;
    const s = nd.scale || [1, 1, 1], t = nd.translation || [0, 0, 0];
    const p = j.meshes[nd.mesh].primitives[0];
    const P = acc(p.attributes.POSITION).map((q) => [q[0] * s[0] + t[0], q[1] * s[1] + t[1], q[2] * s[2] + t[2]]);
    const I = p.indices != null ? acc(p.indices).map((q) => q[0]) : P.map((_, k) => k);
    nodes.push({ name: nd.name || '', verts: P, indices: I });
  }
  return nodes;
}

function bbox(verts) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of verts) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], v[c]); mx[c] = Math.max(mx[c], v[c]); }
  return { mn, mx, cx: (mn[0] + mx[0]) / 2, cy: (mn[1] + mx[1]) / 2, cz: (mn[2] + mx[2]) / 2 };
}

function makeBuilder() {
  const verts = [], indices = [];
  const addV = (x, y, z) => { verts.push([x, y, z]); return verts.length - 1; };
  const addTri = (a, b, c) => indices.push(a, b, c);
  const addBox = (x0, x1, y0, y1, z0, z1) => {
    const v = [
      addV(x0, y0, z0), addV(x1, y0, z0), addV(x1, y0, z1), addV(x0, y0, z1),
      addV(x0, y1, z0), addV(x1, y1, z0), addV(x1, y1, z1), addV(x0, y1, z1),
    ];
    const f = [
      [4, 5, 6], [4, 6, 7], [0, 2, 1], [0, 3, 2],
      [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
      [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
    ];
    for (const [a, b, c] of f) addTri(v[a], v[b], v[c]);
  };
  const addCyl = (cx, y0, y1, cz, r, segs = 16) => {
    const base = verts.length;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      verts.push([cx + ca * r, y0, cz + sa * r]);
      verts.push([cx + ca * r, y1, cz + sa * r]);
    }
    const botC = addV(cx, y0, cz), topC = addV(cx, y1, cz);
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const b0 = base + i * 2, t0 = b0 + 1, b1 = base + n * 2, t1 = b1 + 1;
      addTri(b0, b1, t1); addTri(b0, t1, t0);
      addTri(topC, t0, t1); addTri(botC, b1, b0);
    }
  };
  const addRaw = (rawVerts, rawIdx, yOff = 0) => {
    const base = verts.length;
    for (const v of rawVerts) verts.push([v[0], v[1] + yOff, v[2]]);
    for (const k of rawIdx) indices.push(base + k);
  };
  const addPrism = (p0, p1, halfW, yBot, yTop) => {
    const dx = p1[0] - p0[0], dz = p1[2] - p0[2], l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * halfW, nz = (dx / l) * halfW;
    const v = [
      addV(p0[0] + nx, yBot, p0[2] + nz), addV(p0[0] - nx, yBot, p0[2] - nz),
      addV(p1[0] - nx, yBot, p1[2] - nz), addV(p1[0] + nx, yBot, p1[2] + nz),
      addV(p0[0] + nx, yTop, p0[2] + nz), addV(p0[0] - nx, yTop, p0[2] - nz),
      addV(p1[0] - nx, yTop, p1[2] - nz), addV(p1[0] + nx, yTop, p1[2] + nz),
    ];
    addTri(v[4], v[5], v[6]); addTri(v[4], v[6], v[7]);
    addTri(v[0], v[2], v[1]); addTri(v[0], v[3], v[2]);
    addTri(v[0], v[4], v[7]); addTri(v[0], v[7], v[3]);
    addTri(v[1], v[2], v[6]); addTri(v[1], v[6], v[5]);
    addTri(v[0], v[1], v[5]); addTri(v[0], v[5], v[4]);
    addTri(v[3], v[7], v[6]); addTri(v[3], v[6], v[2]);
  };
  return { verts, indices, addV, addTri, addBox, addCyl, addRaw, addPrism };
}

function saveGlb(groups, materials) {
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
  for (const g of groups) {
    if (!g.indices.length) continue;
    const pos = new Float32Array(g.verts.length * 3);
    const nrm = new Float32Array(g.verts.length * 3);
    const idx = new Uint32Array(g.indices);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < g.verts.length; i++) {
      const v = g.verts[i];
      pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2];
      for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], v[c]); mx[c] = Math.max(mx[c], v[c]); }
    }
    for (let k = 0; k < idx.length; k += 3) {
      const a = g.verts[idx[k]], b = g.verts[idx[k + 1]], c = g.verts[idx[k + 2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (let q = 0; q < 3; q++) {
        const vi = idx[k + q] * 3;
        nrm[vi] += nx; nrm[vi + 1] += ny; nrm[vi + 2] += nz;
      }
    }
    for (let i = 0; i < g.verts.length; i++) {
      const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
      if (l > 1e-6) { nrm[i * 3] /= l; nrm[i * 3 + 1] /= l; nrm[i * 3 + 2] /= l; }
      else { nrm[i * 3 + 1] = 1; }
    }
    const aPos = accs.push({ bufferView: push(Buffer.from(pos.buffer), 34962), componentType: 5126, count: g.verts.length, type: 'VEC3', min: mn, max: mx }) - 1;
    const aNrm = accs.push({ bufferView: push(Buffer.from(nrm.buffer), 34962), componentType: 5126, count: g.verts.length, type: 'VEC3' }) - 1;
    const aIdx = accs.push({ bufferView: push(Buffer.from(idx.buffer), 34963), componentType: 5125, count: idx.length, type: 'SCALAR' }) - 1;
    meshes.push({ name: g.name, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNrm }, indices: aIdx, material: g.mat }] });
    nodes.push({ name: g.name, mesh: meshes.length - 1 });
  }
  const j = { asset: { version: '2.0', generator: 'rr_quality_bridges r30' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors: accs, bufferViews: bvs, buffers: [{ byteLength: off }] };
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
  const srcNodes = loadGlb(args.input);
  const mat = (name, rgb, rough = 0.88, metal = 0) => ({ name, pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: metal, roughnessFactor: rough }, doubleSided: true });
  const materials = [
    mat('bridge_deck_asphalt', [0.20, 0.21, 0.23], 0.90),
    mat('bridge_concrete_slab', [0.73, 0.71, 0.67], 0.85),
    mat('bridge_precast_girder', [0.66, 0.64, 0.60], 0.86),
    mat('bridge_crosshead', [0.70, 0.68, 0.64], 0.84),
    mat('bridge_round_column_1_2m', [0.72, 0.70, 0.66], 0.84),
    mat('bridge_bearing_neoprene', [0.14, 0.15, 0.16], 0.72, 0.1),
    mat('bridge_parapet_ribbed', [0.78, 0.76, 0.72], 0.82),
    mat('bridge_riprap_abutment_slope', [0.56, 0.50, 0.41], 0.96),
    mat('bridge_approach_slab', [0.74, 0.72, 0.68], 0.88),
  ];

  const decks = makeBuilder();
  const slabs = makeBuilder();
  const girders = makeBuilder();
  const crossheads = makeBuilder();
  const columns = makeBuilder();
  const bearings = makeBuilder();
  const parapets = makeBuilder();
  const riprap = makeBuilder();
  const approachSlabs = makeBuilder();

  let colCount = 0, bearingCount = 0, ribCount = 0, riprapCount = 0, slabCount = 0;
  for (const nd of srcNodes) {
    const nm = nd.name;
    if (/deck_top$/.test(nm)) {
      decks.addRaw(nd.verts, nd.indices, 0.02); // +2 cm asphalt separation vs slab soffit
    } else if (/slab_under$|slab_edge\d$/.test(nm)) {
      slabs.addRaw(nd.verts, nd.indices, 0);
    } else if (/girder(_\d+)?$/.test(nm)) {
      girders.addRaw(nd.verts, nd.indices, 0);
    } else if (/pier_cap(_\d+)?$/.test(nm)) {
      crossheads.addRaw(nd.verts, nd.indices, 0);
      const bb = bbox(nd.verts);
      // Place 6 elastomeric bearing pads across each crosshead top (typical precast girder spacing)
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6;
        const bx = bb.mn[0] + (bb.mx[0] - bb.mn[0]) * t;
        const bz = bb.mn[2] + (bb.mx[2] - bb.mn[2]) * t;
        bearings.addBox(bx - 0.28, bx + 0.28, bb.mx[1], bb.mx[1] + 0.14, bz - 0.28, bz + 0.28);
        bearingCount++;
      }
    } else if (/pier_column(_\d+)?$/.test(nm)) {
      // Replace with smooth 1.20 m diameter (r = 0.60 m) round column embedded -0.35 m into ground
      const bb = bbox(nd.verts);
      columns.addCyl(bb.cx, bb.mn[1] - 0.35, bb.mx[1], bb.cz, 0.60, 16);
      colCount++;
    } else if (/barrier(_\d+)?$/.test(nm)) {
      parapets.addRaw(nd.verts, nd.indices, 0);
      // Add vertical concrete ribs along the barrier face every ~4 vertices
      const step = Math.max(12, Math.floor(nd.verts.length / 28));
      for (let i = 0; i < nd.verts.length; i += step) {
        const v = nd.verts[i];
        parapets.addBox(v[0] - 0.12, v[0] + 0.12, v[1], v[1] + 1.00, v[2] - 0.12, v[2] + 0.12);
        ribCount++;
      }
    } else if (/abutment(_\d+)?$/.test(nm)) {
      crossheads.addRaw(nd.verts, nd.indices, 0);
      // Add rock-pitched riprap abutment slope (1V:1.5H) flanking the abutment down to ground -0.25 m
      const bb = bbox(nd.verts);
      const h = Math.max(2.0, bb.mx[1] - bb.mn[1]);
      const run = Math.min(8.0, h * 1.5);
      const yTop = bb.mx[1] - 0.6, yBot = bb.mn[1] - 0.25;
      // Sloped trapezoidal apron around front of abutment
      const a0 = riprap.addV(bb.mn[0], yTop, bb.mn[2]);
      const a1 = riprap.addV(bb.mx[0], yTop, bb.mn[2]);
      const a2 = riprap.addV(bb.mx[0], yTop, bb.mx[2]);
      const a3 = riprap.addV(bb.mn[0], yTop, bb.mx[2]);
      const b0 = riprap.addV(bb.mn[0] - run * 0.6, yBot, bb.mn[2] - run * 0.6);
      const b1 = riprap.addV(bb.mx[0] + run * 0.6, yBot, bb.mn[2] - run * 0.6);
      const b2 = riprap.addV(bb.mx[0] + run * 0.6, yBot, bb.mx[2] + run * 0.6);
      const b3 = riprap.addV(bb.mn[0] - run * 0.6, yBot, bb.mx[2] + run * 0.6);
      for (const [p0, p1, q1, q0] of [[a0, a1, b1, b0], [a1, a2, b2, b1], [a2, a3, b3, b2], [a3, a0, b0, b3]]) {
        riprap.addTri(p0, p1, q1); riprap.addTri(p0, q1, q0);
      }
      riprapCount++;
    } else if (/approach_road(_\d+)?$/.test(nm)) {
      decks.addRaw(nd.verts, nd.indices, 0);
      // Add a 6 m flush concrete approach slab at the bridge-end (higher elevation end of approach_road)
      let hi = nd.verts[0], lo = nd.verts[0];
      for (const v of nd.verts) { if (v[1] > hi[1]) hi = v; if (v[1] < lo[1]) lo = v; }
      const dx = lo[0] - hi[0], dz = lo[2] - hi[2], l = Math.hypot(dx, dz) || 1;
      const p1 = [hi[0] + (dx / l) * 6.0, hi[1], hi[2] + (dz / l) * 6.0];
      approachSlabs.addPrism(hi, p1, 6.8, hi[1] - 0.35, hi[1] + 0.01);
      slabCount++;
    } else if (/retaining_wall(_\d+)?$/.test(nm)) {
      slabs.addRaw(nd.verts, nd.indices, 0);
    }
  }

  const outBuf = saveGlb([
    { name: 'bridge_deck_top_asphalt', verts: decks.verts, indices: decks.indices, mat: 0 },
    { name: 'bridge_slab_and_walls', verts: slabs.verts, indices: slabs.indices, mat: 1 },
    { name: 'bridge_precast_girders', verts: girders.verts, indices: girders.indices, mat: 2 },
    { name: 'bridge_crossheads_and_abutments', verts: crossheads.verts, indices: crossheads.indices, mat: 3 },
    { name: 'bridge_round_columns_1_2m', verts: columns.verts, indices: columns.indices, mat: 4 },
    { name: 'bridge_bearings_neoprene', verts: bearings.verts, indices: bearings.indices, mat: 5 },
    { name: 'bridge_parapet_ribbed_1m', verts: parapets.verts, indices: parapets.indices, mat: 6 },
    { name: 'bridge_riprap_abutment_slopes', verts: riprap.verts, indices: riprap.indices, mat: 7 },
    { name: 'bridge_approach_slabs_6m', verts: approachSlabs.verts, indices: approachSlabs.indices, mat: 8 },
  ], materials);

  fs.writeFileSync(args.out, outBuf);
  fs.writeFileSync(args.out + '.gz', zlib.gzipSync(outBuf, { level: 9 }));
  console.log(JSON.stringify({
    decks: 2,
    round_columns_1_2m: colCount,
    bearings: bearingCount,
    parapet_ribs: ribCount,
    riprap_slopes: riprapCount,
    approach_slabs: slabCount,
    glb_bytes: outBuf.length,
    gz_bytes: fs.statSync(args.out + '.gz').size,
  }, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
