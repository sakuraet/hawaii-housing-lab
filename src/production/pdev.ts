// Expected homes in five years: the chance that each parcel is built within
// five years (probability of development, "p-dev"), from its profit ratio,
// times the homes a project there adds. See docs/appendices/homes-in-five-years.md.
//
// The curve is Patrick Spence's apartment curve (pdev/pdev_params.json,
// apartment_curve; pdev/code/apartments): an annual logistic on the log of
// feasim's profit ratio with the parcel's assessed land and building as the
// land cost, plus a term for urban Honolulu, compounded over five years,
// times the net new units. Here it is refit, the same way, on the tool's own
// Honolulu parcels (scripts/fit-pdev-apartments.mjs), and extended to the
// other counties with offsets matched to their Census apartment permits.
//
// One calibration step is added on top of his curve: the curve gets the
// number of projects right, but projects built fewer homes than the rules
// allow, so the homes are multiplied by the share of capacity built
// (capacity_share), measured on the same parcels' permits. It changes the
// level only: every scenario is multiplied by it alike.

import type { ParcelOutput } from "../calculations";

export interface PdevParams {
  /** the annual log-odds' intercept, for an Oʻahu parcel outside urban
   *  Honolulu */
  intercept: number;
  /** profit slope on ln(R) */
  slope: number;
  /** urban Honolulu's shift of the annual log-odds (TMK zone 2, Kalihi to
   *  Kahala) */
  urban_honolulu: number;
  /** each county's intercept minus Oʻahu's. No neighbor island publishes
   *  parcel-level permits, so each is set so its Baseline matches the homes
   *  it permitted in buildings of 5+ units, 2020-2024 (Census Building
   *  Permits Survey; scripts/fit-pdev-apartments.mjs). Kauaʻi permitted none,
   *  so it keeps Patrick's vacant-lot difference from Oʻahu */
  island_offset: Record<string, number>;
  /** R is held to the range the curve was fitted on (1st to 99th
   *  percentile), so nothing is extrapolated */
  r_range: [number, number];
  /** the share of net new units a project builds: homes the 2017 to mid-2025
   *  permits added on the tool's Honolulu parcels, per five years, over what
   *  the curve times net new units expects there (a calibration step, not
   *  part of Patrick's curve) */
  capacity_share: number;
  /** permits that become finished homes within the five years
   *  (finished_per_permit_5yr) */
  finished_per_permit: number;
  /** market conditions, low and high (market_conditions_multiplier.range) */
  market_range: [number, number];
}

/** fitted by scripts/fit-pdev-apartments.mjs (2026-12-02) */
export const PDEV: PdevParams = {
  intercept: -8.54,
  slope: 3.645,
  urban_honolulu: 0.938,
  island_offset: {
    "hi-honolulu": 0,
    "hi-maui": 0.841, // 1,555 homes in 5+ unit buildings, 2020-24
    "hi-hawaii": -1.562, // 54
    "hi-kauai": -3.726 - -3.783, // none; Patrick's offset
  },
  r_range: [0.47, 1.43],
  capacity_share: 0.812,
  finished_per_permit: 0.728,
  market_range: [0.88, 1.25],
};

/** what PDEV was fitted on (scripts/fit-pdev-apartments.mjs) */
export const FIT_BASIS = {
  /** a panel of the tool's Honolulu Baseline lots (parcels-bill6.json) by
   *  tax year, 2017 to mid-2025, with each year's assessed land and building
   *  value (UHERO's housing database) and Honolulu permits for new
   *  buildings of 5+ units (Honolulu Open Data 4vab-c87q) */
  lot_years: 79286,
  parcels: 8995,
  events: 37,
  /** 5th to 95th percentiles over 200 bootstrap fits, resampling plats */
  bootstrap_p5_p95: { intercept: [-9.59, -8.06], slope: [1.83, 6.52], urban_honolulu: [0.23, 1.98] },
  /** Patrick's fit on the statewide export (pdev_params.json, apartment_curve) */
  patrick: { intercept: -8.683, slope: 3.317, urban_honolulu: 1.136 },
  /** homes the permits added on today's lots, per five years, and what the
   *  curve expects there at today's profit ratios */
  homes_permitted_5yr: 2806,
  curve_permitted_5yr: 3456,
  /** homes permitted in buildings of 5+ units, 2020-2024, each neighbor
   *  island's offset is set to (Census, pdev/results/county_table_AZ_OR_HI.csv) */
  census_5plus_2020_24: { "hi-maui": 1555, "hi-hawaii": 54, "hi-kauai": 0 } as Record<string, number>,
};

/** urban Honolulu: an Oʻahu parcel in TMK zone 2 (Kalihi to Kahala).
 *  Honolulu's map files write 8-digit TMKs, without the county digit */
export function isUrbanHonolulu(tmk: string | undefined, locality = "hi-honolulu"): boolean {
  if (locality !== "hi-honolulu" || !tmk) return false;
  const t = tmk.replace(/\D/g, "");
  return t.length === 8 ? t[0] === "2" : t.length === 9 ? t.startsWith("12") : false;
}

/** a project's profit ratio: its value over its total development cost, with
 *  the lot's assessed land and building value (2026 roll) as the land cost
 *  where known, and the county's land cost otherwise; null when nothing is
 *  built */
export function profitRatio(o: ParcelOutput, assessed_value?: number): number | null {
  if (!(o.max_units > 0) || !(o.dev_total_dev_cost > 0) || !Number.isFinite(o.gdv)) return null;
  const cost =
    assessed_value != null && assessed_value > 0
      ? o.dev_total_dev_cost - (o.dev_land_cost ?? 0) + assessed_value
      : o.dev_total_dev_cost;
  return cost > 0 ? o.gdv / cost : null;
}

/** the chance a parcel is built within five years at profit ratio R:
 *  1 - (1 - annual)^5,
 *  annual = 1 / (1 + exp(-(intercept + island + urban + slope ln R))) */
export function pdev5(R: number, locality = "hi-honolulu", params: PdevParams = PDEV, urban = false): number {
  const [lo, hi] = params.r_range;
  const r = Math.min(hi, Math.max(lo, R));
  const z =
    params.intercept +
    (params.island_offset[locality] ?? 0) +
    (urban ? params.urban_honolulu : 0) +
    params.slope * Math.log(r);
  const annual = 1 / (1 + Math.exp(-z));
  return 1 - (1 - annual) ** 5;
}

/** the homes a project adds: its units minus the dwelling units already on
 *  the lot */
export function netNewUnits(o: ParcelOutput, existing_units = 0): number {
  return Math.max(0, o.max_units - existing_units);
}

/** one parcel's result and what the curve needs to know about the lot */
export interface PdevParcel {
  output: ParcelOutput;
  /** the county's locality id; Honolulu if unset */
  locality?: string;
  tmk?: string;
  /** assessed land and building value, 2026 roll; absent where not known */
  assessed_value?: number;
  /** dwelling units on the lot now; absent = none known */
  existing_units?: number;
}

export interface ExpectedHomes {
  /** expected projects (parcels) permitted in five years */
  projects: number;
  /** expected homes permitted: each parcel's chance times its net new
   *  units, times the share of capacity built */
  permitted: number;
  /** of those, finished within the five years */
  homes: number;
  /** finished homes at the low and high market conditions */
  low: number;
  high: number;
}

/** expected homes in five years over a set of parcel results */
export function expectedHomes(results: Iterable<PdevParcel>, params: PdevParams = PDEV): ExpectedHomes {
  let projects = 0;
  let permitted = 0;
  for (const { output, locality = "hi-honolulu", tmk, assessed_value, existing_units } of results) {
    const R = profitRatio(output, assessed_value);
    if (R == null) continue;
    const p = pdev5(R, locality, params, isUrbanHonolulu(tmk, locality));
    projects += p;
    permitted += p * netNewUnits(output, existing_units) * params.capacity_share;
  }
  const homes = permitted * params.finished_per_permit;
  return {
    projects,
    permitted,
    homes,
    low: homes * params.market_range[0],
    high: homes * params.market_range[1],
  };
}

/** homes each county permitted, 2020-2024, all types and in buildings of 5+
 *  units: context for the card's apartment homes (Census Building Permits
 *  Survey, from pdev/results/county_table_AZ_OR_HI.csv) */
export const COUNTY_PERMITS_2020_24: Record<string, { all: number; five_plus: number }> = {
  "hi-honolulu": { all: 9074, five_plus: 4747 },
  "hi-maui": { all: 3814, five_plus: 1555 },
  "hi-hawaii": { all: 4937, five_plus: 54 },
  "hi-kauai": { all: 771, five_plus: 0 },
};
