#!/usr/bin/env node
'use strict';
/* Matches the 208 components in projects/rr/rr_buildings_osm.glb.gz against
 * the local projects/rr/bv2/ tiles (Google Open Buildings 2.5D Temporal /
 * Overture Maps floors / map height) and replaces estimated 6.0 m heights
 * wherever a matching real bv2 roof height exists. Records every building's
 * height and source in models/rr_buildings_meta.json. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const cp = require('child_process');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

global.window = global;
const MD = (m => global.MeshoptDecoder || m.MeshoptDecoder || m)(require(path.resolve(args.decoder)));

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

function readBv2TileTops(file) {
  const raw = zlib.gunzipSync(fs.readFileSync(file));
  const n = raw.readUInt32LE(12);
  const j = JSON.parse(raw.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
  const bin = raw.subarray(28 + n);
  const bvCache = {};
  const getBv = (i) => {
    if (bvCache[i]) return bvCache[i];
    const v = j.bufferViews[i];
    const m = v.extensions && v.extensions.EXT_meshopt_compression;
    if (!m) return (bvCache[i] = { d: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), s: v.byteStride });
    const t = new Uint8Array(m.count * m.byteStride);
    MD.decodeGltfBuffer(t, m.count, m.byteStride, bin.subarray(m.byteOffset || 0, (m.byteOffset || 0) + m.byteLength), m.mode, m.filter);
    return (bvCache[i] = { d: Buffer.from(t.buffer), s: m.byteStride });
  };
  const out = [];
  for (const nd of j.nodes) {
    if (nd.mesh == null) continue;
    const tr = nd.translation || [0, 0, 0], sc = nd.scale || [1, 1, 1];
    for (const p of j.meshes[nd.mesh].primitives) {
      const a = j.accessors[p.attributes.POSITION];
      const bv = getBv(a.bufferView);
      const spec = {
        5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255],
        5122: ['readInt16LE', 2, 32767], 5123: ['readUInt16LE', 2, 65535],
        5126: ['readFloatLE', 4, 1],
      }[a.componentType];
      if (!spec) continue;
      const st = bv.s || spec[1] * 3;
      const baseOff = a.byteOffset || 0;
      for (let q = 0; q < a.count; q++) {
        const o = baseOff + q * st;
        let x = bv.d[spec[0]](o), y = bv.d[spec[0]](o + spec[1]), z = bv.d[spec[0]](o + spec[1] * 2);
        if (a.normalized) { x /= spec[2]; y /= spec[2]; z /= spec[2]; }
        x = x * sc[0] + tr[0]; y = y * sc[1] + tr[1]; z = z * sc[2] + tr[2];
        out.push([x, y, z]);
      }
    }
  }
  return out;
}

(async () => {
  await MD.ready;
  // Load OSM buildings
  const raw = zlib.gunzipSync(fs.readFileSync(args.input));
  const n = raw.readUInt32LE(12);
  const j = JSON.parse(raw.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
  const bin = Buffer.from(raw.subarray(28 + n));
  const nd = j.nodes[0], pr = j.meshes[nd.mesh].primitives[0];
  const a = j.accessors[pr.attributes.POSITION], bv = j.bufferViews[a.bufferView];
  const st = bv.byteStride || 12, baseOff = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const I = pr.indices != null ? (() => {
    const ai = j.accessors[pr.indices], bvi = j.bufferViews[ai.bufferView];
    const o = (bvi.byteOffset || 0) + (ai.byteOffset || 0);
    const res = new Uint32Array(ai.count);
    for (let k = 0; k < ai.count; k++) res[k] = ai.componentType === 5125 ? bin.readUInt32LE(o + k * 4) : bin.readUInt16LE(o + k * 2);
    return res;
  })() : Uint32Array.from({ length: a.count }, (_, k) => k);
  const pts = [];
  for (let i = 0; i < a.count; i++) {
    const o = baseOff + i * st;
    pts.push([bin.readFloatLE(o), bin.readFloatLE(o + 4), bin.readFloatLE(o + 8)]);
  }

  // Group buildings via union-find
  const parent = new Int32Array(a.count);
  for (let i = 0; i < a.count; i++) parent[i] = i;
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const uni = (x, y) => { const rx = find(x), ry = find(y); if (rx !== ry) parent[rx] = ry; };
  const xzMap = new Map();
  for (let i = 0; i < a.count; i++) {
    const k = Math.round(pts[i][0] * 20) + ',' + Math.round(pts[i][2] * 20);
    if (xzMap.has(k)) uni(xzMap.get(k), i); else xzMap.set(k, i);
  }
  for (let k = 0; k < I.length; k += 3) { uni(I[k], I[k + 1]); uni(I[k], I[k + 2]); }
  const comps = new Map();
  for (let i = 0; i < a.count; i++) {
    const r = find(i);
    if (!comps.has(r)) comps.set(r, []);
    comps.get(r).push(i);
  }

  // Load overlapping bv2 tiles into a 12 m spatial grid storing [minY, maxY]
  const bvi = JSON.parse(fs.readFileSync(path.join(args.bv2, 'bv2_index.json'), 'utf8'));
  const overlap = bvi.tiles.filter((t) => t.box_xz[2] >= -1700 && t.box_xz[0] <= 2700 && t.box_xz[3] >= -5150 && t.box_xz[1] <= 3600);
  const CELL = 12;
  const bvGrid = new Map();
  let tilesRead = 0, bvVerts = 0;
  for (const t of overlap) {
    const fp = path.join(args.bv2, t.file);
    if (!fs.existsSync(fp)) continue;
    const tv = readBv2TileTops(fp);
    tilesRead++; bvVerts += tv.length;
    for (const [x, y, z] of tv) {
      const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
      let cell = bvGrid.get(k);
      if (!cell) { cell = [Infinity, -Infinity]; bvGrid.set(k, cell); }
      if (y < cell[0]) cell[0] = y;
      if (y > cell[1]) cell[1] = y;
    }
  }

  // Update estimated 6 m building heights wherever bv2 has a real height (3 m .. 150 m)
  const meta = [];
  let keptOsm = 0, replacedBv2 = 0, stillEst = 0, idxNum = 0;
  for (const idxs of comps.values()) {
    idxNum++;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const i of idxs) {
      const [x, y, z] = pts[i];
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const origH = maxY - minY;
    const isEst6 = Math.abs(origH - 6.0) < 0.15;
    let finalH = origH, source = 'osm_measured_or_level';

    if (!isEst6) {
      keptOsm++;
    } else {
      // Sample bv2 cells overlapping the building bounding box
      let bvMax = -Infinity, bvMin = Infinity, hit = false;
      for (let gx = Math.floor(minX / CELL); gx <= Math.floor(maxX / CELL); gx++) {
        for (let gz = Math.floor(minZ / CELL); gz <= Math.floor(maxZ / CELL); gz++) {
          const c = bvGrid.get(gx + ',' + gz);
          if (!c) continue;
          hit = true;
          if (c[0] < bvMin) bvMin = c[0];
          if (c[1] > bvMax) bvMax = c[1];
        }
      }
      const demY = getH(cx, cz);
      const refBase = demY != null ? demY : bvMin;
      const bvH = hit ? bvMax - refBase : -1;
      if (hit && bvH >= 3.0 && bvH <= 180.0) {
        finalH = +bvH.toFixed(2);
        const midY = (minY + maxY) / 2;
        for (const i of idxs) if (pts[i][1] > midY) pts[i][1] = minY + finalH;
        source = 'bv2_google_obt_or_floors';
        replacedBv2++;
      } else {
        source = 'estimated_6m';
        stillEst++;
      }
    }
    meta.push({ id: `osm_bldg_${idxNum}`, x: +cx.toFixed(1), z: +cz.toFixed(1), base_y_m: +minY.toFixed(2), height_m: +finalH.toFixed(2), orig_height_m: +origH.toFixed(2), source });
  }

  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pts.length; i++) {
    const o = baseOff + i * st;
    for (let c = 0; c < 3; c++) { bin.writeFloatLE(pts[i][c], o + c * 4); mn[c] = Math.min(mn[c], pts[i][c]); mx[c] = Math.max(mx[c], pts[i][c]); }
  }
  a.min = mn.map((x) => +x.toFixed(3)); a.max = mx.map((x) => +x.toFixed(3));

  let s = Buffer.from(JSON.stringify(j));
  s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]);
  const hdr = Buffer.alloc(20);
  hdr.write('glTF'); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(28 + s.length + bin.length, 8); hdr.writeUInt32LE(s.length, 12); hdr.write('JSON', 16);
  const h3 = Buffer.alloc(8); h3.writeUInt32LE(bin.length, 0); h3.write('BIN\0', 4);
  const gz = zlib.gzipSync(Buffer.concat([hdr, s, h3, bin]), { level: 9 });
  fs.writeFileSync(args.out, gz);

  const summary = {
    schema: 'tox.buildings_meta/1',
    bv2_tiles_checked: tilesRead,
    bv2_vertices_indexed: bvVerts,
    total_components: comps.size,
    osm_measured_or_level: keptOsm,
    replaced_from_bv2: replacedBv2,
    still_estimated_6m: stillEst,
    sourced_pct: +(((keptOsm + replacedBv2) / comps.size) * 100).toFixed(1),
    attribution: 'OSM (ODbL) + Google Open Buildings 2.5D Temporal (CC BY 4.0) / Overture Maps (ODbL) via projects/rr/bv2/',
    buildings: meta,
  };
  if (args.metaout) fs.writeFileSync(args.metaout, JSON.stringify(summary, null, 1));
  console.log(JSON.stringify({ ...summary, buildings: `[${meta.length} entries]`, gz_bytes: gz.length }, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
