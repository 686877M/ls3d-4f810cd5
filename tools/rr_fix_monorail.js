#!/usr/bin/env node
'use strict';
/* Fixes datum offset (-315.0 m) on projects/rr/rr_monorail_osm.glb.gz so the
 * OSM New Capital monorail sits in the local scene frame (instead of floating
 * +315 m above the ring), and extends every pier base down to rr_height.bin - 0.50 m. */
const fs = require('fs');
const zlib = require('zlib');
const cp = require('child_process');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];

const DATUM = 315.0;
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

const stats = { datum_shift_m: -DATUM, nodes: {} };
for (const nd of j.nodes) {
  if (nd.mesh == null) continue;
  const pr = j.meshes[nd.mesh].primitives[0];
  const a = j.accessors[pr.attributes.POSITION];
  const bv = j.bufferViews[a.bufferView];
  const st = bv.byteStride || 12;
  const baseOff = (bv.byteOffset || 0) + (a.byteOffset || 0);

  // Shift every vertex by -315 m
  const pts = [];
  for (let i = 0; i < a.count; i++) {
    const o = baseOff + i * st;
    const x = bin.readFloatLE(o), y = bin.readFloatLE(o + 4) - DATUM, z = bin.readFloatLE(o + 8);
    pts.push([x, y, z]);
  }

  let piersGrounded = 0, piersFloatingBefore = 0;
  if (nd.name === 'piers') {
    // Each pier in rr_monorail_osm.glb.gz is a 24-vertex box; seat bottom 12/lower verts to ground - 0.50 m
    for (let k = 0; k < pts.length; k += 24) {
      const grp = pts.slice(k, k + 24);
      if (grp.length < 4) continue;
      let cx = 0, cz = 0, minY = Infinity, maxY = -Infinity;
      for (const p of grp) { cx += p[0]; cz += p[2]; minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      cx /= grp.length; cz /= grp.length;
      const g = getH(cx, cz);
      if (g == null) continue;
      const targetBot = Math.min(minY, g - 0.50);
      if (minY > g + 0.1) piersFloatingBefore++;
      const midY = (minY + maxY) / 2;
      for (let q = 0; q < grp.length; q++) {
        if (pts[k + q][1] < midY) pts[k + q][1] = targetBot;
      }
      piersGrounded++;
    }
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
  stats.nodes[nd.name] = {
    verts: a.count,
    min_y_m: +mn[1].toFixed(2),
    max_y_m: +mx[1].toFixed(2),
    ...(nd.name === 'piers' ? { piers_grounded: piersGrounded, piers_floating_before: piersFloatingBefore } : {}),
  };
}

let s = Buffer.from(JSON.stringify(j));
s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]);
const h = Buffer.alloc(20);
h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + bin.length, 8); h.writeUInt32LE(s.length, 12); h.write('JSON', 16);
const h3 = Buffer.alloc(8); h3.writeUInt32LE(bin.length, 0); h3.write('BIN\0', 4);
const outGlb = Buffer.concat([h, s, h3, bin]);
const gz = zlib.gzipSync(outGlb, { level: 9 });
fs.writeFileSync(args.out, gz);
stats.glb_bytes = outGlb.length;
stats.gz_bytes = gz.length;
console.log(JSON.stringify(stats, null, 2));
