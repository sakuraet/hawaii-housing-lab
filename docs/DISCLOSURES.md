# Disclosures

What the tool and its analysis rely on beyond the team's own work: AI tools,
fitted models, hosted services, dependencies and code from other projects, with
their licenses and terms, so reviewers can confirm the submission fits the
challenge's open-source and downstream-use requirements.

# AI-Assisted Code Generation

| Tool | Used for |
| ---- | -------- |
| Claude Code | Restructuring the model so each county's rules and assumptions live in a config file (`src/core/`, `src/localities/`) instead of the calculation code; porting the team's later model changes from `@uhero/feasim`; writing the tests that check the config against the original model (`test/counties.test.ts`, `test/locality-rules.test.ts`); drafting documentation |
| Claude (Anthropic) | The probability-of-development analysis in `pdev/`: assembling the data, writing the Python research scripts, fitting and testing the curves, and drafting its documentation; and `scripts/scenario-areas.mjs`, which runs every combination of the TOD, parking and fee scenarios by county and area; under Patrick Spence's direction and review. Every number in `pdev/pdev_params.json` traces to a script in `pdev/code` and a dataset in [DATA_PROVENANCE.md](DATA_PROVENANCE.md) |
| Claude (Anthropic) | Under Patrick Spence's direction and review: the charts and maps in the policy scenario comparison memo: the table of every lever combination by county, the TOD gains by Skyline station, the Oʻahu and neighbor-island maps and the Oʻahu neighborhood chart. Each is drawn from the team's runs of the tool's model (`scripts/scenario-areas.mjs`); the map shorelines are NOAA's GSHHG. Also the `--slope` option in `scripts/scenario-areas.mjs`, used for the memo's test of how much the results depend on the slope of the probability-of-development curve |
| Claude Code | Under Sakura Takahashi's direction and review: the engine fixes and scenario work after the first release (the neighbor-island side yards sized to the building built; the TOD scenario's Honolulu district fields, neighbor-island transit hubs, TOD Pilot Areas and the Act 159 density option, `src/scenarios/`); the five-year expected-homes card's engine code (`src/production/pdev.ts`), which runs Patrick Spence's apartment curve, and the refit of that curve on the tool's parcels, its share-of-capacity calibration and its neighbor-island offsets (`scripts/fit-pdev-apartments.mjs`, `scripts/sql/hhdb_lot_assessments.sql`); the local-centroid and Hele-On timetable steps (`scripts/parcel-centroids.py`, `scripts/heleon-timetables.py`), the data and map-file steps (`scripts/fetch-assessments.mjs`, `scripts/fetch-dwelling-units.mjs`, `scripts/add-map-transit.mjs`, `scripts/add-map-pdev-fields.mjs`); the dashboard's TOD density control, homes-in-five-years card and county-switch fix; the rebuild of the Oʻahu files from the City's open data (`scripts/build_oahu.py`, `scripts/inputs/oahu_corrections.csv`); their tests; and drafting documentation, including the submission documents. Every fitted number in `PDEV` is printed by the fit script from the inputs [Appendix G](appendices/homes-in-five-years.md) lists |
| Claude (Anthropic) | Under Phillip Lee's direction and review: the afternoon peak in the neighbor-island TOD scenario's frequent bus stops (`stopFrequenciesEitherPeak` and the peak constants in `src/scenarios/gtfs.ts`, the multi-peak option in `scripts/bus-stops.mjs`), its tests in `test/transit.test.ts`, and its documentation in [Appendix F](appendices/scenario-details.md#either-peak-on-the-neighbor-islands). |

# Pretrained Models, Weights, and Embeddings

None. The tool incorporates no pretrained models, model weights, embeddings or
machine-learning libraries. Its statistical pieces are small fitted equations
with their coefficients written in the source:

| Model / asset | Source | License / terms | Restrictions |
| ------------- | ------ | --------------- | ------------ |
| Probability-of-development curves (`pdev/pdev_params.json`) | Fitted by the team (Patrick Spence) on public permit, assessment and hazard data; see [DATA_PROVENANCE.md](DATA_PROVENANCE.md) | Apache-2.0, as this repository | None |
| Five-year development curve for apartment zones (`PDEV` in `src/production/pdev.ts`) | Patrick Spence's apartment curve (`pdev/pdev_params.json`), refit and calibrated (share of capacity built) by the team on the tool's Honolulu parcels with Honolulu building permits (Honolulu Open Data) and UHERO's Hawaiʻi Housing Database; see [Appendix G](appendices/homes-in-five-years.md) | Apache-2.0, as this repository | None: only the coefficients are in the repository, not the data they were fitted on |

# External APIs and Hosted Services

**The tool at runtime** needs one hosted service, and the live copy of it runs on a second:

| Service | Used for | Cost and access | Terms to note |
| ------- | -------- | --------------- | ------------- |
| OpenFreeMap, Positron style (`tiles.openfreemap.org`), drawn from OpenStreetMap data | The map's background (`web/src/lib/site.ts`, drawn by MapLibre GL in `web/src/components/map.tsx`) | Free, no API key or account | OpenFreeMap's [terms](https://openfreemap.org) allow any use, commercial included, with credit to OpenFreeMap, OpenMapTiles and OpenStreetMap, which the map shows; it offers no uptime guarantee. The map data is © OpenStreetMap contributors under the [Open Database License (ODbL 1.0)](https://www.openstreetmap.org/copyright), an open data license (OSI approves software licenses only, so it lists no data licenses), and the tile schema is OpenMapTiles'. Showing the map is a Produced Work under the ODbL, so its share-alike terms don't reach this repository's code or data. `NEXT_PUBLIC_TILE_URL` and `NEXT_PUBLIC_TILE_ATTRIBUTION`, set at build time, switch to another provider's image tiles. The map works without a background (parcels still draw) |
| GitHub Pages (`sakuraet.github.io`) | Hosts the live copy of the dashboard, built and deployed by `.github/workflows/deploy-pages.yml` | Free for public repositories; no account needed to view | [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits): a 1 GB site and a soft 100 GB of traffic a month. Running the tool locally (docs/RUNNING.md) doesn't need it |

An earlier version drew Esri's World Light Gray Canvas basemap, which Esri's
terms allow only with Esri software or a paid ArcGIS subscription, so it was
replaced.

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
scripts) was written by a team member (Phillip Lee); its afternoon-peak rule was written with Claude, as listed above.

## UHERO's model package

The engine is based on UHERO's `@uhero/feasim` package, which is MIT-licensed (OSI-approved and compatible with this repository's Apache-2.0). Its code was imported into `src/` and `test/`; the attribution is in [NOTICE](../NOTICE) and the license text in [licenses/UHERO-feasim-MIT.txt](../licenses/UHERO-feasim-MIT.txt).

Model changes a team member (Sakura Takahashi) made later in UHERO's package during the Coding Period were ported here, along with the package's model documentation, which has since been condensed into the Model & Assumptions Overview and its appendices. Changes to the package by UHERO staff who are not on the team (renaming, publishing, release tooling and refactors) were not ported. Some rules were adapted rather than copied: they live in each county's config. Honolulu's results match the package's: the snapshot tests in `test/__snapshots__` are the package's, for the Standard and TOD pathways.

The package was inspired by the [Terner Center Development Calculator](https://ternercenter.berkeley.edu/proforma/). It began as an R project ([documentation](https://github.com/UHERO/Terner-Center-Dashboard/blob/main/README.md#resources)) and was rebuilt in TypeScript. What differs here from the package:

- **Rules and assumptions are in county config files** (`src/localities/hi/<county>/`). The constants Appendix A names keep their names in `src/calculations/calc-shared.ts`, which reads Honolulu's values from that config; for example, `INCOME_LIMITS` is `honolulu.rules.income_limits`, and the conveyance tax schedule is in `src/localities/hi/state.ts`.
- **The neighbor islands run `current`,** current zoning read from each zone's `current` rules. For Honolulu, `current` is the same as `bill6`.
- **Only the submission's pathways.** The package's three other Honolulu pathways were removed; the `bill6` and `tod` results are unchanged.
- **Business district rules are in the zoning config** (`open_space_floor_per_sqft`, `tall_height`, `housing_needs_nonresidential` in `src/localities/hi/honolulu/zones.ts`), so the B-1 and B-2 rule applies in Honolulu only.
- **R-5 is not multi-family** here (ROH Table 21-5.1), so the parcel runs leave it out.
- **The tool in `web/` is a Citywide View,** across all four counties. Appendix A sometimes mentions UHERO's Project View, a single-lot calculator; here that is `calcSingle`.
