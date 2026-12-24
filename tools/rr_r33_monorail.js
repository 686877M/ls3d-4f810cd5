#!/usr/bin/env node
'use strict';
/* Rev 33 Monorail concrete viaduct upgrade:
 *  - Rebuilds `guideway` as a haunched concrete box-girder (deeper over piers,
 *    slimmer mid-span) along the local-datum spine (already -315 m shifted).
 *  - Replaces rectangular box piers with ONE round concrete column per pier
 *    (radius 0.85 m, grounded to rr_height.bin - 0.50 m) topped by a flared
 *    conical concrete pier cap (0.85 -> 2.15 m, height 1.65 m) meeting the soffit.
 *  - Preserves the `train` node and `monorail_train_loop` glTF 2.0 animation.
 * Note: Pier/cap/haunch dimensions are owner-spec + typical (photos not on disk).
 */
const fs = require('fs');
const zlib = require('zlib');
const cp = require('child_process');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

// Load rr_height.bin for grounding every pier column cleanly
const sysMeta = JSON.parse(cp.execFileSync('unzip', ['-p', args.toxp, 'models/systems.json'], { maxBuffer: 1e8 }).toString('utf8'));
const HM = sysMeta.height;
const hBuf = cp.execFileSync('unzip', ['-p', args.toxp, HM.path], { maxBuffer: 1e8 });
const hArr = new Uint16Array(hBuf.buffer.slice(hBuf.byteOffset, hBuf.byteOffset + hBuf.length));
const getH = (x, z) => {
  const u = (x - HM.x0) / HM.dx, v = (z - HM.z0) / HM.dx;
  if (u < 0 || v < 0 || u >= HM.nx - 1 || v >= HM.nz - 1) return null;
  const i = v | 0, j = u | 0, a = v - i, b = u - j, q = i * HM.nx + j;
  return HM.base + HM.scale * (hArr[q] * (1 - a) * (1 - b) + hArr[q + HM.nx] * a * (1 - b) + hArr[q + 1] * (1 - a) * b + hArr[q + HM.nx + 1] * a * b) - HM.datum;
};

// Load existing rr_monorail_osm.glb.gz (preserves train + animation)
const raw = zlib.gunzipSync(fs.readFileSync(args.input));
const jsonLen = raw.readUInt32LE(12);
const j = JSON.parse(raw.subarray(20, 20 + jsonLen).toString('utf8').replace(/[\0 ]+$/, ''));
const oldBin = raw.subarray(28 + jsonLen);

const readVec3 = (accIdx) => {
  const a = j.accessors[accIdx], bv = j.bufferViews[a.bufferView];
  const st = bv.byteStride || 12, off0 = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = [];
  for (let i = 0; i < a.count; i++) {
    const o = off0 + i * st;
    out.push([oldBin.readFloatLE(o), oldBin.readFloatLE(o + 4), oldBin.readFloatLE(o + 8)]);
  }
  return out;
};

// 1. Extract ordered spine along the guideway (dense ~20 m sampling)
const gwIdx = j.nodes.findIndex((nd) => nd.name === 'guideway');
const prIdx = j.nodes.findIndex((nd) => nd.name === 'piers');
const trIdx = j.nodes.findIndex((nd) => nd.name === 'train');
if (gwIdx < 0 || prIdx < 0 || trIdx < 0) throw new Error('Expected guideway, piers, and train nodes');

const gwPts = readVec3(j.meshes[j.nodes[gwIdx].mesh].primitives[0].attributes.POSITION);
const bins = new Map();
for (const [x, y, z] of gwPts) {
  const k = Math.round(x / 35);
  let b = bins.get(k);
  if (!b) { b = [0, 0, 0, 0, -Infinity]; bins.set(k, b); }
  b[0] += x; b[1] += y; b[2] += z; b[3]++; b[4] = Math.max(b[4], y);
}
const rawSpine = [...bins.values()]
  .sort((a, b) => (a[0] / a[3]) - (b[0] / b[3]))
  .map(([sx, sy, sz, c, maxY]) => [sx / c, maxY, sz / c]);

// Extract real pier centers from existing `piers` node (24 verts per box pier)
const oldPierPts = readVec3(j.meshes[j.nodes[prIdx].mesh].primitives[0].attributes.POSITION);
const rawPiers = [];
for (let k = 0; k < oldPierPts.length; k += 24) {
  const grp = oldPierPts.slice(k, k + 24);
  if (grp.length < 4) continue;
  let cx = 0, cz = 0, minY = Infinity, maxY = -Infinity;
  for (const q of grp) { cx += q[0]; cz += q[2]; minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
  rawPiers.push([cx / grp.length, minY, maxY, cz / grp.length]);
}
rawPiers.sort((a, b) => a[0] - b[0]);

// Deduplicate piers that are closer than 8 m
const piers = [];
for (const p of rawPiers) {
  if (!piers.length || Math.hypot(p[0] - piers[piers.length - 1][0], p[3] - piers[piers.length - 1][3]) > 8) {
    piers.push(p);
  }
}

// Compute cumulative distance along spine and find pier stations for haunch depth profile
const spineS = [0];
for (let i = 1; i < rawSpine.length; i++) {
  spineS.push(spineS[i - 1] + Math.hypot(rawSpine[i][0] - rawSpine[i - 1][0], rawSpine[i][2] - rawSpine[i - 1][2]));
}
const nearestS = (x, z) => {
  let bestD = Infinity, bestS = 0, bestY = 22.0;
  for (let i = 0; i < rawSpine.length; i++) {
    const d = Math.hypot(rawSpine[i][0] - x, rawSpine[i][2] - z);
    if (d < bestD) { bestD = d; bestS = spineS[i]; bestY = rawSpine[i][1]; }
  }
  return { s: bestS, d: bestD, topY: bestY };
};
const pierMeta = piers.map((p) => {
  const ns = nearestS(p[0], p[3]);
  const g = getH(p[0], p[3]);
  const baseY = g != null ? Math.min(p[1], g - 0.50) : p[1];
  return { x: p[0], z: p[3], s: ns.s, topY: Math.max(p[2], ns.topY - 2.25), deckY: ns.topY, baseY, demFound: g != null };
}).sort((a, b) => a.s - b.s);

// Smooth haunch depth function: 2.35 m over piers, 1.30 m mid-span
const haunchDepthAt = (s) => {
  let minDist = Infinity;
  for (const pm of pierMeta) {
    const d = Math.abs(s - pm.s);
    if (d < minDist) minDist = d;
  }
  const L = 12.0; // haunch transition zone each side of pier
  const t = Math.min(1, minDist / L);
  // Parabolic flare: deepest at pier (t=0 -> 2.35m), flat slim at mid-span (t=1 -> 1.30m)
  return 1.30 + 1.05 * (1 - t) * (1 - t);
};

// Geometry builder
const mkBuilder = () => {
  const verts = [], indices = [];
  const addV = (x, y, z) => { verts.push([x, y, z]); return verts.length - 1; };
  const addTri = (a, b, c) => { indices.push(a, b, c); };
  const addQuad = (a, b, c, d) => { addTri(a, b, c); addTri(a, c, d); };
  const addCyl = (cx, y0, y1, cz, r0, r1, segs = 12) => {
    const base = verts.length;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      verts.push([cx + ca * r0, y0, cz + sa * r0]);
      verts.push([cx + ca * r1, y1, cz + sa * r1]);
    }
    const topC = addV(cx, y1, cz), botC = addV(cx, y0, cz);
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const b0 = base + i * 2, t0 = b0 + 1, b1 = base + n * 2, t1 = b1 + 1;
      addQuad(b0, b1, t1, t0);
      addTri(t0, t1, topC);
      addTri(b1, b0, botC);
    }
  };
  return { verts, indices, addV, addTri, addQuad, addCyl };
};

// Subdivide spine densely (~10 m) for crisp haunched viaduct profile
const denseSpine = [];
for (let i = 0; i < rawSpine.length - 1; i++) {
  const a = rawSpine[i], b = rawSpine[i + 1];
  const segL = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(1, Math.ceil(segL / 10));
  for (let k = 0; k < n; k++) {
    const u = k / n;
    denseSpine.push([
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u,
      a[2] + (b[2] - a[2]) * u,
      spineS[i] + (spineS[i + 1] - spineS[i]) * u,
    ]);
  }
}
const lastSp = rawSpine[rawSpine.length - 1];
denseSpine.push([lastSp[0], lastSp[1], lastSp[2], spineS[spineS.length - 1]]);

// 2. Build haunched box-girder guideway (top width 4.6 m, soffit width 2.2 m, raised guideway beam)
const gwB = mkBuilder();
const rings = [];
for (let i = 0; i < denseSpine.length; i++) {
  const p = denseSpine[i];
  const pr = denseSpine[Math.max(0, i - 1)];
  const nx = denseSpine[Math.min(denseSpine.length - 1, i + 1)];
  const tx = nx[0] - pr[0], tz = nx[2] - pr[2];
  const tl = Math.hypot(tx, tz) || 1;
  const rx = -tz / tl, rz = tx / tl; // perpendicular right
  const depth = haunchDepthAt(p[3]);
  const yDeck = p[1];
  const ySof = yDeck - depth;
  const yWing = yDeck - 0.55;
  // Cross-section (6 pts CCW looking forward): left deck edge, left parapet top, right parapet top, right deck edge, right soffit, left soffit
  const hwTop = 2.40, hwSof = 1.15;
  rings.push([
    gwB.addV(p[0] - rx * hwTop, yDeck + 0.15, p[2] - rz * hwTop), // 0: L top parapet/deck
    gwB.addV(p[0] + rx * hwTop, yDeck + 0.15, p[2] + rz * hwTop), // 1: R top parapet/deck
    gwB.addV(p[0] + rx * hwTop, yWing,        p[2] + rz * hwTop), // 2: R wing bottom
    gwB.addV(p[0] + rx * hwSof, ySof,         p[2] + rz * hwSof), // 3: R soffit
    gwB.addV(p[0] - rx * hwSof, ySof,         p[2] - rz * hwSof), // 4: L soffit
    gwB.addV(p[0] - rx * hwTop, yWing,        p[2] - rz * hwTop), // 5: L wing bottom
  ]);
}
for (let i = 0; i < rings.length - 1; i++) {
  const A = rings[i], B = rings[i + 1];
  for (let c = 0; c < 6; c++) {
    const nc = (c + 1) % 6;
    gwB.addQuad(A[c], B[c], B[nc], A[nc]);
  }
}
// Cap ends
const capFace = (R, flip) => {
  for (let c = 1; c < 5; c++) {
    if (flip) gwB.addTri(R[0], R[c + 1], R[c]);
    else gwB.addTri(R[0], R[c], R[c + 1]);
  }
};
capFace(rings[0], false);
capFace(rings[rings.length - 1], true);

// 3. Build round concrete columns + flared conical pier caps (1 round column per pier)
const prB = mkBuilder();
let cappedCount = 0;
for (const pm of pierMeta) {
  const capTopY = pm.deckY - haunchDepthAt(pm.s) + 0.15; // embedded +0.15 m into haunched soffit
  const capH = 1.65;
  const colTopY = capTopY - capH;
  const baseY = Math.min(pm.baseY, colTopY - 2.0);
  // Single round column (dia 1.70 m, radius 0.85 m)
  prB.addCyl(pm.x, baseY, colTopY + 0.05, pm.z, 0.88, 0.82, 12);
  // Flared conical cap (0.82 -> 2.15 m radius) meeting the haunched box soffit
  prB.addCyl(pm.x, colTopY, capTopY, pm.z, 0.82, 2.15, 12);
  cappedCount++;
}

// Re-pack preserving `train` node, animation, samplers, accessors cleanly
const newParts = [Buffer.from(oldBin)];
let off = newParts[0].length;
const pushBuf = (buf, target) => {
  const pad = (4 - off % 4) % 4;
  if (pad) { newParts.push(Buffer.alloc(pad)); off += pad; }
  const bv = { buffer: 0, byteOffset: off, byteLength: buf.length };
  if (target) bv.target = target;
  const idx = j.bufferViews.push(bv) - 1;
  newParts.push(buf);
  off += buf.length;
  return idx;
};

const replaceMesh = (nodeIdx, name, builder, matIdx) => {
  const pos = new Float32Array(builder.verts.length * 3);
  const nrm = new Float32Array(builder.verts.length * 3);
  const idx = new Uint32Array(builder.indices);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < builder.verts.length; i++) {
    const v = builder.verts[i];
    pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2];
    for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], v[c]); mx[c] = Math.max(mx[c], v[c]); }
  }
  for (let k = 0; k < idx.length; k += 3) {
    const a = builder.verts[idx[k]], b = builder.verts[idx[k + 1]], c = builder.verts[idx[k + 2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let q = 0; q < 3; q++) {
      const vi = idx[k + q] * 3;
      nrm[vi] += nx; nrm[vi + 1] += ny; nrm[vi + 2] += nz;
    }
  }
  for (let i = 0; i < builder.verts.length; i++) {
    const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
    if (l > 1e-6) { nrm[i * 3] /= l; nrm[i * 3 + 1] /= l; nrm[i * 3 + 2] /= l; } else { nrm[i * 3 + 1] = 1; }
  }
  const aPos = j.accessors.push({ bufferView: pushBuf(Buffer.from(pos.buffer), 34962), componentType: 5126, count: builder.verts.length, type: 'VEC3', min: mn.map((x) => +x.toFixed(3)), max: mx.map((x) => +x.toFixed(3)) }) - 1;
  const aNrm = j.accessors.push({ bufferView: pushBuf(Buffer.from(nrm.buffer), 34962), componentType: 5126, count: builder.verts.length, type: 'VEC3' }) - 1;
  const aIdx = j.accessors.push({ bufferView: pushBuf(Buffer.from(idx.buffer), 34963), componentType: 5125, count: idx.length, type: 'SCALAR' }) - 1;
  j.meshes[j.nodes[nodeIdx].mesh] = {
    name,
    primitives: [{ attributes: { POSITION: aPos, NORMAL: aNrm }, indices: aIdx, material: matIdx }],
  };
};

// Concrete PBR materials (light precast viaduct concrete + slightly warmer piers)
j.materials[0] = { name: 'monorail_haunched_viaduct_concrete', pbrMetallicRoughness: { baseColorFactor: [0.76, 0.75, 0.72, 1], metallicFactor: 0.0, roughnessFactor: 0.88 }, doubleSided: true };
j.materials[1] = { name: 'monorail_round_pier_flared_cap_concrete', pbrMetallicRoughness: { baseColorFactor: [0.71, 0.70, 0.67, 1], metallicFactor: 0.0, roughnessFactor: 0.90 }, doubleSided: true };

replaceMesh(gwIdx, 'guideway_haunched_viaduct', gwB, 0);
replaceMesh(prIdx, 'piers_round_column_flared_cap', prB, 1);

j.asset.generator = 'rr_r33_monorail (haunched viaduct + round columns + flared caps, anim preserved)';
j.buffers[0].byteLength = off;

let sBuf = Buffer.from(JSON.stringify(j));
sBuf = Buffer.concat([sBuf, Buffer.alloc((4 - sBuf.length % 4) % 4, 32)]);
const outBin = Buffer.concat(newParts);
const h = Buffer.alloc(20);
h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + sBuf.length + outBin.length, 8); h.writeUInt32LE(sBuf.length, 12); h.write('JSON', 16);
const h3 = Buffer.alloc(8); h3.writeUInt32LE(outBin.length, 0); h3.write('BIN\0', 4);
const outGlb = Buffer.concat([h, sBuf, h3, outBin]);
const gz = zlib.gzipSync(outGlb, { level: 9 });
fs.writeFileSync(args.out, gz);

console.log(JSON.stringify({
  guideway_haunched_tris: Math.round(gwB.indices.length / 3),
  guideway_depth_pier_m: 2.35,
  guideway_depth_midspan_m: 1.30,
  round_piers_with_flared_cap: cappedCount,
  pier_column_radius_m: '0.88 base -> 0.82 top',
  pier_cap_flare_radius_m: '0.82 -> 2.15 (height 1.65 m)',
  dem_grounded_piers: pierMeta.filter((p) => p.demFound).length,
  animations_preserved: (j.animations || []).map((a) => a.name),
  glb_bytes: outGlb.length,
  gz_bytes: gz.length,
}, null, 2));
