# Appendices

Lookup material for the [Model & Assumptions Overview](../MODEL_AND_ASSUMPTIONS.md), which holds the whole method. Nothing here is needed to follow it.

| Appendix | What it holds |
| --- | --- |
| A. [Variables](variables.md) | Every lever, constant and calculation function in the code, with its value, source and review cycle, then the record of retired assumptions and loopholes |
| B. [Reference tables](reference-tables.md) | BWS water charges (fixture units, meters, waivers, worked examples), the conveyance tax schedule, loading and bicycle parking, Chapter 29's requirement table, TOD heights and parcels |
| C. County rule sheets | [Maui](../notes/MAUI.md), [Hawaiʻi County](../notes/HAWAII_COUNTY.md) and [Kauaʻi](../notes/KAUAI.md): every rule and fee, its source and the choices still to revisit |

## Where the engine comes from

The engine was built from UHERO's `@uhero/feasim` package (its `business-districts` branch, November 27, 2026), which was inspired by the [Terner Center Development Calculator](https://ternercenter.berkeley.edu/proforma/). It began as an R project ([documentation](https://github.com/UHERO/Terner-Center-Dashboard/blob/main/README.md#resources)) and was rebuilt in TypeScript. Its Honolulu results are kept: the snapshot tests in `test/__snapshots__` match the package's for the Standard and TOD pathways. What changed here:

- **Rules and assumptions are in county config files** (`src/localities/hi/<county>/`). The constants Appendix A names keep their names in `src/calculations/calc-shared.ts`, which reads Honolulu's values from that config; for example, `INCOME_LIMITS` is `honolulu.rules.income_limits`, and the conveyance tax schedule is in `src/localities/hi/state.ts`.
- **The neighbor islands run `current`,** current zoning read from each zone's `current` rules. For Honolulu, `current` is the same as `bill6`.
- **Only the submission's pathways.** The package's three other Honolulu pathways were removed; the `bill6` and `tod` results are unchanged.
- **Business district rules are in the zoning config** (`open_space_floor_per_sqft`, `tall_height`, `housing_needs_nonresidential` in `src/localities/hi/honolulu/zones.ts`), so the B-1 and B-2 rule applies in Honolulu only.
- **R-5 is not multi-family** here (ROH Table 21-5.1), so the parcel runs leave it out.
- **The tool in `web/` is a Citywide View,** across all four counties. Appendix A sometimes mentions UHERO's Project View, a single-lot calculator; here that is `calcSingle`.
