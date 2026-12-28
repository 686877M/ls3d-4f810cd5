# RR r28 — current-model QA

| Item | Done in the current model | Source | Estimated / missing | Match |
|---|---|---|---|---|
| Clean-outs | 447 standing clean-out boxes | `models/rr_drainage.json`; covered-drainage DWGs and CB503-Model-2 | Box is 0.80 x 0.80 x 0.65 m; dimensions estimated | 100% of unique clean-out coordinates in the packaged drainage model |
| IN02 | Not changed: no packaged CAD road/edge/kerb axis overlaps the IN02 drainage extent | `src/tox_site.json` `nets.road`, `redge`, `curb`; IN02 drainage extents | Ramps and loops cannot be derived from the packaged source; no geometry was invented | 0% of the IN02 drainage extent has a packaged CAD road-axis segment |
| Monorail | Existing OSM-derived guideway, piers and train remain off by default | Official OSM map extract; way IDs in `qa_r25_monorail` | 10 m pier clearance/train dimensions estimated; viewer has no GLTF-animation player and `index.html` was not changed | Alignment asset present; runtime animation missing |
| Bridges | No geometry change in r28 | Existing OpenDRIVE assets | One-deck verification still open pending a design/profile source | Not claimed |

The archive's `qa_r28_current_model` mirrors these facts. Rev 28 is a model change; `projects/index.json` and `project.json` in the archive must both be 28.
