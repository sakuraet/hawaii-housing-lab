# Running the tool from a clean checkout

These steps take a fresh copy of the repository to a working dashboard on
your own computer. Every command runs from the repository root. They were
last checked end to end on a clean clone on 2026-12-02 (Windows 11,
Node.js 24, Python 3.14 with pip): the map files came out identical to the
team's, and the dashboard showed the same results.

| Part | What it does | Time | Needs |
| --- | --- | --- | --- |
| [1. Check the code](#1-check-the-code) | Installs, tests and builds the tool | About 3 minutes | Node.js 24 and npm |
| [2. Build the map data](#2-build-the-map-data) | Downloads public data and writes the Maui, Hawaiʻi County and Kauaʻi map files | About 10 minutes, 300 MB | Python 3.12 or later, internet |
| [3. Add the Oʻahu files](#3-add-the-oʻahu-files) | Puts UHERO's Oʻahu program files in place | 1 minute | The files supplied with the submission |
| [4. Run the dashboard](#4-run-the-dashboard) | Starts the tool in your browser | 1 minute | |

Part 1 alone needs no data. The dashboard needs parts 2 and 3: without
them it opens but shows no parcels. No API keys, accounts or environment
variables are needed.

## 1. Check the code

```bash
npm ci
```

```bash
npm test
```

```bash
npm run build:web
```

- `npm ci` installs the exact versions in `package-lock.json` and builds
  the engine into `dist/`. npm may warn that esbuild's install script was
  blocked; that is expected and harmless.
- `npm test` should end with every test passing (861 on 2026-12-02).
- `npm run build:web` builds the dashboard; it should end with
  `○ (Static) prerendered as static content`.

## 2. Build the map data

### 2a. Set up Python, once

With conda or [Miniforge](https://conda-forge.org/download/):

```bash
conda env create -f scripts/environment.yml
```

```bash
conda activate feasim-data
```

Or with pip, in a virtual environment:

```bash
python -m venv .venv
```

Then activate it (`.venv\Scripts\activate` on Windows,
`source .venv/bin/activate` on macOS and Linux) and install:

```bash
pip install -r scripts/requirements.txt
```

### 2b. Parcels and zoning (about 3 minutes)

```bash
python scripts/build_data.py
```

It downloads the State's parcel and zoning layers, overlays zoning on
parcels, runs every parcel through the engine and writes the map files to
`web/public/data/`. It should end with
`done: data/parcels_statewide.csv and web/public/data/ are up to date`.
[scripts/README.md](../scripts/README.md) explains each of its seven steps.

### 2c. Transit, for the TOD scenario (under a minute)

These add each neighbor-island parcel's distance to its county's major
transit stops, and keep lots that only reach the map's minimum size under
TOD.

```bash
node scripts/bus-stops.mjs
```

```bash
python scripts/parcel-centroids.py
```

```bash
cp data/parcels_statewide.csv data/parcels_statewide_scenario.csv
```

```bash
node scripts/transit-distances.mjs --centroids data/parcel_centroids.csv --bus-rule scenario --out data/transit_distances_scenario.csv --parcels data/parcels_statewide_scenario.csv
```

```bash
node scripts/run-parcels.mjs data/parcels_statewide_scenario_tod.csv out/tod --scenario tod
```

```bash
node scripts/run-parcels.mjs data/parcels_statewide_scenario_tod.csv out/tod-act159 --scenario tod --tod-density act159
```

```bash
node scripts/run-parcels.mjs data/parcels_statewide_scenario_tod.csv out/stack --scenario tod,parking,fees
```

```bash
node scripts/run-parcels.mjs data/parcels_statewide_scenario_tod.csv out/stack-act159 --scenario tod,parking,fees --tod-density act159
```

```bash
python scripts/export_map.py --also-runs out/tod/runs.csv out/tod-act159/runs.csv out/stack/runs.csv out/stack-act159/runs.csv
```

```bash
node scripts/add-map-transit.mjs
```

The last command should report 161 of 1,106 Maui parcels, 532 of 3,282
Hawaiʻi County parcels and 1,604 of 4,355 Kauaʻi parcels within 0.5 mi of
a major stop.

`bus-stops.mjs` reads each bus agency's current schedule for the next
weekday. The agencies replace their schedules from time to time (Maui Bus
did on 2026-12-02, for the Kahana Bridge detour), so a later run can find
different frequent stops. If the counts above differ, that is the likely
reason; `node scripts/bus-stops.mjs --date <YYYY-MM-DD>` picks the weekday.

### 2d. Assessed values, for the homes-in-five-years card (about 5 minutes)

```bash
node scripts/fetch-assessments.mjs
```

```bash
node scripts/fetch-dwelling-units.mjs
```

Run the last command after part 3 too, so the Oʻahu files get the same
fields (the files supplied already have them; running it again changes
nothing):

```bash
node scripts/add-map-pdev-fields.mjs
```

## 3. Add the Oʻahu files

The Honolulu view reads UHERO's Oʻahu program files (see
[How the Oʻahu files are supplied](DATA_PROVENANCE.md#how-the-oʻahu-files-are-supplied)).
A public rebuild of them, `python scripts/build_oahu.py`, is being checked
against UHERO's and does not replace them yet
([Rebuilding them from public data](DATA_PROVENANCE.md#rebuilding-them-from-public-data-being-checked)).
Copy these six files from the submission into `web/public/data/`:

- `parcels-bill6.json`
- `parcels-bill7.json`
- `parcels-standard.json`
- `parcels-tod.json`
- `parcels-h201.json`
- `parcel-shapes.json`

Without them the Maui, Hawaiʻi and Kauaʻi views still work; Honolulu shows
no parcels.

## 4. Run the dashboard

```bash
npm run dev
```

Open <http://localhost:3000>. If it says port 3000 is in use, another copy
of the tool (or another app) is running there: stop it, or open the URL it
names.

To check it worked, close the tour and read the summary card on the right.
With the Baseline scenario it should show **2,044** apartment homes in five
years for Honolulu and **1,133** for Maui (the results in
[PDEV.md](notes/PDEV.md#results-statewide-parcel-table-2026-12-02)).

## If something goes wrong

| What you see | Likely cause |
| --- | --- |
| The map is empty and the card shows 0 | The map files are missing from `web/public/data/`: run part 2, or part 3 for Honolulu. The browser console names the missing file |
| `npm ci` fails | Node.js older than 24: check with `node --version` |
| `build_data.py` stops on a download | A State or City server timed out; run it again, or start from the failed step with `--from <step>` |
| `ModuleNotFoundError` in a Python step | The Python environment isn't active (part 2a) |
| A transit count differs from the numbers above | A bus agency replaced its schedule; see the note in 2c |

## What is not needed

- **UHERO's housing database.** Only the refit of the homes-in-five-years
  curve reads it, and the fitted coefficients are already in
  `src/production/pdev.ts` ([PDEV.md](notes/PDEV.md#rerunning)).
- **Hele-On's timetables.** The one stop they qualify is already in
  `scripts/inputs/heleon_peak_stops.csv`.
- **Anything in `data/` beyond what these steps download.** Git ignores it.
