// Expected homes in five years: the chance that each parcel is built within
// five years (probability of development, "p-dev"), from its profit ratio,
// times the homes a project there builds. See docs/notes/PDEV.md.
//
// Patrick Spence's p-dev work (pdev/, pdev/pdev_params.json) fitted curves on
// single-family lots and left apartment and business zones unfitted
// (apartment_zones: "not fitted"). This curve is that missing piece, fitted
// the way his work does but on feasim's profit ratio for the tool's apartment
// and mixed-use parcels, with each lot's existing use:
// scripts/fit-pdev-apartments.mjs. It keeps his form (an annual logistic,
// compounded over five years), his finished-per-permit share and his market
// range.

import type { ParcelOutput } from "../calculations";

/** a lot's existing use, from its assessed building value over its assessed
 *  land value (the classes of Patrick's apartment-zone rates): "vacant"
 *  under 0.01%, "light" under 25%, "medium" under 75%, "built" above;
 *  "unknown" where there is no assessed value (Kauaʻi, government land) */
export type LotUse = "vacant" | "light" | "medium" | "built" | "unknown";

export const LOT_USES: readonly LotUse[] = ["vacant", "light", "medium", "built", "unknown"];

/** the class of a lot's assessed land and building value; land under
 *  $20,000 (government and nominal values) is unknown */
export function lotUseOf(land: number, building: number): LotUse {
  if (!(land >= 20000)) return "unknown";
  const r = building / land;
  return r < 0.0001 ? "vacant" : r < 0.25 ? "light" : r < 0.75 ? "medium" : "built";
}

export interface PdevParams {
  /** profit slope on ln(R) */
  slope: number;
  /** Oʻahu's intercept on the annual log-odds, for a vacant lot */
  intercept_oahu: number;
  /** each existing use's shift of the annual log-odds from a vacant lot;
   *  "unknown" is the classes' average, weighted by the fitting data */
  use_offset: Record<LotUse, number>;
  /** each county's intercept minus Oʻahu's. No neighbor island publishes
   *  parcel-level permits, so each is set so its Baseline matches the homes
   *  it permitted in buildings of 5+ units, 2020-2024 (Census Building
   *  Permits Survey; scripts/fit-pdev-apartments.mjs). Kauaʻi permitted none,
   *  so it keeps Patrick's vacant-lot offset (his central value) */
  island_offset: Record<string, number>;
  /** R is held to the range the curve was fitted on (1st to 99th
   *  percentile), so nothing is extrapolated */
  r_range: [number, number];
  /** the share of a parcel's capacity a project builds: the homes permitted
   *  over the curve's chance times capacity, on the fitting data */
  build_share: number;
  /** permits that become finished homes within the five years
   *  (finished_per_permit_5yr) */
  finished_per_permit: number;
  /** market conditions, low and high (market_conditions_multiplier.range) */
  market_range: [number, number];
}

/** fitted by scripts/fit-pdev-apartments.mjs (2026-12-01) */
export const PDEV: PdevParams = {
  slope: 8.271,
  intercept_oahu: -7.196,
  island_offset: {
    "hi-honolulu": 0,
    "hi-maui": 0.765, // 1,555 homes in 5+ unit buildings, 2020-24
    "hi-hawaii": -1.361, // 54
    "hi-kauai": -3.726 - -3.783, // none; Patrick's offset
  },
  use_offset: { vacant: 0, light: -1.819, medium: -2.238, built: -2.281, unknown: -1.969 },
  r_range: [0.74, 1.32],
  build_share: 0.258,
  finished_per_permit: 0.728,
  market_range: [0.88, 1.25],
};

/** what PDEV was fitted on (scripts/fit-pdev-apartments.mjs) */
export const FIT_BASIS = {
  /** a panel of the tool's Honolulu Baseline lots (parcels-bill6.json) by
   *  tax year, 2017 to mid-2025, with each year's assessed land and building
   *  value (UHERO's housing database) and Honolulu building permits adding
   *  5+ units (Honolulu Open Data 4vab-c87q) */
  lot_years: 79317,
  events: 42,
  years: 8.5,
  /** projects by existing use: lot-years and projects */
  by_use: {
    vacant: [4884, 17],
    light: [26614, 13],
    medium: [30486, 7],
    built: [17333, 5],
  } as Record<string, [number, number]>,
  /** homes the permits added on today's lots, per five years */
  homes_permitted_5yr: 3123,
  /** homes permitted in buildings of 5+ units, 2020-2024, each neighbor
   *  island's offset is set to (Census, pdev/results/county_table_AZ_OR_HI.csv) */
  census_5plus_2020_24: { "hi-maui": 1555, "hi-hawaii": 54, "hi-kauai": 0 } as Record<string, number>,
};

/** a project's profit ratio: its value over its total development cost (land
 *  at the county's land cost); null when nothing is built */
export function profitRatio(o: ParcelOutput): number | null {
  if (!(o.max_units > 0) || !(o.dev_total_dev_cost > 0) || !Number.isFinite(o.gdv)) return null;
  return o.gdv / o.dev_total_dev_cost;
}

/** the chance a parcel is built within five years at profit ratio R and
 *  existing use: 1 - (1 - annual)^5,
 *  annual = 1 / (1 + exp(-(a + island + use + slope ln R))) */
export function pdev5(
  R: number,
  locality = "hi-honolulu",
  params: PdevParams = PDEV,
  use: LotUse = "unknown"
): number {
  const [lo, hi] = params.r_range;
  const r = Math.min(hi, Math.max(lo, R));
  const a =
    params.intercept_oahu + (params.island_offset[locality] ?? 0) + (params.use_offset[use] ?? params.use_offset.unknown);
  const annual = 1 / (1 + Math.exp(-(a + params.slope * Math.log(r))));
  return 1 - (1 - annual) ** 5;
}

export interface ExpectedHomes {
  /** expected projects (parcels) permitted in five years */
  projects: number;
  /** expected homes permitted: each parcel's chance times the homes a
   *  project there builds */
  permitted: number;
  /** of those, finished within the five years */
  homes: number;
  /** finished homes at the low and high market conditions */
  low: number;
  high: number;
}

/** expected homes in five years over a set of parcel results */
export function expectedHomes(
  results: Iterable<{ output: ParcelOutput; locality?: string; existing_use?: LotUse }>,
  params: PdevParams = PDEV
): ExpectedHomes {
  let projects = 0;
  let permitted = 0;
  for (const { output, locality, existing_use } of results) {
    const R = profitRatio(output);
    if (R == null) continue;
    const p = pdev5(R, locality ?? "hi-honolulu", params, existing_use ?? "unknown");
    projects += p;
    permitted += p * output.max_units * params.build_share;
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
