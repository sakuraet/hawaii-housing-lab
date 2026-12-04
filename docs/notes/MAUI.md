# County of Maui config: notes, reasoning and sources

Maui is a registered county in the model: parcels with `locality: "hi-maui"` run the current-zoning pathway (`current`) end to end. This note explains every value in Maui's config: what it is, where it came from, why it was fitted to the model the way it was, and what is left to decide. Read it alongside the code; each choice below is also noted in a comment where it is made.

- **Where it lives:** `src/localities/hi/maui/` (`zones.ts` zoning, `rules.ts` law and fee schedules, `assumptions.ts` estimates, `index.ts` the `Locality`), tested in `test/maui-config.test.ts`.
- **Coverage:** the County of Maui is Maui island, Molokaʻi and Lānaʻi. One config covers all three; where rules differ by island or community plan area, the note says how that's handled.
- **Pathways:** current zoning only (`pathways: ["current"]`). `bill6` is Honolulu's name for its current zoning (Ord. 26-7), and Standard (pre-Bill 6), Bill 7, TOD and Waikīkī are Honolulu ordinances too, so they don't apply. Asking for another pathway throws.
- **Check:** a made-up A-2 lot of 20,000 sqft at 60 ft gives 18,000 sqft of floor area (FAR 0.9), 28 units and 28 stalls (1 per one-bedroom, Ord. 5983), 6 of them workforce housing (MCC 2.96).

## Contents

1. [How the data was gathered](#how-the-data-was-gathered)
2. [Choices to revisit](#choices-to-revisit)
3. [Known limitations](#known-limitations)
4. [Zoning](#zoning)
5. [Parking, loading and bicycle parking](#parking-loading-and-bicycle-parking)
6. [Workforce housing (MCC 2.96)](#workforce-housing-mcc-296)
7. [Fees](#fees)
8. [Water](#water)
9. [Wastewater](#wastewater)
10. [Property tax](#property-tax)
11. [Income limits and affordable rents](#income-limits-and-affordable-rents)
12. [Estimates](#estimates)
13. [Engine changes](#engine-changes)
14. [The team's rule sheet, row by row](#the-teams-rule-sheet-row-by-row)
15. [Tests](#tests)
16. [Sources](#sources)

## How the data was gathered

Every rule was taken from a primary document wherever one could be read. Values are trusted in this order, and each value below says which kind it is:

1. **Code text:** Maui County Code on Municode, version of Sep 14, 2026, read section by section. Zoning, parking, loading, park dedication, workforce housing, the water and wastewater fee chapters and the tax classes come from here.
2. **The FY 2027 budget appendices:** the code leaves most fee amounts to the annual budget, so amounts come from the County of Maui FY 2027 Appendix B ("Revenues - Fees, Rates, Assessments and Taxes") and the Department of Water Supply's own FY 2027 Appendix B ("Water Fund - Water Rates and Fees"). Both cover July 1, 2026 to June 30, 2027. The County's website blocks automated downloads, so the team downloaded both PDFs and they were read in full. Page numbers in this note and the code are the appendix's own page numbers (its footers), not PDF page numbers.
3. **Official tables:** HHFDC's 2013, 2025 and 2026 Maui County income schedules, and DWS's Water Use Calculation Method page.
4. **Search summaries:** used only where the primary document couldn't be opened. Two values rest on one: the 255 gallons a day of wastewater flow per unit, and the school impact fee range. Both are flagged below.
5. **Honolulu's figures:** where no Maui source has been found (market estimates, timing, parking costs), Honolulu's value is carried over so the model runs, and marked "Honolulu's" in the code.

**The team's rule sheet.** The team's Maui County Rule Sheet (researched October 2026) listed every rule Honolulu's model uses with its Maui counterpart. It was used as the checklist for this config and cross-checked line by line. Where the sheet relied on search summaries (fees, water, tax), this config uses the primary appendices instead, and the differences are listed in [the team's rule sheet, row by row](#the-teams-rule-sheet-row-by-row). The sheet's zoning table, income limits and affordable rents are reproduced in this note.

## Choices to revisit

These are judgment calls made to fit Maui's rules into the model. The ones most likely to move results come first.

| Choice | Current value | Alternative | Why it matters |
| --- | --- | --- | --- |
| Market estimates (cap rate, vacancy, cost escalation, opex and assessment growth, parking costs, timing) | Honolulu's figures | Maui-specific sources | These drive land value directly; none have a Maui source yet |
| Map lots | Lots that hold 3 or more units at baseline or under TOD ([Three-unit filter](#three-unit-filter)) | 2 or more units, as for Kauaʻi | 38 of the 1,133 lots the engine runs hold fewer than 3 units; 11 of them hold 2, a duplex under the code |
| Land cost and unit mix | $75/sqft land, all studios (`assumptions.lever_defaults`) | The original model's $130 and half studios, half one-bedrooms; each parcel's assessed value | Team estimates. The land cost is in line with Title Guaranty ($72.70) and QPub ($81.37) land sales in these zones, 2020–2025 (see the [land cost note](LAND_COST.md)). Together they move a 20,000 sqft A-2 lot from 5.06% to 6.39% return on cost (2026 income limits); see [Estimates](#estimates) |
| Engine defaults: hard cost, sale prices | $450/sqft hard cost, Honolulu HHFDC sale tables | Maui figures (post-fire rebuilding may push costs up) | They live in the engine, not the county config, so Maui inherits Honolulu's. See the [cost cross-check](#cost-cross-check-november-2026) |
| Workforce housing: how it's met | On-site rentals, 25% of market units, rents at the 80/100/120% AMI caps | 20% if conveyed to a qualified provider in perpetuity; or the in-lieu fee | The in-lieu fee may be cheaper than building the units; the model doesn't compare them |
| Workforce units' fees and park land | Charged like Honolulu's affordable units under the fee toggle (waived fees, no park land) | Maui's actual treatment: 50% building permit fee, 250 sqft park land per unit | The toggle waives these units' fees in full; Maui gives only partial relief |
| Parking for 4+ bedroom units | 3 stalls, plus 1 per bedroom over four | 2 plus 1 per bedroom over four where the street allows parking on both sides (Ord. 5983) | The model's largest type has four bedrooms; street width isn't in the parcel data |
| School impact fee | $0, as for Honolulu | Maui DOE school impact districts (Central, South, West Maui): about $3,300–5,300 per multifamily unit in 2019 (from the rule sheet, via a 2019 DOE report; current rates not checked) | The team set Honolulu's to $0; worth deciding the same way for both |
| Setbacks | The model's default 10 ft setback | A-1/A-2: 15 ft front and rear (20 above 35 ft), 10 ft side (15 above 35 ft); H zones: front and rear ½ the building height (at least 15 ft), side 10–30 ft by height; B-2/B-3: 0 ft front | Deeper setbacks shrink A- and H-zone floor plates; needs the setback rule kind in the generic refactor |
| Minimum lot size | Not checked | A zones 10,000 sqft and 70 ft wide; H-1 10,000 sqft and 75 ft, H-M 15,000 and 85 ft, H-2 and Hotel 20,000 and 100 ft; B zones 6,000 sqft and 60 ft wide | Smaller lots can't use the zone at all |
| Wastewater service area | Wailuku-Kahului, $4.57/gal | Kīhei $4.65/gal; $0 (and a septic cost) outside both systems | The model has one rate per county; parcels outside these systems are overcharged |
| Wastewater flow per unit | 255 gpd | Confirm with WWRD | Taken from a search summary of a 2006 table; not confirmed current |
| Studio bedrooms for water ESDs | 0 bedrooms (0.4 ESD) | 1 bedroom (0.5 ESD) | DWS counts any room that could be slept in as a bedroom |
| Water connection charge | $1,250 DWS review fee in the meter slot | Add an actual-cost meter installation estimate | DWS bills meter installs at cost (with a $1,000 deposit for meters over 1 inch) |
| Fire plan review | Left out | Add 17.5% of the building permit fee | Honolulu's config has no fire review fee, so it was left out to match |
| Property tax class | Apartment, $3.50/$1,000 | Long-Term Rental tiers ($2.90 / $5.00 / $8.50) | Units with a long-term rental exemption are taxed in that class instead |
| Ground-floor retail in B-2 and B-3 | None assumed | A share like Honolulu's BMX (60%) | Retail is allowed but not required; matches Honolulu's B-2 |
| B-1 and B-CT districts | Left out (parcels there stop with an error) | Model them by height and setbacks | Neither district has an FAR or a lot coverage limit, and the engine needs an FAR |
| Height by community plan area | From each parcel's `height` | A community plan area field on the parcel and a height table | The parcel data must carry the right height for West Maui, Hāna, Lānaʻi and Molokaʻi |
| Road trenching permit | $0 | $250 + $200 per project | Charged per project, but the model's field is per unit |
| Parking reductions | Not modeled | Up to 50% at the director's discretion | Case by case (MCC 19.36B.110(A)); could be an optional slider |
| Retail parking minimum of 3 stalls | Not modeled | Add a floor of 3 | Only matters for very small retail areas |
| State parking cap (HB 1919, 2026) | Not modeled | 0.5 stalls per unit from 7/1/2027 | Passed the House; no sign it became law |
| Hāna, Lānaʻi and Molokaʻi AMI | County-wide HHFDC table | Adjusted medians allowed under 2.96 | Workforce rents there may be set on a different median |

## Known limitations

- Wastewater uses Wailuku-Kahului's rate for the whole county; Kīhei's is $4.65, and areas outside both systems pay none. The 255 gpd figure should be confirmed with the Wastewater Reclamation Division.
- Hard cost ($450/sqft) and HHFDC sale prices are still Honolulu engine defaults. Land cost ($75/sqft) and the unit mix (all studios) are Maui's own, but team estimates.
- Market estimates (cap rate, vacancy, cost escalation, opex and assessment growth, parking costs, timing) are Honolulu's; only AMI and rent growth are Maui's own.
- Not modeled: the open-space bonus (MCC 19.56), discretionary parking reductions (MCC 19.36B.110), per-project road trenching permits, fire plan review (17.5%) and meter installation billed at actual cost.
- Parking follows each unit type's bedroom count (Ord. 5983); a den or office large enough to count as a bedroom isn't modeled, and neither is the street-width exception for 4+ bedroom units.
- Workforce housing (MCC 2.96) is always built on site at 25% of market units. The 20% conveyance option, the in-lieu fee, the Wailuku Redevelopment Area exemption and adjusted AMI for Hāna, Lānaʻi and Molokaʻi aren't modeled, and workforce units get full fee and park relief under the fee toggle where Maui gives only partial relief.
- Setbacks and minimum lot sizes aren't checked; every zone uses the model's default 10 ft setback.
- B-1, B-CT, SBR and the Wailuku Redevelopment Area districts aren't configured, so parcels there stop with an error.
- **B-CT is a gap.** It allows multifamily housing by right, except on Lānaʻi and Molokaʻi (MCC 19.15.020), but it isn't modeled.
    - **How many lots:** 243 zoned lots; 121 on Maui island could hold multifamily, while the 94 on Molokaʻi and 28 on Lānaʻi can't.
    - **Why it's left out:** B-CT sets no FAR or lot coverage limit. Its envelope comes from height, setbacks and the community design guidelines (MCC 19.15.040). The engine doesn't apply Maui's setbacks yet, so without an FAR it would fill the lot to the height limit and overstate housing.
    - **What modeling it needs:** Maui's B-CT setbacks in the engine, or an FAR the team chooses as an assumption, with the Lānaʻi and Molokaʻi exclusion by island.
- **Molokaʻi and Lānaʻi are modeled on zoning alone.** The 47 Molokaʻi lots and 9 Lānaʻi lots on the map are in A, H and B-2 districts, which allow multifamily housing by right on every island. They take the county's rules and Honolulu's market estimates. What the model leaves out there:
    - land ownership: most of Lānaʻi is owned by one company;
    - water and sewer service from small or private systems;
    - island costs, since hard cost and shipping are county-wide;
    - the adjusted AMI 2.96 allows there.
- Height comes from each parcel's `height`, so the parcel data must carry the right limit for its community plan area.
- The school impact fee is $0, and property tax uses the Apartment class only (no Long-Term Rental tiers).
- Only the current-zoning pathway runs; 201H and the MCC 2.97 workforce fast track aren't modeled for Maui.

## Zoning

`zones.ts` lists the eight zone codes (seven districts) that allow multifamily housing by right. Each zone's `current` rules hold its FAR and lot coverage (`currentLimits` in `core/zoning.ts` reads them). Every Maui district limits density by FAR, so none sets `lot_area_per_unit`.

| District | FAR | Lot coverage | Height | Min. lot | Yards (ft) | Source |
| --- | --- | --- | --- | --- | --- | --- |
| A-1 Apartment | 0.5 on lots under 3 acres; 0.4 on 3 acres or more | 25% | 35 ft | 10,000 sqft, 70 ft wide | Front/rear 15 (20 above 35 ft); side 10 (15 above 35 ft) | MCC 19.12.020, 19.12.050 |
| A-2 Apartment | 0.9 | 35% | 60 ft | 10,000 sqft, 70 ft wide | Same as A-1 | MCC 19.12.020, 19.12.050 |
| H-1 Hotel | 0.5 | 25% | 35 ft | 10,000 sqft, 75 ft wide | Front/rear ½ the building height, at least 15; side by height (below) | MCC 19.14.020, 19.14.050 |
| H-M Hotel | 1.0 | 30% | 90 ft | 15,000 sqft, 85 ft wide | Same as H-1 | MCC 19.14.020, 19.14.050 |
| H-2 and Hotel | 1.5 | 35% | 160 ft | 20,000 sqft, 100 ft wide | Same as H-1 | MCC 19.14.020, 19.14.050 |
| B-2 Community Business | 2.0 | 100% (no limit) | 90 ft on Maui island; 45 West Maui, Hāna, Lānaʻi; 35 Molokaʻi | 6,000 sqft, 60 ft wide | Front 0; side/rear 0 or the adjoining zone's | MCC 19.18.020, 19.18.050 |
| B-3 Central Business | 4.0 | 100% (no limit) | 144 ft on Maui island; 45 West Maui, Hāna, Lānaʻi; 35 Molokaʻi | 6,000 sqft, 60 ft wide | Same as B-2 | MCC 19.20.020, 19.20.050 |

The hotel districts' side yard grows with the building's height (MCC 19.14.050):

| Building height | Side yard |
| --- | --- |
| Under 30 ft | 10 ft |
| 30 to 60 ft | 15 ft |
| 60 to 90 ft | 20 ft |
| 90 to 120 ft | 25 ft |
| 120 to 160 ft | 30 ft |

In the A and H districts, vents, fans, elevator and stair shafts, chimneys, antennae and small energy equipment may rise 10 ft above the height limit. Mailboxes, trash enclosures, boundary walls and ground signs may sit in the setbacks, up to 8 ft tall.

Only FAR and lot coverage are in the config. Height comes from the parcel; minimum lots and yards are recorded here for the refactor and aren't modeled.

### Why it's set up this way

- **FAR is the density control, as in Honolulu.** No A or B district caps units per acre, so the unit count follows from floor area. The code states FAR as a percent of lot area (A-2 "90%"), entered as a ratio (0.9).
- **A-1's FAR depends on lot size.** It's a two-band schedule, 0.5 below 130,680 sqft (3 × 43,560) and 0.4 at or above. Before this config the engine always looked FAR up at lot size 0, so `calcFarBill6` and `lotCoverageBill6` now take the lot size (see [Engine changes](#engine-changes)).
- **Hotel districts** allow any use permitted in the apartment districts (MCC 19.14.020(A)), so they're included. Shops there are accessory to hotels only, so no ground-floor retail is modeled. "Hotel" is listed as its own code alongside H-2 because the code's table heads that column "H-2 & Hotel".
- **B-2 and B-3** list multifamily dwellings as a permitted use and set no lot coverage limit or front setback, so coverage is 1.0 (100%). Retail is allowed but not required; like Honolulu's B-2, no ground-floor retail is assumed (`commercial_coverage: 0`).
- **Height** isn't set in the config. It varies within a district by community plan area (see the table), so it comes from each parcel's `height`.
- **Unknown zones stop the run** (`unknown_zone: "error"`). A missing district gets noticed instead of quietly getting FAR 0.
- **Every zone sets `bicycle_required: false`**, because Maui has no bicycle parking minimum (MCC 19.36B).
- **Long-term occupancy:** apartment district dwellings must be occupied long-term, and transient vacation rentals there end 12/31/2028 in West Maui and 12/31/2030 elsewhere (MCC 19.12.010(C), 19.12.070). The model already assumes long-term rentals, so nothing changes.

### Left out

| District | Why |
| --- | --- |
| B-1 Neighborhood Business | No FAR or coverage limit (the envelope is height and setbacks only), and dwellings are allowed only above or below a business use (MCC 19.16.030) |
| B-CT Country Town Business | No FAR or coverage limit; follows community design guidelines; multifamily allowed except on Lānaʻi and Molokaʻi (MCC 19.15.020, 19.15.040). A known gap: see [Known limitations](#known-limitations) |
| SBR Service Business Residential | Single-family, duplex and mixed use only (MCC 19.11.020) |
| R, D | Single-family and duplex only |
| Wailuku Redevelopment Area districts | Their own height, yard and parking rules (MCC 19.39); not researched |

**Not modeled:** Maui's open-space incentive bonus (MCC 19.56). The engine's bonus formula is Honolulu's, so applying it to Maui would be wrong.

### Three-unit filter

The map shows only Maui lots that can hold 3 or more units. The tool is about where multi-family housing could be built, and on Maui that means three or more units.

**Why 3, not 2.** The County Code defines a multifamily dwelling as a building of three or more dwelling units, and a duplex (two-family dwelling) as a building of only two (MCC 19.04.040). An apartment house means the same as a multifamily dwelling. The code also lists the two separately: B-2 and B-3 permit multifamily dwellings, duplexes and bungalow courts as separate uses. So a lot the model gives 1 or 2 units can hold a home or a duplex, not multi-family housing.

This is the same rule as Hawaiʻi County's ([HAWAII_COUNTY.md, Three-unit filter](HAWAII_COUNTY.md#three-unit-filter)). Kauaʻi defines multiple-family as two or more units, so its filter is set at 2 ([KAUAI.md, Two-unit filter](KAUAI.md#two-unit-filter)).

**How units are counted.** No Maui district caps units per acre. Units are the floor area the FAR, coverage and height allow, divided by the unit size (all studios by default). So a lot falls short where its envelope fits fewer than 3 units, usually a small lot or one where coverage or parking leaves little room.

**What the filter does.** `scripts/export_map.py` keeps a Maui lot only if the engine gives it 3 or more units (`max_units`). A lot is kept if it reaches 3 units under any of these runs:

- the baseline;
- the TOD scenario, at the benchmark density and at Act 159's (passed with `--also-runs`);
- the TOD, Parking and Developer Fees scenarios stacked, at both TOD densities (also with `--also-runs`; see [SCENARIO_LAYER.md, Stacking scenarios](SCENARIO_LAYER.md#stacking-scenarios)). The tool can check any of the scenarios at once, and they only add units, so a lot that reaches the minimum under some combination reaches it with all three.

Only the map is filtered. `data/parcels_statewide.csv` and `runs.csv` still have every lot, and `summary.csv`'s `multifamily` column counts the run lots with 3 or more units (`MULTIFAMILY_MIN_UNITS` in `src/scenarios/run.ts`).

**Result (build of December 2, 2026).** Of the 1,133 lots the engine runs, 1,095 hold 3 or more units at baseline. No other lot reaches 3 under TOD alone, but 11 A-1 lots that fit 2 reach 3 or 4 with the scenarios stacked, where Parking's halved minimum (0.5 stalls per unit on Maui) frees room on the lot, so the map has 1,106. The 27 left out fit no unit under any run.

| District | Lots the engine runs | On the map (3+ units, any run) |
| --- | --- | --- |
| A-1 | 331 | 326 |
| A-2 | 292 | 288 |
| H-1 | 34 | 34 |
| H-M | 94 | 90 |
| H-2 | 32 | 31 |
| Hotel | 9 | 9 |
| B-2 | 326 | 314 |
| B-3 | 15 | 14 |
| Total | 1,133 | 1,106 |

The definition was read from a third-party copy of Title 19, so check MCC 19.04.040 against the official Municode text before citing it.

## Parking, loading and bicycle parking

Maui sets housing parking by bedrooms per dwelling unit, under Ordinance 5983 (Bill 47 CD1, passed April 17, 2026, in effect April 20, 2026). It amended MCC 19.36B.020; the Municode version of September 14, 2026 hadn't been updated with it yet. Honolulu's minimum is by floor area and Kauaʻi's is a flat number per unit, so the model takes any of the three forms (see [Engine changes](#engine-changes)).

| Bedrooms per unit | Stalls | Model unit type (size) |
| --- | --- | --- |
| Studio | 1 | `studio` (300 sqft) |
| 1 | 1 | `one_bb` (500 sqft) |
| 2 | 2 | `two_bb` (700 sqft) |
| 3 | 2 | `three_bb` (900 sqft) |
| 4 or more | 3, plus 1 for each bedroom over four (2 plus 1 each where the street is wide enough to park on both sides) | `four_bb` (1,200 sqft): 3 |

For a mix, the model averages the stalls over its unit types, so the default all-one-bedroom mix needs 1 stall per unit, and a half one- and half two-bedroom mix 1.5. Stalls may be in tandem.

**Before Ordinance 5983, parking went by floor area,** in bands far larger than the model's units: 2 stalls under 3,000 sqft, 3 for 3,000–3,999 sqft, 4 for 4,000–4,999, up to 8 for 8,000 sqft or more. The model's units are 300 to 1,200 sqft, so every one was in the smallest band, and the model used 2 stalls per unit whatever the mix. In the ordinance's text those floor-area bands are bracketed (repealed) beside the new bedroom rows; they aren't sizes for studios or bedrooms.

The ordinance counts as a bedroom any room separated for sleeping of at least 70 sqft and 7 ft in every horizontal dimension, including a den, study, office or loft (19.36B.020(F)). The model's unit types are taken at their bedroom count.

| Field (`rules.ts`) | Value | Reasoning | Source |
| --- | --- | --- | --- |
| `parking.residential_stalls_by_type` | `studio` 1, `one_bb` 1, `two_bb` 2, `three_bb` 2, `four_bb` 3 | By bedrooms per unit, above. The street-width exception for 4+ bedrooms isn't modeled | MCC 19.36B.020 as amended by Ord. 5983 (2026) |
| `parking.retail_sqft_per_stall` | 500 | General merchandising, office and services: 1 per 500 sqft. The minimum of 3 isn't modeled; restaurants (1 per 100 sqft of dining) aren't a model use | MCC 19.36B.020 |
| `parking.joint_use` | 1 | The code has no joint-use reduction. The director may cut parking up to 50% case by case, which isn't modeled | MCC 19.36B.110(A) |
| Rounding | Half up | A fraction under ½ is dropped, ½ or more rounds up, as in Honolulu | MCC 19.36B.020 |
| `loading.min_lot_sqft` | 0 | No lot-size threshold; the requirement is by floor area | MCC 19.36B.030 |
| `loading.multifamily_spaces` | 0 | Dwelling floor area is excluded, so an all-residential building needs no loading space | MCC 19.36B.030 |
| `loading.retail_spaces` | 0 under 2,000 sqft; 1 to 10,000; 2 above | By non-dwelling floor area | MCC 19.36B.030 |
| `loading.small_space_sqft`, `large_space_sqft` | 8.5 × 19 ft; 12 × 35 ft | The code has small, medium and large sizes (small 2,000–5,000 sqft; medium 5,001–10,000; small + medium to 20,000; medium + large to 50,000; 2 large above). The model has small and large only, so medium isn't used | MCC 19.36B.030 |
| `bicycle.*` | All 0 | No bicycle minimum; these are never read, since every zone sets `bicycle_required: false`. Bicycle stalls may replace up to 2 required non-dwelling stalls (1 per 10 bike stalls) | MCC 19.36B.110(C) |

Resolution 25-152 (July 25, 2025) sent the bedroom-based proposal to the planning commissions; Ordinance 5983 is the bill that came out of it.

## Workforce housing (MCC 2.96)

Every Maui project creating 10 or more dwelling units must provide workforce housing equal to 25% of its market-rate units, rounded up. It applies at building permit, so by-right projects are covered, and 201H projects too (MCC 2.96.030(E)). Honolulu has no such rule, so this is the biggest difference between the two counties in the model. The rule is current as amended by Ord. 5875 (October 2025).

| Rule | Maui (MCC 2.96) | In the model (`rules.inclusionary`) |
| --- | --- | --- |
| Threshold | 10 or more dwelling units (2.96.030(A)) | `min_units: 10` |
| Required units | 25% of market-rate units, rounded up; 20% if conveyed to a qualified housing provider and kept affordable in perpetuity (2.96.040(A)) | `share_of_market: 0.25` |
| Rental income mix | One-third each at 80% AMI or less, over 80–100%, over 100–120% (2.96.040(C)(2)) | `rent_ami: [80, 100, 120]`; each third rents at its band's cap and the three rents are averaged |
| Ownership income mix | 30% at 80–100% AMI, 50% at 100–120%, 20% at 120–140% (2.96.040(C)) | Not used; the model's units are rentals |
| Alternatives | In-lieu fee per unit (the price gap for a 3-bedroom single-family home between 100% and 160% AMI for a family of four, from HUD sales price guidelines), land, or credits (2.96.040(B)) | Not modeled |
| Exemptions | Wailuku Redevelopment Area; government and community land trust projects | Not modeled |

### How the count is worked out

The 25% is of the *market-rate* units, not of all units, so the required count W depends on itself. With N total units, W is the least whole number with W ≥ 0.25 × (N − W), which is W = ⌈0.25 × N / 1.25⌉ = ⌈N / 5⌉. That's about a fifth of all units. `requiredAffordableUnits` in `calc-shared.ts` computes it for any share (⌈s × N / (1 + s)⌉); the `- 1e-9` guards against floating-point error at exact multiples, such as 25 units giving exactly 5.

| Total units | Workforce | Market | Check: 25% of market |
| --- | --- | --- | --- |
| 9 | 0 | 9 | Under the threshold |
| 10 | 2 | 8 | 2 |
| 25 | 5 | 20 | 5 |
| 26 | 6 | 20 | 5 (5 would leave 21 market, needing 5.25, so 6) |
| 28 | 6 | 22 | 5.5, rounded up to 6 |
| 100 | 20 | 80 | 20 |

### How the rent is worked out

`inclusionaryRent` averages the rent at each AMI cap. For a one-bedroom mix with the 2026 Maui table: $2,220 at 80%, $2,775 at 100% and $3,330 at 120%, so workforce units average $2,775 a month. The model's market rent defaults to the 120% AMI rent (the `market_ami` slider), so the top third of workforce units rents at market and only the 80% and 100% thirds cut income.

### Where it runs

In `calc-bill6.ts`, `afd_rent_units = requiredAffordableUnits(max_units, loc)` and the affordable rent is `inclusionaryRent` when the locality has a rule (otherwise the affordable AMI slider, as before). The workforce units then flow through the bill6 pro forma like Honolulu's affordable units, including the affordable fee toggle; see [Choices to revisit](#choices-to-revisit) for why that over-relieves them.

## Fees

Maui's code sets how most fees work but leaves the amounts to the annual budget, so they come from the FY 2027 County Appendix B ("App. B" below, with its page). Each row is a `FeeRules` field in `rules.ts`.

| Field | Maui value | Reasoning | Source |
| --- | --- | --- | --- |
| `building_permit` | Stepped valuation table (below), on each unit's construction value | Same structure as Honolulu's. "Or fraction thereof", so each step rounds up (the schedule's default rounding). Affordable housing under MCC 2.86 pays 50%; 100% workforce projects are exempt (handled by the fee toggle) | App. B p. 36 (MCC 16.25.109) |
| `plan_review` | 35% of the building permit fee | Building plan review. Fire plan review (17.5%, MCC 16.04E.060, App. B p. 20) is left out because Honolulu's config has none | App. B p. 50 (MCC 16.25.109.2.1) |
| `environmental.ea` | $1,895 | Planning Department review of a nonexempt environmental assessment (HRS 343) | App. B p. 31 |
| `environmental.eis` | $0 | App. B lists no separate EIS fee | App. B p. 31 |
| `temp_occupancy_cert` | $50 | Certificate of occupancy issuance | App. B p. 37 |
| `escp` | $0 | No separate erosion control plan fee; it's part of the grading permit | App. B p. 48 |
| `installation_trench`, `service_connection` | $0 | Maui charges trenching in County roads per permit ($250 plus $200 for up to 100 lineal feet, MCC 12.04.025), which a per-unit field can't express | App. B p. 48 |
| `grubbing` | $100 for the first acre, $50 for each further acre or fraction | By lot area; second band steps by 43,560 sqft | App. B p. 48 (MCC 12.04.025, 20.08.090) |
| `grading` | $60 per 100 cu yd up to 500; $300 + $25 per 100 to 10,000; $2,675 + $8 per 100 above | By excavation or fill volume, per 100 cu yd or fraction | App. B p. 48 (MCC 20.08.090) |
| `stockpiling` | $0 | No separate stockpiling permit; fill counts in the grading volume | App. B p. 48 |
| `wastewater` | $4.57 per gallon × 255 gpd | See [Wastewater](#wastewater) | App. B p. 11 (MCC 14.35) |
| `park_dedication.sqft_per_unit` | 500 | 500 sqft of park land per unit in excess of 3 (250 sqft for workforce units, not modeled), or a fee: that area × the average assessed land value per sqft of non-owner-occupied and apartment land in the community plan area, which the model takes as the parcel's land cost | MCC 18.16.320; App. B p. 30 |
| `park_dedication.exempt_units` | 3 | "In excess of 3" | MCC 18.16.320 |
| `park_dedication.floor_area_fraction` | 1 | Maui has no floor-area alternative; 1 means the per-unit area governs | MCC 18.16.320 |
| `park_dedication.application_fee` | $0 and $0 | App. B lists no park assessment application fee | App. B p. 30 |
| `school_impact_per_unit` | $0 | Set as for Honolulu; see [Choices to revisit](#choices-to-revisit) | HRS 302A |

### Building permit table

| Valuation | Fee | Model band |
| --- | --- | --- |
| $500 or less | $30 | flat |
| $501 to $2,000 | $30 + $3 per $100 over $500 | step 100 |
| $2,001 to $25,000 | $75 + $10 per $1,000 over $2,000 | step 1,000 |
| $25,001 to $50,000 | $305 + $9 per $1,000 over $25,000 | step 1,000 |
| $50,001 to $100,000 | $530 + $7 per $1,000 over $50,000 | step 1,000 |
| $100,001 to $500,000 | $880 + $5 per $1,000 over $100,000 | step 1,000 |
| $500,001 to $1,000,000 | $2,880 + $6 per $1,000 over $500,000 | step 1,000 |
| Over $1,000,000 | $5,880 + $10 per $1,000 over $1,000,000 | step 1,000 |

A $350,000 unit pays $880 + 250 × $5 = $2,130, plus $745.50 plan review. This is the same table as the 2018 schedule the rule sheet cites, now confirmed current in the FY 2027 appendix.

## Water

Since Jan 1, 2026 (Ord. 5759), Maui's Department of Water Supply (DWS) charges its water system development fee per equivalent single dwelling (ESD, 300 gallons a day), not per fixture unit as Honolulu's Board of Water Supply does. The model's `WaterRules` was built for fixture units, so Maui's values go into the same fields with the meanings below.

| Field | Maui value | Reasoning | Source |
| --- | --- | --- | --- |
| `wsfc_per_fu` | $5,491 at both heights | Per ESD: $3,541 source + $900 transmission + $1,050 storage. The rate doesn't change with height | DWS App. B p. 64 (MCC 14.07) |
| `demand_per_unit` | Studio 0.4, one-bed 0.5, two-bed 0.7, three-bed 0.9, four-bed 1.0 | ESDs per unit (table below), used by `mixFixtureUnits` in place of fixture units | DWS Water Use Calculation Method |
| `low_rise_max_stories` | 3 | Only names a threshold; both rates are equal | — |
| `min_fu` | 0 | No minimum charge | DWS App. B p. 64 |
| `waiver_unit_cap` | 0 | The appendix lists no affordable waiver, and MCC 14.07.080 allows only those "set forth in the annual budget" | DWS App. B; MCC 14.07.080 |
| `fire_meter_charge` | $1,250 for each size | Maui has no fixed connection charge: DWS bills meter installation at actual cost (with a $1,000 deposit for meters over 1 inch, pp. 57–60). The fixed one-time charge is the $1,250 building permit review fee for a non-single-family building, carried in this slot so it's counted | DWS App. B p. 64 |

### ESDs per unit

DWS's formula is ESD = (1.15 × baths^1.3 + beds + 3) / 10, rounded to 0.1 as in its table. The beds and baths are the model's for each unit type (`BATHS_BY_UNIT_TYPE`), with a studio as 0 bedrooms.

| Unit type | Beds | Baths | Raw ESD | ESD used | Fee per unit |
| --- | --- | --- | --- | --- | --- |
| Studio | 0 | 1 | 0.415 | 0.4 | $2,196 |
| One-bedroom | 1 | 1 | 0.515 | 0.5 | $2,746 |
| Two-bedroom | 2 | 1.5 | 0.695 | 0.7 | $3,844 |
| Three-bedroom | 3 | 2 | 0.883 | 0.9 | $4,942 |
| Four-bedroom | 4 | 2 | 0.983 | 1.0 | $5,491 |

The monthly water rates on DWS's Water Charges page ($5.09 per 1,000 gallons for multi-family) are operating costs, not development fees, so they aren't in this config.

## Wastewater

Maui charges a wastewater facility expansion assessment per gallon of a project's daily flow, in two service areas: Wailuku-Kahului $4.57 (MCC 14.35.060) and Kīhei $4.65 (MCC 14.34.060). Other areas have none (and parcels there would need a septic cost, not modeled). The model has one rate per county, so it uses Wailuku-Kahului, the central Maui system.

The fields are named for Honolulu's ESDU charge, so `charge_per_esdu` holds the $ per gallon and `esdu_per_unit` holds the gallons per day per unit. The code leaves residential flow to the Wastewater Reclamation Division's standards (MCC 14.35.030); those give 255 gpd for an apartment or condominium unit, whatever its size. That figure came from a search summary of the 2006 flow standards and should be confirmed with WWRD. A unit pays 255 × $4.57 = $1,165.35. 100% workforce housing projects are exempt, which the fee toggle covers.

## Property tax

A building of 5 or more dwellings that aren't vacation rentals is classed Apartment (MCC 3.48.305(B)(3)), taxed at $3.50 per $1,000 in FY 2027 (App. B p. 12), so `property_tax_rate: 0.0035`. The same rate appears in Tax Rate Resolution 26-69, which the rule sheet cites.

| Class (FY 2026–27, per $1,000) | Rate | Used |
| --- | --- | --- |
| Apartment | $3.50 | Yes |
| Long-term rental | $2.90 to $1.5M, $5.00 to $3M, $8.50 above | No: needs a long-term rental exemption and a tiered rate |
| Non-owner-occupied | $6.25 / $9.00 / $17.00 | No |
| TVR-STRH | $13 / $15 / $17 | No |
| Owner-occupied | $1.65 / $1.80 / $5.00 | No |

The general excise tax (4% state + 0.5% county surcharge since Jan 1, 2024, 4.5% total) is the same as Honolulu's and isn't modeled for either.

## Income limits and affordable rents

`income_limits` is HHFDC's 2026 Maui County schedule (median family income $121,400; Honolulu's has $133,400), by AMI % for household sizes 1–8. It has the same shape as Honolulu's table. The PDF's income table is a scanned image, so it was read from the image and checked against the PDF's sales price pages, which list the 50–140% incomes for each household size as text. Every row is also an exact multiple of the 10% row. The 2025 table it replaced had a median of $110,900 and $134,600 at 100% AMI for 4 people; the 2026 table has $148,000.

| AMI | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 10% | 10,360 | 11,840 | 13,320 | 14,800 | 15,990 | 17,170 | 18,360 | 19,540 |
| 20% | 20,720 | 23,680 | 26,640 | 29,600 | 31,980 | 34,340 | 36,720 | 39,080 |
| 30% | 31,080 | 35,520 | 39,960 | 44,400 | 47,970 | 51,510 | 55,080 | 58,620 |
| 40% | 41,440 | 47,360 | 53,280 | 59,200 | 63,960 | 68,680 | 73,440 | 78,160 |
| 50% | 51,800 | 59,200 | 66,600 | 74,000 | 79,950 | 85,850 | 91,800 | 97,700 |
| 60% | 62,160 | 71,040 | 79,920 | 88,800 | 95,940 | 103,020 | 110,160 | 117,240 |
| 70% | 72,520 | 82,880 | 93,240 | 103,600 | 111,930 | 120,190 | 128,520 | 136,780 |
| 80% | 82,880 | 94,720 | 106,560 | 118,400 | 127,920 | 137,360 | 146,880 | 156,320 |
| 90% | 93,240 | 106,560 | 119,880 | 133,200 | 143,910 | 154,530 | 165,240 | 175,860 |
| 100% | 103,600 | 118,400 | 133,200 | 148,000 | 159,900 | 171,700 | 183,600 | 195,400 |
| 110% | 113,960 | 130,240 | 146,520 | 162,800 | 175,890 | 188,870 | 201,960 | 214,940 |
| 120% | 124,320 | 142,080 | 159,840 | 177,600 | 191,880 | 206,040 | 220,320 | 234,480 |
| 130% | 134,680 | 153,920 | 173,160 | 192,400 | 207,870 | 223,210 | 238,680 | 254,020 |
| 140% | 145,040 | 165,760 | 186,480 | 207,200 | 223,860 | 240,380 | 257,040 | 273,560 |

Affordable rent is a statewide rule: 30% of income, utilities included (`state.affordable_rent_income_share`). `rentByAmi` averages the incomes of the household sizes for each unit type (studio 1; one-bedroom 1 and 2; two-bedroom 3; three-bedroom 4 and 5; four-bedroom 6) and floors the monthly result, as HHFDC does. With Maui's table that reproduces HHFDC's 2026 Maui rent table exactly, all 35 rents (monthly):

| AMI | Studio | 1 bedroom | 2 bedroom | 3 bedroom | 4 bedroom |
| --- | --- | --- | --- | --- | --- |
| 30% | 777 | 832 | 999 | 1,154 | 1,287 |
| 50% | 1,295 | 1,387 | 1,665 | 1,924 | 2,146 |
| 60% | 1,554 | 1,665 | 1,998 | 2,309 | 2,575 |
| 80% | 2,072 | 2,220 | 2,664 | 3,079 | 3,434 |
| 100% | 2,590 | 2,775 | 3,330 | 3,848 | 4,292 |
| 120% | 3,108 | 3,330 | 3,996 | 4,618 | 5,151 |
| 140% | 3,626 | 3,885 | 4,662 | 5,388 | 6,009 |

## Estimates

`assumptions.ts` holds the team's choices, not law. Only AMI and rent growth have a Maui source so far; everything else is Honolulu's figure, carried over so the model runs.

| Field | Value | Basis |
| --- | --- | --- |
| `market.ami_escalation` | 1.039 (3.9% a year) | HHFDC Maui 100% AMI for 4 people: $84,900 (2013) to $134,600 (2025), (134,600 / 84,900)^(1/12) = 1.039. Not updated for the 2026 table ($148,000), which would give 4.4% |
| `market.annual_rent_growth` | 3.9% a year | Affordable caps track the income limits; Maui market rent growth not checked |
| `timing.permitting_months`, `construction_months` | 18 and 12 | Honolulu's; a slider setting overrides them |
| `market.cap_rate` | 5.1% | Honolulu's |
| `market.vacancy` | 7.4% residential, 12.6% retail | Honolulu's |
| `market.cost_inflation` | 1.056 (5.6% a year) | Honolulu's (RLB Honolulu construction cost escalation) |
| `market.annual_opex_growth`, `annual_assessment_growth` | 3.5% and 2% a year | Honolulu's |
| `market.parking` | 330 sqft and $190/sqft structured; 360 sqft and $30/sqft surface; $100 a month per stall | Honolulu's (Ulupono 2020, RLB Q2 2026) |
| `zones.*.excavation_depth_ft` | 3 ft (A-1, H-1: FAR 0.5 or less), 5 ft (A-2, H-M, H-2, Hotel, B-2: FAR 0.9–2.0), 9 ft (B-3: FAR 4.0) | Honolulu's depths for districts of like density |
| `default_zone` | 4 ft excavation | Honolulu's default |
| `lever_defaults.land_cost` | $75 per sqft of lot | Team estimate (Nov. 2026), in line with the median Title Guaranty ($72.70, 34 sales) and QPub ($81.37, 68 sales) land sale prices in Maui's A-1, A-2, H-1, H-M, H-2, B-2 and B-3 zones, 2020–2025 ([land cost note](LAND_COST.md)); Honolulu's default is $170. The Land Cost lever overrides it |
| `lever_defaults.unit_type` | All studios (`studio_100`) | Team estimate (Nov. 2026); Honolulu's default is half studios, half one-bedrooms. The Unit Mix lever overrides it |

Honolulu's AMI growth (4%) is measured on median family income, while Maui's (3.9%) is measured on the HHFDC 100% row the model actually uses for rents. Maui's median family income grew more slowly over the same years ($84,900 to $110,900, 2.25% a year).

**What the lever defaults change.** Each lever default goes between the pathway's defaults and any lever setting, so the tool's Land Cost and Unit Mix levers start at Maui's values on the Maui map. Across the 1,133 parcels in Maui's configured zones, the median return on cost is now 6.35%: 504 parcels rate "strong" (309 in B-2), 501 "marginal" and 128 "poor", with market rents aging 0.5 points a year (432, 351 and 350 at 1 point). Before market rents aged with the building (November 2026), 657 rated "strong" (311 in B-2, 207 in A-2), 418 "marginal" and 58 "poor"; the rest of this paragraph is from then. With Honolulu's land cost and unit mix and the 2025 income limits, every parcel rated "poor". The lever defaults alone, on the 2025 limits, gave 216 strong, 547 marginal and 370 poor (median 5.81%); the 2026 limits, about 10% higher, did the rest. The two lever defaults count about equally (2026 limits):

| 20,000 sqft lot | Both (now) | $130 land, all studios | $75 land, half one-bedrooms | Neither |
| --- | --- | --- | --- | --- |
| A-2, 60 ft | 6.39%, 48 units | 5.77% | 5.60%, 36 units | 5.06%, 36 units |
| B-2, 90 ft | 6.78%, 106 units | 6.26% | 5.98%, 80 units | 5.54%, 80 units |

### Cost cross-check (November 2026)

We compared the engine's defaults with published Maui land and construction figures to see whether Maui-specific values would change the results. They wouldn't change any verdict, so the engine defaults stayed as they were. This check predates Maui's lever defaults: it ran on $130 land, half studios and half one-bedrooms, and 2 stalls per unit.

**The test.** We ran the 1,133 parcels in Maui's configured zones from a county-wide parcel table, on current zoning, with every other input at its default. Every combination rates all 1,133 parcels "poor":

| Land ($/sqft) | Hard cost $430/sqft: median return on cost | $450/sqft (default) | $500/sqft |
| --- | --- | --- | --- |
| $130 (default) | 3.68% | 3.59% | 3.38% |
| $22 | 4.38% | 4.25% | 3.97% |
| $3.30 | 4.56% | 4.43% | 4.12% |

- **$22/sqft land:** the county's Kulamalu purchase, $3.8M for 4 acres, about $950,000 an acre. This is one purchase of entitled land near town.
- **$3.30/sqft land:** the median asking price on Land.com, $144,000 an acre. These are listings, skewed toward large rural parcels.
- **$430/sqft hard cost:** the top of RLB's multifamily range for Honolulu ($255–430/sqft). No Maui multifamily figure per square foot was found.
- **$500/sqft hard cost:** a test value for a Maui premium, not a published multifamily figure.

**Total cost per unit.** Two county-funded affordable projects reported in April 2025 cost more than the model's $22 land case and about the same as its default:

| | Total cost per unit |
| --- | --- |
| Hale O Piʻikea, Kīhei: $140M for 223 units | About $628,000 |
| Kehalani Affordable Apartments, Wailuku: $25M for 35 units | About $714,000 |
| Model, parcels with 20+ units, $130 land and $450 hard cost (middle half) | $670,000–708,000, median $701,000 |
| Model, parcels with 20+ units, $22 land and $450 hard cost (middle half) | $588,000–607,000, median $593,000 |

This is a rough check. We don't know what each project's budget includes, or how its unit sizes compare with the model's.

**What we take from it.**

- The $450/sqft default doesn't look too high for Maui, so hard cost alone doesn't explain the "poor" verdicts.
- A lower land cost raises the return by less than a percentage point, which isn't enough to change a verdict.
- The remaining gap looks like it's on the revenue side: rents at the 120% AMI level don't support $600,000–700,000 a unit. On the 20,000 sqft A-2 lot at $22 land, 1 stall per unit and rents at 140% AMI together reach only 5.23%, still "poor". (This check ran at 2 stalls per unit; 1 stall per one-bedroom is now the default, under Ord. 5983.)
- Neither land figure is good enough to become a Maui default. Published vacant land medians are per lot and can't be converted to a price per square foot.

Single-family construction quotes weren't compared, because the engine models multifamily buildings.

## Engine changes

Seven small changes let the engine read Maui's rules. Since then, Maui's zones moved from Honolulu's `far.bill6` and `lot_coverage.bill6` to the generic `current` rules (see [ADDING_A_COUNTY.md](ADDING_A_COUNTY.md)), so the lot-size lookup in the third row now happens in `currentLimits`. Each is optional or a default that leaves Honolulu's results the same, and the v0.2.1 snapshots still match.

| Change | Where | Why Maui needs it | Why Honolulu is unchanged |
| --- | --- | --- | --- |
| `residential_stalls_per_unit` in `ParkingRules`, now one of it or `residential_sqft_per_stall`; `checkLocality` requires exactly one | `core/locality.ts`, `legalParkingRatio`, `core/check.ts` | Maui's minimum is per unit, not per sqft | Honolulu keeps `residential_sqft_per_stall: 1000` |
| `residential_stalls_by_type` in `ParkingRules`, a third form of the housing minimum: stalls for each unit type, averaged over the mix; `checkLocality` requires exactly one of the three and no negative values | `core/locality.ts`, `legalParkingRatio`, `core/check.ts` | Ord. 5983 sets Maui's minimum by bedrooms (Maui moved to it from `residential_stalls_per_unit: 2`) | Unset for Honolulu |
| `park_dedication.exempt_units` | `core/locality.ts`, `calcParkArea` | Maui exempts the first 3 units | Defaults to 0 |
| `calcFarBill6` and `lotCoverageBill6` take the lot size | `calc-shared.ts`, `calc-bill6.ts`, `parcels.ts` | Maui A-1's FAR drops from 0.5 to 0.4 at 3 acres; lot size 0 was always used before | Honolulu's current-zoning schedules are flat |
| `water.demand_per_unit`, used by `mixFixtureUnits` | `core/locality.ts`, `calc-shared.ts` | Maui charges per ESD by beds and baths, not per fixture unit | Unset for Honolulu, so fixture units are used as before |
| `article6Parking` follows the zone's `bicycle_required` in bill6 | `calc-shared.ts` | Maui requires no bicycle parking; its zeroed bicycle figures produced NaN | Every Honolulu zone with a bill6 FAR requires bicycle parking |
| `rules.inclusionary`, read by `requiredAffordableUnits` and `inclusionaryRent` in bill6; `checkLocality` checks the share, threshold and AMI levels | `core/locality.ts`, `calc-shared.ts`, `calc-bill6.ts`, `core/check.ts` | Maui requires workforce units in every project of 10+ units | Absent for Honolulu, so bill6 keeps 0 affordable units |

The template (`templates/locality/rules.ts`) now offers both forms of the housing parking minimum and an optional, commented-out inclusionary block for counties with a similar rule.

## The team's rule sheet, row by row

Every row of the team's Maui County Rule Sheet, with what the config does. "Matches" means the config has the same value; where it differs, the config's source is newer or primary.

| Rule sheet row | Rule sheet says | Config |
| --- | --- | --- |
| Zone list | A-1, A-2, B-1, B-2, B-3, B-CT, SBR; also R, D, H, M, P, Wailuku districts | A-1, A-2, H-1, H-M, H-2, Hotel, B-2, B-3. Hotel districts added (they allow apartment uses); B-1, B-CT, SBR left out (see [Zoning](#zoning)) |
| Density method | FAR, no units-per-area cap | Matches |
| FAR by zone | A-1 50%/40%, A-2 90%, B-2 200%, B-3 400% | Matches |
| Lot coverage | A-1 25%, A-2 35%, B none | Matches (B = 100%) |
| Height limit | By district and community plan area | From the parcel's `height` |
| Yards / step-backs | A: 15/20 front and rear, 10/15 side | Not modeled; in [Choices to revisit](#choices-to-revisit) |
| Minimum lot | A 10,000 sqft, B 6,000 sqft | Not modeled; in [Choices to revisit](#choices-to-revisit) |
| Multifamily permitted | A, B-2, B-3 yes; B-CT except Lānaʻi and Molokaʻi; B-1 above/below business only | Matches; B-1 and B-CT left out for lack of an FAR |
| Long-term occupancy | A-zone TVRs end 2028/2030 | No change needed; the model assumes long-term rentals |
| Design guidelines | B-CT and SBR follow community guidelines | Both left out |
| Dwelling stalls | 2 per unit under 3,000 sqft | Differs: by bedrooms under Ord. 5983 (April 2026), which replaced the rule the sheet gives |
| Commercial stalls | 1 per 500 sqft (min. 3); restaurants 1 per 100 | 1 per 500 sqft; the minimum of 3 and restaurants not modeled |
| Rounding | Half up | Matches the engine |
| Reductions | Up to 50%, discretionary | Not modeled (an optional slider later) |
| Bicycle | No minimum | Matches (`bicycle_required: false`) |
| Loading spaces | By non-dwelling floor area, small/medium/large | Matches in count; medium size not a model size |
| State parking cap (HB 1919) | Pending, not law | Not modeled |
| Building permit fee | 2018 table, "verify: dated" | Same table, confirmed in FY 2027 App. B p. 36 |
| Plan review | 35%; fire 12.5% (search summary) | 35% (App. B p. 50). Fire review is 17.5% in FY 2027 (App. B p. 20), left out to match Honolulu |
| Water system development fee | FY 2026: $12,060 per 5/8-inch meter (search summary) | FY 2027: $5,491 per ESD (DWS App. B p. 64). DWS moved to per-ESD charging on Jan 1, 2026 |
| Wastewater assessment | $4.65 Kīhei, $4.57 Wailuku-Kahului | Matches; Wailuku-Kahului used, at 255 gpd per unit |
| Park dedication | 500 sqft per unit beyond the third, 250 for workforce units; fee at assessed land value | Matches; the 250 sqft workforce rate not modeled |
| School impact fee | $3,300–5,300 per unit (2019) | $0, as for Honolulu; in [Choices to revisit](#choices-to-revisit) |
| Workforce housing requirement | 10+ units, 25% of market units (20% if conveyed) | 25% modeled; 20% option not |
| Workforce income mix | Rental thirds at 80/100/120% | Matches; ownership mix not used |
| Workforce in-lieu fee | 3-bedroom price gap, 100% vs 160% AMI | Not modeled |
| 100% workforce fast track (MCC 2.97) | County-level 201H | Not modeled (current zoning only) |
| Income limits | HHFDC 2025 Maui | Matched row for row; the model now uses HHFDC 2026 |
| Affordable rent rule | 30% of income | Matches; reproduces HHFDC's rent table |
| Property tax rate | Apartment $3.50 (search summary of Res. 26-69) | Matches, from App. B p. 12 and MCC 3.48.305 |
| General excise tax | 4.5% | Not modeled, as for Honolulu |
| 201H | Applies statewide | Not yet a Maui pathway |
| Bill 6, Bill 7, TOD, Waikīkī | Honolulu only | Matches: Maui runs current zoning only |
| Wailuku Redevelopment Area | Own districts; exempt from 2.96 | Not modeled |
| Timing, hard cost, rents, cap rate | Not researched | Honolulu's figures (see [Estimates](#estimates)) |
| Water availability, SMA, fire rebuild | Not covered | Not modeled |

## Tests

`test/maui-config.test.ts` checks the config against the code it comes from:

- **Zoning:** FAR and coverage for every district; A-1's 3-acre break; B-1 and B-CT stop the run; no zone requires bicycle parking.
- **Parking, loading and parks:** stalls by bedrooms (1, 1, 2 and their mixes); a unit type with no minimum stops the run; loading at the 2,000 and 10,000 sqft edges; park land of 500 sqft per unit over 3.
- **Income limits:** the 2026 table, with 100% AMI equal to twice the 50% row, and two of HHFDC's 2026 rents.
- **Fees:** the building permit table at each band edge and the $350,000 example; plan review; grading and grubbing steps; the Apartment tax rate.
- **Water and wastewater:** ESDs per unit; the $5,491 fee and $1,250 review fee; 255 gpd at $4.57.
- **Workforce housing:** the count table above; 0 for Honolulu; the rent average.
- **End to end:** the A-2 parcel (18,000 sqft, 28 units, 28 stalls, 6 workforce, every result a finite number) and TOD throwing.
- **Completeness:** `checkLocality(maui)` finds nothing missing.

## Sources

| Source | Used for | How it was read |
| --- | --- | --- |
| [Maui County Code, Municode](https://library.municode.com/hi/county_of_maui/codes/code_of_ordinances) (version of Sep 14, 2026) | Chapters 19.11, 19.12, 19.14, 19.15, 19.16, 19.18, 19.20 (zoning), 19.36B (parking and loading), 19.56 (open-space bonus), 18.16.320 (parks), 14.07 (water system development fees), 14.34 and 14.35 (wastewater assessments), 3.48.305 (tax classes), 12.04.025 and 20.08.090 (road and grading permits) | Code text, directly |
| [MCC 2.96 Residential workforce housing policy](https://library.municode.com/hi/county_of_maui/codes/code_of_ordinances?nodeId=TIT2ADPE_CH2.96REWOHOPO) (as amended by Ord. 5875, Oct 2025) | Applicability, 25% requirement, income mix, in-lieu fee | Code text, directly |
| [County of Maui FY 2027 Appendix B, Revenues - Fees, Rates, Assessments and Taxes](https://www.mauicounty.gov/DocumentCenter/View/159446/005---FY-2027-App-B-Rates-and-Fees_Clean-PDF) | Building permit (p. 36), certificate of occupancy (p. 37), plan review (p. 50), fire plan review (p. 20), EA (p. 31), park (p. 30), site work (p. 48), wastewater (p. 11), property tax (p. 12) | Full PDF, downloaded by the team |
| Department of Water Supply FY 2027 Appendix B, Water Fund - Water Rates and Fees (linked from [DWS Water Charges](https://www.mauicounty.gov/216/Water-Charges)) | Water system development fee and review fee (p. 64), meter installation (pp. 57–60) | Full PDF, downloaded by the team |
| [DWS Water Use Calculation Method](https://www.mauicounty.gov/2895/Water-Use-Calculation-Method) | ESD formula and per-dwelling ESDs (Ord. 5759) | Web page, directly |
| [County of Maui WWRD Wastewater Flow Standards](https://www.mauicounty.gov/DocumentCenter/View/6775/Wastewater-Flow-Standards) | 255 gpd per apartment unit | Search summary only; to be confirmed |
| [HHFDC 2026 Maui County income limits](https://dbedt.hawaii.gov/hhfdc/files/2026/06/2026-HHFDC-Maui-County-Income-Limits_Sales-Price-Guidelines.pdf) | Income limits, affordable rents | PDF, directly (the income and rent tables are scanned images) |
| [HHFDC 2025 Maui County income schedule](https://dbedt.hawaii.gov/hhfdc/files/2025/05/Maui-County-2025.pdf) | AMI growth | PDF, directly |
| [HHFDC 2013 Maui County income schedule](https://files.hawaii.gov/dbedt/hhfdc/resources/2013Maui.pdf) | AMI growth since 2013 | PDF, directly |
| [Tax Rate Resolution 26-69 FD2](https://www.mauicounty.gov/DocumentCenter/View/161952/2026-Tax-Rate-Resolution-No-26-69-FD2-PDF) | Cross-check of tax rates by class | Via the rule sheet |
| [DOE school impact fee report (2019)](https://www.hawaiipublicschools.org/Reports/LEG19_School%20Impact%20Fees.pdf) | School impact fee range | Via the rule sheet |
| Ordinance 5983 (Bill 47 CD1, 2026), amending MCC 19.36B.020; passed April 17, 2026, in effect April 20, 2026 | Housing parking by bedrooms | Signed copy, downloaded by the team |
| [Molokaʻi Planning Commission minutes, Jan 14, 2026](https://www.mauicounty.gov/AgendaCenter/ViewFile/Minutes/_01142026-546) | Resolution 25-152 (bedroom-based parking proposal) | PDF, directly |
| [Hawaiʻi Legislature, HB 1919 (2026)](https://www.capitol.hawaii.gov/session/measure_indiv.aspx?billtype=HB&billnumber=1919&year=2026) | State parking cap status | Via the rule sheet |
| [Maui Now, Apr 23, 2025](https://mauinow.com/2025/04/23/9-projects-with-over-800-housing-units-could-get-funding-from-maui-county-for-construction-rising-costs/) | Cost cross-check: Hale O Piʻikea and Kehalani project costs | Via a research summary; not opened directly |
| [Hawaii Business: Oʻahu construction costs (RLB)](https://www.hawaiibusiness.com/oahu-construction-building-costs-up-affect-bid-prices-hawaii-real-estate/) | Cost cross-check: Honolulu multifamily hard cost range | Via a research summary; not opened directly |
| [Maui Tomorrow: Kulamalu land purchase](https://maui-tomorrow.org/?p=1387) | Cost cross-check: $950,000 an acre | Via a research summary; not opened directly |
| [Land.com: Maui County residential property](https://www.land.com/Maui-County-HI/residential-property) | Cost cross-check: $144,000 an acre, asking prices | Via a research summary; not opened directly |
| The team's Maui County Rule Sheet (October 2026) | Checklist and cross-check for every rule | Internal working sheet |
