'use strict';
const assert = require('assert');
const { closeStripEnd } = require('../tools/rr_end_slope');

const flat = () => 0;
const section = [[0, 2, 0], [0, 2, 25]];
const made = closeStripEnd(section, [1, 0], flat, () => false);
assert.equal(made.closed, true);
assert.equal(made.faces.length, 2);
for (const p of made.toe) {
  assert.ok(Math.abs(p[1]) < 1e-8);
  assert.ok(Math.abs(p[0] - 6) < 0.11, '2 m drop closes at 6 m at 1V:3H');
}
assert.deepEqual(closeStripEnd(section, [1, 0], () => null, () => false), { closed: false, reason: 'no ground' });
assert.deepEqual(closeStripEnd(section, [1, 0], flat, x => x > 2), { closed: false, reason: 'road in the way' });
console.log('rr_end_slope: all checks passed');
