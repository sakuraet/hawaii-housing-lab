# Data

No raw or built data is committed to this repository. The root `.gitignore` ignores everything in `data/` except this README and the `sample/` folder; the scripts below rebuild the rest.

## How to obtain the data

Every public dataset is downloaded by a script; none needs a key or an account. From the repository root, after `npm ci` and `pip install -r scripts/requirements.txt` (Python 3.12 or later):

1. **Parcels, zoning and height limits:** `python scripts/build_data.py` downloads the Hawaiʻi Statewide GIS Program's parcel and county zoning layers and Honolulu's height map, cleans them, joins zoning to parcels and writes the parcel table and the map files (about 10 minutes). Each download writes a `SOURCE.md` with its URL, date and SHA-256.
2. **Assessed values and existing homes:** `node scripts/fetch-assessments.mjs` and `node scripts/fetch-dwelling-units.mjs` download each lot's 2026 assessed value and its dwelling units; `node scripts/add-map-pdev-fields.mjs` adds them to the map files.
3. **Transit (TOD scenario):** `node scripts/bus-stops.mjs` downloads the bus schedules (GTFS) and finds the frequent stops; `python scripts/parcel-centroids.py` and `node scripts/transit-distances.mjs` measure each parcel's distance to them.
4. **Oʻahu's program files:** supplied with the submission; copy them into `web/public/data/`. `python scripts/build_oahu.py` rebuilds the Baseline and TOD files from the City's open data, to check against them.

[docs/RUNNING.md](../docs/RUNNING.md) walks through each step with what it should print, and [scripts/README.md](../scripts/README.md) describes every script. Two inputs are not public and are not needed to run the tool: UHERO's Hawaiʻi Housing Database (used only to refit the five-year curve) and its land-sale records (only county medians are used).

## Sample data

`data/sample/parcels.csv` holds 14 made-up parcels, with invented TMKs, sizes and values, three to five in each county. The tests (`test/run-parcels.test.ts`, `test/scenarios.test.ts`, `test/statewide-parcels.test.ts`) run them end to end, so `npm test` needs no downloaded data. Its columns are described in `src/scenarios/parcels.ts`.

## Provenance

Full source, version, license, and cleaning details for every dataset are in [docs/DATA_PROVENANCE.md](../docs/DATA_PROVENANCE.md).
