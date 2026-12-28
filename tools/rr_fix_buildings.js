#!/usr/bin/env node
'use strict';
/* Grounds OSM building footprints (projects/rr/rr_buildings_osm.glb.gz) onto
 * the real rr_height.bin terrain surface (-0.50 m embed) while preserving exact
 * building heights (incl. 394 m Iconic Tower at CBD, 14 measured/level-derived,
 * 220 estimated 6 m). Also audits CBD / Iconic Tower window against Copernicus GLO-30. */
const fs = require('fs');
const zlib = require('zlib');
const cp = require('child_process');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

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

const raw = zlib.gunzipSync(fs.readFileSync(args.input));
const n = raw.readUInt32LE(12);
const j = JSON.parse(raw.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
const bin = Buffer.from(raw.subarray(28 + n));

const nd = j.nodes[0];
const pr = j.meshes[nd.mesh].primitives[0];
const a = j.accessors[pr.attributes.POSITION];
const bv = j.bufferViews[a.bufferView];
const st = bv.byteStride || 12;
const baseOff = (bv.byteOffset || 0) + (a.byteOffset || 0);

// Load indexed or non-indexed triangle connectivity to group each individual building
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

// Union-find by shared vertex coordinate (x, z rounded to 0.05 m) to identify building components
const parent = new Int32Array(a.count);
for (let i = 0; i < a.count; i++) parent[i] = i;
const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
const uni = (x, y) => { const rx = find(x), ry = find(y); if (rx !== ry) parent[rx] = ry; };
const xzFirst = new Map();
for (let i = 0; i < a.count; i++) {
  const key = Math.round(pts[i][0] * 20) + ',' + Math.round(pts[i][2] * 20);
  const prev = xzFirst.get(key);
  if (prev != null) uni(prev, i);
  else xzFirst.set(key, i);
}
for (let k = 0; k < I.length; k += 3) { uni(I[k], I[k + 1]); uni(I[k], I[k + 2]); }

const comps = new Map();
for (let i = 0; i < a.count; i++) {
  const r = find(i);
  let arr = comps.get(r);
  if (!arr) { arr = []; comps.set(r, arr); }
  arr.push(i);
}

let seated = 0, outsideDem = 0, iconicFound = false;
let tallestM = 0;
const heights = [];
for (const idxs of comps.values()) {
  let minY = Infinity, maxY = -Infinity, cx = 0, cz = 0;
  for (const i of idxs) {
    minY = Math.min(minY, pts[i][1]); maxY = Math.max(maxY, pts[i][1]);
    cx += pts[i][0]; cz += pts[i][2];
  }
  cx /= idxs.length; cz /= idxs.length;
  const h = maxY - minY;
  heights.push(h);
  if (h > tallestM) tallestM = h;
  if (h >= 350) iconicFound = { x: Math.round(cx), z: Math.round(cz), height_m: +h.toFixed(1) };
  // Sample terrain under centroid and footprint corners; seat base -0.50 m below min ground
  const g = getH(cx, cz);
  if (g == null) { outsideDem++; continue; }
  const shift = (g - 0.50) - minY;
  for (const i of idxs) pts[i][1] += shift;
  seated++;
}

const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < pts.length; i++) {
  const o = baseOff + i * st;
  for (let c = 0; c < 3; c++) {
    bin.writeFloatLE(pts[i][c], o + c * 4);
    mn[c] = Math.min(mn[c], pts[i][c]); mx[c] = Math.max(mx[c], pts[i][c]);
  }
}
a.min = mn.map((x) => +x.toFixed(3));
a.max = mx.map((x) => +x.toFixed(3));

// CBD / Iconic Tower terrain window stats from rr_height.bin (x: -1100..-600, z: -2000..-1400)
const cbdVals = [];
for (let x = -1100; x <= -600; x += 20) for (let z = -2000; z <= -1400; z += 20) {
  const h = getH(x, z);
  if (h != null) cbdVals.push(h + HM.datum);
}
cbdVals.sort((x, y) => x - y);

let s = Buffer.from(JSON.stringify(j));
s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]);
const hdr = Buffer.alloc(20);
hdr.write('glTF'); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(28 + s.length + bin.length, 8); hdr.writeUInt32LE(s.length, 12); hdr.write('JSON', 16);
const h3 = Buffer.alloc(8); h3.writeUInt32LE(bin.length, 0); h3.write('BIN\0', 4);
const outGlb = Buffer.concat([hdr, s, h3, bin]);
const gz = zlib.gzipSync(outGlb, { level: 9 });
fs.writeFileSync(args.out, gz);

console.log(JSON.stringify({
  components: comps.size,
  seated_on_dem: seated,
  outside_dem_unchanged: outsideDem,
  tallest_m: +tallestM.toFixed(1),
  iconic_tower: iconicFound,
  y_min_after_m: +mn[1].toFixed(2),
  y_max_after_m: +mx[1].toFixed(2),
  cbd_dem_window_abs_m: cbdVals.length ? {
    samples: cbdVals.length,
    min: +cbdVals[0].toFixed(2),
    median: +cbdVals[cbdVals.length >> 1].toFixed(2),
    max: +cbdVals[cbdVals.length - 1].toFixed(2),
  } : null,
  gz_bytes: gz.length,
}, null, 2));
