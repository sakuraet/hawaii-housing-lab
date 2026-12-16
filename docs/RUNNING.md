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
| [3. Add the Oʻahu files](#3-add-the-oʻahu-files) | Puts the Oʻahu parcel files in place | 1 minute | The files supplied with the submission |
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

With Python 3.12, in a virtual environment:

```bash
python -m venv .venv
```

Then activate it (`.venv\Scripts\activate` on Windows,
`source .venv/bin/activate` on macOS and Linux) and install the pinned packages (pyogrio's wheels include the GDAL library):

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

The last command should report 200 of 1,095 Maui parcels, 532 of 3,280
Hawaiʻi County parcels and 1,604 of 4,355 Kauaʻi parcels within 0.5 mi of
a major stop.

`bus-stops.mjs` reads each bus agency's current schedule for the next
weekday. The agencies replace their schedules from time to time (Maui Bus
did on 2026-12-02, for the Kahana Bridge detour), so a later run can find
different frequent stops. If the counts above differ, that is the likely
reason; `node scripts/bus-stops.mjs --date <YYYY-MM-DD>` picks the weekday.
The counts above are for the schedules in effect on 2026-12-16.

On the neighbor islands a bus stop counts if it is frequent in either the
morning peak (7 to 9 AM) or the afternoon peak (3 to 6 PM). `--peak 7-9`
gives the morning-only rule, which reaches 161 Maui parcels.

#### Other transit runs

These are not needed for the map, only for the sensitivity runs in the
[overview](MODEL_AND_ASSUMPTIONS.md#transit-oriented-density):

- **All-routes rule everywhere:** copy the parcel table to
  `data/parcels_statewide_combined.csv` and run `transit-distances.mjs` again
  with `--bus-rule combined --out data/transit_distances_combined.csv --parcels data/parcels_statewide_combined.csv`.
- **Hubs alone:** `--bus-rule hubs`.
- **Open stations only:** `--as-of 2026-11-10` leaves out the stations not yet
  open; `--as-of all` adds the two past Civic Center that have no date.
- **The benchmark on Oʻahu:** `node scripts/run-parcels.mjs data/parcels_statewide_tod.csv <out-dir> --scenario tod --honolulu-tod benchmark`
  puts the neighbor-island rule on Oʻahu too, districts included, to compare
  it with the city's rules. The TOD scenario does not use it.
- **Without `--centroids`:** `transit-distances.mjs` queries the State's map
  service instead. It finds the same parcels but often fails large queries
  and can take hours; the Līhuʻe pilot area needs `--centroids`.
- **Hele-On:** `python scripts/heleon-timetables.py` recounts the departures
  in Hele-On's PDF timetables into `scripts/inputs/heleon_peak_stops.csv`,
  which `bus-stops.mjs` adds to the GTFS counts. The intercity routes and
  Route 204 use other layouts and are entered by hand at the hubs.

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

The Honolulu view reads the team's Oʻahu parcel set, cleaned by hand (see
[How the Oʻahu files are supplied](DATA_PROVENANCE.md#how-the-oʻahu-files-are-supplied)).
`python scripts/build_oahu.py` rebuilds it from the City's open data, if you
want to reproduce it without the hand cleaning
([Rebuilding them from public data](DATA_PROVENANCE.md#rebuilding-them-from-public-data)).
Copy these three files from the submission into `web/public/data/`:

- `parcels-bill6.json`: Honolulu's parcels, for the Baseline, Parking and
  Fees scenarios
- `parcels-tod.json`: the TOD scenario's districts, merged onto bill6
- `parcel-shapes.json`: the lot outlines drawn when you zoom in

These are the only Oʻahu files the dashboard reads
(`web/src/lib/load-parcels.ts`).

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
[Appendix G](appendices/homes-in-five-years.md#results-statewide-parcel-table-2026-12-02-mauis-tod-2026-12-16)).

## Publishing the live site

The team's live copy is served free by GitHub Pages. You don't need it to
run the tool; these steps are for whoever maintains the live site.

`npm run build:web` writes the whole dashboard as plain files to `web/out/`,
which any static host can serve. On GitHub,
`.github/workflows/deploy-pages.yml` builds and deploys it on every push to
`main`, or when run by hand from the Actions tab. Git ignores the map data,
so the workflow downloads it from the repository's `map-data` release
instead. Nothing is committed.

Once, in the repository's settings:

1. **Settings → Pages → Build and deployment → Source:** choose
   **GitHub Actions**.
2. **Releases → Draft a new release:** tag `map-data`, and attach the nine
   files the dashboard reads, from `web/public/data/` after parts 2 and 3:
   `parcels-hi-maui.json`, `parcel-shapes-hi-maui.json`,
   `parcels-hi-hawaii.json`, `parcel-shapes-hi-hawaii.json`,
   `parcels-hi-kauai.json`, `parcel-shapes-hi-kauai.json`,
   `parcels-bill6.json`, `parcels-tod.json` and `parcel-shapes.json`.

The workflow stops with an error if any of the nine is missing. To update the
data, replace the files in the release and run the workflow again.

The site is served at `https://<owner>.github.io/<repository>/`. The workflow
sets `PAGES_BASE_PATH` to `/<repository>` so the pages and data load from
there; locally it is empty.

### Trying the Pages build before publishing it

GitHub Pages only serves the files in `web/out/`, so building them the same
way and serving them on your own computer shows exactly what the live site
will. With the map data in `web/public/data/` (parts 2 and 3), build with the
site's folder name, copy the build into a folder of that name and serve it
(`out/` is ignored by git):

```bash
PAGES_BASE_PATH=/hawaii-housing-lab npm run build:web
```

```bash
mkdir -p out/pages-preview && rm -rf out/pages-preview/hawaii-housing-lab && cp -r web/out out/pages-preview/hawaii-housing-lab
```

```bash
python -m http.server 8000 --directory out/pages-preview
```

Then open <http://localhost:8000/hawaii-housing-lab/>. In PowerShell, set the
variable with `$env:PAGES_BASE_PATH = "/hawaii-housing-lab"` before the build
(and `Remove-Item Env:PAGES_BASE_PATH` after); in Git Bash, prefix the build
with `MSYS_NO_PATHCONV=1` so the path isn't rewritten.

GitHub only offers a workflow's **Run workflow** button once the workflow
file is on the default branch (`main`), so until it is, the local build above
is the way to try the site. After that, you can run **Deploy to GitHub Pages**
by hand from the Actions tab and pick another branch: on any branch but `main`
it builds the site and stops before deploying, and the run's `github-pages`
artifact holds the built files.

The map's background is OpenFreeMap's Positron style, drawn from
OpenStreetMap data by MapLibre GL; it needs no key. To use another provider's
image tiles instead,
set `NEXT_PUBLIC_TILE_URL` and `NEXT_PUBLIC_TILE_ATTRIBUTION` when building
(see [DISCLOSURES.md](DISCLOSURES.md#external-apis-and-hosted-services)).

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
  `src/production/pdev.ts` ([Appendix G](appendices/homes-in-five-years.md#rerunning)).
- **Hele-On's timetables.** The one stop they qualify is already in
  `scripts/inputs/heleon_peak_stops.csv`.
- **Anything in `data/` beyond what these steps download.** Git ignores it.
