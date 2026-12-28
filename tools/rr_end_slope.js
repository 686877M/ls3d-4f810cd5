'use strict';

/* Local-only geometry helper.  A strip end is closed by a longitudinal
 * 1V:3H fall to the visible ground.  The caller supplies the model-ground
 * sampler, so this function has no project coordinates or model data. */
function closeStripEnd(section, direction, ground, blocked, options = {}) {
  const grade = options.horizontalPerVertical ?? 3;
  const max = options.maxDistance ?? 15;
  const step = options.step ?? 0.1;
  if (!Array.isArray(section) || section.length < 2) throw new Error('section needs at least two points');
  const length = Math.hypot(direction[0], direction[1]);
  if (!(length > 0)) throw new Error('end direction must have length');
  const dx = direction[0] / length, dz = direction[1] / length;
  const toe = [];
  for (const point of section) {
    let previous = ground(point[0], point[2]);
    if (previous == null || previous >= point[1] - 1e-6) return { closed: false, reason: previous == null ? 'no ground' : 'ground above strip' };
    let hit = null;
    for (let distance = step; distance <= max + 1e-9; distance += step) {
      const x = point[0] + dx * distance, z = point[2] + dz * distance;
      if (blocked && blocked(x, z)) return { closed: false, reason: 'road in the way' };
      const level = ground(x, z);
      if (level == null) continue;
      const slopeLevel = point[1] - distance / grade;
      if (level >= slopeLevel) {
        const previousSlope = point[1] - (distance - step) / grade;
        const t = Math.max(0, Math.min(1, (previousSlope - previous) / ((previousSlope - previous) - (slopeLevel - level))));
        const w = distance - step + step * t;
        hit = [point[0] + dx * w, point[1] - w / grade, point[2] + dz * w];
        break;
      }
      previous = level;
    }
    if (!hit) return { closed: false, reason: 'more than maximum distance' };
    toe.push(hit);
  }
  const faces = [];
  for (let i = 0; i + 1 < section.length; i++) {
    faces.push([section[i], section[i + 1], toe[i + 1]], [section[i], toe[i + 1], toe[i]]);
  }
  return { closed: true, toe, faces, tag: 'estimated: 1V:3H strip end slope' };
}

module.exports = { closeStripEnd };
