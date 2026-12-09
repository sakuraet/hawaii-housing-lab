# Feasim: Hawaii Housing Lab

An interactive tool that estimates how many apartment homes Hawaiʻi can expect over the next five years under today's rules, and how that changes under three reforms: transit-oriented density, lower parking requirements and lower development fees. It covers every parcel zoned for apartments in all four counties and adds them up statewide.

For each lot it works out what a developer could build under the rules (units, parking, costs, rents, financing and returns), rates the project strong, marginal or poor, and then estimates the chance it is actually built within five years from how profitable it is, using a curve fitted on Honolulu's apartment permits. The map shows every parcel; the summary card shows the homes each scenario adds over the Baseline.

Some things you can use it for:

- **Compare reforms:** Which one adds the most homes, statewide and in each county?
- **See where a reform works:** Which parcels start to pencil, and what holds the others back?
- **Test assumptions:** How do rents, construction costs, interest rates, parking or fees change the answer?

[docs/MODEL_AND_ASSUMPTIONS.md](docs/MODEL_AND_ASSUMPTIONS.md) explains how it works, what it assumes and what it can't tell you.

**Note:** The model code is in plain TypeScript with no runtime dependencies, so it runs in Node or the browser.

**Live site:** <https://sakuraet.github.io/hawaii-housing-lab/>, free and with no account needed. It is the same dashboard, built and deployed by GitHub Pages ([Publishing the live site](docs/RUNNING.md#publishing-the-live-site)); the steps below run it on your own computer.

## Command contract

Run these from the repository root, on a clean checkout:

| Step  | Command   | Notes |
| ----- | --------- | ----- |
| Setup | `npm ci`  | Installs the exact dependencies in `package-lock.json` and builds the model into `dist/` |
| Test  | `npm test` | Runs the automated tests (Vitest); needs no data |
| Data  | `python scripts/build_data.py`, then the steps in [RUNNING.md](docs/RUNNING.md#2-build-the-map-data) | Downloads the public data and writes the map files (about 10 minutes) |
| Run   | `npm run dev` | Starts the tool at http://localhost:3000 |

**[docs/RUNNING.md](docs/RUNNING.md) walks through all of it step by step,** with what each step should print and how to check the dashboard's results. The Honolulu view also needs the team's Oʻahu parcel files, supplied with the submission (step 3 there).

## Repository layout

| Folder | What's in it |
| ------ | ------------ |
| `src/`, `test/` | The engine, county configs, scenarios and their tests |
| `web/` | The interactive tool (Next.js), which imports the engine as the `feasim-challenge` package |
| `scripts/` | Scripts that collect the data, build the parcel table and run it through the engine; see [scripts/README.md](scripts/README.md) |
| `data/sample/` | A small made-up sample; all other data stays out of the repo |
| `docs/` | Model, data and submission documents |
| `templates/` | The starting point for adding a county |

**Requirements:** Node.js 24 and npm. CI runs the same commands on Ubuntu with Node.js 24 (see `.github/workflows/ci.yml`).

No environment variables or API keys are needed.

## Data

The tool's parcels and zoning come from the Hawaiʻi Statewide GIS Program's public layers, with each county's codes for the rules, the 2026 assessment rolls and the State's dwelling-units layer for what stands on each lot, and the bus and rail schedules for the TOD scenario. One command downloads and builds the parcel and zoning data; [data/README.md](data/README.md) lists the other steps, and [scripts/README.md](scripts/README.md) describes each script:

```bash
python scripts/build_data.py
```

Honolulu's parcel files are the team's Oʻahu parcel set, cleaned by hand and supplied with the submission; `scripts/build_oahu.py` rebuilds them from the City's open data. Nothing downloaded or built is committed. Sources, versions and terms are in [docs/DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md).

## Documentation

[docs/README.md](docs/README.md) lists every document. The main ones:

- [Running the tool](docs/RUNNING.md) — from a clean checkout to a working dashboard
- [Model & Assumptions Overview](docs/MODEL_AND_ASSUMPTIONS.md) — how the tool works and what it assumes
- [Model documentation](docs/model/README.md) — the pipeline every pathway runs, each Honolulu pathway, and every variable with its source
- [Policy Scenario Comparison](docs/POLICY_SCENARIO_COMPARISON.md) — scenario ranking and drivers
- [Data Provenance](docs/DATA_PROVENANCE.md) — sources, licenses, and cleaning steps
- [Disclosures](docs/DISCLOSURES.md) — AI tools, pretrained models, and external services
- [Presentation Guide](docs/challenge/PRESENTATION_GUIDE.md) — slide deck and demo video guidance

## License

This project is licensed under the **Apache License 2.0** (see [LICENSE](LICENSE) and [NOTICE](NOTICE)), the challenge's recommended license. The model code it started from, UHERO's `@uhero/feasim`, is MIT-licensed ([licenses/UHERO-feasim-MIT.txt](licenses/UHERO-feasim-MIT.txt)). Dependencies are permissively licensed; the few flagged packages and how they are used are in [docs/DISCLOSURES.md](docs/DISCLOSURES.md#dependency-licenses). The data keeps its own terms ([DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md)).

## Team

- **Patrick Spence** – Program Manager at National Association of Counties (NACo)
- **Phillip Lee** – Post-doc researcher at University of Hawaiʻi Economic Research Organization (UHERO)
- **Sakura Takahashi** – Junior Housing Research Associate at University of Hawaiʻi Economic Research Organization (UHERO)
- **Trey Gordner** – Policy researcher and data analyst at University of Hawaiʻi Economic Research Organization (UHERO)

### Contributions

- **Patrick Spence:** the probability-of-development (take-up) analysis in [`pdev/`](pdev/README.md): the data, the curves and their documentation. The dashboard's homes-in-five-years card runs his apartment curve ([PDEV.md](docs/notes/PDEV.md)).
- **Phillip Lee:** the transit-oriented density work: the Skyline stations and frequent bus stops (`src/scenarios/transit.ts`, `src/scenarios/gtfs.ts`, `scripts/bus-stops.mjs`), each parcel's distance to them (`scripts/transit-distances.mjs`), and the benchmark TOD rule (`src/scenarios/tod.ts`). See [SCENARIO_LAYER.md § 4](docs/notes/SCENARIO_LAYER.md#4-transit-oriented-density).
- **Sakura Takahashi:** the model and the tool: the pro forma's later changes in UHERO's `@uhero/feasim` and their port here; the county configs for Maui, Hawaiʻi County and Kauaʻi ([docs/notes](docs/notes/)); the scenario layer (`src/scenarios/`) and the homes-in-five-years card (`src/production/pdev.ts`); the dashboard in `web/`; the Oʻahu rebuild from public data (`scripts/build_oahu.py`); and the submission documents.
- **Trey Gordner:** gathered the statewide zoning and parcel data and wrote the Python pipeline that downloads it, cleans it and overlays zoning on parcels (`scripts/build_data.py`, `fetch_data.py`, `clean_parcels.py`, `clean_zoning.py`, `join_zoning.py`, `export_parcels.py`, `export_map.py`; see [DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md)). Also policy guidance on how the zoning pathways and rules are modeled, such as Bill 7's parking.
