# Scripts

Scripts that build the tool's data from public sources and run it through the engine. The engine in `src/` and the tool in `web/` only read what these scripts produce, so they stay separate from how the data is gathered.

## Building the data

One command builds everything, from a clean checkout. Run it from the repo root.

1. Set up Python 3.12 once, in a virtual environment (see [RUNNING.md](../docs/RUNNING.md#2a-set-up-python-once)):

   ```bash
   pip install -r scripts/requirements.txt
   ```

   It pins every package's version, and Dependabot watches it for updates.

2. Install the engine's dependencies once:

   ```bash
   npm ci
   ```

3. Build the data, with the virtual environment active (`.venv\Scripts\activate` on Windows, `source .venv/bin/activate` elsewhere):

   ```bash
   python scripts/build_data.py
   ```

It downloads about 300 MB and writes the parcel table and the map files. To rerun from a later step, reusing the earlier steps' files, add `--from <step>`, for example `python scripts/build_data.py --from 4`.

| Step | Script | What it does | Writes |
| --- | --- | --- | --- |
| 1 | `fetch_data.py` | Downloads the statewide parcel layer and the four counties' zoning layers from the Hawaiʻi Statewide GIS Program, Honolulu's zoning map height limits from the City's open data, and the Census Bureau's TIGER/Line roads and water for Hawaiʻi County | `data/gis/<layer>/`, each with a `SOURCE.md` |
| 2 | `clean_parcels.py` | Repairs invalid parcel shapes and merges rows that share a TMK | `data/gis/parcels/parcels_clean.gpkg` |
| 3 | `clean_zoning.py` | Repairs the zoning layers and uses each county code's district names | `data/gis/zoning_clean.gpkg` |
| 4 | `join_zoning.py` | Gives each parcel the district covering most of it, applies Hawaiʻi County's recent rezonings, and adds Maui's community plan area and Honolulu's mapped height | `data/joined/parcels_zoning.gpkg` |
| 5 | `export_parcels.py` | Writes the parcel table the engine runs, with each parcel's height limit from `zone_heights.csv` and Hawaiʻi County's parking exemptions (`parking_exempt.py`) | `data/parcels_statewide.csv` |
| 6 | `run-parcels.mjs` | Builds the engine and runs every parcel on current zoning | `out/parcel-runs/` |
| 7 | `export_map.py` | Writes each county's parcel positions and lot outlines for the map, for the parcels the engine runs (Honolulu: its apartment, mixed-use and Waikīkī districts; Kauaʻi: lots that hold 2 or more units, see the [two-unit filter](../docs/appendices/county-kauai.md#two-unit-filter); Hawaiʻi County: lots that hold 3 or more units, see the [three-unit filter](../docs/appendices/county-hawaii.md#three-unit-filter); Maui: lots that hold 3 or more units, see [Maui](../docs/appendices/county-maui.md#three-unit-filter); `--also-runs` adds the TOD and stacked-scenario runs, see [DATA_PROVENANCE.md](../docs/DATA_PROVENANCE.md)) | `web/public/data/parcels-<county>.json`, `parcel-shapes-<county>.json` |

Git ignores everything these steps write. `common.py` holds the paths they share.

### Inputs kept in git

`scripts/inputs/` holds the inputs that aren't downloaded:

- `hawaii_map_amendments.csv`: Hawaiʻi County zoning-map amendments since 2023, transcribed from the Annex to the County Code (Chapter 25). The join applies them where the county's zoning layer is older than the rezoning.
- `oahu_corrections.csv`: lots `build_oahu.py` puts in or leaves out of the Oʻahu files against its rules, to match lots the cleaned Oʻahu set treats differently from those rules. One row per lot and file (`bill6` or `tod`), with `include` (and the zone to give it) or `exclude`, and the reason.
- `zone_heights.csv`: each district's height limit, from the county codes, with the section for each row. The first row whose county, zone pattern (`RM-*` matches every RM district; `CG*` also matches Kauaʻi's overlay labels such as `CG/ST-P`) and area match a parcel sets its height. The areas:
  - `hilo`: the City of Hilo, approximated as TMK zone 2 (the South Hilo district);
  - `keauhou-kahaluu`: Keauhou and Kahaluʻu Bays, approximated as TMK zone 7, section 8;
  - `west-maui` and `hana`: Maui community plan areas, from the Maui zoning layer;
  - `lanai` and `molokai`: the parcel's island;
  - `height-map`: Honolulu, where the zoning maps and special districts set heights. The parcel takes the first number of the label covering most of it (`25' (150')` is 25 ft; the bracketed figure is the transit-oriented bonus height). This row comes first because the map can raise a district's base height: some A-1 parcels in the Punchbowl and transit-oriented special districts, and in recent rezonings, are mapped at 40 to 350 ft. A-1 and AMX-1 parcels with no map height take Table 21-3.3's 30 ft.

  A parcel no row matches, such as a Honolulu A-2 parcel whose map label is blank or `0'`, gets height 0, and the engine uses its default height. The table's `height_source` column says where each height came from.

### Not built yet

- **Honolulu's map files:** the tool reads Honolulu from the team's cleaned Oʻahu files (`parcels-bill6.json`, `parcels-tod.json`, `parcel-shapes.json`), not from step 7, which writes `parcels-hi-honolulu.json` to check against them. `build_oahu.py` rebuilds the Oʻahu files themselves from the City's open data layers into `data/oahu/` (see [Rebuilding them from public data](../docs/DATA_PROVENANCE.md#rebuilding-them-from-public-data)).
- **Assessed values, existing use and transit distance:** blank in the table.
- **Parking exemptions:** set for Hawaiʻi County only (downtown Hilo and Kainaliu, HCC 25-4-59.2; see `parking_exempt.py`). Honolulu's are in its pathway files, and Maui and Kauaʻi have none in the model.
- **Street addresses:** not in the public layers; the map shows each parcel's TMK.

## The parcel table

`data/parcels_statewide.csv` has one row per zoned parcel in all four counties. All of these columns must be in the header, in any order, and any extra columns are ignored:

| Column | Meaning | Required |
| --- | --- | --- |
| `locality` | County id: `hi-honolulu`, `hi-maui`, `hi-hawaii` or `hi-kauai` | Yes |
| `tmk` | 9-digit state TMK, leading zeros kept | Yes |
| `lot_sqft` | Lot area in square feet | Yes |
| `zone_class` | Zoning district, as the county code names it | Yes |
| `height` | Height limit in feet; 0 if not known | Yes |
| `land_value` | Assessed land value in dollars | No |
| `building_value` | Assessed building value in dollars | No |
| `existing_use` | One of `EXISTING_USES` in `src/scenarios/parcels.ts` | No |
| `existing_units` | Dwelling units on the parcel now | No |
| `transit_distance_mi` | Miles to the nearest major transit stop | No |
| `parking_exempt` | `true` or `false` | No |

Leave a cell blank where the value isn't known. Fields can't contain quotes or commas. `src/scenarios/parcels.ts` is the source of truth for this format.

## Running a table through the engine

`run-parcels.mjs` runs any parcel table on current zoning. Step 6 does this for you; to run it by hand:

```bash
npm run build
```

```bash
node scripts/run-parcels.mjs data/parcels_statewide.csv
```

It writes to `out/parcel-runs/`, which git ignores: `runs.csv` (one row per parcel), `summary.csv` (totals by county), `not_modeled.csv` (zones with no rules in the county configs, most parcels first) and `problems.txt` (rows the parser rejected).

`scenario-areas.mjs` (Patrick Spence) runs all eight combinations of the TOD, parking and fee scenarios, the Baseline included, on a parcel table with transit distances, and totals the expected homes finished in five years by county and by area. It is the source of the combination and neighborhood figures in [POLICY_SCENARIO_COMPARISON.md](../docs/POLICY_SCENARIO_COMPARISON.md):

The parcel table needs each lot's assessed values and existing units, which the statewide tables leave blank. `fill-parcel-values.mjs` fills them in from `data/assessed_2026.tsv` and `data/dwelling_units_2024.tsv` first:

```bash
npm run build
node scripts/fill-parcel-values.mjs data/parcels_statewide_scenario_tod.csv data/parcels_statewide_scenario_tod_filled.csv
node scripts/scenario-areas.mjs data/parcels_statewide_scenario_tod_filled.csv
```

It writes `counties.csv` and `areas.csv` to `out/scenario-areas/`, which git ignores. Its header lists the options (fee basis, TOD density, a parking ratio for the sensitivity test).

## Rules

These come from the challenge's [Official Rules](https://housingchallenge.turnout.rocks/rules.html):

- **No large source datasets in the repo.** The scripts download them. Git ignores everything in `data/` except `data/sample/`.
- **The download has to be automated,** with as little manual work as possible, and documented with one command in this README.
- **Every dataset needs a record in `docs/DATA_PROVENANCE.md`:** source, version, access date, license or terms, and cleaning steps. Check each dataset's terms before using it.
- **Leave out what the model doesn't need,** such as owner names.
