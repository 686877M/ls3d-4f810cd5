# Regional Ring Road — Revision 31

Revision 31 resolves the rev 30 follow-up list on `codex/rr-r20` without touching `index.html`.

- **Archive:** `projects/regional_ring_road.toxp`
- **Rev:** `31` (parent `30`, `projects/index.json` updated to `"rev": 31`)
- **Size:** `6,820,420` bytes (`6.50 MiB`)
- **SHA-256:** `c75447d80796e93bf7fa82a73ce2ff506078b0ad32d3210738ad59f199227c7e`

## Rev 31 Changes, Sources, and Open Items

| Item | Done in rev 31 | Source / Tool | Still Open / Estimated |
|---|---|---|---|
| **Groundcover `< 3 MB` gz** | Clustered `projects/rr/rr_plant_groundcover.glb.gz` (`cell = 2.5 m`, `minArea² = 0.25`, `KHR_mesh_quantization`) from **`8.36 MB` (`533,865` tris) → `1.66 MB` (`1,743,743` B, `210,398` tris)**. Also optimized `rr_plant_purple_shrub.glb.gz` from **`2.86 MB` → `1.28 MB` (`1,346,427` B, `170,717` tris)**. | `tools/rr_optimize_groundcover.js`, real bed outlines (`rr_planting.glb.gz`) | Slight decimation on dense curved bed corners (`2.5 m` cell). |
| **59 open strip end slopes** | Added `rr_height.bin` (`6 m` DEM) fallback inside `tools/rr_merge.js` (`Hend`) and re-ran against the real uncut terrain. **`no ground` dropped from `59` → `1`**; **`8` longitudinal `1V:3H` end slopes closed (`48` tris)** in `rr_sand_section_b.glb.gz` (`1,022,921` B gz). | `tools/rr_merge.js`, `tools/rr_end_slope.js`, `models/rr_height.bin` | `51` ends are in **cut** (`ground above strip` — correctly not sloped downward), `2` blocked by `road in the way`, `1` `no ground`. |
| **Monorail** | Fixed critical **`+315.0 m` datum bug** in `projects/rr/rr_monorail_osm.glb.gz` (`34 KB` gz): shifted all nodes **`y -= 315.0 m`** into local scene frame (`guideway: 17.66..24.86 m`, `train: 21.46..23.66 m`, `piers: -5.76..24.53 m`) and extended all **`91` piers** down to `rr_height.bin - 0.50 m` (**`62` floating piers fixed**). | `tools/rr_fix_monorail.js`, OSM `railway=monorail` (13 ways), `rr_height.bin` | Train animation remains a static proxy (viewer has no GLTF animation player and `index.html` is untouched on this branch). Pier clearance/train size estimated. |
| **CBD DEM check** | Located the **Iconic Tower** footprint in `rr_buildings_osm.glb.gz` at `x = -822, z = -1697` (`394.0 m`). Sampled `rr_height.bin` across the CBD window (`x: -1100..-600, z: -2000..-1400`, `806` samples): **`313.90..324.66 m` abs** (median **`317.05 m`**) vs Copernicus GLO-30 full-window reference (`281.73..345.43 m`, median `311.72 m`, `p90 = 328.42 m`). | `tools/rr_fix_buildings.js`, `projects/rr/rr_copernicus_glo30.md` | Exact CBD exit chainage/survey profile is still not supplied; no single road vertex raised by assumption. |
| **Building heights & grounding** | Grouped `projects/rr/rr_buildings_osm.glb.gz` (`62.7 KB` gz) into **`208` connected components** and seated **`208 / 208`** onto `rr_height.bin - 0.50 m` (`outside_dem: 0`), preserving real heights (`394 m` Iconic Tower, `14` measured/level-derived, `220` estimated `6 m`). | `tools/rr_fix_buildings.js`, OSM building ways, `rr_height.bin` | `220` buildings still use estimated `6 m` height; reconcile with `bv2` (`72,618` buildings: `6` map, `141` floors, `33,998` Google OBT, `38,473` assumed) before replacing massing. |
| **IN02 audit** | Verified all packaged IN02 data: **`192` drainage labels (`1,066` pieces)** in `rr_drainage.json` and **`238` trees** in `rr_planting.json` (`x: -1790.0..-1059.9`, `z: 2425.7..3354.8`, `y: 42.6..60.7 m`). **No road/ramp geometry was invented.** | `models/rr_drainage.json`, `models/rr_planting.json`, `src/tox_site.json` | **`0%`** of the IN02 drainage extent has a packaged CAD road/edge/kerb axis; ramps and loops remain open pending source CAD/OpenDRIVE export. |

## Verification

- `PYTHONPATH=. python3 tests/t_rr_section.py` — 11 tests OK
- `PYTHONPATH=. python3 tests/t_ground_cut.py` — 5 tests OK
- `PYTHONPATH=. python3 tests/t_rr_build.py` — 3 tests OK
- `node test/rr_end_slope_test.js` — passed
- `unzip -t projects/regional_ring_road.toxp` — no errors detected
- SHA-256 hash check on every entry in `project.json["files"]` — `0` errors
- `index.html` untouched on `codex/rr-r20`.
