// Expected homes in five years: the chance that each parcel is built within
// five years (probability of development, "p-dev"), from its profit ratio,
// times the homes the scenario lets it hold. The curves are Patrick Spence's
// (pdev/, pdev/pdev_params.json); see docs/notes/PDEV.md for how they are
// applied here.
//
// Patrick's curves were fitted on single-family lots; apartment and
// business zones have no fitted curve yet (pdev_params.json,
// apartment_zones: "not fitted"). Until there is one, this uses the shape of
// his vacant-lot curve (one shared profit slope, an intercept per island) with
// the Oʻahu intercept calibrated so that the Honolulu Baseline matches the
// apartment-zone build rate he measured (scripts/calibrate-pdev.mjs).

import type { ParcelOutput } from "../calculations";

export interface PdevParams {
  /** profit slope on ln(R), shared by the islands (vacant_lot.b_shared) */
  slope: number;
  /** Oʻahu's intercept on the annual log-odds, calibrated to apartment-zone
   *  rates (see INTERCEPT_BASIS) */
  intercept_oahu: number;
  /** each county's intercept minus Oʻahu's, from the vacant-lot curve
   *  (vacant_lot.a_island; Hawaiʻi County's RS/RD, Kauaʻi's central value) */
  island_offset: Record<string, number>;
  /** R is held to the range the curves were fitted on (valid_range_R) */
  r_range: [number, number];
  /** permits that become finished homes within the five years
   *  (finished_per_permit_5yr) */
  finished_per_permit: number;
  /** market conditions, low and high (market_conditions_multiplier.range) */
  market_range: [number, number];
}

export const PDEV: PdevParams = {
  slope: 2.111,
  intercept_oahu: -7.855,
  island_offset: {
    "hi-honolulu": 0,
    "hi-maui": -3.913 - -3.783,
    "hi-hawaii": -3.483 - -3.783,
    "hi-kauai": -3.726 - -3.783,
  },
  r_range: [0.6, 1.15],
  finished_per_permit: 0.728,
  market_range: [0.88, 1.25],
};

/** what the Oʻahu intercept is calibrated to (scripts/calibrate-pdev.mjs) */
export const INTERCEPT_BASIS = {
  /** 29 permits for buildings of 5+ units in 59,294 lot-years, Oʻahu
   *  apartment and business-zoned lots of 5,000 sq ft or more, 2017-2025
   *  (pdev_params.json, apartment_zones.measured) */
  annual_rate: 29 / 59294,
  /** the parcels it is matched on: the tool's Honolulu Baseline
   *  (parcels-bill6.json), lots of 5,000 sq ft or more */
  min_lot_sqft: 5000,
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
  /** expected homes permitted: each parcel's chance times its units */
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
    permitted += p * output.max_units;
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
