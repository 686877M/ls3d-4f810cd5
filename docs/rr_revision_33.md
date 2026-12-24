# Regional Ring Road — Revision 33 (`gemini/rr-strip`)

Revision 33 was branched directly from `origin/main` (`af13944`, rev 32) on **`gemini/rr-strip`** without touching `index.html` (which already contains PR #9's viewer dock and PR #10's `AnimationMixer` player).

- **Archive:** `projects/regional_ring_road.toxp`
- **Rev:** `33` (parent `32`, `projects/index.json` updated to `"rev": 33`, `"qa": "docs/rr_revision_33.md"`)
- **Size:** `6,944,138` bytes (`6.62 MiB`)
- **SHA-256:** `658027cadeaa2e96f1e5f12270ddfa67efe155db0c57859c350fb1f9cefb0216`
- **Scope:** `25 m` road right-of-way strip (both outer edges), right-turn slip roads/loops, and monorail concrete viaduct. Buildings and non-strip green areas left unchanged.

## Sources & Sheets Used

| Source | Status | What was extracted / used |
|---|---|---|
| `projects/rr/rr_planting.glb.gz` | **Used** | All **23 real named bed species** (`حوض *`, CAD-derived outlines) and `models/rr_planting.json` (`2,225` tree positions for encroachment audit). No separate 24th-species file exists locally. |
| `04_2022-06-27_2022.06.15_Regional Road LS.rar` (Google Drive) | **Converted via ODA File Converter** | `INTERCHANGE02.dxf` (`52 MB`), `INTERCHANGE04.dxf` (`50 MB`), `INTERCHANGE05.dxf` (`52 MB`). Checked all layer tables & block entities: **no outer `ficus`/`hedge` line drawn** (only `11` shared `Screening` survey xref lines). |
| `2022-07-21 SHRUBS & GROUND COVER SHOPDRAWING` (Google Drive × 4 DWGs) | **Converted via ODA File Converter** | `IN02.dxf` (`120 MB`, `635` layers), `IN04final.dxf` (`71 MB`, `164` layers), `IN05.dxf` (`83 MB`, `165` layers), `IN08.dxf` (`126 MB`, `631` layers). **No outer `ficus`/`hedge` layer drawn** in any sheet (`IN04final`/`IN05`: `0` hits; `IN02`/`IN08`: `1` shared `Screening` survey xref). |
| `~/Downloads/rr-photos` (64 site photos) | **Not found on disk** | Path did not exist on the Mac (`~/Downloads/rr-sheets/` exists, `0` JPEGs inside). **Reported honestly — no photo inspection was fabricated.** All photo-referenced dimensions therefore follow the owner's explicit prompt spec and are marked **estimated / from owner spec**. |
| `projects/rr/rr_ic_IN04/IN05/IN06/IN08/X1.glb.gz`, `rr_ring_continuous.glb.gz`, `rr_sand_section_b.glb.gz`, `models/rr_height.bin` | **Used** | Decoded via `vendor/meshopt_decoder.js` for exact paved road masks, slip-road outer kerbs, main-line Section B strip, and pier grounding. |

## Changes Implemented (Items 1–9)

1. **Main-line cross-section (`tools/rr_r33_strip.js`):**
   - Lowered `ring_median_barrier` in `projects/rr/rr_ring_continuous.glb.gz` (`889 KB` gz) from `1.00 m` → **`0.80 m`** (`1,451` vertices updated; owner rev 33 spec).
   - Built `projects/rr/rr_sand_r33.glb.gz` (`1.6 MB` gz, textured `128×128` PNG): bare sand strictly in the first **`3–5 m`** (`10,505` tris) beside the kerb/slope (`0–1 m` flat, `1–2 m` `1:1` slope), planting soil base from `6 m` to `25 m` (`18,863` tris), plus `1–2 m` sand edging on loops/slip roads. `789` overlapping road tris removed.
2. **All 23 real bed species (`tools/rr_r33_species.js`):**
   - Replaced the 4 generic rev 32 layers with **5 grouped, toggleable GLBs** preserving **every single one of the 23 real `حوض *` node names**, PBR colors, and organic mounding heights (`482,357` tris kept after clipping/clustering):
     - **`rr_beds_aptcor_r33.glb.gz`** (`1.4 MB` gz): `APT COR` (*Aptenia cordifolia*, dominant dark green mounding **`0.35 m`**)
     - **`rr_beds_iceplant_r33.glb.gz`** (`1.7 MB` gz): `LAM AUR` (`0.20 m`), `CAR EDU` (`0.22 m`), `SED CAU` (`0.17 m`)
     - **`rr_beds_shrub_orange_r33.glb.gz`** (`713 KB` gz): `LAN CAM-R` (`0.70 m`), `HEM FUL` (`0.65 m`), `HAM PAT` (`0.75 m`), `HIB ROS` (`0.78 m`)
     - **`rr_beds_fountain_grass_r33.glb.gz`** (`1.5 MB` gz): `PEN SET` (`1.00 m`, beige plumes), `PEN RUB` (`0.98 m`, purple plumes)
     - **`rr_beds_species_other_r33.glb.gz`** (`2.3 MB` gz): `ALT DEN` (`0.70 m` purple clipped), `TRA PAL`, `BOU PIX`, `CAR MAC`, `WED TRI`, `DIE GRA`, `LAN MON`, `LAN NAN`, `LAN CAM-W`, `HIB BRA`, `DUR ERC`, `ATR NAR`, `BRE DIS`.
3. **Continuous outer clipped hedge (`tools/rr_r33_strip.js`):**
   - Built `projects/rr/rr_outer_hedge_r33.glb.gz` (`537 KB` gz): **`492` continuous clipped segments (`3.0–3.5 m`, avg `3.25 m`, no gaps)** along both outer `23–25 m` edges with **pale thin stems (`0.0–0.65 m`)** at the base (`8` segments skipped where roads cross). **Source tag:** *from owner spec (not drawn in the 7 CAD sheets; `~/Downloads/rr-photos` not found on disk)*.
4. **Main-line trees (`tools/rr_r33_species.js`):**
   - Removed the regular `6–8 m` grid. Placed **`233` few, young, irregular trees (`3.1–5.0 m`)** in front of the outer hedge (`22–44 m` irregular spacing, natural bark) in `projects/rr/rr_trees_mainline_r33.glb.gz` (`177 KB` gz).
5. **Loops & slip-road planting (`tools/rr_r33_strip.js` + `tools/rr_r33_species.js`):**
   - `projects/rr/rr_loops_planting_r33.glb.gz` (`5.5 MB` gz): `1–2 m` sand edging (in `rr_sand_r33.glb.gz`), low green band (`0.22 m`), dark purple clipped band (`0.70 m`), and hedge (`2.5–3.0 m`, avg `2.75 m`) with white-limewashed trunks (`11,226` outer loop segments, `582` skipped on road).
   - `projects/rr/rr_trees_loops_r33.glb.gz` (`4.8 MB` gz): **`9,073` regular round-crown trees (`4.2–5.0 m`)** on white-limewashed trunks spaced outside paved lanes and kerbs across `118.8 km` of interchange outer edges.
6. **Monorail concrete viaduct (`tools/rr_r33_monorail.js`):**
   - Upgraded `projects/rr/rr_monorail_osm.glb.gz` (`164 KB` gz): **haunched concrete box-girder** (`8,864` tris, `2.35 m` over piers → `1.30 m` mid-span parabolic haunch), **`78` round concrete columns (`r = 0.88 → 0.82 m`, `65` grounded to `rr_height.bin - 0.50 m`)** topped with **flared conical concrete caps (`r = 0.82 → 2.15 m`, height `1.65 m`)**, preserving the **`monorail_train_loop`** glTF 2.0 animation.
7. **Right-turn slip roads & kerbs (`tools/rr_r33_slip_roads.js`):**
   - Built `projects/rr/rr_slip_kerbs_r33.glb.gz` (`1.1 MB` gz): continuous concrete outer kerbs (`0.20 m × 0.15 m`, `-0.05 m` embed) across **`IN04`** (`2,461` segs / `23,576 m`), **`IN05`** (`3,147` / `29,887 m`), **`IN06`** (`1,235` / `11,790 m`), **`IN08`** (`4,013` / `37,921 m`), and **`X1`** (`1,613` / `15,669 m`).
8. **Encroachment removals (exact meshopt-decoded paved mask — saved inside `models/rr_r33_encroachment_report.json`):**
   - **Legacy CAD trees (`2,225` audited):** **`80` removed** on paved carriageways/shoulders (**`IN06`: `59`**, **`IN08`: `21`**).
   - **Planting bed triangles:** **`25,556` removed** on paved carriageways/shoulders/slip roads/turning lanes (largest: `APT COR` `8,933`, `LAM AUR` `4,002`, `DIE GRA` `3,508`, `ALT DEN` `2,097`, `PEN SET` `1,586`, `CAR EDU` `1,338`, `LAN MON` `1,147`, `WED TRI` `781`).
   - **Strip sand / hedge / loop segments skipped on paved roads:** `789` sand tris, `8` outer-hedge segs, `582` loop-band segs.

## Per-Species Bed Summary (23 Real Species)

| Species | Group | Height (m) | Tris Kept | Tris Removed on Road |
|---|---|---:|---:|---:|
| `APT COR` | `aptcor` | 0.35 | 91,022 | 8,933 |
| `LAM AUR` | `iceplant` | 0.20 | 60,961 | 4,002 |
| `PEN SET` | `grass` | 1.00 | 52,234 | 1,586 |
| `CAR EDU` | `iceplant` | 0.22 | 48,182 | 1,338 |
| `PEN RUB` | `grass` | 0.98 | 43,005 | 251 |
| `WED TRI` | `other` | 0.25 | 38,039 | 781 |
| `ALT DEN` | `other` | 0.70 | 26,511 | 2,097 |
| `DIE GRA` | `other` | 0.48 | 24,105 | 3,508 |
| `HEM FUL` | `orange` | 0.65 | 19,470 | 0 |
| `LAN CAM-R` | `orange` | 0.70 | 14,329 | 117 |
| `LAN MON` | `other` | 0.30 | 11,055 | 1,147 |
| `TRA PAL` | `other` | 0.45 | 9,315 | 392 |
| `HIB ROS` | `orange` | 0.78 | 8,268 | 151 |
| `CAR MAC` | `other` | 0.68 | 6,106 | 61 |
| `BRE DIS` | `other` | 0.58 | 5,978 | 454 |
| `LAN CAM-W` | `other` | 0.55 | 5,196 | 321 |
| `BOU PIX` | `other` | 0.70 | 5,034 | 68 |
| `SED CAU` | `iceplant` | 0.17 | 4,833 | 0 |
| `LAN NAN` | `other` | 0.45 | 4,076 | 200 |
| `HIB BRA` | `other` | 0.68 | 3,358 | 149 |
| `HAM PAT` | `orange` | 0.75 | 688 | 0 |
| `DUR ERC` | `other` | 0.72 | 345 | 0 |
| `ATR NAR` | `other` | 0.55 | 247 | 0 |

## What Is Still Estimated / Open

- **`~/Downloads/rr-photos` was missing** — haunch depths (`2.35 / 1.30 m`), round pier/cap radii (`0.82–0.88 m` / `2.15 m`), hedge base stems (`0.65 m`), exact barrier profile (`0.80 m`), and main-line irregular tree spacing (`22–44 m`) are therefore **estimated from the owner's prompt spec** rather than measured from photos.
- **Outer hedge line** is *not* drawn in any of the 7 converted CAD DXFs (`Regional Road LS.rar` × 3 + `2022-07-21 SHRUBS` × 4), so it follows the `23–25 m` outer edge of the Section B strip.
- **IN02** remains open pending source CAD road axis (no geometry invented).

## Viewer Verification Screenshots (`375 / 768 / 1440 px`, local `window.__XTEST` only)

Images hosted on the orphan `pr9-screenshots` branch under `rr33/`:

- **1440 × 900 (open & full screen):**
  ![RR rev 33 1440 open](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/rr33/rr33_1440_open.png)
  ![RR rev 33 1440 fullscreen](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/rr33/rr33_1440_fullscreen.png)
- **768 × 1024 (open):**
  ![RR rev 33 768 open](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/rr33/rr33_768_open.png)
- **375 × 812 (open & full screen):**
  ![RR rev 33 375 open](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/rr33/rr33_375_open.png)
  ![RR rev 33 375 fullscreen](https://raw.githubusercontent.com/686877M/ls3d-4f810cd5/pr9-screenshots/rr33/rr33_375_fullscreen.png)

## Tests Run

- `PYTHONPATH=. python3 tests/t_rr_section.py` — `11` tests OK
- `PYTHONPATH=. python3 tests/t_ground_cut.py` — `5` tests OK
- `PYTHONPATH=. python3 tests/t_rr_build.py` — `3` tests OK
- `node test/rr_end_slope_test.js` — passed
- `node tests/viewer_panel_static_test.js` — passed
- `unzip -t projects/regional_ring_road.toxp` — no errors detected
- SHA-256 hash check on all `project.json["files"]` — `0` errors
- `index.html` diff lines vs `origin/main` — `0`.
