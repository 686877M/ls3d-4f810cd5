# Regional Ring Road: estimated numbers in rev 34, 35 and 36

One table of every number in the RR model that was not read from a drawing, a survey or a measured data set, with where it came from and what would confirm it. Built from `docs/rr_revision_30.md` to `docs/rr_revision_34.md`, `docs/rr_subsurface.md` and the 64 site photos taken on 2026-12-23.

**About the site photos:** the 64 photos have no GPS and no object of known size next to the hedge or the monorail, so they confirm **shapes only**. No number below was changed from a photo in rev 35. Rev 33 and rev 34 tag the outer hedge "from site photos", but rev 33's own notes say the photo folder was not on disk when it was built, so those heights came from the owner's spec, not from the photos.

**Road-side section (rev 36):** the only section drawing found is the sketch attached to RFI `ME-RR-MEP-RFI-01` (31-07-2022, `SKECH PLAN SEC`): road level, a **3.00 m** slope, a **0.8535 m** level difference, then **22.00 m** flat. Rev 36 uses those three numbers. The sketch draws the planted level **above** the road; the owner's earlier word was a drop below the road, so rev 36 keeps the drop and the direction is still to confirm. No asphalt shop drawing or typical section with pavement layers was found (the sub-surface drainage file has none).

| # | Item | Number in the model | Where it came from | What the photos show | What would confirm it |
|---:|---|---|---|---|---|
| 1 | Outer hedge height | 3.0–3.5 m (avg 3.25 m), continuous, 492 segments | Owner spec (rev 33); not drawn in any of the 7 converted CAD sheets | A continuous, dense clipped hedge along the outer edge, clearly taller than a person (photos 41, 44, 49, 50) | A tape measurement at 2–3 points, or a planting sheet that draws the screening line |
| 2 | Hedge base stems | 0–0.65 m pale stems | Owner spec (rev 33) | Thin pale stems visible at the base (photos 19, 21, 33) | Same as 1 |
| 3 | Hedge line position | Follows the 23–25 m outer edge of Section B | Section B strip, not drawn on CAD | Hedge sits at the far edge of the planted strip | A screening line on a surveyed sheet |
| 4 | Loop-band hedge (IN08) | 2.5–3.0 m (avg 2.75 m) | Owner spec (rev 33) | — | IN08 shrub sheet heights |
| 5 | Monorail guideway height | Guideway 17.66–24.86 m in the local frame (deck top about road +7 m) | OSM `railway=monorail` line, height estimated (rev 31) | A continuous elevated concrete deck well above the road and above the ring-road bridges (photos 20, 21, 31, 32) | Monorail authority profile drawing, or a level survey of 2 piers |
| 6 | Monorail girder depth | 2.35 m over piers to 1.30 m at mid-span (haunched) | Owner prompt spec (rev 33) | A haunched deck that is deeper over the piers (photos 31, 32) | Monorail structural drawing |
| 7 | Monorail columns | 78 round columns, radius 0.82–0.88 m, cap radius 2.15 m | Owner prompt spec (rev 33) | One row of round columns with flared caps (photos 20, 31, 32) | Monorail structural drawing |
| 8 | Monorail train | 4 cars, 20 m/s, 711.6 s loop over 7,116 m | Estimated (rev 32) | No train visible in the photos | Operator data, if it matters for the display |
| 9 | Median barrier | 0.80 m (rev 33, lowered from 1.00 m) | Owner spec | Low concrete barrier at the kerb (photos 52–55, 60–64) | Road furniture standard drawing |
| 10 | Kerb section | 0.20 × 0.15 m, embedded 0.05 m | Typical value (rev 33) | Concrete kerbs on the slip roads | Road standard drawing |
| 11 | Road-side strip section | 0–3 m slope from the kerb, 0.85 m below road, then 22 m flat (rev 36) | 2022 RFI sketch for the numbers; owner for the direction | Bare sand between the barrier and the planting; in photo 14 the planting looks higher than the sand at the barrier | Owner to confirm up or down; an approved typical cross-section |
| 11b | Bare sand beside the kerb | First 3–5 m | Owner spec (rev 33) | Bare sand strip between the kerb and the planting (photos 2, 10, 13, 14, 52, 53) | Approved typical cross-section |
| 12 | Sand look | Procedural texture, 8 m repeat | Visual estimate (rev 30) | Light beige sand | Not a measured value |
| 13 | End slopes of the strip | 1V:3H, 20 m reach (top edge moved with the rev 36 strip) | Estimated (rev 30–32) | — | Survey at the strip ends; 3 open ends are listed by chainage in rev 32 |
| 14 | Main-line trees in front of the hedge | 233 trees, 3.1–5.0 m, 22–44 m spacing | Owner prompt spec (rev 33) | A few young, irregular trees (photos 6, 9, 12) | Planting sheet for the main line |
| 15 | Interchange loop trees | 9,073 trees, 4.2–5.0 m | Estimated spacing (rev 33) | — | Shrub and tree sheets per interchange |
| 16 | `MOR OLE` tree height | 5.0 m | Marked "assumed" in `rr_planting.json` | — | Plant schedule |
| 17 | Shrub and groundcover counts | APT COR 20/m², HEM FUL 9/m² | Density estimates (rev 34) | Dense, closed groundcover | Official BOQ before procurement |
| 18 | Bed widths and row counts in the 25 m Phase 1 strip | Estimated | Sheets give no bed widths (rev 34) | Free-form beds along the ramps (photos 9, 10, 26–30) | Setting-out drawing |
| 19 | IN08 gravel and rip-rap extent | 100 mm gravel (20–40 mm), extent estimated outside the kerbs | F681-3153 spec for the material, extent estimated (rev 34) | — | IN08 hardscape sheet |
| 20 | Pavement layers | TBD (5 lanes + bus + service lane, −1% crossfall recorded) | Owner correction (rev 34) | — | Pavement design |
| 21 | IN05 bridge details | 16 columns of 1.20 m, bearings, 1.00 m parapet ribs, 6.0 m approach slabs, 1V:1.5H rip-rap | Typical ratios (rev 30) | Twin decks on round columns (photos 5, 13, 33, 34) | Bridge GA drawing |
| 22 | Building heights | 194 from `bv2` tiles, 14 from OSM levels | Data sets, not survey (rev 32) | CBD towers in the background (photos 7, 19, 29, 30, 43) | Developer heights |
| 23 | CBD exit road profile | Not raised | No survey supplied (rev 31) | — | Road profile drawing |
| 24 | IN02 roads | 0% (no geometry) | No CAD supplied | — | IN02 road CAD or OpenDRIVE |
| 25 | Sub-surface pipe ends | Inverts computed from the labelled slope where only one end has a clean-out | Inferred (rev 35, `docs/rr_subsurface.md`) | — | Surveyed inverts |
| 26 | Sub-surface boreholes | 7 markers seated at the nearest spot level | Inferred (rev 35) | — | Borehole depth and GL |
| 27 | Sub-surface clean-out size | 0.78 m radius (CAD symbol size) | Inferred (rev 35) | Small concrete clean-out boxes in the planting (photos 23–25, 36, 37) | Clean-out chamber detail |
| 28 | Sub-surface pipes not drawn | 5 of 60 polylines skipped | Diameter or invert unknown (rev 35) | — | Drawing revision |

## Published sources and photo checks (Dec 30, 2026)

No model number was changed in this round. These are the values found, so the next rev can use the sourced ones.

| Item | Model now | Found | Source | Confidence |
|---|---|---|---|---|
| Monorail guide beam width | one wide deck | 690 mm per track | [Innovia Monorail (Wikipedia)](https://en.wikipedia.org/wiki/Innovia_Monorail), [monorails.org Innovia 300](https://monorails.org/tMspages/TPInnovia300.html), IRJ April 2024 (Hill International PDF) | sourced |
| Monorail precast span (typical line) | from OSM pier spacing | about 26–30.5 m (precast beams up to 28 m) | [ENR](https://enr.com/articles/54154-worlds-longest-monorail-takes-shape-in-egypt), [Zweig](https://zweiglist.com/paradigm-shifting-infrastructure-in-cairo/) | sourced (spans over the ring road look longer) |
| Monorail train | 4 cars, 20 m/s | 4-car Innovia 300, up to 80 km/h, 70 trains | [railway-technology](https://www.railway-technology.com/projects/cairo-monorail/), [Railway Gazette](https://www.railwaygazette.com/70670.article) | sourced; model OK |
| Monorail train length | not set | about 49 m for 4 cars (12.3 m a car, from the São Paulo 7-car train) | [monorails.org](https://monorails.org/tMspages/TPInnovia300.html) | derived |
| Monorail deck height | deck top about road +7 m | deck top at least 12.4 m, soffit at least 10 m above pier base | Photo 20, sedan beside the pier as scale | photo estimate (lower bound): model looks too low |
| Monorail deck depth over pier | 2.35 m | about 2.2 m | Photo 20 | photo estimate; model fits |
| Monorail pier shaft | round, about 1.7 m across | at least 2.2 m wide, squared with chamfered corners | Photo 20 | photo estimate; shape differs |
| Monorail pier cap | flared cone, 4.3 m across | hammerhead at least 4.35 m wide, about 2.2 m tall | Photo 20 | photo estimate; shape differs |
| Outer hedge height | 3.0–3.5 m | about 2.7–3.3 m | Photo 54, two workers at the hedge foot (person taken as 1.70 m) | photo estimate |
| Median barrier | 0.80 m | 0.81 m standard Jersey barrier; site wall looks near-vertical | [Jersey wall (Wikipedia)](https://en.wikipedia.org/wiki/Jersey_wall), photo 14 | general standard, not an Egyptian spec |

Not found anywhere: a published hedge or screen spec for the ring road, the hedge base stems, the IN08 loop hedge height, and the monorail beam depth. Full notes: `rr-dims/fence_monorail_sources.md` in the project files.

## Next numbers the photos could fix

The quickest way to turn rows 1, 5, 6 and 7 into measured values is one photo of each with a tape or a person standing next to it, or the monorail and screening drawings.
