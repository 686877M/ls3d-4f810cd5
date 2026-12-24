# Ring-road Section B — local generator

This is source code only. It contains no project mesh, imagery, coordinates,
survey levels, road profile, or bridge level.

## Owner-confirmed section (Saud)

The generated strip starts at a supplied outer road-edge / kerb sample in the
local scene frame `[x, z, y]`:

1. **0–1 m from the kerb:** flat shelf at road level (`y = road_y`);
2. **1–2 m:** slope down `1 m` at `1:1` (`y = road_y - 1.0 m`);
3. **2–24 m:** flat sand at the lower level (`22 m` wide) with planting.

Generate independently for both outer edges:

```sh
python3 tools/rr_section.py preview
python3 tools/rr_section.py generate /local/path/edge.json --side left
python3 tools/rr_section.py generate /local/path/edge.json --side right
```

Supply clipping intervals only after verified intersection checks against ramps,
structures, drainage and the right-of-way. The module does not invent them. A
tie-in beyond 24 m likewise needs verified ground samples and remains estimated
until then.

`tests/t_rr_section.py` verifies the 4-station-point cross-section (`0, 1, 2, 24 m`),
1:1 slope geometry, upward face winding, tight-curve clipping, and the synthetic
rev-28 datum and north/south failure class.
