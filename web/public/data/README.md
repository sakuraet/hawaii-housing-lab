# Map data

The tool reads its parcel data from this folder at runtime. Git ignores
everything here except this README.

- **Hawaiʻi, Kauaʻi and Maui:** `parcels-hi-<county>.json` and
  `parcel-shapes-hi-<county>.json`, built from public data by
  `python scripts/build_data.py` (see
  [scripts/README.md](../../../scripts/README.md)).
- **Honolulu:** the team's cleaned Oʻahu parcel files: `parcels-bill6.json`,
  `parcels-tod.json` and `parcel-shapes.json`. They are supplied with the
  submission (see [docs/RUNNING.md](../../../docs/RUNNING.md#3-add-the-oʻahu-files)).
  Put them here before running `npm run dev`.

The live site on GitHub Pages gets the same files from the repository's
`map-data` release (see
[Publishing the live site](../../../docs/RUNNING.md#publishing-the-live-site)).

For the homes-in-five-years card, `node scripts/add-map-pdev-fields.mjs`
then adds each parcel's 2026 assessed value and existing units from public
county records (step 8 in
[DATA_PROVENANCE.md](../../../docs/DATA_PROVENANCE.md)).

The sources of both are in
[docs/DATA_PROVENANCE.md](../../../docs/DATA_PROVENANCE.md).
