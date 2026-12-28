# Regional Ring Road — revision 24 review

## Fixed in the merged RR baseline

- The ring road is represented by one `rr_ring_continuous.glb.gz` asset in the ODR system; old ring segment references are not used by `odr`.
- `odr_in05_detail` is a single off-by-default system.
- RR archive frame is EPSG:22992 with the declared local origin and x/z/y convention.
- Existing source provenance for buildings and estimated-height flags is retained.

## Reviewed but still open

- Bridges: the available bridge asset contains deck, barriers/parapets, piers, abutments and approach-road meshes, but no stamped bridge/road profile proves one continuous deck joining both ends without a gap or step. No structural dimensions were invented.
- Monorail: no OSM/Overture `railway=monorail` geometry or CAD alignment is available in the merged repository, so no viaduct, piers or train were invented.
- Buildings: raw master-plan CAD, Overture/OSM and Open Buildings layers are not packaged for recomputation; unsupported footprints/forms remain unchanged and non-measured heights remain estimated.
- Planting/cross-section: the owner sketches are not available as accessible files; the 2.0 m kerb level and 1:1/3 m slope were not guessed or applied. GPU instancing remains open pending a loader-supported implementation that preserves the source look.
- CBD/Iconic Tower terrain: no location-specific survey, DEM or spot-level source is available in the merged package, so the surface was not raised by guesswork.
