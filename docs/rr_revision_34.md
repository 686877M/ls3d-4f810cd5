# Regional Ring Road — Revision 34 (`F681-3153, 2022-07-21` Sheet Corrections)

Revision 34 applies the owner's **`F681-3153` (2022-07-21)** sheet corrections cleanly on top of rev 33 (`849f504`) on branch **`gemini/rr-strip`**, without touching `index.html`.

- **Archive:** `projects/regional_ring_road.toxp`
- **Rev:** `34` (parent `33`, `projects/index.json` updated to `"rev": 34`, `"qa": "docs/rr_revision_34.md"`)
- **Size:** `6,946,097` bytes (`6.62 MiB`)
- **SHA-256:** `256ff22d4261b7fbc2a2279cff4e35bc2dc00f333e516ffdf1f6e9bcd5b17b2c`
- **Read-only local sheets checked:** `~/Downloads/rr-sheets/_dxf` (`48` DXF files, including `IN06 SHRUBS` `2022-07-26` `637` layers, `IN08 SHRUBS` `2022-07-21` `630` layers, `مسار المونوريل والتدبيش.dxf` `131` layers). No raw client sheets were copied into this public repo.

## Corrections Applied (F681-3153, 2022-07-21)

| Topic | Correction in rev 34 | Source / Tool | Notes & Estimates |
|---|---|---|---|
| **25 m Phase 1 strip** | Marked as Phase 1 planting only, set out by surveyed points with free-form beds following the ramp curve. | `models/systems.json`, `F681-3153` | Sheets give **no bed widths or row counts**; sand/bed widths are marked as estimates. |
| **Trees (CT tables, no grid)** | Replaced rev 33 synthetic grid trees (`trees_mainline_r33`, `trees_loops_r33`) with **`2,145` real surveyed CT-table trees** (`models/rr_planting.json`, **`80` removed on paved roads**: `IN06: 59`, `IN08: 21`) in `projects/rr/rr_trees_ct_r34.glb.gz` (`927 KB` gz). Heights: **`ACA FAR` / `ACA SAL` / `PAR ACU` = `7.0 m`**, **`ZIZ SPI` = `5.0 m`**, R7 additions **`CAS GLA` = `4.5 m`**, **`HIB TIL` = `5.0 m`**, plus `ACA NIL` (`6.0 m`), `AZA IND` (`7.0 m`), `MOR OLE` (`5.0 m`, assumed). | `tools/rr_r34_ct_trees.js`, `models/rr_planting.json` | Clusters of 3–6 / single lines from surveyed CT coordinates (no synthetic grid). |
| **Shrubs / groundcover `m²` & densities** | Exported clipped per-interchange bed areas (`m²`) & density estimates in `models/rr_r34_planting_schedule.json`: **`APT COR` = `321,434.9 m² × 20/m² ≈ 6,428,697` plants**; **`HEM FUL` = `23,383.4 m² × 9/m² ≈ 210,451` plants**. | `tools/rr_r34_ct_trees.js`, clipped `rr_planting.glb.gz` | Interchange attribution uses nearest CT-tree centroid; cross-check against official BOQs before procurement (possible double-layered geometry in `rr_planting.glb.gz`). |
| **Interchange types & loop infields** | Recorded exact types: **`IN02` & `IN05` = full cloverleafs (infields unplanted in Phase 1)**; **`IN04` = parclo (unplanted)**; **only `IN06` = two real roundabouts**; **`IN08` = parclo (fully planted in Phase 1)**. Filtered loop planting bands to **`IN08` only** in `projects/rr/rr_loops_in08_r34.glb.gz` (`1.7 MB` gz; **`369,522` non-IN08 loop tris removed**). | `tools/rr_r34_infields_gravel.js` | Removed synthetic Phase 1 loop infield bands from `IN02`/`IN04`/`IN05`/`X1`. |
| **IN08 white gravel & rip-rap** | Added toggleable `projects/rr/rr_in08_gravel_riprap_r34.glb.gz` (`642 KB` gz): **`100 mm` white gravel (`20–40 mm` aggregate)** + **rip-rap** rock bands along `IN08` outer edges (`3,649` segs each). | `tools/rr_r34_infields_gravel.js`, `F681-3153` | Exact gravel/rip-rap polygon extents are **estimated** outside `IN08` outer kerbs. |
| **Outer hedge (`3.0–3.5 m`)** | Kept continuous `3.0–3.5 m` clipped hedge (`rr_outer_hedge_r33.glb.gz`) and tagged explicitly **`"from site photos"`**. | Verified absent across all 48 DXFs (`IN06 SHRUBS`, `IN08 SHRUBS`, etc.) | **Honest note:** `~/Downloads/rr-photos` was still missing on disk (`0` files) when checked. |
| **Carriageway spec** | Recorded explicitly in `models/systems.json`: **`5 lanes + bus lane + service lane, crossfall -1%; pavement layers TBD`**. | `F681-3153` / owner correction | Pavement layer thicknesses remain **TBD**. |

## CT-Table Tree Counts Kept (After Removing `80` on Paved Roads)

| Interchange | `ACA FAR` (7 m) | `ACA SAL` (7 m) | `PAR ACU` (7 m) | `ZIZ SPI` (5 m) | `CAS GLA` (4.5 m) | `HIB TIL` (5 m) | `ACA NIL` (6 m) | `AZA IND` (7 m) | `MOR OLE` (5 m*) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `IN02` | 72 | 47 | 89 | 30 | — | — | — | — | — |
| `IN04` | — | 81 | — | — | 50 | 45 | — | — | — |
| `IN05` | 63 | — | 30 | 22 | 74 | 32 | — | — | — |
| `IN06` | 58 | 59 | 30 | 51 | 73 | — | 80 | 68 | 63 |
| `IN08` | 174 | 156 | 252 | 446 | — | — | — | — | — |
| **Total (`2,145`)** | **367** | **343** | **401** | **549** | **197** | **77** | **80** | **68** | **63** |

*\*`MOR OLE` dimensions marked `assumed` per `models/rr_planting.json`.*

## Tests & Verification

- `PYTHONPATH=. python3 tests/t_rr_section.py` — `11` tests OK
- `PYTHONPATH=. python3 tests/t_ground_cut.py` — `5` tests OK
- `PYTHONPATH=. python3 tests/t_rr_build.py` — `3` tests OK
- `node test/rr_end_slope_test.js` — passed
- `node tests/viewer_panel_static_test.js` — passed
- `unzip -t projects/regional_ring_road.toxp` — no errors detected
- SHA-256 hash check on all `project.json["files"]` — `0` errors
- `index.html` diff lines vs `origin/main` — `0`.
