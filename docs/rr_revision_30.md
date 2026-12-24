# Regional Ring Road — Revision 30

Revision 30 applies the owner-confirmed Section B cross-section and quality upgrades directly to `projects/regional_ring_road.toxp` and the external gzipped assets in `projects/rr/`. **`index.html` was not modified on this branch.**

- **Archive:** `projects/regional_ring_road.toxp`
- **Rev:** `30` (parent `28`, `projects/index.json` updated to `"rev": 30`)
- **Size:** `6,813,966` bytes (`6.50 MiB`)
- **SHA-256:** `1718d702c0c358e167a342fc8a0f114bf0676b807355d882983955d8887ccc70`

## Changes, Sources, and Estimates

| Area | Change in rev 30 | Source | Estimated / Open |
|---|---|---|---|
| **Section B cross-section** | Both outer edges updated to **0–1 m flat at road level**, **1–2 m slope down 1 m at 1:1**, **2–24 m flat sand (22 m)** (`tools/rr_section.py`, `tools/rr_build.py`, `tools/rr_merge.js`, `docs/RR_SECTION_B_LOCAL.md`). | Owner (Saud) | `1V:3H` longitudinal end slopes and tie-in beyond 24 m are estimated. On the real merge, `59` ends reported `no ground` beyond the cut ground edge, `1` `road in the way`, and `2` `ground above strip`. |
| **Sand** | New `sand_section_b` system (`projects/rr/rr_sand_section_b.glb.gz`, `on: true`) with procedural tileable desert-sand PNG texture (`128×128`, `8 m` UV repeat, `roughness: 0.96`). Cut **`14,607`** sand triangles underneath real planting-bed footprints (`699,503` bed tris checked). | Section B (owner) + real bed outlines (`rr_planting.glb.gz`) | Procedural ripple/grain texture and `1V:3H`/`1V:2H` fill colour are visual estimates. |
| **Planting (4 typed toggles)** | Split into 4 independent GLB layers/toggles with distinct materials (`tools/rr_quality_planting.js`):<br>• `planting_groundcover`: `533,865` real bed tris, `+0.16 m` low mass (`8.36 MB` gz)<br>• `planting_purple_shrub`: `172,559` real purple/accent bed tris raised to `0.70 m` (`0.6–0.8 m` spec, `2.86 MB` gz)<br>• `planting_ficus_hedge`: `1,137` runs, `3.0 m` (`2.5–3.5 m`) canopy + white trunks (`309 KB` gz)<br>• `planting_trees`: `1,488` real positions filtered to `>=6.5 m` spacing (`737` too-close skipped), `4.5 m` round crowns on white trunks (`703 KB` gz)<br>Legacy `planting` system retained (without the obsolete old `2 m / 1:1 / 3 m` `rr_corridor_cross_section.glb`). | Real bed outlines (`rr_planting.glb.gz`), tree positions (`rr_planting.json`), heights/spacing (owner) | Ficus hedge placement follows Section B outer sand strips (no CAD Ficus outline packaged). Tree crown shape/trunk limewash and purple species grouping are modelled visually. |
| **IN05 Twin Bridge** | Upgraded `projects/rr/rr_in05_bridge.glb.gz` (`171 KB` gz, `tools/rr_quality_bridges.js`): 2 separate carriageway decks (`bridge0`/`bridge1`), precast girders, crossheads, **16 round `1.20 m` dia columns** embedded `-0.35 m`, **48 elastomeric bearings**, **116 ribbed parapet ribs (`1.00 m`)**, **4 rock-pitched abutment slopes (`1V:1.5H`)**, and **4 × `6.0 m` flush approach slabs**. | Existing IN05 bridge decks (`rr_in05_bridge.glb.gz`) + owner/typical ratios | Column diameter (`1.20 m`), bearing pads, parapet ribs, riprap slopes, and `6.0 m` approach slabs are typical/estimated (no structural bridge drawings packaged). |
| **Clean-up & QA** | `17` ground tiles cut beneath Section B (`8,583` tris modified; **`0 / 22,382` sand tris buried**). `rr_ring_continuous.glb.gz` median barrier normalized to **`1.00 m`**, **`115`** old slope triangles removed. **`32`** Section B clean-outs exported to `rr_cleanouts_r30.glb.gz` (`0.30 × 0.30 m` block, `+0.15 m` above sand, `-0.05 m` embed, `160 mm` OD riser, `85 mm` typical cap radius). Vertical z-fighting offsets applied (`deck +0.02 m`, `groundcover +0.16 m`, `purple shrub +0.70 m`). | `tools/rr_merge.js`, `tools/rr_quality_cleanup.js`, `models/rr_drainage.json`, owner clean-out spec | Cap radius (`85 mm`) is typical (`CB504` shows `110 mm` pipe). Clean-outs outside Section B retain legacy `rr_cleanout_boxes.glb`. `10` of `32` Section B clean-outs sit below the old packaged top level (`clean_outs_new_top_below_old`). |

## Real Merge Metrics (`tools/rr_merge.js`)

- Section B strip length: **`6,573 m`** left, **`6,515 m`** right (`13,088 m` total)
- High-fill (`>= 5 m`) skipped to `1V:2H`: `0 m` left, `20 m` right
- Bridge ranges skipped: `326 m` left, `360 m` right
- Ground tiles cut: `17` (`8,583` triangles modified), `buried = 0 / 22,382`
- Cells removed for interchange roads: `3,718`
- Clean-outs snapped onto Section B sand: `32` (`10` new top below old)
- Old ring slope triangles removed: `115`
- Cache-busting `?h=r30-<sha12>` updated in `models/systems.json` for every changed `.glb.gz`.

## Verification

- `PYTHONPATH=. python3 tests/t_rr_section.py` — 11 tests OK
- `PYTHONPATH=. python3 tests/t_ground_cut.py` — 5 tests OK
- `PYTHONPATH=. python3 tests/t_rr_build.py` — 3 tests OK
- `node test/rr_end_slope_test.js` — passed
- `unzip -t projects/regional_ring_road.toxp` — no errors detected
- SHA-256 hash verification of every entry in `project.json["files"]` — `0` errors
