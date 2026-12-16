# Hawaii Housing Lab

An interactive tool that estimates how many multi-family units Hawaiʻi can expect over the next five years under today's rules, and how that changes under three reforms: transit-oriented density, lower parking requirements and lower development fees. 

**Live site:** <https://sakuraet.github.io/hawaii-housing-lab/>

## What this tool does 

For each lot it works out what a developer could build under the rules (units, parking, costs, rents, financing and returns), rates the project strong, marginal or poor, and then estimates the chance it is actually built within five years from how profitable it is.


Some things you can use it for:

- Compare reforms: Which reform adds the most homes, statewide and in each county?
- See where a reform works: Which parcels start to pencil, and what holds the others back?
- Test assumptions: How do market and policy levers change each scenario?


## Command contract

Run these from the repository root, on a clean checkout:

| Step  | Command   | Notes |
| ----- | --------- | ----- |
| Setup | `npm ci`  | Installs dependencies in `package-lock.json` and builds the model into `dist/` |
| Test  | `npm test` | Runs the automated tests |
| Data  | `python scripts/build_data.py`, then the steps in [RUNNING.md](docs/RUNNING.md#2-build-the-map-data) | Downloads the public data and writes the map files |
| Run   | `npm run dev` | Starts the tool at http://localhost:3000 |

**Note**: [docs/RUNNING.md](docs/RUNNING.md) explains how to recreate the data files and the dashboard setup.

## Repository layout

| Folder | What's in it |
| ------ | ------------ |
| `src/`, `test/` | Model engine, county configs, scenarios and their tests |
| `web/` | The interactive tool, which imports the model engine |
| `scripts/` | Scripts that collect data, build the parcel set and run it through the engine; see [scripts/README.md](scripts/README.md) |
| `data/sample/` | Sample set for tests |
| `docs/` | Documentation |

**Requirements:** Node.js 24 and npm. CI runs the same commands on Ubuntu with Node.js 24 (see `.github/workflows/ci.yml`).

## Data

What data was used/gathered: 
- Parcels and zoning were gathered from the Hawaiʻi Statewide GIS Program's public layers 
- County's codes were gathered for the rules and regulations of development
- 2026 assessment rolls and the State's dwelling units layer were gathered for what stands/is built on each lot
- Bus and rail schedules were gathered for the TOD scenario 

Execute this command to download and build the parcel and zoning data:

```bash
python scripts/build_data.py
```

[data/README.md](data/README.md) lists the other steps, and [scripts/README.md](scripts/README.md) describes each script. Sources, versions and terms are in [docs/DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md).

## Documentation

[docs/README.md](docs/README.md) lists every document, the main ones are:

- [Running the tool](docs/RUNNING.md) — from a clean checkout to a working dashboard
- [Model & Assumptions Overview](docs/MODEL_AND_ASSUMPTIONS.md) — how the tool works and what it assumes
- [Appendices](docs/README.md#appendices-to-the-overview-appendices) — every variable with its source, and the reference tables the overview cites
- [Policy Scenario Comparison](docs/POLICY_SCENARIO_COMPARISON.md) — scenario ranking and drivers
- [Data Provenance](docs/DATA_PROVENANCE.md) — sources, licenses, and cleaning steps
- [Disclosures](docs/DISCLOSURES.md) — AI tools, pretrained models, external services and dependency licenses
- [Software Bill of Materials](sbom.spdx.json) — every dependency and its license (SPDX 2.3, exported from GitHub's dependency graph)
- [Presentation Guide](docs/challenge/PRESENTATION_GUIDE.md) — slide deck and demo video guidance

## License

This project is licensed under the **Apache License 2.0** (see [LICENSE](LICENSE) and [NOTICE](NOTICE)), the challenge's recommended default. The model code this project is based off, UHERO's `@uhero/feasim`, is MIT-licensed ([licenses/UHERO-feasim-MIT.txt](licenses/UHERO-feasim-MIT.txt)). 

Dependencies are permissively licensed; the full list is in the SBOM, [sbom.spdx.json](sbom.spdx.json), and the few flagged packages and how they are used are in [docs/DISCLOSURES.md](docs/DISCLOSURES.md#dependency-licenses). The data keeps its own terms, see [DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md).

## Team

- **Patrick Spence** – Program Manager at National Association of Counties (NACo)
- **Phillip Lee** – Post-doc researcher at University of Hawaiʻi Economic Research Organization (UHERO)
- **Sakura Takahashi** – Junior Housing Research Associate at University of Hawaiʻi Economic Research Organization (UHERO)
- **Trey Gordner** – Policy researcher and data analyst at University of Hawaiʻi Economic Research Organization (UHERO)

### Contributions

- **Patrick Spence:** the probability-of-development (take-up) analysis in [`pdev/`](pdev/README.md): the data, the curves and their documentation. The dashboard's homes-in-five-years card runs his apartment curve ([Appendix G](docs/appendices/homes-in-five-years.md)).
- **Phillip Lee:** the transit-oriented density work: the Skyline stations and frequent bus stops (`src/scenarios/transit.ts`, `src/scenarios/gtfs.ts`, `scripts/bus-stops.mjs`), each parcel's distance to them (`scripts/transit-distances.mjs`), and the benchmark TOD rule (`src/scenarios/tod.ts`). See [Transit-oriented density](docs/MODEL_AND_ASSUMPTIONS.md#transit-oriented-density).
- **Sakura Takahashi:** the model and the tool: the pro forma's later changes in UHERO's `@uhero/feasim` and their port here; the county configs for Maui, Hawaiʻi County and Kauaʻi ([Appendix C](docs/README.md#appendices-to-the-overview-appendices)); the scenario layer (`src/scenarios/`) and the homes-in-five-years card (`src/production/pdev.ts`); the dashboard in `web/`; the Oʻahu rebuild from public data (`scripts/build_oahu.py`); and the submission documents.
- **Trey Gordner:** gathered the statewide zoning and parcel data and wrote the Python pipeline that downloads it, cleans it and overlays zoning on parcels (`scripts/build_data.py`, `fetch_data.py`, `clean_parcels.py`, `clean_zoning.py`, `join_zoning.py`, `export_parcels.py`, `export_map.py`; see [DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md)). Also policy guidance on how the zoning pathways and rules are modeled.
