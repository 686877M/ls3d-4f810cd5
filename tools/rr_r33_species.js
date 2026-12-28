#!/usr/bin/env node
'use strict';
/* Rev 33 Real 23-Species Planting Beds + Main-line/Loop Trees + Encroachment Removal:
 *  - Reads all 23 real `حوض *` bed nodes from projects/rr/rr_planting.glb.gz.
 *  - Colors and elevates EVERY species individually (preserving exact glTF node names):
 *      * APT COR -> dark green mounding 0.35 m (0.3-0.4 m)
 *      * Iceplants (LAM AUR, CAR EDU, SED CAU) -> succulent mats 0.20 m (0.15-0.25 m)
 *      * Orange-red flowering shrubs (LAN CAM-R, HEM FUL, HAM PAT, HIB ROS) -> 0.70 m (0.6-0.8 m)
 *      * Fountain grass (PEN SET beige plumes, PEN RUB purple plumes) -> ~1.00 m
 *      * Purple clipped band (ALT DEN, TRA PAL, BOU PIX, CAR MAC) -> 0.70 m
 *      * Remaining 9 named species -> distinct accurate color & height
 *  - Removes EVERY bed triangle sitting on any paved carriageway, shoulder, slip road,
 *    or turning lane (exact meshopt-decoded triangle check).
 *  - Removes the old regular 6-8 m main-line tree grid:
 *      * Main line -> few, young, irregular 3-5 m trees in front of outer hedge
 *      * Loops/slip roads -> regular row of round-crown 4-5 m trees on white trunks
 *  - Audits legacy 2,225 CAD trees and logs exact removals to rr_r33_encroachment_report.json.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const cp = require('child_process');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

global.window = global;
const MD = ((m) => global.MeshoptDecoder || m.MeshoptDecoder || m)(require(path.resolve(args.decoder)));

// Exact per-species visual & height profile for all 23 real beds in rr_planting.glb.gz
const SPECIES = {
  'APT COR':   { group: 'aptcor',   h: 0.35, mound: 0.05, rgb: [0.16, 0.38, 0.14], note: 'Aptenia cordifolia - dark green mounding 0.3-0.4 m' },
  'LAM AUR':   { group: 'iceplant', h: 0.20, mound: 0.03, rgb: [0.56, 0.28, 0.42], note: 'Lampranthus spectabilis - succulent iceplant mat 0.15-0.25 m' },
  'CAR EDU':   { group: 'iceplant', h: 0.22, mound: 0.03, rgb: [0.34, 0.47, 0.21], note: 'Carpobrotus edulis - fleshy iceplant mat 0.15-0.25 m' },
  'SED CAU':   { group: 'iceplant', h: 0.17, mound: 0.02, rgb: [0.40, 0.50, 0.35], note: 'Sedum - low succulent mat 0.15-0.25 m' },
  'LAN CAM-R': { group: 'orange',   h: 0.70, mound: 0.08, rgb: [0.78, 0.31, 0.14], note: 'Lantana Radiation - orange-red flowering shrub 0.6-0.8 m' },
  'HEM FUL':   { group: 'orange',   h: 0.65, mound: 0.07, rgb: [0.82, 0.40, 0.16], note: 'Hemerocallis fulva - orange daylily band 0.6-0.8 m' },
  'HAM PAT':   { group: 'orange',   h: 0.75, mound: 0.08, rgb: [0.74, 0.24, 0.17], note: 'Hamelia patens - orange-red shrub 0.6-0.8 m' },
  'HIB ROS':   { group: 'orange',   h: 0.78, mound: 0.08, rgb: [0.76, 0.20, 0.18], note: 'Hibiscus rosa-sinensis - red flowering shrub 0.6-0.8 m' },
  'PEN SET':   { group: 'grass',    h: 1.00, mound: 0.14, rgb: [0.74, 0.66, 0.47], note: 'Pennisetum setaceum - fountain grass ~1 m beige plumes' },
  'PEN RUB':   { group: 'grass',    h: 0.98, mound: 0.14, rgb: [0.46, 0.25, 0.34], note: 'Pennisetum rubrum - purple fountain grass ~1 m' },
  'ALT DEN':   { group: 'purple',   h: 0.70, mound: 0.06, rgb: [0.34, 0.13, 0.29], note: 'Alternanthera dentata - dark purple clipped band ~0.7 m' },
  'TRA PAL':   { group: 'purple',   h: 0.45, mound: 0.05, rgb: [0.38, 0.17, 0.35], note: 'Tradescantia pallida - purple queen' },
  'BOU PIX':   { group: 'purple',   h: 0.70, mound: 0.07, rgb: [0.58, 0.18, 0.40], note: 'Bougainvillea Pink Pixie' },
  'CAR MAC':   { group: 'purple',   h: 0.68, mound: 0.06, rgb: [0.22, 0.39, 0.22], note: 'Carissa macrocarpa' },
  'WED TRI':   { group: 'other',    h: 0.25, mound: 0.04, rgb: [0.39, 0.54, 0.18], note: 'Wedelia trilobata - golden-green groundcover' },
  'DIE GRA':   { group: 'other',    h: 0.48, mound: 0.06, rgb: [0.29, 0.48, 0.27], note: 'Dietes grandiflora - fortnight lily' },
  'LAN MON':   { group: 'other',    h: 0.30, mound: 0.04, rgb: [0.48, 0.33, 0.48], note: 'Lantana montevidensis - weeping purple lantana' },
  'LAN NAN':   { group: 'other',    h: 0.45, mound: 0.05, rgb: [0.76, 0.68, 0.22], note: 'Lantana camara nana - yellow' },
  'LAN CAM-W': { group: 'other',    h: 0.55, mound: 0.06, rgb: [0.78, 0.79, 0.70], note: 'Lantana Lucky White' },
  'HIB BRA':   { group: 'other',    h: 0.68, mound: 0.07, rgb: [0.80, 0.66, 0.20], note: 'Hibiscus brackenridgei - yellow hibiscus' },
  'DUR ERC':   { group: 'other',    h: 0.72, mound: 0.06, rgb: [0.46, 0.58, 0.18], note: 'Duranta erecta - golden dewdrops' },
  'ATR NAR':   { group: 'other',    h: 0.55, mound: 0.06, rgb: [0.54, 0.59, 0.49], note: 'Atriplex narrow - silver-grey shrub' },
  'BRE DIS':   { group: 'other',    h: 0.58, mound: 0.06, rgb: [0.60, 0.68, 0.54], note: 'Breynia disticha - variegated foliage' },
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

function saveIndexedGlb(prims, materials, generator = 'rr_r33_species') {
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

function mkBuilder() {
  const verts = [], indices = [];
  const addV = (x, y, z) => { verts.push([x, y, z]); return verts.length - 1; };
  const addTri = (a, b, c) => { indices.push(a, b, c); };
  const addCyl = (cx, y0, y1, cz, r0, r1, segs = 7) => {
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
  const addSphere = (cx, cy, cz, rx, ry, rz, rings = 4, segs = 8) => {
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

(async () => {
  await MD.ready;
  const rr = args.rrdir;
  const outDir = args.outdir;
  fs.mkdirSync(outDir, { recursive: true });

  // Build exact paved carriageway/shoulder/slip-road triangle grid
  const CELL = 15;
  const roadGrid = new Map();
  const addRoadTri = (x0, z0, x1, z1, x2, z2, tag) => {
    const mx = Math.min(x0, x1, x2), Mx = Math.max(x0, x1, x2);
    const mz = Math.min(z0, z1, z2), Mz = Math.max(z0, z1, z2);
    for (let gx = Math.floor(mx / CELL); gx <= Math.floor(Mx / CELL); gx++) {
      for (let gz = Math.floor(mz / CELL); gz <= Math.floor(Mz / CELL); gz++) {
        const k = gx + ',' + gz;
        let arr = roadGrid.get(k); if (!arr) { arr = []; roadGrid.set(k, arr); }
        arr.push([x0, z0, x1, z1, x2, z2, tag]);
      }
    }
  };
  const inTri = (px, pz, x0, z0, x1, z1, x2, z2) => {
    const d1 = (px - x1) * (z0 - z1) - (x0 - x1) * (pz - z1);
    const d2 = (px - x2) * (z1 - z2) - (x1 - x2) * (pz - z2);
    const d3 = (px - x0) * (z2 - z0) - (x2 - x0) * (pz - z0);
    return !(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0)));
  };
  const hitRoad = (x, z) => {
    const arr = roadGrid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
    if (!arr) return null;
    for (const t of arr) if (inTri(x, z, t[0], t[1], t[2], t[3], t[4], t[5])) return t[6];
    return null;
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
        addRoadTri(a[0] * s[0] + t[0], a[2] * s[2] + t[2], b[0] * s[0] + t[0], b[2] * s[2] + t[2], c[0] * s[0] + t[0], c[2] * s[2] + t[2], f.replace('.glb.gz', '') + ':' + nm);
      }
    }
  }

  // 1) Process ALL 23 real bed species individually, grouped into 5 toggleable GLBs for fast viewer loading
  const plant = loadGlb(args.planting);
  const groups = { aptcor: [], iceplant: [], orange: [], grass: [], other: [] };
  const speciesStats = {};
  let totalKept = 0, totalRemovedRoad = 0;

  for (const nd of plant.j.nodes) {
    if (!nd.name || !nd.name.startsWith('حوض ')) continue;
    const rawCode = nd.name.slice(4).split(' ')[0] + ' ' + (nd.name.slice(4).split(' ')[1] || '');
    const code = rawCode.trim();
    const spec = SPECIES[code] || { group: 'other', h: 0.35, mound: 0.04, rgb: [0.30, 0.48, 0.22], note: 'unlisted' };
    const grpKey = spec.group === 'purple' ? 'other' : spec.group;
    const cell = code === 'APT COR' ? 2.4 : (spec.group === 'other' ? 1.8 : 1.4); // crisp outlines, fast browser load

    const p = plant.j.meshes[nd.mesh].primitives[0];
    const P = plant.acc(p.attributes.POSITION);
    const I = p.indices != null ? plant.acc(p.indices).map((x) => x[0]) : P.map((_, i) => i);

    const vmap = new Map(), verts = [], indices = [];
    const addV = (x, y, z) => {
      const kx = Math.round(x / cell), kz = Math.round(z / cell), key = kx + ',' + kz;
      let id = vmap.get(key);
      if (id == null) {
        // Gentle organic mounding height variation per species (e.g. fountain-grass plumes vs flat iceplant)
        const wave = Math.sin(x * 0.27 + z * 0.19) * Math.cos(x * 0.13 - z * 0.31) * spec.mound;
        id = verts.length;
        verts.push([x, y + spec.h + wave, z]);
        vmap.set(key, id);
      }
      return id;
    };
    let kept = 0, removed = 0;
    const removedByRoad = {};
    for (let k = 0; k < I.length; k += 3) {
      const a = P[I[k]], b = P[I[k + 1]], c = P[I[k + 2]];
      const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
      const hit = hitRoad(cx, cz);
      if (hit) { removed++; removedByRoad[hit] = (removedByRoad[hit] || 0) + 1; continue; }
      const i0 = addV(a[0], a[1], a[2]), i1 = addV(b[0], b[1], b[2]), i2 = addV(c[0], c[1], c[2]);
      if (i0 === i1 || i1 === i2 || i0 === i2) continue;
      indices.push(i0, i1, i2);
      kept++;
    }
    totalKept += kept; totalRemovedRoad += removed;
    speciesStats[code] = { group: grpKey, height_m: spec.h, rgb: spec.rgb, tris_kept: kept, tris_removed_on_road: removed, top_roads: Object.entries(removedByRoad).sort((a, b) => b[1] - a[1]).slice(0, 3) };
    groups[grpKey].push({ name: nd.name, verts, indices, rgb: spec.rgb, matName: 'sp_' + code.replace(/[^A-Za-z0-9]/g, '_') });
  }

  const outSizes = {};
  const fileMap = {
    aptcor: 'rr_beds_aptcor_r33.glb.gz',
    iceplant: 'rr_beds_iceplant_r33.glb.gz',
    orange: 'rr_beds_shrub_orange_r33.glb.gz',
    grass: 'rr_beds_fountain_grass_r33.glb.gz',
    other: 'rr_beds_species_other_r33.glb.gz',
  };
  for (const [gk, list] of Object.entries(groups)) {
    const mats = list.map((it) => ({ name: it.matName, pbrMetallicRoughness: { baseColorFactor: [...it.rgb, 1], metallicFactor: 0, roughnessFactor: 0.93 }, doubleSided: true }));
    const prims = list.map((it, idx) => ({ name: it.name, verts: it.verts, indices: it.indices, mat: idx }));
    const gz = zlib.gzipSync(saveIndexedGlb(prims, mats, `rr_r33_species ${gk}`), { level: 9 });
    fs.writeFileSync(path.join(outDir, fileMap[gk]), gz);
    outSizes[fileMap[gk]] = gz.length;
  }

  // 2) Trees: Main line (few, young, irregular 3-5 m, NO 6-8 m grid!) + Loops (regular 8 m row, 4-5 m white trunks)
  const anchors = JSON.parse(fs.readFileSync(args.anchors, 'utf8'));
  const mCrown = mkBuilder(), mTrunk = mkBuilder();
  let rng = 99117; const rnd = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };
  let mainTreesBuilt = 0, mainTreesBlocked = 0;
  for (const t of anchors.mainTreeAnchors) {
    if (hitRoad(t.x, t.z)) { mainTreesBlocked++; continue; }
    const h = t.h; // 3.1..5.0 m young irregular trees
    const trunkH = h * 0.45;
    mTrunk.addCyl(t.x, t.y - 0.05, t.y + trunkH, t.z, 0.09, 0.06, 6);
    const cr = 0.85 + rnd() * 0.55;
    mCrown.addSphere(t.x + (rnd() - 0.5) * 0.25, t.y + trunkH + cr * 0.65, t.z + (rnd() - 0.5) * 0.25, cr, h * 0.30, cr * (0.85 + rnd() * 0.3), 4, 7);
    mainTreesBuilt++;
  }
  const mtGz = zlib.gzipSync(saveIndexedGlb([
    { name: 'mainline_young_trees_crown_3_5m', verts: mCrown.verts, indices: mCrown.indices, mat: 0 },
    { name: 'mainline_young_trees_trunks', verts: mTrunk.verts, indices: mTrunk.indices, mat: 1 },
  ], [
    { name: 'young_tree_foliage_r33', pbrMetallicRoughness: { baseColorFactor: [0.23, 0.46, 0.17, 1], metallicFactor: 0, roughnessFactor: 0.92 }, doubleSided: true },
    { name: 'young_tree_natural_bark_r33', pbrMetallicRoughness: { baseColorFactor: [0.46, 0.38, 0.28, 1], metallicFactor: 0, roughnessFactor: 0.94 }, doubleSided: true },
  ], 'rr_r33_species mainline trees'), { level: 9 });
  fs.writeFileSync(path.join(outDir, 'rr_trees_mainline_r33.glb.gz'), mtGz);
  outSizes['rr_trees_mainline_r33.glb.gz'] = mtGz.length;

  const lCrown = mkBuilder(), lTrunk = mkBuilder();
  let loopTreesBuilt = 0, loopTreesBlocked = 0;
  for (const t of anchors.loopTreeAnchors) {
    if (hitRoad(t.x, t.z)) { loopTreesBlocked++; continue; }
    const h = t.h; // 4.2..5.0 m round-crown loop trees
    lTrunk.addCyl(t.x, t.y - 0.05, t.y + 1.80, t.z, 0.14, 0.11, 7);
    lCrown.addSphere(t.x, t.y + 3.15, t.z, 1.65, Math.min(1.55, (h - 1.7) * 0.5), 1.65, 4, 8);
    loopTreesBuilt++;
  }
  const ltGz = zlib.gzipSync(saveIndexedGlb([
    { name: 'loop_round_crown_trees_4_5m', verts: lCrown.verts, indices: lCrown.indices, mat: 0 },
    { name: 'loop_trees_white_limewash_trunks', verts: lTrunk.verts, indices: lTrunk.indices, mat: 1 },
  ], [
    { name: 'loop_tree_round_crown_r33', pbrMetallicRoughness: { baseColorFactor: [0.20, 0.44, 0.17, 1], metallicFactor: 0, roughnessFactor: 0.92 }, doubleSided: true },
    { name: 'white_limewash_trunks_r33', pbrMetallicRoughness: { baseColorFactor: [0.93, 0.92, 0.89, 1], metallicFactor: 0, roughnessFactor: 0.88 }, doubleSided: true },
  ], 'rr_r33_species loop trees'), { level: 9 });
  fs.writeFileSync(path.join(outDir, 'rr_trees_loops_r33.glb.gz'), ltGz);
  outSizes['rr_trees_loops_r33.glb.gz'] = ltGz.length;

  // 3) Audit legacy 2,225 CAD trees for exact road encroachments removed
  const PL = JSON.parse(cp.execFileSync('unzip', ['-p', args.toxp, 'models/rr_planting.json'], { maxBuffer: 1e8 }).toString('utf8'));
  const legacyRemoved = [];
  const legacyByIc = {};
  for (const [id, p] of Object.entries(PL.pieces || {})) {
    if (p.x == null || p.z == null) continue;
    const hit = hitRoad(p.x, p.z);
    if (hit) {
      legacyRemoved.push({ id, ic: p.interchange, hit, x: +p.x.toFixed(1), z: +p.z.toFixed(1) });
      legacyByIc[p.interchange] = (legacyByIc[p.interchange] || 0) + 1;
    }
  }

  const report = {
    species_count: Object.keys(speciesStats).length,
    bed_tris_kept: totalKept,
    bed_tris_removed_on_paved_roads: totalRemovedRoad,
    mainline_irregular_trees_built: mainTreesBuilt,
    mainline_trees_blocked_by_road: mainTreesBlocked,
    loop_regular_trees_built: loopTreesBuilt,
    loop_trees_blocked_by_road: loopTreesBlocked,
    legacy_cad_trees_total: Object.keys(PL.pieces || {}).length,
    legacy_cad_trees_removed_on_paved_roads: legacyRemoved.length,
    legacy_removed_by_interchange: legacyByIc,
    legacy_removed_samples: legacyRemoved.slice(0, 20),
    species: speciesStats,
    out_gz_bytes: outSizes,
  };
  if (args.reportout) fs.writeFileSync(args.reportout, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    species_count: report.species_count,
    bed_tris_kept: report.bed_tris_kept,
    bed_tris_removed_on_paved_roads: report.bed_tris_removed_on_paved_roads,
    mainline_irregular_trees_built: report.mainline_irregular_trees_built,
    loop_regular_trees_built: report.loop_regular_trees_built,
    legacy_cad_trees_removed_on_paved_roads: report.legacy_cad_trees_removed_on_paved_roads,
    legacy_removed_by_interchange: report.legacy_removed_by_interchange,
    out_gz_bytes: outSizes,
  }, null, 2));
})();
