#!/usr/bin/env node
'use strict';
/* Rev 34 F681-3153 (2022-07-21) CT-table trees & per-interchange m2 schedule:
 *  - Replaces synthetic grid trees with REAL surveyed CT coordinate table trees
 *    from models/rr_planting.json (2,225 pieces), removing all 80 trees sitting
 *    on paved carriageways/shoulders/slip roads/turning lanes -> 2,145 clean trees.
 *  - Heights per owner F681-3153 sheet correction:
 *      ACA FAR, ACA SAL, PAR ACU -> 7.0 m
 *      ZIZ SPI -> 5.0 m
 *      CAS GLA, HIB TIL (R7 additions) -> 4.5 m / 5.0 m
 *      ACA NIL (6.0 m), AZA IND (7.0 m), MOR OLE (5.0 m, assumed per schedule)
 *  - Computes real bed area (m2) per species per interchange from clipped
 *    rr_planting.glb.gz triangles + plant counts at set densities:
 *      APT COR: 20 plants/m2, HEM FUL: 9 plants/m2.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const cp = require('child_process');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

global.window = global;
const MD = ((m) => global.MeshoptDecoder || m.MeshoptDecoder || m)(require(path.resolve(args.decoder)));

const TREE_SPECS = {
  'ACA FAR': { h: 7.0, r: 2.3, rgb: [0.22, 0.44, 0.16], src: 'F681-3153 CT table (7 m)' },
  'ACA SAL': { h: 7.0, r: 2.4, rgb: [0.26, 0.47, 0.18], src: 'F681-3153 CT table (7 m)' },
  'PAR ACU': { h: 7.0, r: 2.5, rgb: [0.30, 0.50, 0.18], src: 'F681-3153 CT table (7 m)' },
  'ZIZ SPI': { h: 5.0, r: 2.0, rgb: [0.20, 0.40, 0.15], src: 'F681-3153 CT table (5 m)' },
  'CAS GLA': { h: 4.5, r: 1.7, rgb: [0.36, 0.52, 0.19], src: 'R7 CT table (inst 3 m, mature est 4.5 m)' },
  'HIB TIL': { h: 5.0, r: 2.0, rgb: [0.19, 0.43, 0.17], src: 'R7 CT table (inst 4 m, mature est 5.0 m)' },
  'ACA NIL': { h: 6.0, r: 2.2, rgb: [0.18, 0.37, 0.14], src: 'CT table (inst 4 m, mature est 6.0 m)' },
  'AZA IND': { h: 7.0, r: 2.6, rgb: [0.17, 0.39, 0.14], src: 'CT table (inst 4 m, mature est 7.0 m)' },
  'MOR OLE': { h: 5.0, r: 1.8, rgb: [0.28, 0.49, 0.21], src: 'CT table (assumed per rr_planting.json)' },
};

const DENSITY_PER_M2 = {
  'APT COR': 20,
  'HEM FUL': 9,
};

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

function mkBuilder() {
  const verts = [], indices = [];
  const addV = (x, y, z) => { verts.push([x, y, z]); return verts.length - 1; };
  const addTri = (a, b, c) => { indices.push(a, b, c); };
  const addCyl = (cx, y0, y1, cz, r0, r1, segs = 6) => {
    const base = verts.length;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
      addV(cx + ca * r0, y0, cz + sa * r0); addV(cx + ca * r1, y1, cz + sa * r1);
    }
    const topC = addV(cx, y1, cz);
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs, b0 = base + i * 2, t0 = b0 + 1, b1 = base + n * 2, t1 = b1 + 1;
      addTri(b0, b1, t1); addTri(b0, t1, t0); addTri(t0, t1, topC);
    }
  };
  const addSphere = (cx, cy, cz, rx, ry, rz, rings = 4, segs = 7) => {
    const base = verts.length;
    for (let r = 0; r <= rings; r++) {
      const phi = (r / rings) * Math.PI, sp = Math.sin(phi), cp_ = Math.cos(phi);
      for (let s = 0; s <= segs; s++) {
        const th = (s / segs) * Math.PI * 2;
        addV(cx + rx * sp * Math.cos(th), cy + ry * cp_, cz + rz * sp * Math.sin(th));
      }
    }
    const row = segs + 1;
    for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) {
      const a = base + r * row + s, b = a + 1, c = a + row, d = c + 1;
      addTri(a, c, b); addTri(b, c, d);
    }
  };
  return { verts, indices, addCyl, addSphere };
}

function saveIndexedGlb(prims, materials, generator = 'rr_r34_ct_trees') {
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

(async () => {
  await MD.ready;
  const rr = args.rrdir;
  const outDir = args.outdir;
  fs.mkdirSync(outDir, { recursive: true });

  // Build exact paved carriageway/shoulder/slip-road triangle grid
  const CELL = 15;
  const roadGrid = new Map();
  const addRoadTri = (x0, z0, x1, z1, x2, z2) => {
    const mx = Math.min(x0, x1, x2), Mx = Math.max(x0, x1, x2);
    const mz = Math.min(z0, z1, z2), Mz = Math.max(z0, z1, z2);
    for (let gx = Math.floor(mx / CELL); gx <= Math.floor(Mx / CELL); gx++) {
      for (let gz = Math.floor(mz / CELL); gz <= Math.floor(Mz / CELL); gz++) {
        const k = gx + ',' + gz;
        let arr = roadGrid.get(k); if (!arr) { arr = []; roadGrid.set(k, arr); }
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

  // 1) Build REAL surveyed CT-table trees (NO grid!) with F681-3153 heights (7 m / 5 m)
  const PL = JSON.parse(cp.execFileSync('unzip', ['-p', args.toxp, 'models/rr_planting.json'], { maxBuffer: 1e8 }).toString('utf8'));
  const datum = 315.0;
  const spBuilders = {};
  const trunkB = mkBuilder();
  const treeCountsByIc = {};
  const treeCountsBySp = {};
  const removedByIc = {};
  let kept = 0, removed = 0;

  for (const p of Object.values(PL.pieces || {})) {
    if (p.x == null || p.z == null || p.level == null) continue;
    if (onRoad(p.x, p.z)) {
      removed++;
      removedByIc[p.interchange] = (removedByIc[p.interchange] || 0) + 1;
      continue;
    }
    const code = p.code || 'ACA FAR';
    const spec = TREE_SPECS[code] || { h: 5.5, r: 2.0, rgb: [0.22, 0.44, 0.16], src: 'CT table' };
    if (!spBuilders[code]) spBuilders[code] = mkBuilder();
    const y = p.level - datum;
    const trunkH = spec.h * 0.42;
    trunkB.addCyl(p.x, y - 0.05, y + trunkH, p.z, 0.14, 0.10, 6);
    spBuilders[code].addSphere(p.x, y + trunkH + (spec.h - trunkH) * 0.52, p.z, spec.r, (spec.h - trunkH) * 0.52, spec.r, 4, 7);
    kept++;
    treeCountsBySp[code] = (treeCountsBySp[code] || 0) + 1;
    treeCountsByIc[p.interchange] = treeCountsByIc[p.interchange] || {};
    treeCountsByIc[p.interchange][code] = (treeCountsByIc[p.interchange][code] || 0) + 1;
  }

  const mats = [{ name: 'ct_tree_natural_bark', pbrMetallicRoughness: { baseColorFactor: [0.44, 0.36, 0.27, 1], metallicFactor: 0, roughnessFactor: 0.94 }, doubleSided: true }];
  const prims = [{ name: 'ct_trees_trunks', verts: trunkB.verts, indices: trunkB.indices, mat: 0 }];
  for (const [code, b] of Object.entries(spBuilders)) {
    const spec = TREE_SPECS[code];
    mats.push({ name: 'tree_' + code.replace(/\s+/g, '_'), pbrMetallicRoughness: { baseColorFactor: [...spec.rgb, 1], metallicFactor: 0, roughnessFactor: 0.92 }, doubleSided: true });
    prims.push({ name: `CT_${code}_${spec.h}m`, verts: b.verts, indices: b.indices, mat: mats.length - 1 });
  }
  const treeGz = zlib.gzipSync(saveIndexedGlb(prims, mats, 'rr_r34_ct_trees (F681-3153 surveyed CT tables, no grid)'), { level: 9 });
  fs.writeFileSync(path.join(outDir, 'rr_trees_ct_r34.glb.gz'), treeGz);

  // 2) Compute real clipped bed area (m2) per species per interchange (assign by nearest interchange tree centroid)
  const icCentroids = {};
  for (const p of Object.values(PL.pieces || {})) {
    if (p.x == null || p.z == null || !p.interchange) continue;
    const c = icCentroids[p.interchange] || (icCentroids[p.interchange] = [0, 0, 0]);
    c[0] += p.x; c[1] += p.z; c[2]++;
  }
  for (const k in icCentroids) { icCentroids[k] = [icCentroids[k][0] / icCentroids[k][2], icCentroids[k][1] / icCentroids[k][2]]; }
  const nearestIc = (x, z) => {
    let best = 'OTHER', bestD = Infinity;
    for (const [ic, [cx, cz]] of Object.entries(icCentroids)) {
      const d = Math.hypot(x - cx, z - cz);
      if (d < bestD) { bestD = d; best = ic; }
    }
    return best;
  };

  const plant = loadGlb(args.planting);
  const bedAreaByIc = {};
  const bedAreaTotal = {};
  const bedPlantCount = {};
  for (const nd of plant.j.nodes) {
    if (!nd.name || !nd.name.startsWith('حوض ')) continue;
    const parts = nd.name.slice(4).split(' ');
    const code = (parts[0] + ' ' + (parts[1] || '')).trim();
    const p = plant.j.meshes[nd.mesh].primitives[0];
    const P = plant.acc(p.attributes.POSITION);
    const I = p.indices != null ? plant.acc(p.indices).map((x) => x[0]) : P.map((_, i) => i);
    for (let k = 0; k < I.length; k += 3) {
      const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
      const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
      if (onRoad(cx, cz)) continue;
      // 2D plan area in m2
      const area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) * 0.5;
      if (!Number.isFinite(area) || area <= 0) continue;
      const ic = nearestIc(cx, cz);
      bedAreaTotal[code] = (bedAreaTotal[code] || 0) + area;
      bedAreaByIc[ic] = bedAreaByIc[ic] || {};
      bedAreaByIc[ic][code] = (bedAreaByIc[ic][code] || 0) + area;
    }
  }
  const roundObj = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +v.toFixed(1)]));
  for (const [sp, dens] of Object.entries(DENSITY_PER_M2)) {
    bedPlantCount[sp] = { density_per_m2: dens, area_m2: +(bedAreaTotal[sp] || 0).toFixed(1), plants_est: Math.round((bedAreaTotal[sp] || 0) * dens) };
  }

  const schedule = {
    schema: 'tox.planting_schedule/r34',
    source: 'F681-3153 (2022-07-21) CT coordinate tables + clipped rr_planting.glb.gz outlines',
    phase: 'Phase 1 (25 m strip only; free-form beds following ramp curve; no sheet bed widths/row counts)',
    interchange_types: {
      IN02: { type: 'full cloverleaf', loop_infields_phase1: 'UNPLANTED' },
      IN04: { type: 'parclo', loop_infields_phase1: 'UNPLANTED' },
      IN05: { type: 'full cloverleaf', loop_infields_phase1: 'UNPLANTED' },
      IN06: { type: 'two real roundabouts', loop_infields_phase1: 'UNPLANTED (roundabout islands only)' },
      IN08: { type: 'parclo', loop_infields_phase1: 'FULLY PLANTED + 100 mm white gravel (20-40 mm) + rip-rap' },
    },
    carriageway_spec: '5 lanes + bus lane + service lane, crossfall -1%; pavement layers TBD',
    outer_hedge_source: 'from site photos (not drawn in any of the 48 DXF/7 DWG sheets)',
    ct_trees: {
      kept: kept,
      removed_on_paved_roads: removed,
      removed_by_interchange: removedByIc,
      counts_by_species: treeCountsBySp,
      counts_by_interchange: treeCountsByIc,
      heights_m: Object.fromEntries(Object.entries(TREE_SPECS).map(([k, v]) => [k, v.h])),
    },
    bed_densities_applied: bedPlantCount,
    bed_area_m2_total: roundObj(bedAreaTotal),
    bed_area_m2_by_interchange: Object.fromEntries(Object.entries(bedAreaByIc).map(([ic, m]) => [ic, roundObj(m)])),
    trees_glb_gz_bytes: treeGz.length,
  };
  fs.writeFileSync(args.schedout, JSON.stringify(schedule, null, 2));
  console.log(JSON.stringify({
    ct_trees_kept: kept,
    ct_trees_removed_on_paved_roads: removed,
    removed_by_interchange: removedByIc,
    bed_densities_applied: bedPlantCount,
    trees_glb_gz_bytes: treeGz.length,
  }, null, 2));
})();
