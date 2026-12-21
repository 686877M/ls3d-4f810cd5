# Regional Ring Road — revision 19

## Changed

1. The eight OpenDRIVE ring meshes are merged into `rr_ring_continuous.glb.gz` and the ODR system now loads that one continuous dual-carriageway asset. The source ring geometry, local frame, 1.5 km tile strategy, meshopt encoding, and near-first loading are unchanged.
2. The IN05 detailed trial is connected as `odr_in05_detail` with ground, roads, ramps, and the single source bridge asset. It is off by default, preserving the current default view and first-view download.
3. The RR project archive is revision 19 and explicitly records EPSG:22992, E0=682600, N0=809900 and the local x/z/y frame.
4. Building provenance is recorded as master-plan CAD plus Overture/OSM and Google Open Buildings 2.5D Temporal. Estimated heights remain marked; no unsupported façade detail was invented.
5. The CBD/Iconic/Chinese-tower exit was not raised without a verifiable survey or spot-level source. The existing survey/Copernicus/spot-level terrain remains the evidence-backed surface and this location is an open item.

## Limits and assumptions

- The supplied bridge source contains deck, barriers/parapets, piers, abutments, retaining walls and approach-road meshes, but no stamped bridge drawings were supplied. Structural dimensions remain source-derived/approximate pending those drawings.
- The detailed IN05 trial is intentionally off at start so the initial download and layer state do not change.
- Generic building façades remain generic where the available sources provide footprints/heights but no façade design.
