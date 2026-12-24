# RR sub-surface drainage — F681-3153

Display geometry for the Regional Ring Road main line, Suez Road junction to Ain Sokhna Road. Source drawing: `Sub surface RR` (EPSG:22992). **No coordinate table, no title block, and no raw CAD are included in this repository.**

## What was added (public work only)

- System toggle `subsurface` (`Sub-surface drainage` / `الصرف تحت السطحي`), **off by default**, stored in `projects/rr/rr_subsurface_system.json`.
- Display geometry `projects/rr/rr_subsurface.glb.gz` (`67 KB` gz).
- `57` clean-out labels merged with existing `447` labels into `projects/rr/rr_drainage_labels_504.json` (**`504` total**). Existing drainage meshes were not rebuilt, so the new clean-outs are drawn only by the `subsurface` system.
- Extractor script `tools/rr_subsurface.py` and archive patcher `tools/rr_subsurface_apply.py`.
- **`projects/regional_ring_road.toxp` and `projects/index.json` are intentionally NOT modified on this branch** (because `regional_ring_road.toxp` is a zip archive that cannot merge cleanly with concurrent branches such as `gemini/rr-strip` rev 34).

Viewer frame used for the display model: `x = E - 682600`, `z = -(N - 809900)`, `y = level - 315`.

## Counts read from the drawing

| Item | Drawing | Model |
|---|---:|---:|
| Clean-outs with GL and IL | 57 (`CO-21-1`…`CO-21-11`, `CO-22-1`…`CO-22-10`, `CO-23-3`…`CO-23-11` and `CO-23-13`…`CO-23-19`, `CO-24-4`…`CO-24-23`) | 57 |
| Clean-out symbols | 58 | 57 placed from the GL/IL blocks |
| Pipe polylines | 60 | 55 meshed |
| Pipe length on the polylines | 2429.04 m | same centreline |
| Labelled lengths | 57 labels, sum 2607.04 m | 56 labels matched to a polyline; centreline not stretched to the label |
| Diameter 110 mm | 31 pipes matched | meshed at 110 mm |
| Diameter 160 mm | 25 pipes matched | meshed at 160 mm |
| Borehole outlines | 7 outlines, labels `21`, `22`, `22`, `23A`, `23B`, `24A`, `24B` | 7 markers |
| Spot levels | 214 | used only to seat borehole markers |
| Sheets | 15 layouts besides Model | 13 sheets titled `1:500`; Master Plan `1:8000`; `SN101-CT` `1:10000` |

## Inferred items (explicitly NOT directly measured / NOT on the sheet)

1. **Pipe ends computed from slope *(inferred)*:** Where only one end of a pipe polyline has a clean-out with GL/IL, the opposite invert is computed from the labelled slope rather than read from a surveyed invert.
2. **Borehole levels from nearest spot level *(inferred)*:** The drawing gives no borehole depth or borehole GL, so each of the 7 borehole markers (drawn outline `3.6–4.0 m` across) is seated at the nearest of the `214` spot levels.
3. **`CO-23-1`, `CO-23-2`, `CO-23-12`, `CO-24-1`, `CO-24-2`, and `CO-24-3` *(inferred / missing — not on the sheet)*:** These six IDs do not appear in the drawing sequence and were **not** invented or placed.
4. **The `5` undrawn / unmeshed pipe lines *(inferred / omitted)*:** Out of `60` pipe polylines, `5` were **not meshed** because diameter (`4` polylines) or invert/slope (`4` polylines) could not be fixed from the drawing without guessing.
5. **The `0.78 m` symbol radius *(inferred)*:** Clean-out solids use the drawn plan symbol radius of `0.78 m` extruded from GL down to IL. That radius is a **CAD plan symbol size**, not a surveyed physical chamber dimension.

## Specification read, not modelled as a solid

The typical detail reads: perforated uPVC, gravel `15–45 mm`, geotextile membrane `300 g/m²`. The plan has no gravel-trench outline. The detail dimensions marked `150` are not at a confirmed scale, so no trench width was taken from them and no gravel solid was drawn. No pavement layer thicknesses are present on this file, so none were added.

## Other gaps / differences

- `models/rr_drainage.json` goes from `447` labels to `504` labels (no existing label overlapped the new groups and no new ID duplicated an old ID).
- Existing `drainage` meshes are unchanged.
- One clean-out symbol has no GL/IL block.
- Outlet invert `339.13 m` appears once and was not turned into a separate structure.
- Median absolute difference between labelled length and polyline length is `2.1 m` (largest: `20.5 m`).

## How to rebuild `regional_ring_road.toxp` on top of `main`

After merging this branch into `main` (without zip conflicts), apply the public sub-surface layer onto whatever `projects/regional_ring_road.toxp` revision is on `main`:

```bash
python3 tools/rr_subsurface_apply.py --toxp projects/regional_ring_road.toxp --repo .
```

To regenerate the GLB from a private local DXF outside this repository:

```bash
python3 tools/rr_subsurface.py --dxf /path/to/private_subsurface.dxf --repo . --private-out /tmp/rr_sub_private
```
