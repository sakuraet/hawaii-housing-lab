# Disclosures

What the tool and its analysis rely on beyond the team's own work: AI tools,
fitted models, hosted services, dependencies and code from other projects, with
their licenses and terms, so reviewers can confirm the submission fits the
challenge's open-source and downstream-use requirements.

# AI-Assisted Code Generation

| Tool | Used for |
| ---- | -------- |
| Claude Code | Restructuring the model so each county's rules and assumptions live in a config file (`src/core/`, `src/localities/`) instead of the calculation code; porting the team's later model changes from `@uhero/feasim` 0.2.1; writing the tests that check the config against the original model (`test/honolulu-config.test.ts`, `test/schedule.test.ts`, `test/zoning.test.ts`, `test/parking.test.ts`, `test/fees.test.ts`, `test/market.test.ts`, `test/locality.test.ts`); drafting documentation |
| Claude (Anthropic) | The probability-of-development analysis in `pdev/`: assembling the data, writing the Python research scripts, fitting and testing the curves, and drafting its documentation, under Patrick Spence's direction and review. Every number in `pdev/pdev_params.json` traces to a script in `pdev/code` and a dataset in `pdev/DATA_SOURCES.md` |
| Claude Code | Under Sakura Takahashi's direction and review: the engine fixes and scenario work after the first release (the neighbor-island side yards sized to the building built; the TOD scenario's Honolulu district fields, neighbor-island transit hubs, TOD Pilot Areas and the Act 159 density option, `src/scenarios/`); the five-year expected-homes card's engine code (`src/production/pdev.ts`), which runs Patrick Spence's apartment curve, and the refit of that curve on the tool's parcels, its share-of-capacity calibration and its neighbor-island offsets (`scripts/fit-pdev-apartments.mjs`, `scripts/sql/hhdb_lot_assessments.sql`); the local-centroid and Hele-On timetable steps (`scripts/parcel-centroids.py`, `scripts/heleon-timetables.py`), the data and map-file steps (`scripts/fetch-assessments.mjs`, `scripts/fetch-dwelling-units.mjs`, `scripts/add-map-transit.mjs`, `scripts/add-map-pdev-fields.mjs`); the dashboard's TOD density control, homes-in-five-years card and county-switch fix; the rebuild of the Oʻahu files from the City's open data and its comparison with the cleaned set (`scripts/build_oahu.py`, `scripts/compare-oahu.mjs`, `scripts/inputs/oahu_corrections.csv`); their tests; and drafting documentation, including the submission documents. Every fitted number in `PDEV` is printed by the fit script from the inputs `docs/notes/PDEV.md` lists |

# Pretrained Models, Weights, and Embeddings

None. The tool incorporates no pretrained models, model weights, embeddings or
machine-learning libraries. Its statistical pieces are small fitted equations
with their coefficients written in the source:

| Model / asset | Source | License / terms | Restrictions |
| ------------- | ------ | --------------- | ------------ |
| Probability-of-development curves (`pdev/pdev_params.json`) | Fitted by the team (Patrick Spence) on public permit, assessment and hazard data; see `pdev/DATA_SOURCES.md` | Apache-2.0, as this repository | None |
| Five-year development curve for apartment zones (`PDEV` in `src/production/pdev.ts`) | Patrick Spence's apartment curve (`pdev/pdev_params.json`), refit and calibrated (share of capacity built) by the team on the tool's Honolulu parcels with Honolulu building permits (Honolulu Open Data) and UHERO's Hawaiʻi Housing Database; see `docs/notes/PDEV.md` | Apache-2.0, as this repository | None: only the coefficients are in the repository, not the data they were fitted on |

# External APIs and Hosted Services

**The tool at runtime** needs one hosted service, and the live copy of it runs on a second:

| Service | Used for | Cost and access | Terms to note |
| ------- | -------- | --------------- | ------------- |
| OpenFreeMap, Positron style (`tiles.openfreemap.org`), drawn from OpenStreetMap data | The map's background (`web/src/lib/site.ts`, drawn by MapLibre GL in `web/src/components/map.tsx`) | Free, no API key or account | OpenFreeMap's [terms](https://openfreemap.org) allow any use, commercial included, with credit to OpenFreeMap, OpenMapTiles and OpenStreetMap, which the map shows; it offers no uptime guarantee. The map data is © OpenStreetMap contributors under the [Open Database License (ODbL 1.0)](https://www.openstreetmap.org/copyright), an open data license (OSI approves software licenses only, so it lists no data licenses), and the tile schema is OpenMapTiles'. Showing the map is a Produced Work under the ODbL, so its share-alike terms don't reach this repository's code or data. `NEXT_PUBLIC_TILE_URL` and `NEXT_PUBLIC_TILE_ATTRIBUTION`, set at build time, switch to another provider's image tiles. The map works without a background (parcels still draw) |
| GitHub Pages (`sakuraet.github.io`) | Hosts the live copy of the dashboard, built and deployed by `.github/workflows/deploy-pages.yml` | Free for public repositories; no account needed to view | [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits): a 1 GB site and a soft 100 GB of traffic a month. Running the tool locally (docs/RUNNING.md) doesn't need it |

An earlier version drew Esri's World Light Gray Canvas basemap. Esri's terms
allow its basemaps only with Esri software or a paid ArcGIS subscription, which
the tool's users would not have, so it was replaced by OpenStreetMap's standard
tiles, and those by OpenFreeMap's Positron style for a plainer map without
terrain (CARTO's similar Positron tiles now need an API key).

Everything else the tool shows is computed in the browser from its own data
files. The Rubik font is downloaded once when the tool is built and served with
it, so browsers don't call Google.

**Building the data** (not needed to run the tool, which reads the built files)
calls free public services, any of which could change or lapse:

| Service | Used by | Access |
| ------- | ------- | ------ |
| Hawaiʻi Statewide GIS Program file downloads and map services (`files.hawaii.gov`, `geodata.hawaii.gov`) | `scripts/fetch_data.py`; `scripts/transit-distances.mjs` without `--centroids` | Free, public |
| City and County of Honolulu HOLIS feature services (`services.arcgis.com`) | `scripts/fetch_data.py` (zoning height map; and, for `scripts/build_oahu.py`, the City's parcels, zoning, plan areas, State Land Use districts, TOD districts and maps, addresses and lot areas) | Free, public |
| Honolulu Open Data (Socrata API, `data.honolulu.gov`, dataset 4vab-c87q) | `scripts/fit-pdev-apartments.mjs` (building permits) | Free, public, no key |
| TheBus, Maui Bus and Kauaʻi Bus GTFS feeds | `scripts/bus-stops.mjs` | Free, public; no license stated (see [DATA_PROVENANCE.md](DATA_PROVENANCE.md)) |
| UHERO's Hawaiʻi Housing Database | `scripts/sql/hhdb_lot_assessments.sql`, for refitting the five-year curve on each tax year's assessed values | Not public: UHERO staff on the UH VPN. The tool and its tests don't need it; only the fitted coefficients ship |
| City and County of Honolulu CadastralTables (`services.arcgis.com`), Hawaiʻi Statewide GIS county parcel layers, and the statewide dwelling-units layer (`services1.arcgis.com`) | `scripts/fetch-assessments.mjs`, `scripts/fetch-dwelling-units.mjs` (each map parcel's 2026 assessed value and existing units) | Free, public, no key |

# Dependency Licenses

Runtime dependencies are permissively licensed and compatible with closed-source downstream integration, with the exceptions flagged and resolved below. The SBOM from GitHub's dependency graph is the source of truth: [`sbom.spdx.json`](../sbom.spdx.json) at the repository root is its export for this submission (SPDX 2.3, Dec. 9, 2026, from `main`; 671 packages: 654 npm, 12 Python, 4 GitHub Actions and the repository itself), and **Insights → Dependency graph → Export SBOM** gives the current one.

| Dependency | License | Runtime or dev-only | Notes |
| ---------- | ------- | ------------------- | ----- |
| Next.js 16.4.5, React 19.3.0, Leaflet 1.9.4, MapLibre GL 6.21.0 (BSD-3-Clause) and its Leaflet plugin 0.1.4 (ISC), Tailwind CSS 3.4.19 and the rest of the npm tree | MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, CC0-1.0, Python-2.0, CC-BY-4.0 | Runtime and dev | ok: permissive |
| `sharp` 0.35.5 | Apache-2.0 | Runtime, optional | ok |
| `@img/sharp-libvips-*` 1.3.4, and the libvips binaries bundled in `@img/sharp-win32-*` and `@img/sharp-wasm32` 0.35.5 | LGPL-3.0-or-later | Runtime, optional | Flagged, resolved; see below |
| `lightningcss` 1.33.0 and its platform binaries | MPL-2.0 | Dev only | Flagged, resolved; see below |
| `axe-core` 4.14.0 | MPL-2.0 | Dev only | Flagged, resolved; see below |
| `feasim-challenge` (repo root) and `feasim-web` (`web/`) | No `license` field in `package.json`; covered by the repository's Apache-2.0 [LICENSE](../LICENSE) | Runtime | ok: this repository's own packages, which the SBOM may list as unknown |
| [Rubik](https://fonts.google.com/specimen/Rubik) (the tool's font) | SIL Open Font License 1.1 | Runtime | ok: OSI-approved and can be bundled. `next/font` downloads it from Google Fonts when the tool is built and serves it with the tool, so it isn't in the repository and browsers don't call Google |
| Python data scripts (`scripts/requirements.txt`): pandas, geopandas, shapely, numpy | BSD-3-Clause | Data build only | ok: permissive |
| pyogrio, pyproj, GDAL (`libgdal-core`) | MIT | Data build only | ok: permissive |
| Probability-of-development analysis (`pdev/requirements.txt`): scipy, statsmodels, matplotlib, with pandas, numpy and shapely as above | BSD-3-Clause (scipy, statsmodels); Matplotlib License, PSF-based (matplotlib) | Analysis only | ok: permissive. Used to fit the curves in `pdev/`; the tool reads only the fitted coefficients |
| GitHub Actions: `actions/checkout` 7, `actions/setup-node` 7, `actions/upload-pages-artifact` 5, `actions/deploy-pages` 5 | MIT | CI and deployment only | ok: permissive. Run by `.github/workflows/ci.yml` and `deploy-pages.yml` on GitHub's servers; not part of the built tool |
| `pdftotext` (xpdf or Poppler), called by `scripts/heleon-timetables.py` | GPL-2.0 or GPL-3.0 | Data build only, optional | Flagged, resolved: an external program the script runs to read Hele-On's PDF timetables, installed separately; it is not linked into, copied into or shipped with the tool, and its output (stop counts) is data |

The license scan read every package in the SBOM (Dec. 9, 2026, after MapLibre was added). Only the packages flagged above aren't permissive.

The SBOM lists some licenses as `NOASSERTION` (unknown) because their manifests don't state one, not because they are unlicensed: the four GitHub Actions (MIT); the Python packages named in the requirements files without a pinned version (pandas, numpy, shapely, scipy, statsmodels, matplotlib; their licenses are in the table above); and this repository's own `feasim-web` package (Apache-2.0, the repository's license).

The flagged packages:

- **libvips (LGPL-3.0-or-later).** `sharp` is an optional dependency of Next.js, which uses it only to optimize images served through `next/image`. The tool doesn't use `next/image`, so it never loads sharp. When sharp is installed, libvips is a separate, unmodified prebuilt library that sharp links dynamically, which the LGPL permits in closed-source software as long as the library can be replaced. No LGPL code is copied into this repository or into the built pages.
- **lightningcss (MPL-2.0).** A CSS tool that Vite, under the test runner Vitest, can use. It is a dev dependency only, used to run tests, and isn't part of the built tool.
- **axe-core (MPL-2.0).** The accessibility rules behind `eslint-plugin-jsx-a11y`, which `eslint-config-next` uses for linting. It is a dev dependency only and isn't part of the built tool.

The MPL-2.0 is a file-level copyleft: it would apply only to changes made to those packages' own files, and none have been changed.

# Generated or Copied Code

No code was copied from outside sources other than UHERO's model package,
below. Formulas taken from published methods are written fresh and cited where
they are used: the polygon centroid (shoelace formula) in
`src/scenarios/transit.ts`, the great-circle distance, and Patrick Spence's
probability-of-development form in `src/production/pdev.ts`. The transit and
TOD code (`src/scenarios/transit.ts`, `gtfs.ts`, `tod.ts` and the transit
scripts) was written by a team member (Phillip Lee).

## UHERO's model package

The engine started from UHERO's `@uhero/policy-simulator` package (now `@uhero/feasim`), MIT-licensed, which is OSI-approved and compatible with this repository's Apache-2.0. Its code in `src/` and `test/` was imported unchanged from UHERO commit `6e75844` (2026-10-13) in this repository's commit `b29c53c`; the attribution is in [NOTICE](../NOTICE) and the license text in [licenses/UHERO-feasim-MIT.txt](../licenses/UHERO-feasim-MIT.txt).

Model changes made later by a team member (Sakura Takahashi) during the Coding Period, first in UHERO's package and released as `@uhero/feasim` 0.2.1, were ported into this repository: commits `059c4ef`, `69b85fa`, `91255fe`, `01544aa` and `27716f3` of UHERO/policy-simulator-package (Bill 7 grant sizing and prevailing wages, RLV detail, rent escalation, one permitting and construction time for every zone). The package's other changes after `6e75844` (renaming, publishing, release automation and version bumps, by non-team UHERO staff) were not ported.

Her later changes, released in `@uhero/feasim` 0.3.0 and on the package's `minor-fixes` branch, were ported the same way:
- **Code:** commits `46046a0` (no Bill 7 height cap), `9c153ee` (parking and unit mix defaults), `a1c3f57` (built height and floors), `ef4aa9f` (Bill 7 built to its unit caps), `5f7f1a3` (no Bill 7 height step-backs), `43ecb49` (HHFDC 2026 income limits and sale prices), `e7bc18c` (conveyance tax) and `c1e767b` (comments).
- **Documentation:** the package's `docs/` folder, at `minor-fixes`, is in `docs/model/`, without its developer guide.
- **Adapted, not copied:** Honolulu's income limits are in its county config, and the conveyance tax schedule is in the state config. The neighbor-island counties' current-zoning runs keep their own parking minimums.
- **Checked:** Honolulu's results match the package's snapshot tests at `minor-fixes`, at the package's $130 land cost (Honolulu's own default is now $170).

Her changes after that, released in `@uhero/feasim` 0.5.0 (`main`) and on the package's `business-districts` branch (at `7314cba`, not yet merged there), were ported the same way:
- **Code, from `main`:** commits `7493e23` (parking defaults), `e045c30` (IRR solver), `aae7764` (exit cap spread), `17e7bdc` (rents age with the building) and `2fb484e` (open-space bonus toggle).
- **Code, from `business-districts`:** commits `bbf49e1` (ground-floor retail in B-1 and B-2), `f2fd0e6` (loading and bicycle parking sized for the units built; 8-year fallback hold), `3d36e15` (business district rules), `5216c3c` (no housing on IPD-T industrial lots that can't be approved), `9502d00` (PD-T: 10-unit cap on every IMX-1 lot, and no State urban check for minor and major permits), `05bf135` (nonresidential space required with housing in B-1 and B-2, ROH § 21-5.50-1(c)), `49672cb` (BMX-4's 350 ft rule in TOD), `6724020` (joint-use parking only for required stalls; no housing on industrial lots outside the TOD districts) and `7314cba` (market rents age 0.5 points a year instead of 1, from Bokhari & Geltner's land-scarce coastal metros).
- **Documentation and tests:** the package's `docs/` pages and their snapshot tests at `7314cba`.
- **Adapted, not copied:** the business district rules are in Honolulu's zoning config, and the hold-period changes use each county's own rent growth.
- **Not ported:** the refactors that merged the pathways into a shared pipeline (`97ad9dc`, `edd8544`, `433334a`), and the dev-flip and first IRR test blocks (`e5004d2`), by a UHERO staff member who is not on the team. One test case from that commit, "flip at completion (0-year hold)", is kept so the snapshots match.
- **Checked:** every parcel in the Honolulu map files, in every pathway, gives the same result as the package at `7314cba`, at $130 land, at the defaults and (on one parcel in four) with seven sets of lever changes. The package's snapshots pass unchanged.
