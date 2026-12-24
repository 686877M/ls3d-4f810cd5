# Regional Ring Road — Revision 32

Revision 32 resolves the rev 31 follow-up list on `codex/rr-r20` without touching `index.html`.

- **Archive:** `projects/regional_ring_road.toxp`
- **Rev:** `32` (parent `31`, `projects/index.json` updated to `"rev": 32`, `"qa": "docs/rr_revision_32.md"`)
- **Size:** `6,827,266` bytes (`6.51 MiB`)
- **SHA-256:** `6510e53ab4f1eebbe8ebd96354400b01596a3ff67570b262464833739b4f3b8b`
- **Code commits on `codex/rr-r20`:**
  - `86a8753` — `tools/rr_animate_monorail.js` + `projects/rr/rr_monorail_osm.glb.gz` (`36,222` B gz)
  - `5edb007` — `tools/rr_upgrade_buildings_bv2.js` + `projects/rr/rr_buildings_osm.glb.gz` (`62,480` B gz)
  - `e4628ca` — `tools/rr_merge.js` (end-slope reach `15 → 20 m`, chainage logging for open ends)

## Rev 32 Changes, Sources, Match %, and What Is Estimated

| Item | Done in rev 32 | Source / Tool | Match % / Open / Estimated |
|---|---|---|---|
| **Monorail train animation** | Added glTF 2.0 `animations` clip `monorail_train_loop` (`54` waypoints, `7,116 m` one-way, `20 m/s`, `711.6 s` loop) inside `projects/rr/rr_monorail_osm.glb.gz` (`36,222` B gz) plus `models/rr_monorail_path.json` (`tox.path/1`). | `tools/rr_animate_monorail.js`, OSM `railway=monorail` centerline shifted `-315 m` to local datum | **Player split out:** `index.html` on `main` had no `AnimationMixer` playback code and `codex/rr-r20` must not touch `index.html`. Opened minimal standalone player PR: **https://github.com/686877M/ls3d-4f810cd5/pull/10** (`feat/gltf-animation-player`, commit `2d8dbb2`, `+5/-2` lines). Train speed/dimensions are estimated. |
| **Buildings heights (`220 × 6 m` replaced)** | Matched `50` overlapping `projects/rr/bv2/` tiles (`767,461` vertices) against all `208` connected OSM building components. Kept **`14`** `osm_measured_or_level` heights (incl. Iconic Tower `394.0 m`, `171.6 m`, `141.9 m`, `138.6 m`) and replaced **`194`** estimated `6 m` components from `bv2` (`min 3.26 m`, `p25 10.89 m`, `median 17.65 m`, `p75 26.58 m`, `p95 31.35 m`, `max 93.68 m`). `still_estimated_6m: 0`. Metadata exported to `models/rr_buildings_meta.json` (`tox.buildings_meta/1`). | `tools/rr_upgrade_buildings_bv2.js`, OSM (ODbL) + Google Open Buildings 2.5D Temporal (CC BY 4.0) / Overture Maps (ODbL) via `projects/rr/bv2/` | **100% matched (`208 / 208`).** Caveat: individual `bv2` tile GLBs blend `map`/`floors`/`Google OBT 2.5D`/`assumed` heights without per-building source tags inside the GLB geometry, so replaced entries are tagged `bv2_google_obt_or_floors`. |
| **Open strip end slopes** | Increased end-slope reach in `tools/rr_merge.js` from `15 m` → `20 m` and logged exact chainage for every non-cut open end. **`8` longitudinal `1V:3H` end slopes closed (`48` tris)**; **`51` ends in cut** (`ground above strip`, correctly not sloped downward). | `tools/rr_merge.js`, `tools/rr_end_slope.js`, `models/rr_height.bin` | **3 non-cut open ends remain** (exact table below). Do not invent terrain north of `rr_height.bin`. |
| **IN02** | Kept unchanged — **no road/ramp geometry invented.** | Audited in rev 31 (`models/rr_drainage.json`, `models/rr_planting.json`) | **Open** (`0%` packaged CAD road/edge/kerb axis) until source CAD/OpenDRIVE is supplied. |

## Remaining Non-Cut Open Strip Ends (Exact Chainage)

| Side | Chainage `s_m` | Reason | Local `e_xyz` (m) | Note |
|---|---:|---|---|---|
| `right` | `-2320` | `road in the way` | `[-135.8, 30.9, 514.5]` | Blocked by adjacent road surface within `20 m` reach |
| `left` | `3665` | `road in the way` | `[2102.5, -23.3, -5027.0]` | Blocked by adjacent road surface within `20 m` reach |
| `left` | `4975` | `no ground` | `[2838.3, -32.6, -6119.5]` | `11.5 m` north of `rr_height.bin` northern boundary (`z0 = -6108.0`) |

## Viewer Verification (Real `index.html` from PR #9 + RR rev 32)

Loaded `projects/regional_ring_road.toxp` (rev 32) directly in the real PR #9 `index.html` (local server + `window.__XTEST = true` + `sessionStorage['xto-auth']='1'`, no auth changes) and toggled `syx:monorail` + `syx:buildings_osm` ON. All `21` registered layers appeared in `#vuiPop` (roads, bridges, monorail, drainage, irrigation, 4 typed planting layers, buildings, `sand_section_b`, ground, contours, surroundings).

Images are hosted on the orphan `pr9-screenshots` branch under `real_v2/` so the model branch stays lightweight:

- **1440 × 900 (normal, layer panel open):**
  ![RR rev 32 at 1440px open](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/real_v2/real_1440_open.png)
- **1440 × 900 (full screen, monorail + buildings ON):**
  ![RR rev 32 at 1440px fullscreen](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/real_v2/real_1440_fullscreen.png)
- **768 × 1024 (dashboard pane, layer panel open):**
  ![RR rev 32 at 768px open](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/real_v2/real_768_open.png)
- **375 × 812 (full screen, mobile dock):**
  ![RR rev 32 at 375px fullscreen](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/real_v2/real_375_fullscreen.png)

Overlap checks across all 9 tested states (`1440/768/375` × `closed/open/fullscreen`): `overlaps: []`, `external_overlaps_with_bar: []`, `bar_pop_overlap: false`, `bar_clipped: false`, `horiz_overflow: false`, uniform `44 px` button heights.

## Automated Tests

- `PYTHONPATH=. python3 tests/t_rr_section.py` — `11` tests OK
- `PYTHONPATH=. python3 tests/t_ground_cut.py` — `5` tests OK
- `PYTHONPATH=. python3 tests/t_rr_build.py` — `3` tests OK
- `node test/rr_end_slope_test.js` — passed
- `unzip -t projects/regional_ring_road.toxp` — no errors detected
- SHA-256 verification on `project.json["files"]` — `0` errors
- `index.html` untouched on `codex/rr-r20`.
