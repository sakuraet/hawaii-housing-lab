# Appendix G: Homes in five years

The dashboard's summary card shows how many homes each scenario is expected to
produce in five years, next to how many it would allow. Allowed capacity
(max potential units) counts every home the rules let a parcel hold;
expected homes weigh each parcel by its chance of being built, which depends
on how profitable a project would be once what already stands on the lot is
paid for.

The card counts **apartment homes**, in buildings of 5 or more units, the
only kind the tool models. Under it, a context line gives the county's
homes permitted in five years, all types and in apartment buildings (Census,
2020–24, `COUNTY_PERMITS_2020_24`): Honolulu about 9,100 and 4,700, Maui
3,800 and 1,600, Hawaiʻi County 4,900 and 54, Kauaʻi 770 and none. Outside
Honolulu nearly all new housing is single-family homes, which the card leaves
out, so its small neighbor-island numbers are the apartment share, not the
county's total.

The curve is **Patrick Spence's apartment curve** (`apartment_curve` in
[`pdev/pdev_params.json`](../../pdev/pdev_params.json); his code and
documentation are in [`pdev/`](../../pdev/README.md)). The card runs his
specification, refit on the parcels the dashboard shows, adds one
calibration step (the share of capacity built, below) and extends it to the
other counties. The engine code is
[`src/production/pdev.ts`](../../src/production/pdev.ts); the refit is
[`scripts/fit-pdev-apartments.mjs`](../../scripts/fit-pdev-apartments.mjs).

## How it is computed

For each parcel the scenario runs:

1. **Profit ratio.** R = the project's value over its cost without land plus
   the lot's assessed land and building value (2026 roll): an existing
   building is a cost of redevelopment. Where there is no assessed value
   (Kauaʻi, and land assessed under $20,000, which is government or nominal),
   the county's land cost stands in. R is held to 0.47–1.43, the 1st to 99th
   percentile it was fitted on.
2. **Five-year chance.** P5 = 1 − (1 − annual)⁵, with
   annual = 1 / (1 + e^−(a + island + urban + b · ln R)); urban is TMK zone 2
   (Kalihi to Kahala).
3. **Homes** = Σ P5 × net new units: the project's units minus the dwelling
   units on the lot now (Hawaiʻi Statewide GIS, May 2024).
4. **Share of capacity built**, × 0.812: our calibration step, not part of
   Patrick's curve (see [Level](#level)).
5. × 0.728, Patrick's share of permitted homes finished within five years.
   The range multiplies by his market conditions, 0.88 (weak) to 1.25
   (strong).

The map files carry each parcel's `assessed_value` (land plus building,
rounded to $1,000) and `existing_units`, both from public records
(`scripts/fetch-assessments.mjs`, `scripts/fetch-dwelling-units.mjs`,
`scripts/add-map-pdev-fields.mjs`).

## The refit

Patrick fitted the curve on the statewide export's 11,268 Honolulu parcels,
which include zones the dashboard's Oʻahu map leaves off (B-1, B-2, ResMix and
others). The card refits the same specification on the dashboard's own
Baseline parcels (`parcels-bill6.json`), so its level describes the parcels it
is applied to.

**Same as his:** each lot in each tax year 2017 to mid-2025 with that year's
assessed land and building value; a permit for a new building of 5+ units
that year as the outcome (Honolulu Open Data,
[4vab-c87q](https://data.honolulu.gov/d/4vab-c87q)); a lot with such a permit
in the five years before left out of that year; value scaled by the Honolulu
house price index and cost by the construction materials price index to each
year (his FRED series in `pdev/code/apartments/fred_q.py`); maximum
likelihood; plats resampled for the bootstrap.

**Different:** lot-years with land assessed under $20,000 are left out, as
the card does not use those values; a permit naming several lots splits its
homes among them (his gives each lot all of them, which is why his observed
homes are about twice ours for the same number of projects). The yearly
assessed values come from UHERO's Hawaiʻi Housing Database
(`scripts/sql/hhdb_lot_assessments.sql`), the same compilation his panel
uses; only the coefficients are in the repository.

**Data:** 79,286 lot-years on 8,995 parcels, 37 projects.

| Term | Refit | 90% bootstrap | Patrick's |
| --- | --- | --- | --- |
| Intercept | −8.540 | −9.59 to −8.06 | −8.683 |
| Profit slope on ln R | 3.645 | 1.83 to 6.52 | 3.317 |
| Urban Honolulu | 0.938 | 0.23 to 1.98 | 1.136 |

His values sit well inside the refit's ranges.

**Held-out years** fail, as in his fit: the 2017–21 fit predicts 8 projects
for 2022–25 against 23 observed, and the 2022–25 fit predicts 49 for 2017–21
against 14. Apartment permits come in bursts that profit at the time doesn't
explain.

## Level

On today's profit ratios the curve expects 3,456 homes permitted on these
parcels in five years; the permits of 2017 to mid-2025 added 2,806 per five
years on them. The fit gets the number of projects right (that is what it is
fitted to); the gap is in homes per project. Net new units assume a project
builds all the rules allow, and the projects built were smaller.

So the card multiplies homes by the **share of capacity built**, 2,806 / 3,456
= **0.812** (`capacity_share`), measured on the same parcels' permits. This is
a calibration step on top of Patrick's curve, not part of it: his
coefficients are unchanged, and his work reports the unscaled total. It is
the usual second step after estimating such a model, matching the total to
observed counts, and works like the market factor buildable-land studies
apply to zoned capacity.

It changes the level only. Every parcel and scenario is multiplied alike, so
the chance of development and every comparison between scenarios are the
same with or without it. Unscaled, the dashboard's Honolulu Baseline would
be 2,517 finished homes instead of 2,044.

Its limit: it is measured on one 8.5-year stretch, which mixes the 2021–22
burst with slower years.

## Neighbor islands

No neighbor island publishes parcel-level permits, so each county's offset is
set so that its Baseline parcels on the map, with the share of capacity
built, permit as many homes in buildings
of 5+ units in five years as the county did in 2020–2024 (Census Building
Permits Survey, from `pdev/results/county_table_AZ_OR_HI.csv`). Their
assessed values come from the Hawaiʻi Statewide GIS Program's county parcel
layers; urban Honolulu's term is 0.

| County | Census, 2020–24 | Offset |
| --- | --- | --- |
| Maui | 1,555 | +0.841 |
| Hawaiʻi | 54 | −1.562 |
| Kauaʻi | 0 | +0.057 (Patrick's vacant-lot difference from Oʻahu, kept) |

Kauaʻi permitted none; an offset matching zero would fix every Kauaʻi
scenario at zero. Most of its multi-family-allowed parcels are R-2 to R-6
lots holding one or two homes, where an apartment project does not pencil.

## Results (statewide parcel table, 2026-12-02; Maui's TOD 2026-12-16)

Expected homes finished in five years (range in parentheses):

| County | Baseline | TOD (× 2) | TOD (FAR 4.0) | Parking | Fees |
| --- | --- | --- | --- | --- | --- |
| Honolulu | 2,274 (2,001–2,843) | 4,131 | 4,131 | 2,364 | 2,457 |
| Maui | 1,133 (997–1,416) | 1,670 | 1,656 | 1,159 | 1,247 |
| Hawaiʻi | 39 (35–49) | 50 | 110 | 41 | 43 |
| Kauaʻi | 10 (9–13) | 20 | 156 | 11 | 11 |

Maui's TOD figures count bus stops frequent in either peak; with the morning
peak alone they were 1,486 and 1,402 ([Scenario
details](scenario-details.md#either-peak-on-the-neighbor-islands)). Of the
184 homes added at × 2, about 162 are on 14 lots near Whalers Village.

Parking sets 0.9 stalls per unit everywhere. In Honolulu, parking is ×1.04
the Baseline and fees ×1.08, against ×1.51 and ×1.07 in Patrick's results
(his parking is a flat 0.5 stalls per unit). In these runs Honolulu's
§ 21-6.20(a) parcels need no stalls at Baseline, so 0.9 adds stalls there
and the gain comes from the other parcels.

On the tool's Oʻahu files the dashboard shows Baseline 2,044 (range
1,798–2,555), TOD 4,133 (+1,985 on the TOD file's parcels), Parking 2,125
(+81, ×1.04) and Developer Fees 2,209 (+165, ×1.08). The other counties
match the table above, except Kauaʻi Parking at 10 on the map.

## Rerunning

1. `node scripts/fetch-assessments.mjs` and
   `node scripts/fetch-dwelling-units.mjs` (public, no key), then
   `node scripts/add-map-pdev-fields.mjs` to add the fields to the map files.
2. To refit: export the yearly assessments (UH VPN),
   `mysql ... < scripts/sql/hhdb_lot_assessments.sql > data/hhdb_lot_assessments.tsv`,
   then `npm run build` and `node scripts/fit-pdev-apartments.mjs` (it
   downloads the permits). Copy the `PDEV` and `FIT_BASIS` lines it prints
   into `src/production/pdev.ts`; `PDEV` includes `capacity_share`, and
   `FIT_BASIS.curve_permitted_5yr` is the unscaled curve's total it prints.

## Limits

- **37 projects** cluster by neighborhood, so the profit slope is uncertain
  (90% range 1.8 to 6.5).
- **Bursts.** The curve misses the 2021–22 surge in apartment permits; the
  market range (0.88–1.25) is narrower than that swing.
- **Today's profit ratio** at today's prices stands in for the next five
  years'.
- **Share of capacity built** is one number for every parcel and scenario;
  if projects did not scale with what the rules allow, parking and TOD would
  add fewer homes than shown.
- **Neighbor islands** take Oʻahu's slope with a Census-matched offset;
  Hawaiʻi County's 54 homes is a small total that moves a lot from one
  five-year window to the next. Kauaʻi has no assessed values, so its profit
  ratios use the county's land cost.

## Future work: single-family homes

The card leaves out single-family homes, which are most of the new housing
outside Honolulu (see the county context above). Adding them needs a
**for-sale pro forma**: in Hawaiʻi new houses are built to sell or to live
in, rarely to rent, and at today's rents and cap rates a rental pro forma
would show almost none penciling. Patrick's single-family curves are ready in
[`pdev/`](../../pdev/README.md): rebuilding on a lot with a house (fitted on
Oʻahu, borrowed for the other islands) and building on a vacant lot (Oʻahu,
Maui and Hawaiʻi County, with Kauaʻi estimated). They compare a new house's
value with its cost in the same way. The other pieces are each county's single-family
zoning rules, a public source of sale prices, and a map that can hold
several hundred thousand lots. The work would also be the base for ADU and
missing-middle scenarios, which add homes on single-family lots.
