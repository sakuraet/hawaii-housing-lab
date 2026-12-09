# Scenario layer: design

How the model goes from "does this parcel pencil?" to "how many more homes
would Hawaiʻi get over five years under this policy?". This is the piece the
challenge scores: a statewide, five-year estimate against a baseline, for the
baseline and at least three of the five benchmark scenarios.

Status: the parcel table, the four scenarios' framework
(`src/scenarios/scenarios.ts`), the fee lever and the tool's scenario box are
built. Parking halves each county's minimum and Fees cut fees 50%; TOD outside Oʻahu needs
transit data, and production is a teammate's. The rest is design.

## The framework as built

| Scenario | Honolulu | Maui, Hawaiʻi, Kauaʻi | Lever it sets |
| --- | --- | --- | --- |
| Baseline | Standard pathway (`bill6`, current zoning, Ord. 26-7) | `current` | none |
| TOD | Honolulu's TOD pathway (PD-T and IPD-T) on parcels in a TOD district | Not defined yet: runs the baseline until each parcel has a distance to a frequent bus stop | none |
| Parking | Baseline pathway | Baseline pathway | `parking_ratio: 0.9` stalls per unit on every parcel (defaults: Honolulu 0.95, Maui 1, Hawaiʻi County 1.25, Kauaʻi 2) |
| Developer Fees | Baseline pathway | Baseline pathway | `fee_scale: 0.5` (the challenge's 50% cut), on each county's fees or the $50,000 benchmark |

- `scenarioSetup(id, locality)` gives a scenario's pathway and levers in a
  county, or several scenarios' combined (see
  [Stacking scenarios](#stacking-scenarios)). A lever the user sets still
  wins over the scenario's.
- `fee_scale` (default 1) multiplies every line of `calcSoftCosts` except
  construction management, in every pathway. `fee_per_unit` (unset by
  default) makes those lines total that much per unit, each keeping its
  share of the county's fees; `fee_scale` then applies to it. The fee source
  (`feeSourceLevers`: `"county"` or `"benchmark"`, $50,000) is set on the
  baseline and the fee scenario alike: `--fee-source benchmark` on the
  runner, and the Fee Basis lever in the tool, whose Baseline comparison
  follows it.
- `runParcels(parcels, { scenario })` and `node scripts/run-parcels.mjs
  <csv> --scenario fees` run the statewide table under a scenario. The parcel
  table has no TOD district yet, so TOD keeps the baseline on every parcel
  there.
- The tool (`web/`) has a Scenario box for every county in place of
  Honolulu's program box. Its TOD scenario runs every Standard-pathway parcel
  plus the district parcels only TOD allows housing on: TOD rules inside a
  district, the Baseline outside. It starts at full approval
  (`SCENARIO_TOD_TIER`, PD-T and IPD-T alike), because the Base tier is the
  underlying zoning: it changes no policy, and gives less floor area than
  Bill 6 on some district parcels. Approval needs a 20,000 sq ft lot, so
  smaller ones keep their zoning (industrial lots have no housing, except up
  to 10 units in IMX-1 under PD-T), and its community benefits are not priced.
  The tier levers can still be moved. Its summary card shows each scenario's change from
  the Baseline at its default levers, on the same parcels. Bill 7, 201H and
  the pre-Ord. 26-7 rules are no longer in the tool; they stay in the engine
  and its tests.

### Stacking scenarios

TOD, Parking and Developer Fees change different things: TOD the envelope
near transit (and, in Honolulu, the pathway), Parking the parking ratio, Fees
the fees. So any of them can run at once. The challenge's official outputs
are still one scenario at a time; stacking is for exploring how policies
combine.

- `combineScenarios(ids, locality)` (`src/scenarios/scenarios.ts`) merges the
  setups: TOD's pathway, tier and benchmark; every scenario's levers, the
  lowest parking ratio where two set one; available only if every scenario
  is; the notes joined. `scenarioSetup` takes a list too. The order picked
  does not matter (`scenarioIds` sorts a stack into the scenarios' order),
  and none, or `["baseline"]`, is the baseline.
- Near transit outside Honolulu, the TOD benchmark sets parking at 0.5
  stalls per unit; with Parking also checked, the lower 0.5 is kept. In
  Honolulu, TOD's 0.9 and Parking's are the same.
  A lever the user or the run sets still wins over all of them.
- `runParcels(parcels, { scenario: ["tod", "parking"] })` and
  `node scripts/run-parcels.mjs <csv> --scenario tod,parking,fees` run a
  stack. `tod_rule` is reported whenever TOD is in the stack.
- **The tool:** the scenario cards are checkboxes. Baseline is all of them
  off, and clicking it clears the others. The levers load the stack's
  defaults (`defaultsFor(stack, county)`), and a lever the user locked keeps
  its value, as when switching scenarios. The parking warning is off while
  Parking is checked, and the TOD Density option shows while TOD is.
- **The summary card's change from Baseline, by part.** With two or more
  scenarios checked, or one with levers the user moved, the card splits the
  change into rows that add up to it, for units, units that pencil and
  homes in five years:
  - *Your levers*: today's rules with the user's levers, minus the
    Baseline (only when a lever is moved);
  - *each scenario alone*: that scenario with the user's levers, minus the
    row above (`rebaseLevers` moves the stack's defaults to that scenario's
    and keeps the user's moved levers);
  - *Together* (two or more scenarios): the stack's change minus the rows
    above, what the scenarios add combined beyond the sum of each alone. It can be negative or
    positive: TOD's bigger buildings may need fewer stalls with Parking
    checked, and a lot that pencils under either alone counts once
    together.

  Each row is another run of every parcel, so a stack of three runs up to
  four more; the tool keeps the last 16 runs (`MAX_CACHED_PASSES` in
  `web/src/lib/run-parcels.ts`).

## Where this sits

```
parcels (all four counties)
   │
   ▼
scenario layer      a scenario rewrites a parcel's rules and levers
   │                (src/scenarios)
   ▼
parcel engine       calcParcel(): the pro forma, feasibility (exists)
   │                (src/calculations, src/parcels.ts, src/feasibility.ts)
   ▼
production layer    feasibility → expected units started in 5 years
   │                (src/production)
   ▼
aggregation         county → state; baseline vs scenario
```

The parcel engine does not change shape. Each benchmark scenario becomes a
transformation of what the engine is given (a parcel, its county's rules,
and levers), so every county runs the same scenario code through the same
`current` pathway.

## Honolulu's pathways

Bill 7, TOD (PD-T / IPD-T), 201H, Standard and Waikīkī are Oʻahu law. They
stay in the engine as they are. Two of them are now scenarios (decided
2026-11-13): Honolulu's Standard pathway is its baseline (it is the same as
`current` there), and its TOD pathway is its TOD scenario. Bill 7, 201H and the
pre-Ord. 26-7 rules aren't scenarios and aren't in the tool. No refactor of
`calc-bill7`, `calc-tod`, `calc-h201` or `calc-standard` is needed.

## Scenarios

A scenario is data plus two small functions:

```ts
interface Scenario {
  id: ScenarioId; // "baseline" | "fees" | "parking" | "missing_middle" | "tod" | "adu"
  name: string;
  /** what it changes, for a policymaker */
  description: string;
  /** the parcels it can apply to; the rest keep the baseline result */
  applies(parcel: StatewideParcel, loc: Locality): boolean;
  /** the runs to try on an eligible parcel; the best one (highest RLV
   *  margin) is the parcel's result */
  runs(parcel: StatewideParcel, loc: Locality, a: ScenarioAssumptions): ScenarioRun[];
}

interface ScenarioRun {
  /** the county's rules as the policy would leave them */
  locality: Locality;
  parcel: Parcel;
  levers: Partial<SliderInputs>;
  /** "redevelop" = the whole-lot pro forma; "adu" = the ADU add-on */
  kind: "redevelop" | "adu";
}
```

Rewriting a copy of the county's `Locality` (not the engine) keeps each
policy readable as a rule change: "parking minimum 0", "fees × 0.5". Each
copy is registered under a derived id (`hi-maui~parking`) so the engine
reads it the way it reads any county.

**Which scenarios:** the baseline plus fees, parking and transit-oriented
density, the three the challenge requires. All of them run on parcels in zones
that allow multi-family housing. ADUs and missing middle are set aside for now;
their designs stay below in case they come back.

### Baseline

Current zoning in every county, as the configs set it: `current` with
`DEFAULT_INPUTS.current`. The parcels it covers are those whose zone allows
multi-family by right (the zones the configs list). Production is calibrated
to recent permits (see Production). Single-family production is not modeled,
and the results have to say so.

### 1. Development fee reduction

The shared assumption is $50,000 per unit in fees. Two versions, both
reported:

- **Benchmark:** the baseline's fee lines are replaced by $50,000 per unit,
  and the scenario by $25,000. Comparable with other submissions.
- **Hawaiʻi fees:** each county's modeled fees (building permit, plan review,
  sewer, water, park, grading, the rest of `SoftCostBreakdown`) × 0.5.
  Shows that modeled Hawaiʻi fees are often well under or over $50,000.

Built: `fee_scale` (default 1) on the fee lines in `calcSoftCosts`, and
`fee_per_unit`, which sets their total. Construction management (3% of hard
cost), the only soft cost that isn't a fee, is never scaled.

**What "fees" covers.** Every line of the model's soft costs but
construction management, all from each county's own schedules: building
permit and plan review, environmental assessment, sewer, water facilities
charge and meter, park dedication (fee in lieu at the land cost), site
permits (grubbing, grading, stockpiling), occupancy and utility permits, and
Honolulu's TOD zoning application and special district fees. School impact
fees are $0 in every county (a team choice), and no county charges a traffic
impact fee in the model. Design, legal and insurance costs aren't modeled
separately.

**County fees against the benchmark.** On a typical parcel the counties'
fees come to about $19,000 a unit in Honolulu, $21,000 on Kauaʻi, $28,000
in Hawaiʻi County and $33,000 on Maui (where park dedication is most of
it), all under the challenge's $50,000.

**Statewide (November 27, 2026), units on parcels rated strong:**

| Fee source | Run | Honolulu | Hawaiʻi | Kauaʻi | Maui |
| --- | --- | --- | --- | --- | --- |
| County fees | Baseline | 613,594 | 17,170 | 0 | 283,169 |
| County fees | Fees halved | 1,177,237 | 22,388 | 0 | 298,999 |
| $50,000 per unit | Baseline | 52,679 | 6,570 | 0 | 218,515 |
| $50,000 per unit | $25,000 per unit | 564,829 | 17,170 | 0 | 297,153 |

These include the November 2026 package changes ([DISCLOSURES](../DISCLOSURES.md)),
without R-5 (single-family), and with market rents aging 0.5 points a year
(see [Aging](../model/simulator-logic.md#aging)). Aging lowers only the
levered IRR and equity multiple, not return on cost or land value. Honolulu's
B-1 and B-2 lots must also build nonresidential space with their housing (ROH
§ 21-5.50-1(c)), which takes Honolulu's Baseline from 760,434 to 613,594
(B-2 alone from 190,709 to 44,846). At a
1-point drag the county-fee Baseline was 366,399 in Honolulu and 227,732 on
Maui; with no drag, 994,674 and 296,641. Hawaiʻi and Kauaʻi don't change.

### 2. Parking requirement reduction

**As built (December 6, 2026):** every parcel in every county builds 0.9
stalls per unit (the `parking_ratio` lever), the average for Honolulu
rentals approved through discretionary review since 2021 (Hawaiʻi
Appleseed, *Stalled*, 2025, Table 4; ministerial Bill 7 rentals averaged
0.27). The defaults it replaces are Honolulu's 0.95, Maui's 1 per studio or
one-bedroom, Hawaiʻi County's 1.25 (1 in CDH) and Kauaʻi's 2. The dashboard
runs Honolulu at 0.95 on every parcel; the statewide runs leave Honolulu's
§ 21-6.20(a) parcels at 0 in the Baseline, so there this scenario adds
stalls on them.

**Before, not kept:** each county's minimum halved (the `parking_scale`
lever at 50%, December 4 to 6, 2026), and a flat 0.5 stalls per unit
before that.

**First design, not built:** minimums to 0, with developers building a
market ratio by county. A flat 0.5 stalls per unit stood in for it until
December 4, 2026.

### 3. Missing middle (set aside for now)

2 to 6 units on parcels zoned single-family, up to 3 stories; setbacks and
coverage do not bind (the spec allows this).

- Runs `current` at 2, 3, 4, 5 and 6 units, height 3 stories (35 ft), and
  keeps the run with the best margin.
- Coverage and yards are lifted: the run's zone is a copy with
  `lot_coverage: 1` and no `yards`, `setback: 0`.
- Low-rise construction: walk-up wood frame, so a lower `hard_cost_per_sqft`
  than the mid-rise default and no elevator; an assumption, varied.
- The lot has a house on it, so the land cost is the parcel's **total**
  assessed value (land + building) plus demolition, not land alone.
- Net new units = units built − 1 (the house removed).

Engine changes:
- Single-family zones in each county config, tagged `single_family: true`
  with `residential_permitted: false`, so the baseline skips them and this
  scenario finds them. Today Honolulu's R-5 is listed with
  `residential_permitted: false` (ROH Table 21-5.1) and the rest are not
  listed; the baseline leaves both out as not modeled.
- Land cost from the parcel's assessed value, not the flat `land_cost` per
  sqft: `landCostPerSqft(parcel, "total")` in `src/scenarios/parcels.ts`,
  passed as `land_cost`. Every calculator multiplies `land_cost` by the lot
  area, so this needs no engine change. Every scenario uses it ("land" for
  vacant or underused lots), so the baseline is judged the same way.
- A `max_units` lever on `current` (it already takes a unit cap internally).

### 4. Transit-oriented density

The transit stops, parcel distances and benchmark rule are Phillip Lee's work.

- **Major transit stop:** a rail station, or a bus stop with service every
  15 minutes or better at peak. Only Oʻahu has rail; on the neighbor islands
  the few frequent bus corridors qualify, so the scenario adds little there,
  which is itself a finding.
- **Where the bus test comes from:** one route every 15 minutes or better at
  peak matches California's "high-quality transit corridor" (Cal. Pub. Res.
  Code § 21155(b): fixed-route bus service at intervals no longer than 15
  minutes in peak commute hours). California's "major transit stop" is
  different: a rail or bus rapid transit station, or the intersection of two
  or more major bus routes each running every 20 minutes or better in both the
  morning and afternoon peaks (§ 21064.3(c); 20 minutes since 2025, 15
  before). The definition was built on these two statutes (Phillip Lee,
  2026-11-30). This rule counts only the weekday morning peak (7:00 to
  8:59 AM), by choice, where both statutes also count the afternoon peak;
  and the all-routes
  rule (adding every route at a stop) follows neither statute: no
  neighbor-island hub would qualify under § 21064.3(c). The statute text was
  read from california.public.law on 2026-11-30 and is still to be checked
  against the official code
  ([§ 21064.3](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=PRC&sectionNum=21064.3),
  [§ 21155](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=PRC&sectionNum=21155)).
- **Threshold:** ½ mile, the distance the Federal Transit Administration
  treats as a transit stop's walking catchment, about a 15-minute walk at
  2 mph ([Final Policy Statement on the Eligibility of Pedestrian and Bicycle
  Improvements, 76 FR 52046, Aug. 19, 2011](https://www.federalregister.gov/documents/2011/08/19/2011-21273/final-policy-statement-on-the-eligibility-of-pedestrian-and-bicycle-improvements-under-federal)).
  California uses the same distance for parking near major transit stops
  (AB 2097, Gov. Code § 65863.2). ¼ mile is a sensitivity case.
- **Within it:** height × 1.5 (at least 65 ft), FAR × 2 and a lot-area-per-unit
  density cap × 2, parking minimum 0 with the market ratio as above. Applies
  to zones already allowing multi-family. Single-family zones near stops are
  left out while missing middle is set aside.
- **Where the multipliers come from.** They are the team's assumption,
  chosen to fall within other states' TOD laws, mostly California's and
  Washington's (Phillip Lee, 2026-11-30):
  - *Height × 1.5:* one rule that works everywhere in Hawaiʻi. Honolulu's own
    TOD districts allow 2 to 3 times the zoned height.
  - *65 ft minimum:* California SB 79 (Stats. 2025, ch. 512; Gov. Code
    §§ 65912.155–65912.162; in effect July 1, 2026), which sets the minimum height,
    density and FAR a city must allow near transit. 65 ft is its middle
    height:

    | Location | Height | Density | FAR |
    | --- | --- | --- | --- |
    | Tier 1, within ¼ mile | 75 ft | 120 homes/acre | 3.5 |
    | Tier 1, ¼–½ mile (cities of 35,000+) | 65 ft | 100 homes/acre | 3.0 |
    | Tier 2, within ¼ mile | 65 ft | 100 homes/acre | 3.0 |
    | Tier 2, ¼–½ mile (cities of 35,000+) | 55 ft | 80 homes/acre | 2.5 |
    | Within 200 ft of a station | +20 ft | +40 homes/acre | +1.0 |

  - *FAR × 2:* Washington's 3SHB 1491 (Laws of 2025, ch. 267, effective
    July 27, 2025) makes cities allow an average FAR of at least 3.5 within
    ½ mile of rail and 2.5 within ¼ mile of bus rapid transit (3.0 where a
    city exempts some bus areas). Honolulu's apartment zones are around 1
    to 2, so doubling lands near Washington's range.
  - *Density × 2:* so the extra height and FAR become more homes where the
    code caps units by lot area.

  The figures were checked against ABAG's SB 79 summary ([April 2026](https://abag.ca.gov/sites/default/files/documents/2026-04/SB79-Summary-040826.pdf))
  and the Washington House's [final bill report on 3SHB 1491](https://lawfilesext.leg.wa.gov/biennium/2025-26/Pdf/Bill%20Reports/House/1491-S3%20HBR%20FBR%2025.pdf);
  the within-200-ft row is 95 ft, 160 homes/acre and FAR 4.5 at Tier 1 stops
  and 85 ft, 140 and 4.0 at Tier 2. These are the agencies' summaries of the
  enacted bills; the statutes themselves are Gov. Code §§ 65912.155–65912.162
  (California) and chapter 267, Laws of 2025 (Washington).

In the TOD scenario, Honolulu runs only the city's own TOD rules (PD-T and
IPD-T); the benchmark applies to the other counties (see below). On Oʻahu
the benchmark runs only when asked (`--honolulu-tod benchmark`), for testing
locally.

Parcel data needs a distance to the nearest major stop. This is in place for
rail and bus:

- `src/scenarios/transit.ts` holds the 21 Skyline stations with their
  segments and opening dates. Which count follows the horizon: 13 are open
  today, 19 by 2031, and the last two have no date.
- `src/scenarios/gtfs.ts` finds frequent bus stops in a GTFS feed;
  `scripts/bus-stops.mjs` runs it on TheBus, Maui Bus and Kauaʻi Bus, and
  adds Hele-On's stops counted from its 2026 PDF timetables
  (`scripts/heleon-timetables.py`, `scripts/inputs/heleon_peak_stops.csv`).
  On a weekday (2026-11-18), 372 Oʻahu stops have one route every 15 minutes
  or better in the 7–9 AM peak; Maui, Kauaʻi and Hawaiʻi County have none.
  Counting all routes together (the sensitivity rule), Oʻahu has 826, Maui 5,
  Kauaʻi 3 and Hawaiʻi County 1 (Moʻoheau Bus Terminal in Hilo), all transit
  hubs where hourly routes meet. (Hele-On's 2024 GTFS feed gave Hawaiʻi
  County 8.)
- `scripts/transit-distances.mjs` fills `transit_distance_mi` from the
  statewide parcel layer: 51,200 Oʻahu parcels lie within ½ mile of a major
  stop under the main rule, 7,233 of them within ½ mile of a station
  (2,053 within ¼ mile).
  Under the all-routes rule the count is 92,762 on Oʻahu (over half its
  171,953 parcels), 1,303 on Maui, 1,256 on Kauaʻi and 603 in Hilo.
  `--centroids data/parcel_centroids.csv` reads the parcels' centroids from
  the downloaded parcel layer instead of the State's map service.

So the TOD scenario adds next to nothing on the neighbor islands under the
main rule, as expected.

**The TOD scenario in statewide runs** (`runParcel`,
`scripts/run-parcels.mjs --scenario tod`) matches the map:

- **Honolulu** runs only the city's own rules. A parcel in a TOD special
  district runs the TOD pathway at full approval; its district fields
  (`tod_regime`, `station_area`, `tod_precinct`, `slu_urban`,
  `tod_map_bonus_height`) are joined by TMK from the Oʻahu TOD parcel file
  (`web/public/data/parcels-tod.json`, `--tod-districts`), whose TMKs lack the
  county digit. District parcels on industrial land run too, since IPD-T
  allows housing there. Every other Honolulu parcel keeps its baseline
  result; no transit distance applies on Oʻahu.
- **Maui, Hawaiʻi and Kauaʻi** run the benchmark rule (`src/scenarios/tod.ts`)
  on a parcel within the threshold of a major stop, on a zone that allows
  multi-family housing: its baseline pathway with the benchmark envelope
  (`todBenchmarkLevers`): height × 1.5 (at least 65 ft), FAR × 2, a
  lot-area-per-unit cap × 2, parking at the market ratio. Their stops are
  each county's transit hub (below) and its all-routes bus stops
  (`todScenarioStops`), so the parcel table's distances come from
  `transit-distances.mjs --bus-rule scenario`; a parcel within ½ mile of
  either kind gets the benchmark.

**The neighbor islands' TOD areas.** Hawaiʻi law now defines where TOD
goes. Act 159 (SLH 2025, HB 1409, approved June 3, 2025; HRS § 226-63(d))
defines a county-designated TOD area as "a geographic area designated by a
county for transit-oriented development by an adopted ordinance, plan, or
resolution" that "generally consists of lands within a one-half-mile radius
of a transit hub or transit station"; there is no bus-frequency test. The
same Act calls a TOD area with an allowed FAR of at least 4.0 (6.0 within ½
mile of a mass transit station, 7.0 within ¼ mile) and ministerial permits
"transit-supportive density", the standard for State incentives.

No county has delineated its TOD areas yet: the TOD Council's working group
was consulting the counties through May 2026, with a report-out planned for
July 17, 2026 (2025 TOD Council annual report, § 2.6.2). So the scenario
takes ½ mile around each county's open transit hub that the State TOD
Strategic Plan's project list names as a TOD area (TOD Council materials,
July 17, 2026, Appendix A), listed in `NEIGHBOR_ISLAND_HUBS`
(`src/scenarios/transit.ts`):

| County | Hub | State plan projects | Location |
| --- | --- | --- | --- |
| Maui | Central Maui Transit Hub, Kahului (opened November 2024) | M-02, M-03 | Maui Bus stop "Kahului Transit Center" |
| Kauaʻi | Eiwa Street Transit Center, Līhuʻe | K-17, K-18 (Līhuʻe Town TOD Infill) | Kauaʻi Bus Eiwa Street stops |
| Hawaiʻi | Moʻoheau Bus Terminal, Hilo | H-03 to H-17 (Hilo TOD projects) | 329 Kamehameha Ave (Census geocoder) |

The planned Kona, Keaʻau and Pāhoa hubs (H-09, H-01, H-02) have no site yet,
so they are left out; West Maui and South Maui have corridor plans but no
hub. When the counties adopt TOD area maps, they should replace these
circles.

**The State's TOD Pilot Areas.** OPSD's TOD infrastructure financing study
(HR&A Advisors, 2022–2024) has one pilot area per county, chosen by the
counties; its Deliverable 1 (November 2022) maps them. The scenario adds all
three neighbor-island areas (`src/scenarios/tod-areas.ts`):

| County | Pilot area | How the study defines it | In the model |
| --- | --- | --- | --- |
| Maui | Kaʻahumanu Avenue Community Corridor | 2.5 miles along Main Street and Kaʻahumanu Avenue, South High Street to Hāna Highway, and the land within ½ mile (Figure 3, 2,029 acres) | ½ mile from the line `KAAHUMANU_CORRIDOR`, traced along Maui Bus's route shapes on the avenue (2.56 miles) |
| Kauaʻi | Līhuʻe Town Core | 195 acres around the Līhuʻe Civic Center and the Eiwa Street Transit Center, with arms up Kūhiō Highway and down Rice Street (Figure 5) | the outline `LIHUE_TOWN_CORE`, traced from Figure 5 and placed by the transit center and the scale bar (190 acres); a parcel whose point is inside is in |
| Hawaiʻi | Ane Keohokalole Highway Corridor, Kailua-Kona | "the 2.9-mile Ane Keohokalole Highway ... from Palani Road to Hina Lani Street"; the map shades 13,090 acres from the Kona airport to Kailua-Kona (Figure 7) | ½ mile from the highway, as for Maui's corridor, rather than the 13,090-acre region, which is not a walkable TOD area; the line `ANE_KEOHOKALOLE_CORRIDOR` is the highway in TIGER/Line 2024 roads (3.0 miles) |

The study gives the areas as maps only, so both shapes are approximate (tens
of metres); the corridor's buffer and the traced outline come within 10% of
the study's acreage.

The scenario adds the all-routes stops to the hubs: a parcel within ½ mile
of a hub or of a stop where all routes together run every 15 minutes at the
morning peak gets the benchmark, as does one in a pilot area. The hubs follow Hawaiʻi law; the all-routes
stops follow the team's transit test (Phillip Lee) and reach the busy stops
away from the hubs: Piʻilani Village, the Kahului shopping center stops and
Māʻalaea Harbor on Maui, and Kukui Grove, Kūhiō Medical Center and Kauaʻi
Community College on Kauaʻi. In Hilo, Moʻoheau is both.

Each run records which rule applied (`tod_rule`). `--tod-threshold 0.25` runs
the sensitivity case. `--honolulu-tod benchmark` runs the benchmark on every
Oʻahu parcel near a stop instead, districts included; it is only for
comparing the two rules when testing locally.

Statewide run (2026-12-01), on `data/parcels_statewide_scenario_tod.csv`:

| County | Parcels under a TOD rule | Units, baseline → TOD | Strong parcels |
| --- | --- | --- | --- |
| Honolulu (city's rules) | 2,801 district parcels | 1,615,900 → 2,298,853 (+682,953) | 1,944 → 2,608 |
| Hawaiʻi (benchmark: Hilo hub, Ane Keohokalole corridor) | 557 | 157,439 → 180,772 (+23,333) | 301 → 483 |
| Maui (benchmark: Kaʻahumanu corridor, Kahului hub, all-routes stops) | 165 | 328,642 → 393,054 (+64,412) | 504 → 515 |
| Kauaʻi (benchmark: Līhuʻe Town Core, Līhuʻe hub, all-routes stops) | 1,614 | 43,700 → 51,134 (+7,434) | 0 → 0 |

Without the pilot areas, Maui reaches 97 parcels (+51,486 units), Kauaʻi
1,607 (+7,315) and Hawaiʻi County 524 (+10,773, all in Hilo); with the hubs
alone, Maui 53 (+33,330) and Kauaʻi 878 (+2,929). The Kona corridor adds 33
parcels, +12,560 units. Most of the Līhuʻe Town Core already lies within
½ mile of the Eiwa Street hub; the Kaʻahumanu corridor adds Wailuku.

No neighbor-island parcel gets fewer units. On Oʻahu, 661 district parcels
get fewer units under the city's TOD rules than under the baseline (for
example IPD-T lots that cannot get approval, which lose the baseline's
open-space bonus); that comes from the TOD pathway, not the transit data.

The neighbor-island totals equal the map's. Honolulu's differ from the map's
(+804,931 units on its files): the statewide table takes lot sizes from the
public parcel layer, which differ by more than 1% on 861 of the district
parcels, and 4 district parcels are not in it; the map uses the cleaned Oʻahu
files.

**Two density options outside Honolulu** (`TodDensity` in
`src/scenarios/tod.ts`; the dashboard's TOD Density control,
`run-parcels.mjs --tod-density`):

- *FAR & density × 2* (default): the team's benchmark above.
- *FAR 4.0 (Act 159)*: Hawaiʻi's "transit-supportive density", development
  standards that allow an FAR of at least 4.0 in a county-designated TOD
  area (Act 159, SLH 2025; HRS § 226-63(d)). The FAR becomes 4.0, or today's
  where that is higher, and the unit cap gives way to it, so a zone that
  caps units by lot area (every Hawaiʻi County and Kauaʻi zone here) builds
  whatever FAR 4.0 holds. Act 159's higher figures near mass transit
  stations (6.0 and 7.0) do not apply off Oʻahu.

Height × 1.5 (at least 65 ft) and parking at 0.5 per unit are the same in
both. The two differ most where zones cap units rather than FAR. On Maui,
whose zones near the hubs set an FAR (B-2 2.0, A-2 0.9, B-3 4.0), FAR 4.0 is
the same as × 2 for B-2 and gives less than × 2 on the 13 B-3 lots.

Statewide (2026-12-01), each county's total units:

| County | Baseline | FAR & density × 2 | FAR 4.0 (Act 159) |
| --- | --- | --- | --- |
| Maui | 328,642 | 393,054 (+64,412) | 375,795 (+47,153) |
| Hawaiʻi | 157,439 | 180,772 (+23,333) | 382,025 (+224,586) |
| Kauaʻi | 43,700 | 51,134 (+7,434) | 179,561 (+135,861) |

Strong parcels barely move between the two (Hawaiʻi 483 and 485, Maui 515
and 515, Kauaʻi none): the extra capacity is mostly on lots that do not
pencil either way. No parcel gets fewer units than its baseline under
either option.

**In the web map** the TOD scenario differs by county:

- **Honolulu** keeps the city's own TOD rules: PD-T and IPD-T at full
  approval inside the TOD special districts, today's zoning everywhere else.
  The benchmark is not applied on Oʻahu.
- **Maui, Hawaiʻi and Kauaʻi** have no TOD code, so the benchmark applies
  in the State's TOD Pilot Areas and within ½ mile of the county's transit
  hub or an all-routes stop (above): 165 parcels on Maui, 557 in Hawaiʻi
  County (Hilo and Kona) and 1,614 on Kauaʻi. `scripts/add-map-transit.mjs` adds each parcel's distance and hub
  (`transit_distance_mi`, `transit_stop`) to the county's map file; the
  dashboard gives those parcels `todBenchmarkLevers`, keeping a parking ratio
  the user set and applying the height and FAR levers' changes to the
  benchmark's limits. The parcel card names the hub.

First run, on `parcels_statewide.csv` with `transit_distance_mi` filled
(2026-11-27): 7,989 Oʻahu parcels take the benchmark at ½ mile (6,513 at
¼ mile), mostly A-2, BMX-3, B-2 and A-1; none elsewhere. On those parcels the
units the envelope holds roughly double (1.04 to 2.09 million; median parcel
× 1.89), and 4,908 parcels move to a "strong" verdict. Two limits: every one
of these parcels runs on the default land cost (no assessed values yet), and
these are capacity and feasibility counts, not five-year production, which
needs the take-up layer (`pdev/`).

Rerun (2026-11-30), with the county yard fix and the current engine (rent
aging 0.5%, the B-1/B-2 rule), and Hele-On's 2026 timetables:

| Rule | County | Parcels reached | Units, baseline → TOD | Strong parcels, baseline → TOD |
| --- | --- | --- | --- | --- |
| Main | Oʻahu | 7,988 | 1,041,614 → 2,087,728 | 1,867 → 6,145 |
| All routes | Oʻahu | 9,907 | 1,277,341 → 2,612,352 | 1,893 → 7,622 |
| All routes | Hawaiʻi (Hilo) | 524 | 10,787 → 21,560 | 256 → 407 |
| All routes | Kauaʻi | 1,184 | 6,037 → 12,074 | 0 → 0 |
| All routes | Maui | 97 | 51,448 → 102,934 | 91 → 95 |

No parcel gets fewer units under the benchmark. More parcels are strong at
baseline than in the first run because of the lower rent aging.

### 5. ADUs (set aside for now)

One ADU on parcels with a single-family house; 600 sqft or more, detached or
attached; no added parking.

This is not a redevelopment, so it gets its own small pro forma
(`calcAdu`, `kind: "adu"`):

- cost: 600 sqft × an ADU hard cost per sqft, plus the county's fees for one
  unit (building permit, sewer, water), plus soft costs;
- value: the ADU's rent at the county's market rent, capitalized;
- feasible when value ≥ cost × (1 + a homeowner hurdle).

Every county already allows some form of ADU or ʻohana unit today, so the
baseline must include the ADUs current rules allow, and the scenario's gain
is the change (size floor, parking, owner-occupancy, lot-size limits).
Homeowner take-up is low and uncertain, so ADUs get their own take-up rate
with a wide range.

## Production: from feasibility to units

A teammate owns the estimated housing production formula. This section is a
starting point and may change with that work.

The engine says whether a project pencils, not whether it gets built. Over
five years only some feasible parcels redevelop.

For each parcel and scenario:

```
margin   = residual land value / current property value
P(start within 5 years) = base_rate[county, kind] × curve(margin)
expected units = P × net new units
```

- `curve` is logistic around a margin of 1 (a developer can pay what the
  owner would accept): near 0 well below, near 1 well above. Its steepness is
  an assumption, varied.
- `base_rate` is calibrated once per county so the **baseline** reproduces
  recent permitted multi-family units over five years. Scenarios then move
  units only through the margin, never the calibration.
- If ADUs or missing middle come back, those parcels (owner-held houses) get
  their own base rates, calibrated where the county has recent ADU permits
  and an assumption where it does not.

**Housing outcome:** units started (permitted) within five years. Permits
are what the calibration target counts, and the model's 18 months of
permitting plus 12 of construction would push many completions past year
five.

Expected values, not parcel predictions: the challenge deprioritizes parcel
precision, and the output says so.

## Sensitivity

- **Drivers:** one-at-a-time swings of the assumptions most likely to move
  results (hard cost, rent, cap rate, interest rate, market parking ratio), so
  the deck and the comparison paper can say what moves each scenario. The
  challenge asks how sensitive results are to key inputs.
- **What the model cannot tell:** demand limits (absorption across many
  projects at once), construction labor capacity, infrastructure (sewer and
  water capacity, which binds on the neighbor islands), land assembly,
  community opposition, and price effects of the new supply. Written up per
  scenario.

## Data the layer needs

A statewide parcel table, one row per parcel, with: county (locality id),
TMK, lot area, zone, height limit, land and building assessed values, and
distance to the nearest major transit stop. Plus recent permitted units by
county for the calibration. Existing use and units are only needed to find
single-family houses, so they can wait while ADUs and missing middle are set
aside.

Raw data stays out of the repo (`data/` is ignored); a script fetches and
cleans it, and `data/sample/` holds a small sample so tests and the demo run
from a clean checkout. Provenance goes in `docs/DATA_PROVENANCE.md`.

## Code layout

```
src/scenarios/
  scenarios.ts       built: the four scenarios, scenarioSetup(), the draft settings
  types.ts           Scenario, ScenarioRun, ScenarioAssumptions, StatewideParcel
  baseline.ts        fees.ts  parking.ts  missing-middle.ts  tod.ts  adu.ts
  derive.ts          copy a Locality with rule changes, under a derived id
  index.ts           SCENARIOS registry
src/production/
  takeup.ts          curve(), base rates, calibration
  run.ts             runScenario(parcels, scenario, draw) → ParcelResult[]
  aggregate.ts       county and state totals, deltas vs baseline
  sensitivity.ts     one-at-a-time swings of each assumption
src/calculations/
  calc-adu.ts        the ADU pro forma
```

`missing-middle.ts`, `adu.ts` and `calc-adu.ts` wait until those scenarios come
back.

Engine changes, all small and opt-in (defaults leave every current result
unchanged): `fee_scale` and `fee_per_unit`. If missing middle or ADUs come back:
`max_units` on `current`; `single_family` zone tag and single-family zones in
the configs; `calcAdu`.

## Tests

- each scenario's transformation: the derived rules are what the policy says
  (parking 0, fees halved, ½-mile eligibility);
- direction: on a fixed set of parcels, fee and parking cuts never lower
  feasible units; TOD only changes parcels inside the threshold;
- calibration: the baseline reproduces its target in each county;
- aggregation: county totals sum to the state;
- a clean-checkout run on `data/sample/`.

## Order of work

Seven weeks to December 16, 2026.

1. Parcel table and sample for all four counties; land cost from assessed
   value. Done: `src/scenarios/parcels.ts`, `data/sample/parcels.csv`.
2. Production layer and aggregation with the baseline; calibrate. A teammate
   owns the production formula.
3. Fees and parking, the two cheapest scenarios (their levers mostly exist).
4. TOD, the third benchmark: distance to the nearest major stop for each
   parcel.
5. Sensitivity.
6. The Oʻahu policy variants beside the benchmarks, as time allows.
7. Tool UI in `web/`, docs, deck and video on the results.

## Decisions

- **Housing outcome:** homes permitted within five years, the outcome the
  curve is fitted on. The tool's card shows the share of them finished
  within the five years (× 0.728); see
  [MODEL_AND_ASSUMPTIONS.md](../MODEL_AND_ASSUMPTIONS.md#purpose-and-scope).
- **Fee scenario:** both versions, each county's own fees and the $50,000
  benchmark, chosen with the tool's Fee Basis lever.
- **Parking:** one ratio, 0.9 stalls per unit, in every county, in place of
  market ratios by county ([§ 2](#2-parking-requirement-reduction)).
- **Current property value:** each lot's 2026 assessed land and building
  value where published (Honolulu, Maui, Hawaiʻi County); the county's land
  cost on Kauaʻi, which publishes none ([PDEV.md](PDEV.md)).
