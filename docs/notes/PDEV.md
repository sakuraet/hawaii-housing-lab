# Homes in five years

The dashboard's summary card shows how many homes each scenario is expected to
produce in five years, next to how many it would allow. Allowed capacity
(max potential units) counts every home the rules let a parcel hold;
expected homes weigh each parcel by its chance of actually being built.

The chances come from Patrick Spence's probability-of-development work in
[`pdev/`](../../pdev/README.md). The engine code is
[`src/production/pdev.ts`](../../src/production/pdev.ts).

## How it is computed

For each parcel the scenario runs:

1. **Profit ratio.** R = the project's value over its total development cost
   (`gdv / dev_total_dev_cost`), with land at the county's land cost. R = 1 is
   break-even.
2. **Five-year chance of development.** Patrick's vacant-lot curve:
   P5 = 1 − (1 − annual)⁵, annual = 1 / (1 + e^−(a + 2.111 · ln R)). The
   profit slope 2.111 is his, shared by the islands. Each county's intercept
   is Oʻahu's plus his island offset (Maui −0.13, Hawaiʻi County +0.30 from its
   RS/RD curve, Kauaʻi +0.06 from his central value). R is held to 0.6–1.15,
   the range the curves were fitted on, so nothing is extrapolated.
3. **Expected homes** = Σ P5 × the parcel's units × 0.728, the share of
   permitted homes finished within five years. The range multiplies by his
   market conditions, 0.88 (weak) to 1.25 (strong).

## The calibration

Patrick's curves were fitted on single-family lots; apartment and business
zones have no fitted curve yet (`apartment_zones: "not fitted"` in
`pdev_params.json`). At break-even his vacant-lot curve gives about a 10%
chance in five years, roughly nine times what he measured on apartment-zoned
lots. So, until his apartment curve is fitted, the Oʻahu intercept is
calibrated instead of taken from the vacant-lot curve.

The target is his measured rate: 29 permits for buildings of 5+ units in
59,294 lot-years on Oʻahu apartment and business-zoned lots of 5,000 sq ft or
more, 2017–2025, an annual 0.049% or 0.244% of lots in five years.
`scripts/calibrate-pdev.mjs` finds the intercept at which the tool's Honolulu
Baseline parcels of 5,000 sq ft or more (6,469 of the 9,444 in
`parcels-bill6.json`) average that chance: **−7.855**. Rerun it after any
change to the engine's costs or values.

On the Honolulu Baseline that gives about 22 projects in five years, 3,595
homes permitted and **2,617 finished (2,303 to 3,271)**, in line with the 29
projects Patrick counted over nine years.

## Results (statewide parcel table, 2026-12-01)

Expected homes finished in five years, by scenario (range in parentheses):

| County | Baseline | TOD (× 2) | TOD (FAR 4.0) | Parking | Fees |
| --- | --- | --- | --- | --- | --- |
| Honolulu | 3,000 (2,640–3,750) | 4,444 | 4,444 | 3,576 | 3,025 |
| Maui | 545 (479–681) | 652 | 623 | 577 | 546 |
| Hawaiʻi | 359 (316–448) | 420 | 934 | 366 | 364 |
| Kauaʻi | 42 (37–52) | 59 | 317 | 42 | 43 |

The statewide table's Honolulu parcels differ from the tool's Oʻahu files
(see [SCENARIO_LAYER.md](SCENARIO_LAYER.md)), so its Honolulu numbers differ
from the dashboard's, which on the Oʻahu files are: Baseline 2,617, TOD 4,260
(+1,529), Parking 3,106 (+489), Developer Fees 2,639 (+22).

## Limits

- **Interim curve.** The shape is Patrick's single-family vacant-lot curve
  with a calibrated intercept. When his apartment-zone curve is fitted on
  feasim's profit ratios, replace `PDEV` in `src/production/pdev.ts`.
- **R is capped at 1.15.** About half of Honolulu's parcels are above it, so
  a scenario that makes already-profitable projects more profitable (the fee
  cut, mostly) changes little. Raising the cap would extrapolate past
  Patrick's data.
- **No existing-building terms.** His existing-house curve also uses
  owner-occupancy, building-to-land value, slope and hazard zones, which the
  map's parcel files do not carry; the vacant-lot form has none of them.
- **Land at the county's land cost,** not each parcel's assessed land and
  building value as in Patrick's R.
- **Neighbor islands** use his island offsets from vacant lots; Kauaʻi's is
  his central value, since Kauaʻi publishes no assessed values.
