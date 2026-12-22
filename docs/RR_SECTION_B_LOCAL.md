# Ring-road Section B — local generator

This is source code only. It contains no project mesh, imagery, coordinates,
survey levels, road profile, or bridge level.

## Owner-selected section

The generated strip starts at a supplied outer road-edge sample in the local
scene frame `[x, z, y]`:

1. 0–3 m: it drops 1 m from the edge;
2. 3–25 m: it stays at the toe level, leaving 22 m of planted sand.

Run a generic local preview:

```sh
python3 tools/rr_section.py preview
```

For local project work only, supply verified road-edge samples from outside
this repository:

```sh
python3 tools/rr_section.py generate /local/path/edge.json --side left
```

Generate independently for both outer edges.  Supply clipping intervals only
after verified intersection checks against ramps, structures, drainage and the
right-of-way.  The module does not invent them.  A tie-in beyond 25 m likewise
needs verified ground samples and remains estimated until then.

`tests/t_rr_section.py` includes a synthetic reproduction of the rev-28 datum
and north/south failure class.  It cannot validate the real rev-28 GLB and
height files because project files are deliberately not present in this source
repository.
