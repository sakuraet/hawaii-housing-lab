# Model & Assumptions Overview

Feasim: Hawaii Housing Lab estimates how many apartment homes each county, and the state, can expect over the next five years under today's rules, and how that changes under three reforms. This page explains what the tool does, what it assumes and what it cannot tell you. The full methodology is in [docs/model](model/README.md) and [docs/notes](notes/); data sources are in [DATA_PROVENANCE.md](DATA_PROVENANCE.md).

# Purpose and Scope

**Question:** How many more apartment homes would Hawaiʻi get over the next five years under a given reform, compared with current rules?

**Scenarios:** a baseline and three of the challenge's five benchmark scenarios, each on its own or stacked:

1. **Baseline:** today's zoning, parking minimums and fees in each county.
2. **Transit-Oriented Density:** more height and density near rail stations and frequent bus service.
3. **Parking Requirement Reduction:** 0.9 parking stalls per home in every county.
4. **Development Fee Reduction:** every development fee cut in half.

**Time horizon:** five years, 2027–2031.

**Geography:** every parcel in the four counties whose zoning allows apartment buildings, run one at a time and added up by county and statewide. In Honolulu that is the apartment, apartment mixed-use, business mixed-use and Waikīkī apartment districts (9,444 parcels), plus the business and industrial lots that the TOD rules open to housing. On Maui, Hawaiʻi Island and Kauaʻi it is each county's zones that allow multi-family housing under its current code.

**Housing outcome:** homes in new apartment buildings (5 or more units). The chance of development behind it is fitted on building permits, so the model predicts **permitted homes**. The tool's summary card then shows the share of them expected to be finished within the five years, 72.8% of permitted homes (see [Core assumptions](#core-assumptions-and-their-rationale)). Both figures are computed for every run (`permitted` and `homes` in `src/production/pdev.ts`).

**Out of scope:**

- **Single-family homes, accessory dwelling units (ADUs) and missing middle** (2–6 units on single-family lots). The model is a multi-family rental pro forma. Outside Honolulu most new housing is single-family, so the neighbor-island totals are the apartment share only, not the county's total. Adding them needs a for-sale pro forma; see [Future work](notes/PDEV.md#future-work-single-family-homes).
- **For-sale housing:** every project is a rental building.
- **Public funding** other than Honolulu's Bill 7 grants (LIHTC, the Rental Housing Revolving Fund and similar programs are not modeled).
- **Combined lots:** each lot is developed alone, as one project.

# Core Assumptions and Their Rationale

The model has two parts. A **pro forma** asks, for each parcel, whether a rental building there would make money. A **probability of development** turns that into the chance it is actually built within five years.

**The pro forma**

| Assumption | Value / choice | Rationale | Source |
| --- | --- | --- | --- |
| What gets built | The largest rental building the zoning allows on the lot: height, floor area ratio (FAR), lot coverage, setbacks, density and parking | A developer usually builds to what the rules allow; the reforms work by changing those limits | County codes, in `src/localities/` ([variables](model/variables.md)) |
| Costs | Honolulu: $450 per sq ft to build; fees, water and sewer charges, park dedication and the other soft costs by schedule; each county's own costs and fees in its config | Built up from the costs a developer actually pays, so a reform that changes one cost shows its effect | [Simulator logic](model/simulator-logic.md); [county notes](notes/) |
| Rents and value | Each county's market rents; affordable rents at 30% of income under HHFDC's 2026 limits; the building is valued at a 5.1% cap rate in Honolulu | The value a lender or buyer would put on the finished building | [Variables](model/variables.md) |
| Financing | 30% equity at least; permanent loan at 6.75% over 30 years, sized to a 1.20 debt service coverage ratio | Typical terms for a stabilized apartment loan | [Simulator logic](model/simulator-logic.md#shared-inputs) |
| Feasibility verdict | Four return measures each rated poor, marginal or strong; the project is strong when none is poor and three quarters are strong | One measure alone can mislead; developers and lenders look at several | [Simulator logic](model/simulator-logic.md) |
| Parking | 0.95 stalls per home in Honolulu (Maui 1, Hawaiʻi County 1.25, Kauaʻi 2); stalls go on a surface lot, the ground floor or podium floors, and take room from homes | Each stall costs more to build than its rent repays, so parking lowers both homes and profit | Hawaiʻi Appleseed, *Stalled* (2025), Table 4; county codes |

**From profitable to built**

| Assumption | Value / choice | Rationale | Source |
| --- | --- | --- | --- |
| Chance a parcel is built within five years | Rises with the project's profit ratio (value ÷ cost), measured with the lot's assessed land and building value as the cost of the site; about 2.5 times higher in urban Honolulu | Most parcels where a project would make money are not built in any given five years. Counting all of them would overstate production many times over | Patrick Spence's apartment curve ([pdev/README.md](../pdev/README.md)), refit on the tool's Honolulu parcels: 37 permits for 5+ unit buildings, 2017 to mid-2025 ([PDEV.md](notes/PDEV.md)) |
| An existing building is a cost | The profit ratio counts the assessed value of what stands on the lot, and the homes added are the project's units minus the homes there now | A lot with a newer building needs more profit before it is replaced | 2026 county assessment rolls; Hawaiʻi Statewide GIS dwelling units (2024) |
| Projects build less than the rules allow | Homes × 0.812, the share of capacity built | The curve gets the number of projects right, but Honolulu's 2017–2025 projects built fewer homes than their lots allowed. This sets the level only; every scenario is scaled alike | Honolulu permits on the same parcels ([PDEV.md](notes/PDEV.md#level)) |
| Neighbor islands | Oʻahu's curve with a county offset, set so each county's Baseline matches the apartment homes it permitted in 2020–2024 | No neighbor island publishes parcel-level permits | Census Building Permits Survey: Maui 1,555, Hawaiʻi County 54, Kauaʻi none (Kauaʻi keeps the vacant-lot difference from Oʻahu) |
| Permitted to finished | The card shows permitted homes × 0.728 | The share of Honolulu's 2013–2019 permits for 1–4 unit homes finished within five years. It is approximate for apartments: buildings of 100 or more units took a median of 30 months from permit to completion, so fewer may be finished in five years | [pdev/README.md](../pdev/README.md) |
| Market conditions | Range 0.88 to 1.25 times the estimate | Low: the weakest five-year stretch of 2017–2025 against the model. High: the 90th percentile of Oʻahu's five-year stretches since 2005 | [pdev/README.md](../pdev/README.md#validation) |
| Today's prices | Today's rents, costs and land values stand in for the next five years | No forecast of rents or costs is made; the results describe today's market | — |

# Data Sources and Cleaning Steps

Full sources, versions, access dates and terms are in [DATA_PROVENANCE.md](DATA_PROVENANCE.md). In short:

- **Parcels and zoning:** the Hawaiʻi Statewide GIS Program's statewide parcel layer and each county's zoning layer. Each parcel takes the zoning district covering most of it (at least 10% of the lot); roads and water are left out. Hawaiʻi County's zoning layer is brought up to date with the rezonings in its County Code's annex. Height limits come from Honolulu's zoning height map and each county's code (`scripts/inputs/zone_heights.csv`).
- **Honolulu's parcels:** the Oʻahu parcel files come from UHERO's Oʻahu parcel work. A rebuild from the City's open data layers (`scripts/build_oahu.py`) is being checked against them: it matches the Baseline within 0.5% and TOD within 2% ([details](DATA_PROVENANCE.md#rebuilding-them-from-public-data-being-checked)).
- **Rules, costs and rents:** each county's zoning code, fee schedules, HHFDC's 2026 income and rent limits, and county market rents, in `src/localities/`, with sources line by line in [variables](model/variables.md) and the [county notes](notes/).
- **Land prices:** county medians of 2020–2025 land sales, from UHERO's Hawaiʻi Housing Database; only the medians are used ([LAND_COST.md](notes/LAND_COST.md)).
- **What stands on each lot:** 2026 assessed land and building values (Honolulu's open data; the Statewide GIS layers for Maui and Hawaiʻi County; Kauaʻi publishes none) and dwelling units by lot (Statewide GIS, 2024).
- **Building permits:** Honolulu's open data permits (2005–2025) to fit the curve; the Census Building Permits Survey for the neighbor islands.
- **Transit:** Skyline stations (HART), bus schedules (GTFS feeds for TheBus, Maui Bus and Kauaʻi Bus; Hele-On's departures counted from its PDF timetables) and the State's TOD Pilot Areas.

Everything is public except the land-sale medians, the Honolulu assessment history used to fit the curve, and UHERO's Oʻahu parcel files (which the public rebuild is meant to replace), and the public data is downloaded and built by `python scripts/build_data.py` ([RUNNING.md](RUNNING.md)).

# Methodological Approach

```
parcels in all four counties (zoning, lot size, height, what stands there now)
   │
   ▼
scenario layer       a scenario changes a parcel's rules or costs   src/scenarios
   │
   ▼
pro forma            the building the rules allow, its cost,         src/calculations
                     rents, value and the feasibility verdict
   │
   ▼
probability of       the chance it is built in five years,           src/production
development          times the homes it adds
   │
   ▼
county and statewide totals, Baseline against each scenario
```

**1. The pro forma (each parcel).** For each lot the engine finds the largest building the zoning allows, places the parking, counts the homes, adds up hard and soft costs and financing, and capitalizes the rents into the building's value. It reports the homes the building holds, its profit ratio and a verdict of poor, marginal or strong. The steps are in [simulator logic](model/simulator-logic.md); Honolulu's pathways are in [docs/model/pathways](model/pathways/), and each neighbor-island county's rules in [docs/notes](notes/).

**2. From profitable to built.** For each parcel:

```
profit ratio  R  = building's value ÷ (cost without land + assessed land and building)
annual chance p  = 1 / (1 + e^−(a + county offset + urban Honolulu + b · ln R))
five-year chance = 1 − (1 − p)^5
permitted homes  = Σ five-year chance × (units − homes there now) × 0.812
finished homes   = permitted homes × 0.728       (what the card shows)
```

R is held to the range the curve was fitted on (0.47 to 1.43). The coefficients are in `src/production/pdev.ts` and explained in [PDEV.md](notes/PDEV.md).

**3. Scenarios.** A scenario changes only the inputs it is about and leaves everything else at the Baseline:

| Scenario | What changes | Model inputs it sets |
| --- | --- | --- |
| **Baseline** | Nothing: today's zoning, parking and fees. In Honolulu, the Standard pathway (Ord. 26-7) | Honolulu `bill6`; other counties `current` |
| **Transit-Oriented Density** | Honolulu: the city's own TOD rules (PD-T and IPD-T) at full approval in its TOD special districts around Skyline stations. Maui, Hawaiʻi Island and Kauaʻi, which have no TOD code: a benchmark rule in the State's TOD Pilot Areas and within ½ mile of the county's transit hub or a frequent bus stop: height × 1.5 (at least 65 ft), FAR × 2, density × 2 and parking at the market ratio. Or, as an option, Act 159's FAR 4.0 | Honolulu `tod` pathway; elsewhere `todBenchmarkLevers` (`src/scenarios/tod.ts`) |
| **Parking Requirement Reduction** | 0.9 stalls per home in every county, the average for Honolulu rentals approved through discretionary review since 2021 (Hawaiʻi Appleseed, *Stalled*, 2025, Table 4). Rather than no parking, the scenario builds what Honolulu developers have built when the City let them choose, and the same ratio everywhere so counties compare on one footing | `parking_ratio` = 0.9 |
| **Development Fee Reduction** | Every development fee cut by half. The Fee Basis lever sets what is halved: each county's own fees (about $19,000 to $33,000 per home) or the challenge's $50,000 per home | `fee_scale` = 0.5; `fee_per_unit` for the $50,000 basis |

The benchmark TOD rule's multipliers are the team's assumption, chosen to fall within other states' TOD laws (California SB 79, Washington's 3SHB 1491); their sources are in `src/scenarios/tod.ts` and [the scenario layer note](notes/SCENARIO_LAYER.md). Scenarios can be stacked, and the tool splits the change from Baseline into each scenario alone and what they add together.

**4. Results (statewide parcel table, December 2, 2026).** Expected homes finished in five years:

| County | Baseline | TOD | TOD (Act 159 FAR 4.0) | Parking | Fees |
| --- | --- | --- | --- | --- | --- |
| Honolulu | 2,274 | 4,131 | 4,131 | 2,364 | 2,457 |
| Maui | 1,133 | 1,486 | 1,402 | 1,159 | 1,247 |
| Hawaiʻi | 39 | 50 | 110 | 41 | 43 |
| Kauaʻi | 10 | 20 | 156 | 11 | 11 |
| **Statewide** | **3,456** | **5,687 (+65%)** | **5,799 (+68%)** | **3,575 (+3%)** | **3,758 (+9%)** |

Permitted homes are these divided by 0.728 (statewide Baseline about 4,750). The web tool's Honolulu figures (Baseline 2,044) are slightly lower than the table's because the tool runs UHERO's Oʻahu parcel files, which hold somewhat different lots and lot sizes from the statewide table ([PDEV.md](notes/PDEV.md#results-statewide-parcel-table-2026-12-02)).

# Limitations and Known Edge Cases

- **Timing is not predictable.** The curve gets Honolulu's long-run level about right but not when projects come: fitted on 2017–2021, it expected 8 projects in 2022–2025, and there were 23. Five-year totals on these parcels have ranged from 800 to 5,800 homes since 2005. Read the Baseline as a wide range and rely on the change from Baseline, which depends on the profit slope rather than the timing of the cycle.
- **Few projects to learn from.** The curve is fitted on 37 Honolulu projects, clustered by neighborhood, so how strongly profit drives building is uncertain (90% range of the slope 1.8 to 6.5). Every scenario's effect scales with it.
- **Permitted versus finished.** The 0.728 finished share comes from small homes; large apartment buildings take longer, so the finished figures may be high. The permitted figures don't depend on it.
- **Neighbor islands borrow Oʻahu's slope.** Their levels match their Census permits, but how they respond to a reform is Oʻahu's. Hawaiʻi County's 54 apartment homes in 2020–2024 is a small total that moves a lot between five-year windows. Kauaʻi permitted no apartment buildings and has no assessed values, so its results are the least certain.
- **Apartments only.** Single-family homes, most of the new housing outside Honolulu, are not counted, so the neighbor-island totals are far below each county's total homebuilding.
- **A first-pass screen.** The pro forma estimates whether a typical project could pencil on a lot. It is not an appraisal, does not design a building, and does not see site conditions, title, infrastructure capacity or community opposition.
- **TOD's community benefits are not priced.** Honolulu's TOD approval tier requires community benefits the model does not cost, so the TOD results are an upper bound for full approval.
- **Each lot alone.** The model does not combine adjacent lots, which is how many large projects are assembled.
- **Today's market.** Rents, costs and interest rates are held at today's levels for five years.

# Sensitivity Notes

- **Market conditions:** every total ranges from 0.88 to 1.25 times the estimate; statewide Baseline about 3,040 to 4,320 finished homes.
- **Profit slope:** the 90% range of the slope (1.8 to 6.5) is the largest uncertainty in how much each reform adds; a steeper slope makes every reform matter more.
- **Share of capacity built:** without the 0.812 calibration, Honolulu's Baseline on the tool would be 2,517 finished homes instead of 2,044. It changes the level only, not any comparison between scenarios.
- **TOD density rule (neighbor islands):** Act 159's FAR 4.0 in place of the benchmark's FAR and density × 2 lifts Hawaiʻi County from 50 to 110 and Kauaʻi from 20 to 156, and lowers Maui from 1,486 to 1,402. Honolulu uses its own TOD rules either way.
- **Fee basis:** at the challenge's $50,000 per home, fees weigh far more than the counties' own $19,000 to $33,000, so halving them matters more: in Honolulu, homes on lots rated strong rise from about 53,000 to 565,000 at $25,000 per home, against 614,000 to 1,177,000 when the counties' own fees are halved ([SCENARIO_LAYER.md](notes/SCENARIO_LAYER.md)).
- **Parking:** in Honolulu, 0.9 stalls adds about 4% to the Baseline and halving fees about 8%. An earlier test at 0.5 stalls per home gave about 51% more on the same parcels, so how far parking falls matters a great deal.
- **Building age:** an older building's market rents grow 0.5 points a year slower than a new one's ([Aging](model/simulator-logic.md#aging)). Without that drag, Honolulu's homes on lots rated strong would be about 995,000 instead of 614,000; at a 1-point drag, 366,000 ([SCENARIO_LAYER.md](notes/SCENARIO_LAYER.md)).

# Intended Users and Appropriate Use Cases

**Who it is for:** state and county legislators and their staff, county planning departments, and housing advocates comparing reforms, and anyone who wants to see which parcels a reform reaches and why.

**Good uses:**

- Comparing reforms against each other and against today's rules, statewide and by county.
- Seeing where a reform makes projects pencil, parcel by parcel on the map, and which costs or rules hold them back.
- Testing how sensitive a result is to rents, costs, interest rates, parking and fees with the tool's levers.

**Not for:**

- **Forecasting a given year's permits.** Apartment building comes in bursts the model does not predict.
- **Decisions about a single project or parcel.** The pro forma is a first-pass screen, not an appraisal or an underwriting.
- **Single-family, ADU or missing-middle policy**, which the model does not cover.
- **Counting total housing production** outside Honolulu, where most new homes are single-family.
