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

## Appendices to the overview: [`appendices/`](appendices/)

The whole method is in the [Model & Assumptions Overview](MODEL_AND_ASSUMPTIONS.md).
These hold only what it doesn't already explain. Where the engine comes from, and what changed from UHERO's package, is in [Disclosures](DISCLOSURES.md#uheros-model-package).

| Document | What it covers |
| --- | --- |
| [variables.md](appendices/variables.md) | Appendix A: every variable, its value and source, and the retired assumptions |
| [reference-tables.md](appendices/reference-tables.md) | Appendix B: BWS water charges, conveyance tax, loading and bicycle parking, Chapter 29, TOD heights and parcels |
| [MAUI.md](notes/MAUI.md), [HAWAII_COUNTY.md](notes/HAWAII_COUNTY.md), [KAUAI.md](notes/KAUAI.md) | Appendix C: each county's rule sheet, in [`notes/`](#counties-and-research-notes-notes) |
| [pro-forma-details.md](appendices/pro-forma-details.md) | Appendix D: pro forma rules and derivations the overview doesn't repeat |
| [honolulu-pathway-details.md](appendices/honolulu-pathway-details.md) | Appendix E: Standard and TOD details the overview doesn't repeat |
| [scenario-details.md](appendices/scenario-details.md) | Appendix F: the TOD rule's sources, TOD areas and runs, and the scenario decisions |

## Counties and research notes: [`notes/`](notes/)

| Document | What it covers |
| --- | --- |
| [PDEV.md](notes/PDEV.md) | Expected homes in five years: the probability-of-development curve |
| [LAND_COST.md](notes/LAND_COST.md) | Each county's default land cost |
| [MAUI.md](notes/MAUI.md), [HAWAII_COUNTY.md](notes/HAWAII_COUNTY.md), [KAUAI.md](notes/KAUAI.md) | Appendix C: each county's config, every value, its source and the choices made |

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
