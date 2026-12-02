# Homes in five years

The dashboard's summary card shows how many homes each scenario is expected to
produce in five years, next to how many it would allow. Allowed capacity
(max potential units) counts every home the rules let a parcel hold;
expected homes weigh each parcel by its chance of actually being built and
by how much of its capacity a project uses.

The method is Patrick Spence's probability-of-development work in
[`pdev/`](../../pdev/README.md). His curves were fitted on single-family lots
and left apartment and business zones unfitted (`apartment_zones: "not
fitted"` in `pdev_params.json`); the curve here fills that gap the way his
work suggests, on feasim's profit ratio. The engine code is
[`src/production/pdev.ts`](../../src/production/pdev.ts); the fit is
[`scripts/fit-pdev-apartments.mjs`](../../scripts/fit-pdev-apartments.mjs).

## How it is computed

For each parcel the scenario runs:

1. **Profit ratio.** R = the project's value over its total development cost
   (`gdv / dev_total_dev_cost`), with land at the county's land cost. R = 1 is
   break-even.
2. **Five-year chance of development.** Patrick's form:
   P5 = 1 − (1 − annual)⁵, annual = 1 / (1 + e^−(a + b · ln R)), with the
   fitted slope b = 9.07 and Oʻahu intercept a = −8.635. Each neighbor
   island's intercept is Oʻahu's plus an offset calibrated to its Census
   apartment permits (below). R is held to 0.73–1.32, the range it was
   fitted on.
3. **Homes** = Σ P5 × the parcel's capacity × 0.35, the share of capacity a
   project builds (below), × 0.728, Patrick's share of permitted homes
   finished within five years. The range multiplies by his market
   conditions, 0.88 (weak) to 1.25 (strong).

## The fit

- **Events:** Honolulu building permits adding 5 or more units, January 2017
  to June 2025 (Honolulu Open Data, dataset
  [4vab-c87q](https://data.honolulu.gov/d/4vab-c87q), the source Patrick's
  work uses): 332 permits, matched by TMK to **62 of the tool's 9,305**
  Honolulu Baseline parcels that build housing (`parcels-bill6.json`).
  Patrick's own count was 29, because he kept only single-record, privately
  assessed lots of 5,000 sq ft or more; the tool's parcels include condominium
  and larger lots.
- **Profit ratio:** each parcel's feasim R under today's rules.
- **Model:** the annual logistic above, compounded over the 8.5 years, fitted
  by maximum likelihood.
- **Result:** b = **9.07** (bootstrap by plat, 90%: 5.45 to 14.31),
  a = −8.635. Built parcels are more profitable (median R 1.24 against 1.17
  for all), and the curve beats a flat rate (likelihood ratio 36.4).
- **Held out** by plat halves, it predicted 31.3 projects against 38 observed
  (a flat rate: 26.2) and 30.4 against 24 (flat: 34.8). Projects cluster in a
  few plats, so held-out results swing with the split; on another split the
  curve did no better than a flat rate.
- **Share of capacity built:** the 62 projects permitted 5,394 homes, against
  27,156 the rules allowed on those lots. The share, 0.35, is set so that the
  curve times capacity reproduces the homes actually permitted (3,173 per five
  years).

**Neighbor islands.** No neighbor island publishes parcel-level permits, so
each county's offset is set so that its Baseline parcels on the map are
expected to permit as many homes in buildings of 5+ units in five years as
the county did in 2020–2024 (Census Building Permits Survey, from
`pdev/results/county_table_AZ_OR_HI.csv`):

| County | Census, 2020–24 | Offset | Expected before (Patrick's offsets) |
| --- | --- | --- | --- |
| Maui | 1,555 | +0.386 | 932 |
| Hawaiʻi | 54 | −1.30 | 267 |
| Kauaʻi | 0 | +0.057 (Patrick's, kept) | 7 |

Kauaʻi permitted no homes in 5+ unit buildings in those years; an offset
matching zero would fix every Kauaʻi scenario at zero, so it keeps Patrick's
vacant-lot offset, which expects about 7. Honolulu's 4,747 Census homes
include zones and lots the tool does not model; its curve is fitted on the
tool's own parcels instead.

**Why the neighbor islands are low.** Their apartment projects mostly do not
pencil under feasim: Kauaʻi's median profit ratio is 0.51 (2% of parcels
break even; most of its multi-family-allowed parcels are R-2 to R-6 lots
that hold 1 or 2 homes on land priced at the county's $50/sq ft), and
Hawaiʻi County's is 1.15 with 11% at 1.2 or more, against Maui's 1.25 and
69%. The Census figures say the same: neither island permitted more than a
few dozen apartment homes in five years.

Rerun the fit after any change to the engine's costs or values:
`node scripts/fit-pdev-apartments.mjs`, then copy its numbers into `PDEV`.

## Results (statewide parcel table, 2026-12-01)

Expected homes finished in five years (range in parentheses):

| County | Baseline | TOD (× 2) | TOD (FAR 4.0) | Parking | Fees |
| --- | --- | --- | --- | --- | --- |
| Honolulu | 2,566 (2,258–3,207) | 4,987 | 4,987 | 4,830 | 3,039 |
| Maui | 1,133 (997–1,416) | 1,409 | 1,338 | 1,421 | 1,235 |
| Hawaiʻi | 39 (35–49) | 65 | 188 | 46 | 53 |
| Kauaʻi | 5 (4–6) | 15 | 137 | 5 | 6 |

The statewide table's Honolulu parcels differ from the tool's Oʻahu files
(see [SCENARIO_LAYER.md](SCENARIO_LAYER.md)), so the dashboard's Honolulu
numbers differ somewhat. On the Oʻahu files the dashboard shows Baseline
2,312 (matching the 2,310 finished homes the 2017–2025 permits imply),
TOD 5,054 (+2,644), Parking 4,159 (+1,847) and Developer Fees 2,731 (+419).

## Limits

- **The slope is uncertain.** Its 90% interval runs from about 5 to 14. A
  steep slope makes policy that raises profit (parking, TOD) matter a lot,
  and the curve is fitted on 62 projects that cluster by neighborhood.
  Patrick's single-family slope is 2.1, which would make every scenario's
  effect several times smaller.
- **Today's profit ratio stands in for 2017–2025's.** Each parcel's R is
  feasim's under today's costs and rules, not those of the year it was built.
- **R is held to 0.73–1.32,** the fitted range.
- **Neighbor islands** have no parcel-level permits, so they take Oʻahu's
  slope with a county offset matched to five years of Census permits; a
  county total that small (Hawaiʻi's 54) moves a lot from one five-year
  window to the next.
- **Land at the county's land cost,** not each parcel's assessed land and
  building value as in Patrick's R.
