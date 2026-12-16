# Model & Assumptions Overview

Feasim: Hawaii Housing Lab estimates how many apartment homes each county, and the state, can expect over the next five years under today's rules, and how that changes under three reforms. This document is the complete account of how the tool works: every assumption, every step of the calculation, and what it cannot tell you. Only lookup material is kept elsewhere, in the appendices listed at the end: the table of every variable, long reference tables, and each neighbor-island county's rule-by-rule sheet. Data sources are in [DATA_PROVENANCE.md](DATA_PROVENANCE.md).

# Purpose and Scope

**Question:** How many more apartment homes would Hawaiʻi get over the next five years under a given reform, compared with current rules?

**Scenarios:** a baseline and three of the challenge's five benchmark scenarios, each on its own or stacked:

1. **Baseline:** today's zoning, parking minimums and fees in each county.
2. **Transit-Oriented Density:** more height and density near rail stations and frequent bus service.
3. **Parking Requirement Reduction:** 0.9 parking stalls per home in every county.
4. **Development Fee Reduction:** every development fee cut in half.

**Time horizon:** five years, 2027–2031.

**Geography:** every parcel in the four counties whose zoning allows apartment buildings, run one at a time and added up by county and statewide. In Honolulu that is the apartment, apartment mixed-use, business, business mixed-use and Waikīkī apartment districts (9,444 parcels in the tool), plus the business and industrial lots that the TOD rules open to housing. On Maui, Hawaiʻi Island and Kauaʻi it is each county's zones that allow multi-family housing under its current code.

**Housing outcome:** homes in new apartment buildings (5 or more units). The chance of development behind it is fitted on building permits, so the model predicts **permitted homes**. The tool's summary card then shows the share of them expected to be finished within the five years, 72.8% of permitted homes. Both figures are computed for every run (`permitted` and `homes` in `src/production/pdev.ts`).

**Out of scope:**

- **Single-family homes, accessory dwelling units (ADUs) and missing middle** (2–6 units on single-family lots). The model is a multi-family rental pro forma. Outside Honolulu most new housing is single-family, so the neighbor-island totals are the apartment share only, not the county's total. Adding them needs a for-sale pro forma (see [Future work](#future-work)).
- **For-sale housing:** every project is a rental building, held or sold whole.
- **Public funding:** LIHTC, the Rental Housing Revolving Fund, Hula Mae Multi-Family and similar programs are not modeled.
- **Combined lots:** each lot is developed alone, as one project, by one developer in good standing (no fines or penalties).

# Core Assumptions and Their Rationale

The model has two parts. A **pro forma** asks, for each parcel, whether a rental building there would make money. A **probability of development** turns that into the chance it is actually built within five years.

**The pro forma**

| Assumption | Value / choice | Rationale | Source |
| --- | --- | --- | --- |
| What gets built | The largest rental building the zoning allows on the lot: height, floor area ratio (FAR), lot coverage, yards, density and parking | A developer usually builds to what the rules allow; the reforms work by changing those limits | County codes, in `src/localities/` |
| Costs | $450 per sq ft to build; fees, water and sewer charges, park dedication and the other soft costs from each county's schedules | Built up from the costs a developer actually pays, so a reform that changes one cost shows its effect | [Costs](#hard-costs) |
| Rents and value | Market rent at 120% of area median income (AMI) and affordable rent at 80%, both at 30% of income under HHFDC's 2026 limits; the building is valued at a 5.1% cap rate | The value a lender or buyer would put on the finished building | [Revenue](#revenue-and-operating-costs) |
| Financing | 30% equity at least; permanent loan at 6.75% over 30 years, sized to a 1.20 debt service coverage ratio | Typical terms for a stabilized apartment loan (lender interviews) | [Financing](#financing) |
| Feasibility verdict | Four return measures each rated poor, marginal or strong; the project is strong when none is poor and three quarters are strong | One measure alone can mislead; developers and lenders look at several | [Feasibility](#value-sale-and-feasibility) |
| Parking | 0.95 stalls per home in Honolulu; each other county's own minimum. Stalls go on a surface lot, the ground floor or podium floors, and take room from homes | Each stall costs more to build than its rent repays, so parking lowers both homes and profit | Hawaiʻi Appleseed, *Stalled* (2025), Table 4; county codes |

**From profitable to built**

| Assumption | Value / choice | Rationale | Source |
| --- | --- | --- | --- |
| Chance a parcel is built within five years | Rises with the project's profit ratio (value ÷ cost), measured with the lot's assessed land and building value as the cost of the site; about 2.5 times higher in urban Honolulu | Most parcels where a project would make money are not built in any given five years. Counting all of them would overstate production many times over | Patrick Spence's apartment curve ([pdev/README.md](../pdev/README.md)), refit on the tool's Honolulu parcels: 37 permits for 5+ unit buildings, 2017 to mid-2025 |
| An existing building is a cost | The profit ratio counts the assessed value of what stands on the lot, and the homes added are the project's units minus the homes there now | A lot with a newer building needs more profit before it is replaced | 2026 county assessment rolls; Hawaiʻi Statewide GIS dwelling units (2024) |
| Projects build less than the rules allow | Homes × 0.812, the share of capacity built | The curve gets the number of projects right, but Honolulu's 2017–2025 projects built fewer homes than their lots allowed. This sets the level only; every scenario is scaled alike | Honolulu permits on the same parcels |
| Neighbor islands | Oʻahu's curve with a county offset, set so each county's Baseline matches the apartment homes it permitted in 2020–2024 | No neighbor island publishes parcel-level permits | Census Building Permits Survey |
| Permitted to finished | The card shows permitted homes × 0.728 | The share of Honolulu's 2013–2019 permits for 1–4 unit homes finished within five years | [pdev/README.md](../pdev/README.md) |
| Market conditions | Range 0.88 to 1.25 times the estimate | Low: the weakest five-year stretch of 2017–2025 against the model. High: the 90th percentile of Oʻahu's five-year stretches since 2005 | [pdev/README.md](../pdev/README.md#validation) |
| Today's prices | Today's rents, costs and land values stand in for the next five years | No forecast of rents or costs is made; the results describe today's market | — |

# Data Sources and Cleaning Steps

Full sources, versions, access dates and terms are in [DATA_PROVENANCE.md](DATA_PROVENANCE.md). In short:

- **Parcels and zoning:** the Hawaiʻi Statewide GIS Program's statewide parcel layer and each county's zoning layer. Each parcel takes the zoning district covering most of it (at least 10% of the lot); roads and water are left out. Hawaiʻi County's zoning layer is brought up to date with the rezonings in its County Code's annex. Height limits come from Honolulu's zoning height map and each county's code (`scripts/inputs/zone_heights.csv`).
- **Honolulu's parcels:** the team's Oʻahu parcel set, cleaned by hand. `scripts/build_oahu.py` rebuilds it from the City's open data layers, matching the Baseline within 0.5% and TOD within 2% ([details](DATA_PROVENANCE.md#rebuilding-them-from-public-data)).
- **Rules, costs and rents:** each county's zoning code, fee schedules and HHFDC's 2026 income and rent limits, in `src/localities/`, with sources line by line in [Appendix A](appendices/variables.md) and the [county sheets](#appendices).
- **Land prices:** county medians of 2020–2025 land sales, from UHERO's Hawaiʻi Housing Database; only the medians are used ([Land cost](#land-cost)).
- **What stands on each lot:** 2026 assessed land and building values (Honolulu's open data; the Statewide GIS layers for Maui and Hawaiʻi County; Kauaʻi publishes none) and dwelling units by lot (Statewide GIS, 2024).
- **Building permits:** Honolulu's open data permits (2005–2025) to fit the curve; the Census Building Permits Survey for the neighbor islands.
- **Transit:** Skyline stations (HART), bus schedules (GTFS feeds for TheBus, Maui Bus and Kauaʻi Bus; Hele-On's departures counted from its PDF timetables) and the State's TOD Pilot Areas.

Everything is public except the land-sale medians and the Honolulu assessment history used to fit the curve, and the public data is downloaded and built by `python scripts/build_data.py` ([RUNNING.md](RUNNING.md)).

# Methodological Approach

```
parcels in all four counties (zoning, lot size, height, what stands there now)
   │
   ▼
scenario layer       a scenario changes a parcel's rules or levers      src/scenarios
   │
   ▼
pro forma            the building the rules allow, its cost,            src/calculations
                     rents, value and the feasibility verdict
   │
   ▼
probability of       the chance it is built in five years,              src/production
development          times the homes it adds
   │
   ▼
county and statewide totals, Baseline against each scenario
```

Each county's rules and market figures are data in a config (`src/localities/hi/<county>/`), so every county runs the same engine code. Honolulu runs its own pathways (Standard and TOD); Maui, Hawaiʻi and Kauaʻi run current zoning (`current`). A scenario is a change to what the engine is given (a pathway, levers or a parcel's envelope), never to the engine itself.

## 1. The pro forma

For each lot the engine runs seven steps (`calcSingle`, and `calcParcel` for a real parcel): the envelope and hard costs; soft costs; financing; revenue; operating expenses and property tax; net operating income (NOI) capitalized into value; and developer feasibility. The steps below give Honolulu's figures; the other counties' differences are in [section 3](#3-the-other-counties).

### Shared defaults

Physical inputs (lot size, zone, height) come from the parcel record. Every financial and policy input is a lever the user can move.

| Input | Default | Notes |
| --- | --- | --- |
| Hard cost | $450 per sq ft | Residential construction; retail adds $15 per sq ft |
| Land cost | $170 per sq ft of lot (Honolulu) | Team estimate from 2020–2025 land sales ([Land cost](#land-cost)) |
| Developer equity | 30% | A floor: the realized share rises when the loan is limited by debt service |
| Permanent loan | 6.75%, 30-year amortization, minimum DSCR 1.20 | Lender interviews |
| Construction loan | 8% a year, 0.75% fee | |
| Cap rate | 5.1% | The same for every zone |
| Target return (land carry) | 11.5% a year | |
| Developer profit | 15% of project cost | |
| Hold period | 8 years | 0 years selects the developer flip |
| Timeline | 18 months permitting, 12 construction, 9 lease-up | The same for every zone |
| Operating expenses | 30% of effective gross income | Property tax is separate |
| Unit mix | Half studio, half one-bedroom | Unit sizes: studio 300, one-bedroom 500, two-bedroom 700 sq ft |
| Parking | 0.95 stalls per unit (TOD 0.9) | A flat ratio, built even where the law requires none |

Two developer strategies are modeled because policy reaches them differently. A **flip** builds, leases up and sells the building at stabilization, with no permanent loan. A **hold** refinances into a permanent loan at stabilization, collects cash flow for the hold period and sells at the end. A 15-year property tax exemption is worth far more to a holder; a fee cut helps both about equally. The scenario results use the default 8-year hold.

**Model-wide assumptions.** These hold in every pathway and county:

- **A first-pass screen:** the model estimates whether a typical project could pencil. It is not an appraisal and does not design a specific building.
- **One pathway per project:** each run is a single pathway; the model does not combine them.
- **One project per lot:** each lot is developed alone, by one developer, who is in good standing with the county (no fines or penalties apply).
- **Rental only:** every pathway's defaults are 100% rental. For-sale units, cluster housing and planned development housing are not modeled.
- **No public funding:** LIHTC, the Rental Housing Revolving Fund, Hula Mae Multi-Family and the Dwelling Unit Revolving Fund are not included.
- **Undersized lots are kept.** A lot below its district's minimum lot area can still be built on as an existing lot of record in Honolulu and Hawaiʻi County, so the model keeps it and applies every other rule.

### The building envelope

The envelope is the building the lot allows. The model fills it with ground-floor retail (where allowed and switched on), parking and homes.

1. **Floors** = height limit ÷ 10 ft, rounded down.
2. **Floor plates:** each storey's footprint is the smaller of the lot-coverage limit and the area inside the yards, after any height step-back for that storey. The lot is assumed to be twice as deep as it is wide, with the street on the short side. The Setbacks lever (default 10 ft) sets the front, side and rear yards.
3. **FAR cap:** housing plus retail floor area may not exceed FAR × lot area.
4. **Net area:** 80% of gross residential area is rentable; the rest is corridors, stairs, elevators and walls.
5. **Units** = net residential area ÷ the unit mix's average size, rounded down.

```math
\text{buildable area} = \min\left(\text{FAR} \times \text{lot},\ \sum_{\text{storeys}} \text{floor plate}\right)
```

**Built height.** `built_floors` and `built_height` report the storeys and feet actually built, parking included. They can be under the height limit when FAR or the unit count stops the building first. A partly filled top floor counts as a full storey.

**Height and FAR levers.** In the tool, Max Height (−150 to +450 ft) and Max FAR (−2.0 to +6.0) start at the Baseline limit each parcel has and add the same amount to every parcel's own limit. A parcel pushed to 0 or below builds nothing and shows gray on the map.

**Which limit sets the building.** Height sets the floors; lot coverage and yards the size of each floor; FAR the total floor area; parking the units whose stalls fit; and a unit cap, where the law sets one (a lot-area-per-unit density cap, or 10 units on IMX-1 under PD-T). The building is the largest that fits under all of them. Raising a limit that does not bind changes nothing. Once a unit cap is met, the building stops at the floor area those units need. Where more units fit, the model builds them, even if the extra units add more cost than value.

**Floor area counted toward FAR.** ROH § 21-10.1 counts all floor area except parking structures, attics, basements, lanais and a few minor items. The model counts housing (with its corridors and mechanical space) and retail. It also leaves out loading, bicycle parking and the ground-floor lobby. That goes further than the ordinance's text and is not confirmed with the Department of Planning and Permitting (DPP); where FAR binds it may slightly overstate units.

**Unit sizes.** The Unit Mix lever picks a blend of unit types (eight presets), and the unit size is the blend's average:

| Unit type | Net size | Baths assumed |
| --- | --- | --- |
| Studio | 300 sq ft | 1 |
| One-bedroom | 500 sq ft | 1 |
| Two-bedroom | 700 sq ft | 1.5 |
| Three-bedroom | 900 sq ft | 2 |
| Four-bedroom | 1,200 sq ft | 2 |

The studio, one- and two-bedroom sizes are the maximum sizes for an affordable rental project in ROH § 32-2.9. Units in recent Honolulu projects can be smaller, so the model may understate how many units fit. Baths matter only for water charges.

**Ground-floor retail** is off by default (the Use Mix toggle turns it on), except where housing requires some. It is allowed in AMX-1 (up to 30% of the lot), AMX-2 (40%), and AMX-3, B-1, B-2, BMX-3, BMX-4 and the Waikīkī Apartment Mixed Use Subprecinct (60%). Retail built is the smallest of that cap, the Ground-Floor Retail share (default 10%) of the ground floor and the FAR cap. It rents for $5 per sq ft per month.

**Business districts** (Table 21-3.4): FAR is B-1 1.0, B-2 2.5, BMX-3 2.5 and BMX-4 4.0, with no coverage limit. B-1 parcels are 40 ft at most. BMX-4 starts at 350 ft at most on lots under 35,000 sq ft (§ 21-3.120-1(a)(1)). These are starting heights; the Max Height lever can go above them. About 800 B and BMX lots are under the 5,000 sq ft minimum lot area; as existing nonconforming lots they can still be built on, so the model keeps them.

**Open-space bonus** (§ 21-3.110-1(c), § 21-3.120-2(c)). B-2, BMX-3 and BMX-4 lots can raise their FAR by giving up ground as public open space. The bonus fills the gap up to the district's ceiling, 3.5 in B-2 and BMX-3 and 7.5 in BMX-4. Each square foot of plaza earns 5 sq ft of floor area (10 in BMX-4):

```math
\text{bonus} = \max(0,\ \text{ceiling} - \text{FAR}), \quad \text{plaza} = \frac{\text{bonus} \times \text{lot}}{5 \text{ or } 10}
```

The bonus is optional, as it is for a developer: the model runs the project with and without it and keeps the higher residual land value, or the bigger building where neither pencils. On a 20,000 sq ft BMX-4 lot it is 3.5 FAR for 7,000 sq ft of plaza. The `open_space_bonus_mode` lever can force it on or off.

**Nonresidential space in B-1 and B-2** (§ 21-5.50-1(c), Ord. 25-2). Housing there must come with nonresidential use, in one of two ways, and the model runs both and keeps the better, as for the bonus:

| Option | The law | The model |
| --- | --- | --- |
| (A) Housing above | All housing on floors above at least one nonresidential use; a lobby of up to 1,500 sq ft may be on the ground floor | No housing on the ground floor; a shop of 10% of the ground floor (an assumption, since the law sets no size), plus parking, loading and the lobby |
| (B) Minimum floor area | 0.2 FAR on lots of 3 acres or less; the greater of 10,000 sq ft and 0.05 FAR up to 7 acres; the greater of 40,000 sq ft and 0.05 FAR above | That much ground-floor retail; unavailable where it does not fit on the ground floor |

Required retail is built whether or not the Use Mix toggle is on, and earns rent and needs stalls like any retail. On the tool's B-1 and B-2 parcels the rule lowers units by 6.8% in B-1 and 1.1% in B-2. It moves many B-2 lots from strong to marginal, mostly because of the assumed shop size.

**Height step-backs.** Above 40 ft (30 ft in Resort), side and rear yards grow 1 ft for every 10 ft of height in A-2, A-3, AMX-2, AMX-3, B-2, BMX-3 and IMX-1 (ROH §§ 21-3.80-1(c), 21-3.90-1(c); Ord. 17-55). The Waikīkī precincts step back the front yard too (§ 21-9.80-5(c)(2)). A-1, AMX-1 and B-1 have none. BMX-4's rule is a 65° plane from the street centerline (§ 21-3.120-2(c)(5)), which needs street widths the data lacks and which a tower can meet by its placement, so it is not modeled. The model applies the step-back storey by storey:

1. Storey k reaches k × 10 ft. Its extra setback is ⌈(storey top − 40 ft) ÷ 10⌉ ft, or 0 at or below 40 ft.
2. The extra setback is added to the side and rear yards, so the storey's footprint is (lot width − 2 × side yard) × (lot depth − front yard − rear yard), capped at the coverage limit.
3. Ground floor, podium parking and housing floors each use their own storey's footprint, so parking steps back too. Housing floor area is the sum of the housing storeys, still capped by FAR.

On a 10,000 sq ft BMX-3 lot with 10 ft yards and a 150 ft limit:

| Storey (top) | Footprint | Extra side and rear setback |
| --- | --- | --- |
| 1–4 (up to 40 ft) | 6,157 sq ft | 0 |
| 5 (50 ft) | 5,866 sq ft | 1 ft |
| 10 (100 ft) | 4,468 sq ft | 6 ft |
| 15 (150 ft) | 3,170 sq ft | 11 ft |

With no parking and FAR not binding, the step-back cuts the project from 147 to 118 units. The effect is usually small, since on most lots coverage or FAR binds first; it matters most for tall buildings on narrow lots.

**Not modeled in the envelope:** transitional setbacks next to residential lots (they need the neighbors' zoning); arcade bonuses; BMX-4 above 350 ft (a major permit and 35% open space); and each district's own yards. The model uses one Setbacks value everywhere. That matches B-1 and BMX-3, is slightly conservative in B-2 (5 ft front yard by law) and much too strict in BMX-4 (5 ft front, none at the sides), where floor plates come out about a third smaller than the law allows.

### Parking, loading and bicycle parking

The model builds the off-street parking and loading that ROH Chapter 21, Article 6 requires, and places it where a typical developer would. Parking counts toward the height limit but not FAR, so when height binds, podium floors replace homes, and when FAR binds, parking mainly adds cost.

```math
\text{stalls} = \mathrm{round}\left(j_h \times r \times \text{units} + j \times \frac{\text{retail sq ft}}{500}\right)
```

- **r**, stalls per unit, is the Parking lever: 0.95 by default (TOD 0.9, the average for Honolulu rentals approved through discretionary review since 2021, *Stalled*, Table 4). Left unset, the model uses the legal minimum, 1 stall per 1,000 sq ft of private dwelling area (Table 21-6.1): 0.40 per unit for the default mix.
- **j** = 0.9 when housing and retail both need stalls (Table 21-6.2 joint use), else 1. **j<sub>h</sub>** is the same with the lever unset; a ratio the user sets is built as given.
- A fraction of 0.5 or more rounds up (§ 21-6.20(b)(1)).

**Exempt parcels.** § 21-6.20(a) requires no parking in the Primary Urban Center and ʻEwa plan areas or within ½ mile of a rail station; each parcel carries `parking_exempt`. Exempt parcels need no car stalls but still need loading and bicycle parking. 8,044 of 11,340 Standard parcels are exempt. With the lever unset, the exemption raises Honolulu's units from 1.50 to 1.74 million and parcels rated strong from 6 to 4,351 (all one-bedroom units, retail off). At the flat 0.95 default it removes only the stalls for B-1 and B-2's required retail. The statewide runs leave the lever unset in Honolulu's Baseline, so exempt parcels build no stalls there.

**Loading** (§ 21-6.110, Table 21-6.5): on lots over 7,500 sq ft, 1 space for 20–150 units, 2 for 151–300 and 1 more per 200 units, plus 1 to 4 for retail by floor area. **Bicycle parking** (§ 21-6.40): 1 short-term space per 10 units and 1 long-term per 2, plus retail's, in every district but industrial; at 22 sq ft per space and $225 (rack) or $1,250 (locker). Both are sized for the units actually built and take ground in the parking area.

**Placement and cost:**

| Placement | Where | Area per stall | Cost per stall |
| --- | --- | --- | --- |
| Surface lot | Open ground inside the yards and coverage area, when every stall and the loading fit there | 360 sq ft | $10,800 ($30 per sq ft) |
| Ground floor | Inside the building behind any retail | 330 sq ft | $62,700 ($190 per sq ft) |
| Podium | Whole parking floors between the ground floor and the housing | 330 sq ft | $62,700, plus the empty part of the top podium floor |

The model places parking in this order:

1. **Surface lot first.** The building is made as slim as its floor area allows. If every stall and the loading fit on the open part of the ground plate, they become a surface lot and the building keeps all its units. Surface parking stays inside the yards and the coverage area (§ 21-6.80(a)). The model sets no minimum floor size, so a tall limit with a low FAR can report an implausibly thin tower; read Built Height with care on surface-lot projects.
2. **Then inside the building.** Retail (when on) takes its share of the ground floor, then stalls at 330 sq ft each. A leftover ground floor at least one unit's size becomes housing; anything smaller is lobby, charged at the residential hard cost.
3. **Podium floors.** Stalls that don't fit go on whole floors above. For each podium height the model searches for the most units whose stalls still fit, and keeps the arrangement with the most units, so more parking never produces more units.

Ground-floor and podium stalls cost the same per square foot; what separates them is housing, since ground-floor stalls take space that could be a unit and podium floors take whole floors under the height limit. Stalls rent for $100 a month.

**Why the defaults park inside.** On the default lot (A-1, 10,000 sq ft, 30 ft), 60% coverage gives 6,000 sq ft floor plates and three floors hold 18,000 sq ft, under FAR 2's 20,000. A surface lot doesn't fit on the open ground, so the 16 stalls go inside: about $1.0 million, plus about $123,000 for 646 sq ft of loading and bicycle area and $23,400 of racks and lockers. Units fall from 34 with no parking to 17. Surface parking appears where FAR, not height or coverage, limits the building: across the Honolulu parcels at default settings, 1,883 of 48,798 runs use a surface lot and 44,162 park inside, 28,206 of them with podium stalls.

**Levers and warnings.** The Parking lever starts at a flat default and does not follow the unit mix or the exemption. A value below the legal minimum is modeled as if a variance were granted, and the parcel card shows a "Parking below legal minimum" tag. Retail stalls (1 per 500 sq ft) are always required on a non-exempt parcel; the lever sets housing stalls only. Table 21-6.2's 90% joint-use rate applies to required stalls only, so a ratio the user sets is built as given.

**Not modeled:** underground, tandem and mechanical parking, and partial podium floors; mixing surface and structured stalls; small retail at 1 stall per 1,000 sq ft; surface lot landscaping (§ 21-6.80(b)), which slightly overstates how many surface stalls fit; loading maneuvering room; and, by decision, the reliefs for unbundled parking (§ 21-6.30(h)(1)), building additions (§ 21-6.30(k)) and substituting bicycle spaces for car stalls (§ 21-6.30(h)(2)).

### Hard costs

```math
\text{hard cost} = (\text{residential} + \text{lobby}) \times \$450 + \text{retail} \times \$465 + \text{parking}
```

The rate is the Construction Cost lever (default $450 per sq ft in every county). It covers labor, materials, site preparation, design and contractor overhead and profit; there is no separate general-contractor fee. An earlier version priced construction by zone from the RLB Q4 2025 Oʻahu averages; a single lever makes the assumption visible and easy to test.

- **Escalation:** hard costs rise 5.6% a year (RLB's Honolulu construction cost escalation) to the construction midpoint, the permitting months plus half the construction months, since the average dollar is spent then.
- **Contingency:** 10% is added when the loan is sized and in total development cost.
- **Bicycle parking:** racks ($225) and lockers ($1,250) per space, where bicycle parking is required.
- **Construction management** is a 3% soft cost, and the developer's profit is the 15% margin in the residual land value.

### Soft costs and fees

| Line | How it is calculated |
| --- | --- |
| Building permit | Chargeable units × the permit fee for one unit's construction value (ROH fee schedule: $20 up to $500 of value, scaling to $4,300 + $4.50 per $1,000 above $2 million) |
| Plan review | 10% of the permit fee per chargeable unit, $200 to $25,000 |
| Wastewater system facility charge | Chargeable units × 0.7 ESDU (projects of 5+ units) × $7,539 |
| BWS water charges | The water system facilities charge and fire meter (below) |
| Park dedication | Below |
| Environmental, occupancy, erosion control | $600 + $1,200 (EA and EIS), $200, $250 |
| Utilities | $245 per unit (trench permit and service connection, ROH Chapter 14) |
| Grubbing, grading and stockpiling permits | By lot area and excavated volume (lot area × the zone's excavation depth) |
| School impact fee | $0 (a state assessment, HRS Chapter 302A; a team choice; a lever can set it) |
| Construction management | 3% of hard cost |
| TOD only | $15,000 zoning application and the special district permit ($1,200 + $300 per acre, at most $15,400) |

**Fee waivers.** Waivers are modeled by charging fees on fewer units, not by a percentage discount. The Impact Fees toggle sets which units pay the building permit, plan review, wastewater and water charges: market units only (the default; affordable units are waived), all units, or none. In Honolulu's pathways every unit is market-rate, so every unit pays; on Maui the workforce units are waived (see [Maui](#maui)).

**Park dedication** (ROH Chapter 22, Article 7): the lesser of 110 sq ft per unit and 10% of the floor area (§ 22-7.5). The same rule covers apartment, resort and mixed-use districts, planned developments such as PD-T, and special district precincts, so it is the same in every Honolulu pathway. The model applies it to the floor area it builds, bonus area included, since DPP counts a project's granted floor area rather than the base zoning's (Halewaiolu Senior Residences, 2020/GEN-16, Table 5).

It is paid in lieu: a $200 application fee plus "the value of the land that would otherwise have been required" (§ 22-7.3(a)), at the Land Cost lever. DPP values that land at the market value of similar lots with the proposed development, not the assessed value (in the Halewaiolu report, $300 per sq ft against the $53.20 assessed value), so a market land price follows DPP's approach. It may still run low where a TOD bonus adds floor area. The residual land value can't stand in for it, since the residual depends on the fees, park dedication included.

§ 22-7.3(j) exempts four kinds of affordable units (Chapter 29 units, PD-T and IPD-T affordable units, HRS § 201H-36(a)(5) rentals, and Chapter 32 rentals at or below 100% AMI) until it is repealed on June 30, 2027. With no affordable units in Honolulu's pathways, every unit pays. The Park Dedication toggle can exempt it entirely.

**Board of Water Supply charges.** The water system facilities charge (WSFC) is levied per fixture unit (FU): $204.12 per FU for 4 or more residential stories and $271.27 for 3 or fewer, with low-flow fixtures. A studio or one-bedroom with one bath is 7.5 FU, a two-bedroom 9.8 and larger units 11.4. A fire service connection is $5,600, $12,100 or $21,100 for 1–3, 4–6 and 7+ stories. Waived units drop their fixture units from the WSFC, and the meter is charged in proportion to the units not waived (BWS's rate schedule words the two waivers differently). Neither is escalated. A 40-unit, 5-storey one-bedroom building pays $73,336, about $1,833 per unit. The fixture tables and worked examples are in [Appendix B](appendices/reference-tables.md#bws-water-charges).

**Soft cost assumptions:**

- **Building permit valuation:** the "total valuation of work" for the building permit and plan review is the hard cost, taken per unit. The schedule's rate falls as value rises, so charging per unit slightly overstates the fee; every county is charged this way so they compare alike.
- **Zoning permit fees:** none in Standard beyond plan review; TOD pays its own zoning and special district fees.
- **Occupancy:** only the temporary certificate of occupancy ($200) is charged.
- **Environmental review:** every project pays both the EA and EIS application fees.
- **Civil permits:** grubbing is sized on the whole lot; grading and stockpiling on the excavated volume, lot area × the zone's excavation depth. Site preparation itself is in the hard cost.
- **Utilities:** $245 per unit, the $195 trench permit for the first 20 lineal ft plus the $50 service connection; the extra $10 per further 10 ft is not charged.
- **School impact fees** are a state assessment (HRS Chapter 302A), so no county waiver reaches them. They are set to $0 instead of Honolulu's $1,836 per unit, and a lever can set a value.
- **Inclusionary in-lieu fees** are not charged: Chapter 29 is triggered by for-sale units.

On a typical parcel Honolulu's fees come to about $19,000 per unit.

### Land cost

Land is a cost paid at the start, with equity: the Land Cost lever × lot area. Each county's default is a team estimate set after looking at median prices per square foot of land sold without a building in its multi-family, resort and business zones, 2020–2025 (UHERO's housing database; sales under $10,000 or on lots under 1,000 sq ft left out):

| County | Default | Title Guaranty median | QPub median |
| --- | --- | --- | --- |
| Honolulu | $170 | $177.78 (83 sales) | $163.97 (140) |
| Maui | $75 | $72.70 (34) | $81.37 (68) |
| Hawaiʻi | $55 | $48.30 (285) | $44.78 (325) |
| Kauaʻi | $50 | $42.69 (24) | $79.97 (34) |

The samples are small, zoning is today's rather than at the sale, and most sites have a building on them, which this price leaves out. The probability of development uses each lot's own assessed value instead ([section 5](#5-from-profitable-to-built)).

### Financing

```math
\text{total development cost} = 1.1 \times \text{hard} + \text{soft} + \text{financing cost} + \text{land}
```

Financing cost is the real cost of debt: the loan fee, construction interest and lease-up carry. The project runs in three phases, each with its own capital source and cost; the model prices each phase separately rather than using one blended cost of capital.

**Pre-development (equity).** Permits, entitlements and other costs before construction are carried on equity; no debt is drawn until the construction loan closes. The model spends 10% of hard plus soft cost evenly over the permitting months, after the land purchase. There is no separate carry rate: the cash flows are timed month by month, and the levered IRR prices that time. Equity goes first to land, then to pre-development, and the rest is paid in at loan closing.

**Construction loan.** The loan is a share of the cost to finance (loan-to-cost), the rest equity:

```math
	ext{loan} = (1 - 	ext{equity share}) 	imes (1.1 	imes 	ext{hard} + 	ext{soft} + 	ext{land})
```

It draws over the construction months on an S-curve (slow start, fast middle, slow finish). Interest accrues monthly at 8% a year on the drawn balance plus interest already accrued, not on the full loan from closing, and is capitalized, since the project earns nothing before stabilization. The 0.75% fee is paid in equity at closing. The loan is sized twice: the residual land value uses a loan on construction cost only, since land is what it solves for, and the deal returns use one on construction cost plus land.

**Lease-up.** The building is carried to 90% occupancy, absorbing 20 units a month plus 3 months to stabilize, unless the Lease-up lever is set (default 9 months). The construction balance keeps accruing interest until it is refinanced or repaid at sale.

**Permanent loan (hold only).** At stabilization the construction loan is refinanced into a permanent loan, the smaller of the construction balance and the debt-service limit: year-one NOI (after property tax) ÷ annual debt service must be at least the minimum DSCR (1.20), at 6.75% over 30 years. DSCR is a financing gate, not a return. When the permanent loan falls short, the developer funds the gap with equity. The construction loan is sized so its balance does not exceed this take-out, so the equity lever is a floor and the realized share can be higher.

**Entry and exit cap.** The cap rate (5.1%) values the building at stabilization. At sale after a hold, the exit cap is the entry cap plus 7.5 basis points per year held, up to 75 at 10 years: a 1-year hold sells at 5.175%, a 5-year hold at 5.475% and 10 years or more at 5.85%. A flip sells at the entry cap.

- **Why it widens:** the further out the sale, the more risk a buyer prices in. Investors surveyed by CBRE expect exit caps above going-in caps, typically 50 to 60 bps (Q4 2025 Multifamily Underwriting Survey).
- **Why it grows with the hold:** a fixed spread charges a 1-year hold as much as a 10-year one, which wiped out most of a short hold's profit (14% against the flip's 26%). The exit cap should be chosen consistently with the hold's income growth (Wang, Grissom & Chan, 1990).
- **Not aging:** a building's age shows up mostly in its income, not its cap rate (Bokhari & Geltner find only 0.17% a year of cap rate creep), so the model puts aging in income.
- **Market cycles** are not modeled; test one with the Cap Rate lever.

**Cash flow by strategy.** A flip sells right after lease-up: proceeds are GDV less selling costs and the loan balance. A hold collects NOI less debt service each year, then sells at the next year's NOI ÷ exit cap, less selling costs and the remaining loan. Over the hold, affordable rents grow 4% a year; market rents, parking and retail 3.5% (4% less the aging drag); operating expenses 3.5%; and assessed value 2%.

### Revenue and operating costs

**Rent.** Every rent is an AMI rent from HHFDC's 2026 income limits for the county:

```math
\text{monthly rent} = \left\lfloor \frac{0.30 \times \text{household income at the AMI level}}{12} \right\rfloor
```

- **Household size:** a studio houses 1 person, a one-bedroom the average of 1 and 2, a two-bedroom 3. A unit mix takes the weighted average.
- **AMI levels:** unpublished levels scale the 50% row linearly. HHFDC floors its published rents, so the model floors too.
- **Data year:** HHFDC's 2026 schedules (Honolulu median $133,400, effective May 1, 2026; Maui $121,400).
- **Market and affordable:** each unit is one or the other. Market units rent at the Market Unit Rent level, 120% AMI by default, which stands in for market rent; affordable units at 80%. Honolulu's Standard and TOD projects have no affordable units (see [section 2](#2-honolulus-pathways)); Maui's workforce rule sets some.

**Rent growth.** Rents grow 4% a year from today through permitting, construction and lease-up, and over the hold. Honolulu's HUD income limits, which set the affordable caps, grew 4.4% a year from 2015 to 2026 (median family income $86,900 in 2015 to $129,300 in 2025), and market rents grew 3.6% to 4.3%. Since 2020 the limits have averaged 3.4%; HUD caps any year's increase at 10% and the limits used here don't fall. Each neighbor island uses its own AMI growth from HHFDC's 2013 and 2025 tables (Maui 3.9%, Hawaiʻi 4.7%, Kauaʻi 3.6%).

**Aging.** Over a hold, a building's market rents fall behind new buildings'. Market rent, parking and retail income grow 0.5 points a year slower than rent growth (3.5% instead of 4%). Affordable rents keep the full 4%, since HUD's limits bind whatever the building's age.

- **Source:** Bokhari and Geltner (2018) find real depreciation of 1.5% a year across 107,805 US sales, 92% of it from falling income and only 0.17% from cap rate creep. They conclude that pro formas growing cash flow at a standard 3% are biased high, especially for new buildings.
- **Why 0.5% of rent:** depreciation varies by metro, from 2.95% a year in Dallas to 0.42% in Los Angeles, and is lower where land is physically scarce. Honolulu is not in their sample, so the model takes the land-scarce coastal metros at a new building's age (Los Angeles, Boston, San Diego, Seattle, San Francisco, New York), about 0.8% of value a year. 92% of that is about 0.7% of NOI, and since EGI is about 1.45 times NOI, that is about 0.5% of rent. Their national 1.38% would be a 1% drag.
- **Uncertain:** inferred from other metros, not measured on Oʻahu. Their owners also keep spending on capital improvements, which this model does not charge.
- **Effect:** on a 20,000 sq ft BMX-3 lot at 60 ft, levered IRR at a 20-year hold falls from 13.2% to 12.2% (11.1% at a 1% drag).

**Other income:** parking at $100 a month per stall; admin fees (30% of units × $50 applications, 70% × $200 renewals a year); retail at its rent. **Vacancy:** 7.4% on residential income and 12.6% on retail. What remains is effective gross income (EGI).

**Operating expenses** cover management, insurance and maintenance after stabilization: 30% of EGI, excluding property tax. In Honolulu 24–25% is typical of market projects and 19–20% of affordable projects with a general excise tax exemption, so 30% is conservative; the ratio is a lever. Over a hold, expenses grow 3.5% a year on their own series rather than as a share of EGI.

**Property tax:** Honolulu's 0.35% a year of assessed value, land plus improvements (valued at hard cost), split between residential and retail NOI in proportion to their EGI. Over a hold the assessed value grows 2% a year. TOD exempts the improvements for 15 years. The 3.5% and 2% are the escalation rates California's tax credit allocation committee requires in every LIHTC applicant's 15-year cash flow (4 CCR § 10327(g)(1)). Each county's rate is in [section 3](#3-the-other-counties).

**Net operating income (NOI)** is EGI less operating expenses and property tax.

### Value, sale and feasibility

```math
\text{GDV} = \frac{\text{residential NOI}}{\text{cap rate}} + \frac{\text{retail NOI}}{\text{cap rate} + 0.015}
```

Retail is capitalized at a 150 basis point spread over the residential cap rate.

**Selling costs** apply to GDV at a flip and in the residual land value, and to the exit price after a hold. They are 3.5% of the price (brokerage commission and marketing, the general excise tax on the commission, title insurance, the seller's half of escrow) plus Hawaiʻi's conveyance tax:

| Sale price | Disposition (3.5%) | Conveyance tax | Selling costs |
| --- | --- | --- | --- |
| $9 million | $315,000 | $81,000 | $396,000 (4.4%) |
| $30 million | $1,050,000 | $300,000 | $1,350,000 (4.5%) |

Hawaiʻi feasibility studies put selling costs at 5.5% (Strategic Economics for HCDA, 2017) and 4% (Keyser Marston for the County of Hawaiʻi, 2024), both including the conveyance tax, which the model charges separately. The conveyance tax (HRS § 247-2) applies the bracket's rate to the whole price, from 0.10% under $600,000 to 1.00% at $10 million or more. The higher condominium schedule applies only to condos and houses sold to buyers ineligible for a home exemption; a rental building with one owner has no separately owned units, so it is not a condominium (HRS § 514B-3) and always takes the general schedule. The full schedule is in [Appendix B](appendices/reference-tables.md#conveyance-tax).

**Residual land value (RLV)** is the most a developer could pay for the land and still earn its profit, discounted from stabilization to the land purchase at the target return:

```math
\text{RLV} = \frac{\text{GDV} - \text{selling costs} - \text{project cost} - 0.15 \times \text{project cost}}{1.115^{\text{months}/12}}
```

- **Selling costs:** on GDV, as above.
- **Project cost:** 1.1 × hard + soft, plus financing cost with the loan sized on construction cost only.
- **Profit:** 15% of project cost.
- **Target return:** 11.5% a year, the carry on the land from purchase to stabilization.

RLV per sq ft (RLV ÷ lot area) is compared with the land price per sq ft. The flip and hold each give monthly equity cash flows, negative while equity goes in and positive at sale and, for a hold, in each month of operation. The levered IRR solves those cash flows; the equity multiple is cash out ÷ equity in.

| Metric | Poor | Marginal | Strong |
| --- | --- | --- | --- |
| Return on cost (stabilized NOI ÷ total development cost) | More than 100 bps below the target (cap rate + 1.5%, 6.6% by default) | Within 100 bps below | At or above the target |
| RLV per sq ft ÷ land price | Below 90% | 90–110% | 110% and above |
| Equity multiple | Below 2.0× | 2.0–2.5× | 2.5× and above |
| Levered IRR | Below 8% | 8–12% | 12% and above |

Two more figures are reported but not scored: the refinance equity gap, when the permanent loan can't fully retire the construction debt, and the DSCR, a lender's constraint rather than a return. The investment spread (return on cost less the cap rate) was considered and dropped.

**Verdict:** poor if at least half the four metrics are poor; strong if none is poor and at least three quarters are strong; marginal otherwise. It colors the map (red, yellow, green) and the parcel card. Return on cost is a ratio, so anything that shrinks the cost can raise it: shorter buildings often post a higher return on cost simply because they cost less, which does not make them better outcomes. IRR is the better measure where timing matters (permitting delay, construction, lease-up).

## 2. Honolulu's pathways

Honolulu runs two pathways, each a set of rules for the same engine. The code id is historical: `bill6` is current zoning as amended by Ordinance 26-7 (Bill 6, 2026).

### Standard (current zoning, Ord. 26-7)

The Baseline, Parking and Fee scenarios run Standard on every parcel.

- **FAR:** Table 21-3.3 as amended by Ord. 26-7: A-1 and AMX-1 2.0; A-2 and AMX-2 3.0; A-3, AMX-3 and the Waikīkī precincts 4.0. Business districts keep Table 21-3.4, with the open-space bonus.
- **Lot coverage:** 60% in the apartment and AMX districts (Ord. 26-7 replaced the lot-size tiers with a flat 60%); 100% in the business districts.
- **Height:** the parcel's zoned height from the City's height map (30 ft where the record has none).
- **Parking:** the Article 6 minimum and the § 21-6.20(a) exemption, with loading and bicycle parking.
- **Affordability:** none. Honolulu's Chapter 29 requirement (5% for rental outside TOD) is triggered by for-sale development (§ 29-1.3), and the model is rental only.
- **Fees:** every unit pays the building permit, plan review, wastewater, water and park charges; property tax in full from year one.

**Waikīkī precincts.** The Apartment Precinct (90 parcels) and Apartment Mixed Use Subprecinct (29) run under Standard with the special district's standards. FAR is 4.0. 35% of the lot stays open (50% at FAR 1.5 or more), keyed to the FAR actually built. Coverage is 100% less that open space. Retail is allowed in the Mixed Use Subprecinct only, up to 60% of the lot. Front yards step back above 40 ft too. The coastal height setback is not modeled (the data has no shoreline distance), and other special districts (Hawaii Capital, Diamond Head, Chinatown and others) run their underlying zoning.

### TOD (PD-T and IPD-T)

The TOD scenario runs this pathway on Honolulu's parcels in the TOD special districts around Skyline stations (`src/calculations/calc-tod.ts`; the envelope is `todEnvelope` in `src/parcels.ts`). It follows ROH §§ 21-9.100-5 (IPD-T), -8 and -10 (PD-T).

**Regimes.** Each parcel is one or the other, stored as `tod_regime`. **PD-T** applies inside an adopted TOD special district: Waipahu, Aiea-Pearl City and Hālawa, and East Kapolei parcels with a parenthetical height on the proposed TOD zoning map (anticipating its adoption). **IPD-T** applies in station areas without one: Ala Moana, Downtown, Kalihi, Airport and the rest of East Kapolei. A station area loses IPD-T once it joins the special district (§ 21-9.100-5(b)(6)).

**Tiers.** PD-T has four tiers and IPD-T two. The scenario runs both at full approval, since the Base tier is the underlying zoning and changes no policy. Every tier above Base is a ceiling: the model grants the full bonus and does not price the community benefits, fees or longer permitting it takes.

| Regime | Tier | Max FAR | Max height | Requires |
| --- | --- | --- | --- | --- |
| PD-T | Base | Underlying zoning, no open-space bonus (§ 21-9.100-8(a)(1)(B)) | Zoned height | Nothing |
| PD-T | Minor permit | 3.5 in B-2 and BMX-3; 1.2 × base in apartment, AMX, industrial and IMX-1; base in B-1 and BMX-4 | Base + 60 ft or 2 × base, whichever is less, capped at the parenthetical | Minor special district permit |
| PD-T | Major permit | As minor | Base + 120 ft or 3 × base, whichever is less, capped at the parenthetical | Major special district permit |
| PD-T | Approval | 7.0 in B-2 and BMX-3; 2 × base in apartment, AMX, industrial and IMX-1; base in B-1 and BMX-4 | The parenthetical height (§ 21-9.100-10(c)(2)); the zoned height where there is none | Council approval; 20,000 sq ft lot; entirely in the State urban district |
| IPD-T | Base | Underlying zoning plus the open-space bonus | Zoned height | Nothing |
| IPD-T | Approval | 2 × underlying FAR, at most 7.5; in B-2, BMX-3, BMX-4 and IMX-1 doubled after the bonus (§ 21-9.100-5(e)(1)(C)); a station plan's FAR where higher | The station plan's height (or the zoned height if higher); else 2 × zoned, at most 450 ft | Council approval; 20,000 sq ft lot; entirely in the State urban district |

**Station plan ceilings** (§ 21-9.100-5(e)), with the core as the quarter mile around the station and the transit influence zone (TIZ) a quarter to a half mile (a distance proxy for the plans' precinct maps): Ala Moana core FAR 10.0 and 400 ft, TIZ 7.0 and 350 ft (Ala Moana Neighborhood TOD Plan, Figs. 5-3, 5-4); Downtown core 7.5 and 400 ft, TIZ 4.5 and 250 ft (Figs. 2-6, 2-7); Kalihi core 200 ft and TIZ 150 ft, with the formula FAR (Fig. 2-7). Airport and East Kapolei plan figures are only in PDFs, so their doubled heights are upper bounds.

**Eligibility.** Each parcel gets one status at its tier, checked in order: **not modeled** (no height limit in the data; left out); **not applicable** (the zone allows no housing at this tier; 0 units); **ineligible** (outside every TOD boundary, a zone not in § 21-9.100-5(b)(5), under 20,000 sq ft, or not entirely in the State urban district; the last two don't apply to PD-T minor and major permits), which builds the base zoning; and **eligible**, which builds the tier's envelope. The 20,000 sq ft minimum is applied per lot: the model does not combine lots, which the law allows, so small lots are understated.

**Industrial lots.** Table 21-5.1 bars housing in industrial districts. IPD-T Approval lifts that by allowing BMX-3 uses (§ 21-9.100-5(d)(1)); PD-T allows up to 10 units in IMX-1 only, above Base (§ 21-9.100-10(g)(2)). An IPD-T industrial lot that can't be approved has no housing at any tier (626 of 1,054).

**Lot coverage** follows the underlying zone: 60% in A-1, AMX-1 and industrial; 50% in A-2 and AMX-2; 40% in A-3 and AMX-3; 100% in business. The **open-space bonus** never applies under PD-T (§ 21-9.100-8(a)(1)(B)); under IPD-T it applies at Base and at Approval, where the FAR doubles after it.

**Parking** defaults to 0.9 stalls per unit; the legal minimum is 0, since every TOD parcel is exempt under § 21-6.20(a). Loading and bicycle parking are still required. In PD-T districts, parking and loading stay out of the front 40 ft of the lot (§ 21-9.100-8(c)(1), (2), (4)); this costs at most 0.7% of PD-T units. Rules that depend on key streets (active ground floors, § 21-9.100-7) are not modeled, since there is no key-street data.

**Affordability, fees and tax.** Chapter 29 requires 15% of rental units in TOD projects that seek bonuses, but only when for-sale units trigger it, so the model has no affordable units. TOD adds the zoning application and special district permit fees and exempts improvements from property tax for 15 years.

**Where the model differs from the law** (mostly optimistic): community benefits are not priced; East Kapolei is treated as adopted; IPD-T flexibility in yards and open space is not modeled (conservative); B-1 and B-2 lots with IPD-T approval are taken as exempt from § 21-5.50-1(c) because they may have any BMX-3 use (a reading, not confirmed with DPP); BMX-4 at IPD-T Approval is capped at 7.5; and PD-T IMX-1 units are not forced above the ground floor.

**Parcels.** 2,810: 668 PD-T and 2,142 IPD-T; 1,158 industrial; 1,046 of 20,000 sq ft or more. Counts by station area are in [Appendix B](appendices/reference-tables.md#tod-parcels).

## 3. The other counties

Maui, Hawaiʻi and Kauaʻi run current zoning (`current`) from their own codes, through the same engine as Honolulu. Each county's rules, fees and market figures are in its config (`src/localities/hi/<county>/`: `zones.ts`, `rules.ts`, `assumptions.ts`). Where no county source was found, Honolulu's value is carried over so the model runs, and marked "Honolulu's" in the code: the cap rate, vacancy, cost escalation, opex and assessment growth, parking costs, timing, and the $450 hard cost. That is the largest open question for these counties, since those figures drive land value directly. Every rule was taken from the county's own code or schedules and cross-checked against the team's rule sheet for that county; every value and its source is in the county sheets ([Appendix C](#appendices)).

| | Maui | Hawaiʻi County | Kauaʻi |
| --- | --- | --- | --- |
| How density is set | FAR by zone (A-1 0.5, A-2 0.9, B-2 2.0, B-3 4.0) | Land area per unit (RM-2: 2,000 sq ft); no FAR | Units per acre (R-20: 2,178 sq ft per unit); no FAR |
| Lot coverage | A-1 25%, A-2 35%, B-2 and B-3 100% | 80% (20% landscaping); commercial 100% | R-1 to R-6 60%, R-10 and CN 80%, R-20 and CG 90% |
| Parking per unit | By bedrooms: 1 per studio or one-bedroom (Ord. 5983) | 1.25, rounded up (CDH 1) | 2 |
| Affordable units | Workforce housing on site, 25% of market units (MCC 2.96) | None (Chapter 11 applies to rezonings) | None by default |
| Water facilities charge | $5,491 per ESD (studio 0.4 ESD) | $6,095 per unit | $9,880 per unit |
| Wastewater | $4.57 per gallon × 255 gpd | No one-time charge | $2,523 per unit |
| Park dedication | 500 sq ft per unit beyond 3 | 457.8 sq ft per unit | 160.1 sq ft per unit, all but 1 |
| Fees, typical per unit | About $33,000, most of it park dedication | About $28,000 | About $21,000 |
| Property tax | 0.35% (Apartment) | 1.17% (Apartment) | 0.94% (top non-owner-occupied tier) |
| AMI growth | 3.9% | 4.7% | 3.6% |
| Land cost; unit mix | $75; all studios | $55; all studios | $50; half studio, half one-bedroom |
| Lots on the map | 3 or more units | 3 or more units | 2 or more units |

### Maui

The County of Maui is Maui island, Molokaʻi and Lānaʻi, in one config. Rules come from the Maui County Code (Municode, September 2026) and, since the code leaves most amounts to the annual budget, from the FY 2027 budget fee appendices of the County and of the Department of Water Supply.

**Zoning.** Seven districts allow multi-family housing by right, all limited by FAR as in Honolulu: A-1 (0.5; 0.4 on lots of 3 acres or more; 25% coverage), A-2 (0.9; 35%), the hotel districts H-1 (0.5), H-M (1.0) and H-2 (1.5), which allow any apartment use, and B-2 (2.0) and B-3 (4.0), with no coverage limit. Height varies within a district by community plan area (B-2 is 90 ft on Maui island but 45 ft in West Maui, Hāna and Lānaʻi and 35 on Molokaʻi), so it comes from each parcel. B-1 and B-CT are left out: they set no FAR or coverage, so the engine has no envelope for them (B-CT is a known gap). Maui's open-space bonus is not modeled, since the engine's bonus formula is Honolulu's.

**Parking.** Since Ordinance 5983 (April 2026), housing parks by bedrooms: 1 stall for a studio or one-bedroom, 2 for two or three bedrooms, 3 for four. A mix averages them. Retail needs 1 per 500 sq ft; there is no joint-use reduction, no bicycle minimum, and loading only for nonresidential floor area.

**Workforce housing (MCC 2.96).** Every project of 10 or more units must provide workforce housing equal to 25% of its market-rate units, rounded up. Since the share is of market units, the count is ⌈N ÷ 5⌉, about a fifth of all units (28 units: 6 workforce, 22 market). Rentals are split a third each at 80%, 100% and 120% AMI caps, so on a one-bedroom mix they average $2,775 a month; the top third rents at the model's market rent, and only the 80% and 100% thirds cut income. This is the biggest rule difference from Honolulu. The 20% conveyance option, the in-lieu fee and the Wailuku Redevelopment Area exemption are not modeled.

**Fees.** The building permit uses the County's stepped valuation table on each unit's value (a $350,000 unit pays $2,130), with plan review at 35% of it. The EA review is $1,895. The water system development fee is charged per equivalent single dwelling (ESD) since January 2026: $5,491, with a studio at 0.4 ESD and a one-bedroom at 0.5, plus a $1,250 review fee. Wastewater is $4.57 per gallon of daily flow at 255 gallons a unit, the Wailuku-Kahului rate. Park dedication is 500 sq ft of land per unit beyond the third, at the parcel's land cost.

**Market.** The tax class is Apartment, $3.50 per $1,000. Rents use HHFDC's 2026 Maui table. The default mix is all studios: Maui's FAR caps floor area, so smaller units fit more homes on the same lot.

### Hawaiʻi County

Rules come from the County Code (Chapter 25 Zoning, Supp. 20, with the County's August 2026 advance sheet, and the fee chapters 5, 8, 10, 19 and 21) and the Department of Water Supply's rates brochure.

**Zoning.** Density is set by land area per unit, not FAR, so the building fills the height, coverage and yard envelope up to the unit cap and builds only the floor area those units need. Units are the lot area over the land per unit, rounded down. In RM, RCX and V the zone's number is the land per unit in thousands of square feet (RM-2: 2,000 sq ft); CN, CG and CV allow 1,250 and CDH (downtown Hilo) 500. The code sets no coverage limit, but RM, RCX and V must landscape 20% of the site, not counting parking, so 80% is used as the coverage for buildings and parking together; the commercial districts take 100%. Side yards in RM, RCX and V grow 2 ft per story, so the model tries each building height up to the limit, sizes the yard for it, and keeps the one with the most units. Heights are 45 ft in most districts and 120 ft in Hilo. MCX is left out, since multi-family there needs a use permit.

**Parking.** 1.25 stalls per unit whatever the size, any fraction rounded up (CDH 1 per unit). Retail needs 1 per 300 sq ft. No parking is required in downtown Hilo for dwellings at 1,000 sq ft of land per unit or denser, along the Belt Highway in Kainaliu, or in the Downtown Pāhoa Commercial district; the data build marks those parcels exempt. There is no bicycle minimum.

**Fees.** The building permit table is cheaper than Maui's (a $350,000 unit pays $1,255), with plan review at 20%. The water facilities charge is $6,095 per unit at every size (the meter-size charge, larger above 16 units on a 4-inch meter, is not modeled). There is no one-time sewer charge, and much of the island has no County sewer. Park dedication is 457.8 sq ft per unit (2.1 people per unit × 218 sq ft each), paid at the land's fair market value, taken as the parcel's land cost.

**Market and affordability.** The Apartment tax class is $11.70 per $1,000, more than three times Honolulu's; whether a rental building could instead qualify as Long-Term Rental ($7.75) is unclear. The affordable housing chapter (Chapter 11) applies to rezonings only, so no affordable units are required. The default mix is all studios, since the unit cap sets the count and smaller units cost less each.

### Kauaʻi

Rules come from the Kauaʻi County Code (eCode360, October 2026: the Comprehensive Zoning Ordinance, building, grading, sewer and tax chapters), the Department of Water's Rules Part 5, and the County's FY 2026–27 tax rates.

**Zoning.** Kauaʻi has no separate multi-family districts: multiple-family dwellings are permitted by right in every residential district R-1 to R-20, CN and CG, and the districts differ only in density, in units per acre (R-20: 20 per acre, 2,178 sq ft each). A fraction of 65% or more counts as a whole unit. Coverage counts buildings and pavement: 60% in R-1 to R-6, 80% in R-10 and CN, 90% in R-20 and CG. Side and rear yards are 5 ft or half the wall's height, whichever is greater, so the model tries each height and keeps the best, as in Hawaiʻi County. Most lots in these zones hold only a single home, so the map keeps lots that can hold 2 or more units.

**Parking.** 2 stalls per unit, the highest of the four counties, in commercial districts too. It drives parking cost and often the unit count. Retail needs 1 per 300 sq ft; there is no loading or bicycle requirement.

**Fees.** The building permit (Table 1-A) on a $350,000 unit is $1,954, with plan review at 15%. Wastewater is $2,523 per unit (connection charge plus treatment capacity assessment). The water facilities reserve charge is $9,880 per unit, the highest of the counties. Park dedication is 160.1 sq ft per unit for all but one unit on a lot. Grading is 0.5% of the work's cost, at an assumed $30 per cubic yard.

**Market and affordability.** Kauaʻi taxes by actual use, so a rental building is Non-Owner-Occupied Residential, at its top tier of $9.40 per $1,000 (the engine takes one rate). The 20% workforce requirement for some R-1 to R-6, CN and CG projects is not applied, since the engine's rule is county-wide. Kauaʻi publishes no assessed values, so the probability of development uses its land cost.

### County choices to revisit

Judgment calls with a realistic alternative, the ones most likely to move results first:

| Choice | Counties | In the model | Alternative |
| --- | --- | --- | --- |
| Market estimates (cap rate, vacancy, escalation, timing, parking costs) | All three | Honolulu's | County sources; Hilo, Kona and Līhuʻe may differ |
| Hard cost | All three | $450 per sq ft | County figures; shipping and labor likely raise it |
| Workforce units' fees and park land | Maui | Waived like Honolulu's affordable units | Maui's actual treatment: 50% building permit fee, 250 sq ft of park land per unit |
| Wastewater | Maui | Wailuku-Kahului's rate everywhere | Kīhei's $4.65; none elsewhere, where a septic cost applies instead |
| Tax class | Hawaiʻi County | Apartment, $11.70 per $1,000 | Long-Term Rental, $7.75, a third less, if a rental building qualifies |
| Sewer | Hawaiʻi County | No one-time charge | A septic cost where there is no County sewer |
| Water charge | Hawaiʻi County, Kauaʻi | Per unit at every size | The larger of that and the meter-size charge; small projects on large meters are undercharged |
| Tax rate | Kauaʻi | Top non-owner-occupied tier, $9.40 | The blended rate for the building's value ($8.47 at $8 million) |
| Workforce housing | Kauaʻi | None | 20% for R-1 to R-6 projects over 10 units, CN and CG |
| State parking cap (HB 1919, 2026) | All | Not modeled | 0.5 stalls per unit from July 2027; it passed the House, with no sign it became law |

## 4. Scenarios

A scenario changes only the inputs it is about and leaves everything else at the Baseline (`scenarioSetup` in `src/scenarios/scenarios.ts`). A lever the user sets still wins.

| Scenario | What changes | Model inputs |
| --- | --- | --- |
| **Baseline** | Nothing: today's zoning, parking and fees | Honolulu `bill6`; other counties `current` |
| **Transit-Oriented Density** | Honolulu: its own TOD rules at full approval in the TOD districts. Elsewhere: a benchmark rule near transit hubs, frequent bus stops and the State's TOD Pilot Areas | Honolulu `tod`; elsewhere `todBenchmarkLevers` (`src/scenarios/tod.ts`) |
| **Parking Requirement Reduction** | 0.9 stalls per home in every county | `parking_ratio` = 0.9 |
| **Development Fee Reduction** | Every fee cut by half, on each county's own fees or on the challenge's $50,000 per home | `fee_scale` = 0.5; `fee_per_unit` for the $50,000 basis |

**Fees.** `fee_scale` multiplies every soft cost line except construction management, the one soft cost that is not a fee. `fee_per_unit` makes those lines total a set amount per unit, each keeping its share. The Fee Basis lever applies to the Baseline and the scenario alike, so the comparison is consistent. The counties' own fees (about $19,000 to $33,000 per unit) are all under the challenge's $50,000.

**Parking.** 0.9 stalls per unit is what Honolulu developers have built when the City let them choose, so the scenario models a likely outcome rather than no parking, at one ratio so counties compare on one footing. It replaces Honolulu's 0.95, Maui's 1 per studio or one-bedroom, Hawaiʻi County's 1.25 and Kauaʻi's 2. Earlier versions halved each county's minimum, and before that used a flat 0.5.

### Transit-oriented density

**Honolulu** runs only the city's own TOD rules: a parcel in a TOD special district runs the TOD pathway at full approval, including industrial district parcels that IPD-T opens to housing. Every other Honolulu parcel keeps its Baseline result.

**Maui, Hawaiʻi and Kauaʻi** have no TOD code, so a benchmark rule applies to parcels in zones that allow multi-family housing, within ½ mile of a transit hub or a frequent bus stop, or inside a State TOD Pilot Area:

| Change | Rule | Why |
| --- | --- | --- |
| Height | × 1.5, at least 65 ft | One rule that works everywhere in Hawaiʻi; Honolulu's own districts allow 2–3 × zoned height. 65 ft is the middle height in California SB 79 (2025) |
| FAR | × 2 (no change where the code sets none) | Washington's 3SHB 1491 (2025) requires an average FAR of at least 3.5 within ½ mile of rail; Hawaiʻi's apartment zones are around 1–2 |
| Density cap (land per unit) | × 2 | So the extra height and FAR become homes where the code caps units |
| Parking | 0.5 stalls per unit | What developers build near transit with no minimum |

The multipliers are the team's assumption, chosen to fall within other states' TOD laws (Phillip Lee, 2026-11-30). They were checked against ABAG's SB 79 summary (April 2026) and the Washington House's final bill report on 3SHB 1491. **Act 159 option:** Hawaiʻi's Act 159 (SLH 2025, HRS § 226-63(d)) calls an FAR of at least 4.0 in a county-designated TOD area "transit-supportive density". With the TOD Density control set to it, the FAR becomes 4.0 (or today's, if higher) and the unit cap gives way, while height and parking follow the benchmark.

**Where it applies.** Act 159 defines a TOD area as one designated by a county that generally lies within ½ mile of a transit hub, with no bus-frequency test. No county has designated one yet, so the scenario uses three kinds of places:

- **Transit hubs** that the State TOD Strategic Plan's project list names as TOD areas (TOD Council materials, July 17, 2026, Appendix A): the Central Maui Transit Hub in Kahului, the Eiwa Street Transit Center in Līhuʻe and the Moʻoheau Bus Terminal in Hilo. Planned hubs with no site (Kona, Keaʻau, Pāhoa) are left out.
- **The State's TOD Pilot Areas** (OPSD, HR&A Advisors, Deliverable 1, November 2022): ½ mile from Maui's Kaʻahumanu Avenue corridor (traced along Maui Bus's route shapes), Līhuʻe Town Core (traced from the study's Figure 5) and ½ mile from Kona's Ane Keohokalole Highway (TIGER/Line roads). The traced shapes come within 10% of the study's acreage.
- **Frequent bus stops,** below.

**Frequent bus stops** (`src/scenarios/gtfs.ts`, `scripts/bus-stops.mjs`). Each GTFS feed is read for one weekday (2026-12-16 for the neighbor islands' reported runs, 2026-11-18 for Oʻahu's counts), using the services that run that day. Only bus routes count; Skyline is taken from HART's station list. Departures are counted per stop and route in the morning peak (7:00 to 8:59 AM) and, on the neighbor islands, the afternoon peak (3:00 to 5:59 PM), leaving out stops where boarding is not allowed (a terminal's arrivals). A stop is **frequent** when one route runs 4 or more buses in every hour of a peak (every 15 minutes or better). On the neighbor islands **either peak** is enough: the morning or the afternoon. That matches California's "high-quality transit corridor" (Pub. Res. Code § 21155(b)). The **all-routes** rule counts every route at the stop together. Hele-On publishes no current GTFS feed, so its departures are counted from its 2026 PDF timetables (`scripts/heleon-timetables.py`), with the intercity routes added by hand at the hubs; only its morning peak is counted. On the reported weekdays, 372 Oʻahu stops are frequent by one route and none on the other islands. By all routes together, 826 Oʻahu stops qualify, plus 7 on Maui, 3 on Kauaʻi and 1 in Hilo, all places where hourly routes meet. Two of Maui's, Lahaina Cannery Mall and Whalers Village, pass only in the afternoon. The neighbor-island scenario uses the hubs and the all-routes stops.

**Distance** (`scripts/transit-distances.mjs`). Major stops are the frequent bus stops and the Skyline stations open by the horizon (2031-12-31: segments 1–3, 19 stations; segment 3 counted from its 2031 target). Each parcel's point is its outer ring's area centroid (from the downloaded parcel layer), and its distance is the great-circle distance to the nearest major stop in its county. Parcels beyond ½ mile are dropped. ½ mile is the Federal Transit Administration's walking catchment for a stop (76 FR 52046, 2011), and California uses it for parking near transit (AB 2097); ¼ mile is a sensitivity case.

**What it reaches** (statewide; Maui, Hawaiʻi County and Kauaʻi 2026-12-16, Honolulu 2026-12-01): Honolulu 2,801 district parcels (+682,953 units of capacity); Hawaiʻi County 557 parcels (+23,333); Maui 204 (+94,599); Kauaʻi 1,614 (+7,434). Counting the afternoon adds 39 Maui parcels and +30,187 units, 26,133 of them on 14 resort and apartment lots near Whalers Village, and changes nothing on Kauaʻi or Hawaiʻi Island. No neighbor-island parcel gets fewer units. On Oʻahu, 661 district parcels do, mostly IPD-T lots that can't be approved and lose the Baseline's open-space bonus.

### Stacking

TOD, Parking and Fees change different inputs, so any of them can run at once; the official outputs are one at a time. A stack merges the setups: TOD's pathway and envelope, every scenario's levers, and the lowest parking ratio where two set one. With two or more scenarios checked, the tool splits the change from Baseline into the user's own lever changes, each scenario alone, and what they add together beyond the sum (which can be negative: a lot that pencils under either alone counts once).

## 5. From profitable to built

The pro forma says whether a project pencils, not whether it gets built. For each parcel and scenario (`src/production/pdev.ts`):

```
profit ratio  R  = building's value ÷ (cost without land + assessed land and building)
annual chance p  = 1 / (1 + e^−(a + county offset + urban Honolulu + b · ln R))
five-year chance = 1 − (1 − p)^5
permitted homes  = Σ five-year chance × (units − homes there now) × 0.812
finished homes   = permitted homes × 0.728       (what the card shows)
```

- **R** uses the lot's 2026 assessed land and building value, since an existing building is a cost of redevelopment. Where there is none (Kauaʻi, or land assessed under $20,000), the county's land cost stands in. R is held to 0.47–1.43, the 1st to 99th percentile it was fitted on. Urban Honolulu is TMK zone 2 (Kalihi to Kāhala).
- **The curve** is Patrick Spence's apartment curve ([pdev/](../pdev/README.md)), refit on the tool's own Baseline parcels with the same specification. The data is each lot in each tax year 2017 to mid-2025, with that year's assessed values from UHERO's housing database (only the coefficients ship), and a permit for a new 5+ unit building as the outcome (Honolulu Open Data, 4vab-c87q). Value and cost are scaled by the Honolulu house price and construction materials indexes (FRED). Lots with such a permit in the prior five years are left out, as are lot-years with land assessed under $20,000. A permit naming several lots splits its homes among them. That gives 79,286 lot-years on 8,995 parcels and 37 projects.

| Term | Refit | 90% bootstrap | Patrick's |
| --- | --- | --- | --- |
| Intercept a | −8.540 | −9.59 to −8.06 | −8.683 |
| Profit slope b on ln R | 3.645 | 1.83 to 6.52 | 3.317 |
| Urban Honolulu | 0.938 | 0.23 to 1.98 | 1.136 |

- **Share of capacity built, 0.812.** On today's profit ratios the curve expects 3,456 homes permitted on these parcels in five years; 2017–2025 permits added 2,806 per five years. The curve gets the number of projects right; the projects built were smaller than their lots allowed. So homes are scaled by 2,806 / 3,456, a calibration on top of Patrick's curve. It changes the level only, not any comparison between scenarios.
- **Neighbor islands.** Each county's offset is set so its Baseline permits as many homes in 5+ unit buildings in five years as it did in 2020–2024 (Census): Maui 1,555 (offset +0.841) and Hawaiʻi County 54 (−1.562). Kauaʻi permitted none; an offset matching zero would fix every Kauaʻi scenario at zero, so it keeps Patrick's vacant-lot difference from Oʻahu (+0.057).
- **Permitted to finished, 0.728,** and the **market range, 0.88–1.25,** are Patrick's ([pdev/README.md](../pdev/README.md)).

## 6. Results

Statewide parcel table, December 2, 2026 (Maui's TOD, December 16, 2026, counting bus stops frequent in either peak). Expected homes finished in five years:

| County | Baseline (range) | TOD | TOD (Act 159 FAR 4.0) | Parking | Fees |
| --- | --- | --- | --- | --- | --- |
| Honolulu | 2,274 (2,001–2,843) | 4,131 | 4,131 | 2,364 | 2,457 |
| Maui | 1,133 (997–1,416) | 1,670 | 1,656 | 1,159 | 1,247 |
| Hawaiʻi | 39 (35–49) | 50 | 110 | 41 | 43 |
| Kauaʻi | 10 (9–13) | 20 | 156 | 11 | 11 |
| **Statewide** | **3,456** | **5,871 (+70%)** | **6,053 (+75%)** | **3,575 (+3%)** | **3,758 (+9%)** |

Permitted homes are these divided by 0.728 (statewide Baseline about 4,750). The tool shows Honolulu at 2,044 (Baseline), 4,133 (TOD), 2,125 (Parking) and 2,209 (Fees). It runs the cleaned Oʻahu files, whose lots and lot sizes differ somewhat from the statewide table's.

# Limitations and Known Edge Cases

- **Timing is not predictable.** The curve gets the number of Honolulu projects about right but not when they come: fitted on 2017–2021, it expected 8 projects in 2022–2025, and there were 23. Five-year totals on these parcels have ranged from about 600 to 3,700 homes since 2005. Read the Baseline as a wide range and rely on the change from Baseline, which depends on the profit slope rather than the timing of the cycle.
- **Few projects to learn from.** The curve is fitted on 37 Honolulu projects, clustered by neighborhood, so how strongly profit drives building is uncertain. Every scenario's effect scales with it.
- **Permitted versus finished.** The 0.728 finished share comes from small homes; large apartment buildings take longer (a median of 30 months from permit to completion at 100+ units), so the finished figures may be high. The permitted figures don't depend on it.
- **Neighbor islands borrow Oʻahu's slope and market figures.** Their levels match their Census permits, but how they respond to a reform is Oʻahu's, and their cap rate, costs and timing are Honolulu's. Hawaiʻi County's 54 homes is a small total that moves a lot between five-year windows. Kauaʻi permitted no apartment buildings and has no assessed values, so its results are the least certain.
- **Apartments only.** Single-family homes, most of the new housing outside Honolulu, are not counted.
- **A first-pass screen.** The pro forma estimates whether a typical project could pencil on a lot. It is not an appraisal, does not design a building, and does not see site conditions, title, infrastructure capacity (sewer and water bind on the neighbor islands), demand limits or community opposition.
- **TOD's community benefits are not priced,** so the TOD results are an upper bound for full approval.
- **Transit distances are straight lines** from a parcel's centroid, not walking routes; they understate the walk where a highway or large block is in the way. A large parcel partly within ½ mile is left out if its centroid is not. Condominium units share their lot's TMK, so they count as one parcel.
- **Bus frequency is from one weekday's published schedule,** not observed service. Hele-On's is counted from PDF timetables with no stop coordinates, so only the stop that qualifies is placed, at its street address, and its afternoon peak is not counted. Segment 3's 2031 opening is a target.
- **Each lot alone.** The model does not combine adjacent lots, which is how many large projects are assembled.
- **Simplified rules.** One yard setback for every district; no transitional setbacks; units placed to the 2:1 lot shape; the BWS waiver's islandwide 500-unit annual pool applied per project; common-area water fixtures set to zero.
- **Today's market.** Rents, costs and interest rates are held at today's levels for five years.

# Sensitivity Notes

- **Market conditions:** every total ranges from 0.88 to 1.25 times the estimate; statewide Baseline about 3,040 to 4,320 finished homes.
- **Profit slope:** the 90% range of the slope (1.8 to 6.5) is the largest uncertainty in how much each reform adds; a steeper slope makes every reform matter more.
- **Share of capacity built:** without the 0.812 calibration, Honolulu's Baseline on the tool would be 2,517 finished homes instead of 2,044. It changes the level only.
- **TOD density rule (neighbor islands):** Act 159's FAR 4.0 in place of the benchmark's FAR and density × 2 lifts Hawaiʻi County from 50 to 110 and Kauaʻi from 20 to 156, and lowers Maui from 1,670 to 1,656, because Hawaiʻi County and Kauaʻi cap units by lot area while Maui's zones set an FAR. Honolulu uses its own TOD rules either way.
- **TOD reach:** without the Pilot Areas, Maui reaches 97 parcels and Hawaiʻi County 524; with the hubs alone, Maui 53 and Kauaʻi 878.
- **Fee basis:** at the challenge's $50,000 per home, fees weigh far more than the counties' own, so halving them matters more. In Honolulu, units on lots rated strong rise from about 53,000 to 565,000 at $25,000 per home, against 614,000 to 1,177,000 when the counties' own fees are halved.
- **Parking:** in Honolulu, 0.9 stalls adds about 4% to the Baseline and halving fees about 8%. Patrick's results at a flat 0.5 stalls per home gave about 51% more on the same parcels, so how far parking falls matters a great deal.
- **Building age:** without the 0.5-point aging drag, Honolulu's units on lots rated strong would be about 995,000 instead of 614,000; at a 1-point drag, 366,000.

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

## Future work

Single-family homes, ADUs and missing middle need a for-sale pro forma: in Hawaiʻi new houses are built to sell or to live in, rarely to rent. Patrick's single-family curves are ready in [pdev/](../pdev/README.md). The other pieces are each county's single-family zoning rules, a public source of sale prices, and a map that can hold several hundred thousand lots.

# Appendices

Reference material and additional reading. None of it is needed to follow the method above; each appendix holds only what this document doesn't already explain.

- **Appendix A, [Variables](appendices/variables.md):** every lever, constant and function in the code, with its value, source and review cycle, and the record of retired assumptions.
- **Appendix B, [Reference tables](appendices/reference-tables.md):** the BWS fixture-unit tables and worked examples, the conveyance tax schedule, Chapter 29's requirement table, the loading table, and the TOD parcel counts and hand edits.
- **Appendix C, county rule sheets:** [Maui](appendices/county-maui.md), [Hawaiʻi County](appendices/county-hawaii.md) and [Kauaʻi](appendices/county-kauai.md): every rule and fee, its source, and the choices still to revisit.
- **Appendix D, [Pro forma details](appendices/pro-forma-details.md):** what FAR counts, the business district and open-space bonus rules in full, how stalls are counted, the aging derivation, and how the land cost defaults were set, behind section 1.
- **Appendix E, [Honolulu pathway details](appendices/honolulu-pathway-details.md):** step-backs by zone, TOD eligibility statuses, industrial lots, PD-T ground-floor rules and where the model differs from the law, behind section 2.
- **Appendix F, [Scenario details](appendices/scenario-details.md):** the TOD rule's sources, the neighbor islands' TOD areas and runs, the fee scenario's runs, the scenarios set aside and the decisions made, behind section 4.
- **Appendix G, [Homes in five years](appendices/homes-in-five-years.md):** the probability-of-development curve, its refit and validation, behind section 5.
- **Additional reading:** Patrick Spence's probability-of-development research and data, in [pdev/](../pdev/README.md).
