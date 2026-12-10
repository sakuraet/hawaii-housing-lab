# Documentation

Start with [RUNNING.md](RUNNING.md) to run the tool, then the
[Model & Assumptions Overview](MODEL_AND_ASSUMPTIONS.md) for how it works.

## Submission documents

The challenge's required documents, at the top of this folder.

| Document | What it covers |
| --- | --- |
| [Model & Assumptions Overview](MODEL_AND_ASSUMPTIONS.md) | How the tool works, what it assumes and its limits |
| [Policy Scenario Comparison](POLICY_SCENARIO_COMPARISON.md) | The scenarios ranked against the baseline, and what drives the differences |
| [Data Provenance](DATA_PROVENANCE.md) | Every dataset: source, version, license and cleaning steps |
| [Disclosures](DISCLOSURES.md) | AI tools, models, external services and dependency licenses |
| [Software Bill of Materials](../sbom.spdx.json) | Every dependency and its license, SPDX 2.3, exported from GitHub's dependency graph |
| [Running the tool](RUNNING.md) | From a clean checkout to a working dashboard, step by step |

## How the model works: [`model/`](model/README.md)

The pro forma every pathway runs, each Honolulu pathway (Standard, Bill 6,
Bill 7, TOD, 201H, special districts) and every variable with its source.

| Document | What it covers |
| --- | --- |
| [simulator-logic.md](model/simulator-logic.md) | The pipeline from lot to verdict |
| [variables.md](model/variables.md) | Every variable, its value and source |
| [pathways/](model/pathways/) | One page per Honolulu pathway |

## Counties and scenarios: [`notes/`](notes/)

| Document | What it covers |
| --- | --- |
| [SCENARIO_LAYER.md](notes/SCENARIO_LAYER.md) | How the scenarios (fees, parking, TOD) are built |
| [PDEV.md](notes/PDEV.md) | Expected homes in five years: the probability-of-development curve |
| [LAND_COST.md](notes/LAND_COST.md) | Each county's default land cost |
| [MAUI.md](notes/MAUI.md), [HAWAII_COUNTY.md](notes/HAWAII_COUNTY.md), [KAUAI.md](notes/KAUAI.md) | Each county's config: every value, its source and the choices made |
| [ADDING_A_COUNTY.md](notes/ADDING_A_COUNTY.md) | How to add another county |

## From the challenge: [`challenge/`](challenge/)

Reference copies supplied with the challenge template.

| Document | What it covers |
| --- | --- |
| [CHALLENGE_SPEC.md](challenge/CHALLENGE_SPEC.md) | The challenge's technical specification |
| [PRESENTATION_GUIDE.md](challenge/PRESENTATION_GUIDE.md) | Guidance for the slide deck and demo video |
| [REPO_SETUP_GUIDE.md](challenge/REPO_SETUP_GUIDE.md) | The GitHub security settings to turn on |

Elsewhere: [scripts/README.md](../scripts/README.md) (the data scripts),
[pdev/README.md](../pdev/README.md) (Patrick Spence's
probability-of-development work) and
[web/public/data/README.md](../web/public/data/README.md) (the map files).
