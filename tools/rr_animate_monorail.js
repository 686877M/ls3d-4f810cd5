#!/usr/bin/env node
'use strict';
/* Embeds a real glTF 2.0 path animation ("monorail_train_loop") moving the
 * `train` node smoothly along the local monorail guideway spine inside
 * projects/rr/rr_monorail_osm.glb.gz, and writes models/rr_monorail_path.json.
 * Note: index.html needs a small AnimationMixer player PR to animate it live. */
const fs = require('fs');
const zlib = require('zlib');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

const raw = zlib.gunzipSync(fs.readFileSync(args.input));
const n = raw.readUInt32LE(12);
const j = JSON.parse(raw.subarray(20, 20 + n).toString('utf8').replace(/[\0 ]+$/, ''));
const oldBin = raw.subarray(28 + n);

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

// Extract ordered guideway centerline by binning X along the WSW-ENE viaduct (~6.8 km)
const gwIdx = j.nodes.findIndex((nd) => nd.name === 'guideway');
const trIdx = j.nodes.findIndex((nd) => nd.name === 'train');
if (gwIdx < 0 || trIdx < 0) throw new Error('Expected guideway and train nodes');
const gwPts = readVec3(j.meshes[j.nodes[gwIdx].mesh].primitives[0].attributes.POSITION);
const bins = new Map();
for (const [x, y, z] of gwPts) {
  const k = Math.round(x / 80);
  let b = bins.get(k);
  if (!b) { b = [0, 0, 0, 0, -Infinity]; bins.set(k, b); }
  b[0] += x; b[1] += y; b[2] += z; b[3]++; b[4] = Math.max(b[4], y);
}
const spine = [...bins.values()]
  .sort((a, b) => (a[0] / a[3]) - (b[0] / b[3]))
  .map(([sx, sy, sz, c, maxY]) => [+(sx / c).toFixed(2), +(maxY + 0.65).toFixed(2), +(sz / c).toFixed(2)]);

// Compute cumulative distance & ping-pong animation keyframes (~18 m/s)
let totalLen = 0;
const dists = [0];
for (let i = 1; i < spine.length; i++) {
  totalLen += Math.hypot(spine[i][0] - spine[i - 1][0], spine[i][2] - spine[i - 1][2]);
  dists.push(totalLen);
}
const speedMs = 20.0;
const oneWayT = Math.max(30, totalLen / speedMs);
const fullPts = spine.concat(spine.slice(0, -1).reverse());
const times = [];
const translations = [];
const rotations = [];
let tAcc = 0;
for (let i = 0; i < fullPts.length; i++) {
  if (i > 0) {
    const seg = Math.hypot(fullPts[i][0] - fullPts[i - 1][0], fullPts[i][2] - fullPts[i - 1][2]);
    tAcc += seg / speedMs;
  }
  times.push(tAcc);
  translations.push(...fullPts[i]);
  const pPrev = fullPts[Math.max(0, i - 1)], pNext = fullPts[Math.min(fullPts.length - 1, i + 1)];
  const yaw = Math.atan2(pNext[0] - pPrev[0], pNext[2] - pPrev[2]);
  // Quaternion around Y axis
  rotations.push(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
}

// Re-center train mesh vertices around its own centroid so node translation places it accurately
const trNode = j.nodes[trIdx];
const trAcc = j.accessors[j.meshes[trNode.mesh].primitives[0].attributes.POSITION];
const trBv = j.bufferViews[trAcc.bufferView];
const trSt = trBv.byteStride || 12, trOff = (trBv.byteOffset || 0) + (trAcc.byteOffset || 0);
const newBinParts = [Buffer.from(oldBin)];
const newBin0 = newBinParts[0];
let cx = 0, cy = 0, cz = 0;
for (let i = 0; i < trAcc.count; i++) {
  cx += newBin0.readFloatLE(trOff + i * trSt);
  cy += newBin0.readFloatLE(trOff + i * trSt + 4);
  cz += newBin0.readFloatLE(trOff + i * trSt + 8);
}
cx /= trAcc.count; cy /= trAcc.count; cz /= trAcc.count;
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < trAcc.count; i++) {
  const o = trOff + i * trSt;
  const v = [newBin0.readFloatLE(o) - cx, newBin0.readFloatLE(o + 4) - cy, newBin0.readFloatLE(o + 8) - cz];
  for (let c = 0; c < 3; c++) { newBin0.writeFloatLE(v[c], o + c * 4); mn[c] = Math.min(mn[c], v[c]); mx[c] = Math.max(mx[c], v[c]); }
}
trAcc.min = mn.map((x) => +x.toFixed(3));
trAcc.max = mx.map((x) => +x.toFixed(3));
trNode.translation = spine[0];
trNode.rotation = [rotations[0], rotations[1], rotations[2], rotations[3]];

// Append animation buffers
let off = newBin0.length;
const pad0 = (4 - (off % 4)) % 4;
if (pad0) { newBinParts.push(Buffer.alloc(pad0)); off += pad0; }
const appendBuf = (arr) => {
  const b = Buffer.from(arr.buffer);
  const bvIdx = j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length }) - 1;
  newBinParts.push(b);
  off += b.length;
  const pad = (4 - (off % 4)) % 4;
  if (pad) { newBinParts.push(Buffer.alloc(pad)); off += pad; }
  return bvIdx;
};
const tBv = appendBuf(new Float32Array(times));
const trBvIdx = appendBuf(new Float32Array(translations));
const rotBvIdx = appendBuf(new Float32Array(rotations));

const aTime = j.accessors.push({ bufferView: tBv, componentType: 5126, count: times.length, type: 'SCALAR', min: [0], max: [times[times.length - 1]] }) - 1;
const aTrans = j.accessors.push({ bufferView: trBvIdx, componentType: 5126, count: fullPts.length, type: 'VEC3' }) - 1;
const aRot = j.accessors.push({ bufferView: rotBvIdx, componentType: 5126, count: fullPts.length, type: 'VEC4' }) - 1;

j.animations = [{
  name: 'monorail_train_loop',
  samplers: [
    { input: aTime, interpolation: 'LINEAR', output: aTrans },
    { input: aTime, interpolation: 'LINEAR', output: aRot },
  ],
  channels: [
    { sampler: 0, target: { node: trIdx, path: 'translation' } },
    { sampler: 1, target: { node: trIdx, path: 'rotation' } },
  ],
}];
j.buffers[0].byteLength = off;

let s = Buffer.from(JSON.stringify(j));
s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]);
const bin = Buffer.concat(newBinParts);
const h = Buffer.alloc(20);
h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + bin.length, 8); h.writeUInt32LE(s.length, 12); h.write('JSON', 16);
const h3 = Buffer.alloc(8); h3.writeUInt32LE(bin.length, 0); h3.write('BIN\0', 4);
const outGlb = Buffer.concat([h, s, h3, bin]);
const gz = zlib.gzipSync(outGlb, { level: 9 });
fs.writeFileSync(args.out, gz);

const pathMeta = {
  schema: 'tox.path/1',
  node: 'train',
  animation: 'monorail_train_loop',
  speed_ms: speedMs,
  one_way_length_m: +totalLen.toFixed(1),
  one_way_duration_s: +oneWayT.toFixed(1),
  loop_duration_s: +times[times.length - 1].toFixed(1),
  waypoint_count: spine.length,
  waypoints_xyz: spine,
  source: 'Derived from OSM railway=monorail guideway centerline shifted -315 m to local datum',
};
if (args.pathout) fs.writeFileSync(args.pathout, JSON.stringify(pathMeta, null, 2));
console.log(JSON.stringify({ ...pathMeta, waypoints_xyz: `[${spine.length} points]`, gz_bytes: gz.length }, null, 2));
