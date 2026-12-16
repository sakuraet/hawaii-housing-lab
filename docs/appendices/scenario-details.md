# Appendix F: Scenario details

Detail behind section 4 of the [overview](../MODEL_AND_ASSUMPTIONS.md#4-scenarios) that it doesn't repeat: the sources behind the TOD rule, the neighbor islands' TOD areas and runs, the fee and parking scenarios' history, the scenarios set aside, and the decisions made. Taken from the team's scenario design note; dated figures are from the run named.

## Fee reduction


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
(see [Aging](pro-forma-details.md#aging-the-full-derivation)). Aging lowers only the
levered IRR and equity multiple, not return on cost or land value. Honolulu's
B-1 and B-2 lots must also build nonresidential space with their housing (ROH
§ 21-5.50-1(c)), which takes Honolulu's Baseline from 760,434 to 613,594
(B-2 alone from 190,709 to 44,846). At a
1-point drag the county-fee Baseline was 366,399 in Honolulu and 227,732 on
Maui; with no drag, 994,674 and 296,641. Hawaiʻi and Kauaʻi don't change.

## Parking reduction

The tool runs Honolulu's Baseline at 0.95 stalls per unit on every parcel, but the statewide runs leave Honolulu's § 21-6.20(a) exempt parcels at 0 stalls in the Baseline, so there the 0.9 scenario adds stalls on them.

**Before, not kept:** each county's minimum halved (the `parking_scale`
lever at 50%, December 4 to 6, 2026), and a flat 0.5 stalls per unit
before that.

**First design, not built:** minimums to 0, with developers building a
market ratio by county. A flat 0.5 stalls per unit stood in for it until
December 4, 2026.

## Transit-oriented density

The transit stops, parcel distances and benchmark rule are Phillip Lee's work.

### Definitions and sources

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
  2026-11-30). On the neighbor islands a stop counts if it passes in either
  weekday peak, the morning (7:00 to 8:59 AM) or the afternoon (3:00 to
  5:59 PM), where § 21064.3(c) asks for both (see [Either
  peak](#either-peak-on-the-neighbor-islands)). Oʻahu's counts, which the
  scenario does not use, are morning only. The all-routes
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

### Stops and parcels reached

- `src/scenarios/gtfs.ts` finds frequent bus stops in a GTFS feed;
  `scripts/bus-stops.mjs` runs it on TheBus, Maui Bus and Kauaʻi Bus, and
  adds Hele-On's stops counted from its 2026 PDF timetables
  (`scripts/heleon-timetables.py`, `scripts/inputs/heleon_peak_stops.csv`).
  On a weekday (2026-11-18), 372 Oʻahu stops have one route every 15 minutes
  or better in the 7–9 AM peak; Maui, Kauaʻi and Hawaiʻi County have none.
  Counting all routes together, Oʻahu has 826, and the neighbor islands, in
  either peak (2026-12-16), Maui 7, Kauaʻi 3 and Hawaiʻi County 1 (Moʻoheau
  Bus Terminal in Hilo), all places where hourly routes meet. (Hele-On's 2024 GTFS feed gave Hawaiʻi
  County 8.)
- `scripts/transit-distances.mjs` fills `transit_distance_mi` from the
  statewide parcel layer: 51,200 Oʻahu parcels lie within ½ mile of a major
  stop under the main rule, 7,233 of them within ½ mile of a station
  (2,053 within ¼ mile).
  Under the all-routes rule in the morning peak the count is 92,762 on Oʻahu (over half its
  171,953 parcels), 1,303 on Maui, 1,256 on Kauaʻi and 603 in Hilo.
  `--centroids data/parcel_centroids.csv` reads the parcels' centroids from
  the downloaded parcel layer instead of the State's map service.

### Neighbor-island TOD areas and runs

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
of a hub or of a stop where all routes together run every 15 minutes through
the morning or the afternoon peak gets the benchmark, as does one in a pilot area. The hubs follow Hawaiʻi law; the all-routes
stops follow the team's transit test (Phillip Lee) and reach the busy stops
away from the hubs: Piʻilani Village, the Kahului shopping center stops,
Māʻalaea Harbor, Lahaina Cannery Mall and Whalers Village on Maui, and Kukui Grove, Kūhiō Medical Center and Kauaʻi
Community College on Kauaʻi. In Hilo, Moʻoheau is both.

Each run records which rule applied (`tod_rule`). `--tod-threshold 0.25` runs
the sensitivity case. `--honolulu-tod benchmark` runs the benchmark on every
Oʻahu parcel near a stop instead, districts included; it is only for
comparing the two rules when testing locally.

Statewide run (neighbor islands 2026-12-16 with either peak, Honolulu
2026-12-01), on `data/parcels_statewide_scenario_tod.csv`:

| County | Parcels under a TOD rule | Units, baseline → TOD | Strong parcels |
| --- | --- | --- | --- |
| Honolulu (city's rules) | 2,801 district parcels | 1,615,900 → 2,298,853 (+682,953) | 1,944 → 2,608 |
| Hawaiʻi (benchmark: Hilo hub, Ane Keohokalole corridor) | 557 | 157,439 → 180,772 (+23,333) | 301 → 483 |
| Maui (benchmark: Kaʻahumanu corridor, Kahului hub, all-routes stops) | 204 | 328,642 → 423,241 (+94,599) | 504 → 532 |
| Kauaʻi (benchmark: Līhuʻe Town Core, Līhuʻe hub, all-routes stops) | 1,614 | 43,700 → 51,134 (+7,434) | 0 → 0 |

#### Either peak on the neighbor islands

Until December 16, 2026 the scenario counted the morning peak only. Now a
stop qualifies if all its routes together run 4 or more buses in every hour
of the morning peak (7:00 to 8:59 AM) or in every hour of the afternoon peak
(3:00 to 5:59 PM). Hours are not mixed across the two. Both rules on the same
schedules (2026-12-16):

| County | Stops, morning → either | Parcels | Units added by TOD | Strong parcels under TOD | Finished homes in five years |
| --- | --- | --- | --- | --- | --- |
| Maui | 5 → 7 | 165 → 204 | 64,412 → 94,599 | 515 → 532 | 1,486 → 1,670 |
| Hawaiʻi | 1 → 1 (afternoon not counted) | 557 → 557 | 23,333 → 23,333 | 483 → 483 | 50 → 50 |
| Kauaʻi | 3 → 3 | 1,614 → 1,614 | 7,434 → 7,434 | 0 → 0 | 20 → 20 |

The two new stops are both in West Maui, each at exactly 4 buses in its
quietest afternoon hour:

| Stop | Parcels | Units, baseline → TOD | Strong, baseline → TOD |
| --- | --- | --- | --- |
| Whalers Village, Kāʻanapali | 14 (hotel and A-2 zones) | 25,637 → 51,770 (+26,133) | 13 → 14 |
| Lahaina Cannery Mall | 25 (A-1, A-2 and B-2) | 2,590 → 6,644 (+4,054) | 9 → 25 |

What to keep in mind:

- **Most of the gain is on resort land.** Whalers Village's 14 lots add 87%
  of the units. They hold large hotels and condominiums today, so this is
  zoning capacity more than likely housing.
- **Lahaina.** The 25 lots are around an area the August 2023 wildfire
  burned. The model knows nothing of rebuilding rules or timing there.
- **The schedule is a detour schedule.** Maui Bus's feed has carried the
  Kahana Bridge detour since 2026-12-02. With each stop right at 4 buses, one
  trip fewer would drop it; rerun when the regular schedule returns.
- **The afternoon window.** 3 to 5 PM and 4 to 6 PM give Maui the same two
  stops. On Kauaʻi, 4 to 6 PM would add Kapaʻa Skate Park (5 buses an hour):
  1,687 parcels and +7,758 units, still none strong.
- **Hawaiʻi County is morning only.** Hele-On's 2026 PDF timetables were
  counted for 7:00 to 8:59 AM. In its 2024 GTFS feed, 5 stops passed from 3
  to 6 PM, all of which also passed in the morning.

`node scripts/bus-stops.mjs --peak 7-9` gives the morning-only rule.

No single neighbor-island route runs more than 2 buses an hour at these
stops; they pass only with all routes added together. With no bus stops at
all, only the hubs and pilot areas, TOD reaches 121 Maui parcels (+46,256
units), 885 on Kauaʻi (+3,048) and the same 557 in Hawaiʻi County.

The breakdown below is from the morning-only run of 2026-12-01:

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

Statewide (2026-12-16, either peak), each county's total units:

| County | Baseline | FAR & density × 2 | FAR 4.0 (Act 159) |
| --- | --- | --- | --- |
| Maui | 328,642 | 423,241 (+94,599) | 419,990 (+91,348) |
| Hawaiʻi | 157,439 | 180,772 (+23,333) | 382,025 (+224,586) |
| Kauaʻi | 43,700 | 51,134 (+7,434) | 179,561 (+135,861) |

Strong parcels barely move between the two (Hawaiʻi 483 and 485, Maui 532
and 532, Kauaʻi none): the extra capacity is mostly on lots that do not
pencil either way. No parcel gets fewer units than its baseline under
either option.

### The benchmark on Oʻahu (testing only)

Honolulu's TOD scenario uses the city's own rules. Run on Oʻahu for comparison (`--honolulu-tod benchmark`):

Rerun (2026-11-30, morning peak only), with the county yard fix and the current engine (rent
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

### Transit data details

  - A multi-part parcel uses its first ring's centroid; a large parcel partly inside the radius is left out if its centroid is not.
  - Condominium (CPR) units share their lot's TMK in the parcel layer, so they count as one parcel.
  - Segment 3's 2031 date is a target; a slip moves its six stations outside a 2026–2031 horizon. Run with `--as-of 2026-11-10` for open stations only.
  - Hawaiʻi County's frequency is counted from Hele-On's 2026 PDF timetables, not a GTFS feed; the timetables give no stop coordinates, so only the stop that qualifies (Moʻoheau Bus Terminal) is placed, at its street address. The timetables are Monday–Saturday; a weekday-only difference would not show.
  - Stops are directional in GTFS, so a corridor counts its two sides as two stops; each is judged on its own direction's buses.

## Missing middle (set aside)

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

## ADUs (set aside)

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

## Decisions

- **Housing outcome:** homes permitted within five years, the outcome the
  curve is fitted on. The tool's card shows the share of them finished
  within the five years (× 0.728); see
  [MODEL_AND_ASSUMPTIONS.md](../MODEL_AND_ASSUMPTIONS.md#purpose-and-scope).
- **Fee scenario:** both versions, each county's own fees and the $50,000
  benchmark, chosen with the tool's Fee Basis lever.
- **Parking:** one ratio, 0.9 stalls per unit, in every county, in place of
  market ratios by county ([§ 2](#parking-reduction)).
- **Current property value:** each lot's 2026 assessed land and building
  value where published (Honolulu, Maui, Hawaiʻi County); the county's land
  cost on Kauaʻi, which publishes none ([Appendix G](homes-in-five-years.md)).
