# Homes in five years

The dashboard's summary card shows how many homes each scenario is expected to
produce in five years, next to how many it would allow. Allowed capacity
(max potential units) counts every home the rules let a parcel hold;
expected homes weigh each parcel by its chance of being built, which depends
on how profitable a project would be and on what already stands on the lot.

The card counts **apartment homes**, in buildings of 5 or more units, the
only kind the tool models. Under it, a context line gives the county's
homes permitted in five years, all types and in apartment buildings (Census,
2020–24, `COUNTY_PERMITS_2020_24`): Honolulu about 9,100 and 4,700, Maui
3,800 and 1,600, Hawaiʻi County 4,900 and 54, Kauaʻi 770 and none. Outside
Honolulu nearly all new housing is single-family homes, which the card leaves
out, so its small neighbor-island numbers are the apartment share, not the
county's total.

The method is Patrick Spence's probability-of-development work in
[`pdev/`](../../pdev/README.md). His curves were fitted on single-family lots
and left apartment and business zones unfitted (`apartment_zones: "not
fitted"` in `pdev_params.json`); the curve here fills that gap, fitted the
way his apartment-zone rates were measured. The engine code is
[`src/production/pdev.ts`](../../src/production/pdev.ts); the fit is
[`scripts/fit-pdev-apartments.mjs`](../../scripts/fit-pdev-apartments.mjs).

## How it is computed

For each parcel the scenario runs:

1. **Profit ratio.** R = the project's value over its total development cost
   (`gdv / dev_total_dev_cost`), with land at the county's land cost. R = 1 is
   break-even. R is held to 0.74–1.32, the range it was fitted on.
2. **Existing use.** The lot's assessed building value over its assessed land
   value, in Patrick's classes: vacant (no building), light (under 25%),
   medium (25–75%) and built (75% or more). Unknown where there is no
   assessed value (Kauaʻi, and government land under $20,000). The map files
   carry only this class (`existing_use`), never the values.
3. **Five-year chance.** Patrick's form: P5 = 1 − (1 − annual)⁵, with
   annual = 1 / (1 + e^−(a + island + use + b · ln R)).
4. **Homes** = Σ P5 × the parcel's capacity × 0.258, the share of capacity a
   project builds, × 0.728, Patrick's share of permitted homes finished within
   five years. The range multiplies by his market conditions, 0.88 (weak) to
   1.25 (strong).

## The fit

**Data.** A panel of the tool's Honolulu Baseline lots
(`parcels-bill6.json`) by tax year, 2017 to mid-2025: **79,317 lot-years**,
each with that year's assessed land and building value (UHERO's Hawaiʻi
Housing Database, `scripts/sql/hhdb_lot_assessments.sql`, adding a lot's
condominium units together) and whether a building permit adding 5 or more
units was issued that year (Honolulu Open Data,
[4vab-c87q](https://data.honolulu.gov/d/4vab-c87q)). A lot leaves the panel
once built. Lots with under $20,000 of assessed land (government and nominal
values) are left out, as in Patrick's apartment-zone rates: **42 projects**
remain of the 62 permits matched to the tool's lots.

**Existing use matters most:**

| Existing use | Lot-years | Projects | Annual rate |
| --- | --- | --- | --- |
| Vacant | 4,884 | 17 | 0.37% |
| Light | 26,614 | 13 | 0.05% |
| Medium | 30,486 | 7 | 0.02% |
| Built | 17,333 | 5 | 0.03% |

**Model.** Maximum likelihood on the panel:

| Term | Value |
| --- | --- |
| Intercept (vacant lot, Oʻahu) | −7.196 |
| Profit slope on ln R | 8.271 |
| Light | −1.819 |
| Medium | −2.238 |
| Built | −2.281 |
| Unknown (the classes' average) | −1.969 |

**Which model.** Four versions were compared on held-out tax years
(2017–21 against 2022–25) and held-out plats: profit alone with today's R,
profit alone with Patrick's R (value over cost plus assessed land and
building), existing use alone, and each profit version with existing use.
Today's R with existing use predicted held-out data best on both tests;
existing use alone beat either profit version alone. Patrick's R with
existing use gives a gentler profit slope (2.6, near his single-family 2.1)
but predicted held-out data worse.

**Held-out years.** Rates move with the market: the 2017–21 fit predicts 13
projects for 2022–25 against 24 observed, and the 2022–25 fit predicts 31 for
2017–21 against 18. Patrick's market range (0.88–1.25) is narrower than that
swing.

**Share of capacity built.** The permits added 3,123 homes per five years on
today's lots, against 12,104 the curve times each lot's capacity gives, so
projects build 0.258 of the capacity the rules allow.

## Neighbor islands

No neighbor island publishes parcel-level permits, so each county's offset is
set so that its Baseline parcels on the map, with their existing use (Maui
and Hawaiʻi County from their 2026 rolls), permit as many homes in buildings
of 5+ units in five years as the county did in 2020–2024 (Census Building
Permits Survey, from `pdev/results/county_table_AZ_OR_HI.csv`):

| County | Census, 2020–24 | Offset |
| --- | --- | --- |
| Maui | 1,555 | +0.765 |
| Hawaiʻi | 54 | −1.361 |
| Kauaʻi | 0 | +0.057 (Patrick's vacant-lot offset, kept) |

Kauaʻi permitted none; an offset matching zero would fix every Kauaʻi
scenario at zero. Their apartment projects mostly do not pencil under
feasim: Kauaʻi's median profit ratio is 0.51 (most of its multi-family-allowed
parcels are R-2 to R-6 lots holding one or two homes) and Hawaiʻi County's is
1.15 with 11% at 1.2 or more, against Maui's 1.25 and 69%.

## Results (statewide parcel table, 2026-12-01)

Expected homes finished in five years (range in parentheses):

| County | Baseline | TOD (× 2) | TOD (FAR 4.0) | Parking | Fees |
| --- | --- | --- | --- | --- | --- |
| Honolulu | 2,007 (1,766–2,508) | 4,010 | 4,010 | 3,415 | 2,335 |
| Maui | 1,132 (996–1,415) | 1,273 | 1,245 | 1,423 | 1,233 |
| Hawaiʻi | 39 (35–49) | 69 | 240 | 47 | 52 |
| Kauaʻi | 2 (2–3) | 6 | 53 | 2 | 3 |

On the tool's Oʻahu files the dashboard shows Baseline 2,279 (matching the
2,274 finished homes the 2017–25 permits imply), TOD 5,020 (+2,593 on the TOD
file's parcels), Parking 3,805 (+1,526) and Developer Fees 2,657 (+378).

**Why parking and TOD move so much.** Most of their effect is capacity, not
chance: removing parking minimums adds about a million potential units in
Honolulu, and the model assumes projects build the same share of what the
rules allow. All the curve versions compared gave parking about 1.7–2.3×
today's homes and fees about 1.06–1.18×.

## Rerunning

1. Export the assessments (UH VPN):
   `mysql ... < scripts/sql/hhdb_lot_assessments.sql > data/hhdb_lot_assessments.tsv`.
2. `npm run build`, then `node scripts/add-map-existing-use.mjs` to class the
   map's parcels.
3. `node scripts/fit-pdev-apartments.mjs` (it downloads the permits), and copy
   the `PDEV` line it prints into `src/production/pdev.ts`.

## Limits

- **Today's profit ratio stands in for each year's.** R is feasim's under
  today's costs and rules; only the existing use changes year by year.
- **42 projects** cluster by neighborhood, so the profit slope is uncertain;
  the existing-use terms are better determined.
- **Capacity drives the scenarios.** A constant share of capacity built is an
  assumption; if projects did not scale with what the rules allow, parking
  and TOD would add fewer homes than shown.
- **Land at the county's land cost** in R, not each parcel's assessed value
  (the version with assessed values predicted worse).
- **Neighbor islands** take Oʻahu's slope and existing-use terms with a
  Census-matched offset; Hawaiʻi County's 54 homes is a small total that
  moves a lot from one five-year window to the next.
