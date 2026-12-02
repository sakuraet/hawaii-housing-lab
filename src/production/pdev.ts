// Expected homes in five years: the chance that each parcel is built within
// five years (probability of development, "p-dev"), from its profit ratio,
// times the homes a project there builds. See docs/notes/PDEV.md.
//
// Patrick Spence's p-dev work (pdev/, pdev/pdev_params.json) fitted curves on
// single-family lots and left apartment and business zones unfitted
// (apartment_zones: "not fitted"). This curve is that missing piece, fitted
// the way his work does but on feasim's profit ratio for the tool's apartment
// and mixed-use parcels: scripts/fit-pdev-apartments.mjs. It keeps his form
// (an annual logistic in ln R, compounded over five years), his island
// offsets, his finished-per-permit share and his market range.

import type { ParcelOutput } from "../calculations";

export interface PdevParams {
  /** profit slope on ln(R) */
  slope: number;
  /** Oʻahu's intercept on the annual log-odds */
  intercept_oahu: number;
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
  slope: 9.07,
  intercept_oahu: -8.635,
  island_offset: {
    "hi-honolulu": 0,
    "hi-maui": 0.386, // 1,555 homes in 5+ unit buildings, 2020-24
    "hi-hawaii": -1.3, // 54
    "hi-kauai": -3.726 - -3.783, // none; Patrick's offset
  },
  r_range: [0.73, 1.32],
  build_share: 0.35,
  finished_per_permit: 0.728,
  market_range: [0.88, 1.25],
};

/** what PDEV was fitted on (scripts/fit-pdev-apartments.mjs) */
export const FIT_BASIS = {
  /** Honolulu building permits adding 5+ units, January 2017 to June 2025
   *  (Honolulu Open Data 4vab-c87q), matched by TMK to the tool's Honolulu
   *  Baseline parcels (parcels-bill6.json) */
  events: 62,
  parcels: 9305,
  years: 8.5,
  /** homes those permits added, per five years */
  homes_permitted_5yr: 3173,
  /** the slope's bootstrap 90% interval, resampling plats */
  slope_interval: [5.45, 14.31] as [number, number],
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

/** the chance a parcel is built within five years at profit ratio R:
 *  1 - (1 - annual)^5, annual = 1 / (1 + exp(-(a + slope ln R))) */
export function pdev5(R: number, locality = "hi-honolulu", params: PdevParams = PDEV): number {
  const [lo, hi] = params.r_range;
  const r = Math.min(hi, Math.max(lo, R));
  const a = params.intercept_oahu + (params.island_offset[locality] ?? 0);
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
  results: Iterable<{ output: ParcelOutput; locality?: string }>,
  params: PdevParams = PDEV
): ExpectedHomes {
  let projects = 0;
  let permitted = 0;
  for (const { output, locality } of results) {
    const R = profitRatio(output);
    if (R == null) continue;
    const p = pdev5(R, locality ?? "hi-honolulu", params);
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
