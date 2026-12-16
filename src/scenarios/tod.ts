// The benchmark TOD rule: more height and density near major transit stops,
// the same in every county (docs/MODEL_AND_ASSUMPTIONS.md, "Transit-oriented
// density"). It sits beside
// Honolulu's own TOD pathway (PD-T / IPD-T), which only reaches parcels in its
// special districts around rail stations; the benchmark also reaches the
// frequent bus stops, and the neighbor islands. Major stops and each parcel's
// distance to them come from src/scenarios/transit.ts and gtfs.ts.
//
// Within the threshold, on a zone that already allows multi-family housing:
//   height × 1.5, at least 65 ft;
//   FAR × 2 (no change where the code sets no FAR);
//   a density cap (lot area per unit) × 2;
//   parking at the market ratio instead of the minimum.
// The multipliers are the team's assumption, not a legal standard, chosen to
// fall within other states' TOD laws (mostly California and Washington);
// sensitivity runs change them through TodBenchmarkRule:
//   height × 1.5: one rule that works across Hawaiʻi; Honolulu's own TOD
//     districts allow 2 to 3 times the zoned height;
//   65 ft minimum: California SB 79 (Stats. 2025, ch. 512; Gov. Code
//     §§ 65912.155–65912.162; in effect July 1, 2026), the height a city must
//     allow in its middle tiers (Tier 1 at ¼–½ mile in cities of 35,000+,
//     Tier 2 within ¼ mile); 75 ft in Tier 1 within ¼ mile, 55 ft in Tier 2
//     at ¼–½ mile, 95 and 85 ft within 200 ft of a stop;
//   FAR × 2: Washington's 3SHB 1491 (Laws of 2025, ch. 267, effective July
//     27, 2025) makes cities allow an average FAR of at least 3.5 within ½
//     mile of rail and 2.5 within ¼ mile of bus rapid transit (3.0 where some
//     bus areas are exempted); Honolulu's apartment zones are around 1 to 2,
//     so doubling lands near that range;
//   density × 2: so the extra height and FAR become homes where the code
//     caps units by lot area.
// ½ mile: the walking catchment of a transit stop for the Federal Transit
// Administration (Final Policy Statement on pedestrian and bicycle
// improvements, 76 FR 52046, Aug. 19, 2011), about 15 minutes at 2 mph; also
// the distance California uses for parking near major transit stops (AB 2097,
// Gov. Code § 65863.2). ¼ mile is the sensitivity case.
//
// Where the bus test comes from. "One route every 15 minutes or better at the
// weekday morning peak" (the main rule, gtfs.ts) matches California's
// "high-quality transit corridor": "fixed route bus service with service
// intervals no longer than 15 minutes during peak commute hours" (Cal. Pub.
// Res. Code § 21155(b)). California's "major transit stop" is stricter about
// where and looser about how often: a rail or bus rapid transit station, or
// "the intersection of two or more major bus routes with a frequency of service
// interval of 20 minutes or less during the morning and afternoon peak commute
// periods" (§ 21064.3(c), 20 minutes since 2025; 15 before). Differences from
// both: on the neighbor islands a stop counts if it passes in either the
// morning peak (7:00–8:59) or the afternoon peak (3:00–5:59 PM), where
// § 21064.3(c) asks for both (Oʻahu's counts, not used by the scenario, are
// morning only); and the all-routes rule adds up
// every route at one stop, which neither statute does; under § 21064.3(c) no
// neighbor-island hub would qualify, since their routes run once or twice an
// hour. Text read from california.public.law on 2026-11-30; to check against
// leginfo.legislature.ca.gov, which refuses scripted requests.

import type { ProgramId, SliderInputs } from "../calculations";
import { currentLimits } from "../core/zoning";
import { getLocality } from "../localities";
import { pathwayEnvelope, type Parcel } from "../parcels";
import { TOD_THRESHOLD_MI, withinTod } from "./transit";

export interface TodBenchmarkRule {
  /** miles to the nearest major stop; ½ mile, ¼ mile as sensitivity */
  threshold_mi: number;
  height_multiplier: number;
  /** the height a parcel gets at least, ft */
  min_height_ft: number;
  far_multiplier: number;
  /** on a lot-area-per-unit cap */
  density_multiplier: number;
  /** stalls per unit, the market ratio with no minimum */
  parking_ratio: number;
}

export const TOD_BENCHMARK: TodBenchmarkRule = {
  threshold_mi: TOD_THRESHOLD_MI,
  height_multiplier: 1.5,
  min_height_ft: 65,
  far_multiplier: 2,
  density_multiplier: 2,
  // what developers build near transit with no minimum; the Parking
  // scenario halves it when stacked
  parking_ratio: 0.5,
};

/** the rule with some values changed, for sensitivity runs */
export const todBenchmarkRule = (changes: Partial<TodBenchmarkRule> = {}): TodBenchmarkRule => ({
  ...TOD_BENCHMARK,
  ...changes,
});

/** inside the benchmark's threshold; a parcel with no distance is not */
export function benchmarkEligible(
  transit_distance_mi: number | undefined,
  rule: TodBenchmarkRule = TOD_BENCHMARK
): boolean {
  return withinTod(transit_distance_mi, rule.threshold_mi);
}

/** How the TOD rule raises density:
 *  "benchmark": the team's benchmark, FAR × 2 and a lot-area-per-unit cap
 *    × 2 (TOD_BENCHMARK);
 *  "act159": Hawaiʻi's "transit-supportive density" (Act 159, SLH 2025, HRS
 *    § 226-63(d)), development standards that allow an FAR of at least 4.0
 *    in a county-designated TOD area: the FAR is 4.0, or today's where that
 *    is higher, and the unit cap gives way to it, so a zone that caps units
 *    by lot area builds whatever FAR 4.0 holds.
 *  Height and parking follow the benchmark either way. */
export type TodDensity = "benchmark" | "act159";

/** Act 159's transit-supportive FAR in a county-designated TOD area (the
 *  higher figures it sets near mass transit stations do not apply off Oʻahu) */
export const ACT159_MIN_FAR = 4.0;

/** The levers that turn a parcel's baseline envelope into the benchmark's:
 *  its baseline height multiplied, and its FAR and density cap multiplied
 *  ("benchmark") or raised to Act 159's FAR 4.0 ("act159"). Pass them to
 *  calcParcel with the same baseline pathway. Assumes the parcel is eligible
 *  and its zone allows multi-family housing (runParcel checks both). */
export function todBenchmarkLevers(
  pathway: ProgramId,
  parcel: Parcel,
  rule: TodBenchmarkRule = TOD_BENCHMARK,
  density: TodDensity = "benchmark"
): Partial<SliderInputs> {
  const envelope = pathwayEnvelope(pathway, parcel);
  const levers: Partial<SliderInputs> = {
    height_limit: Math.max(rule.min_height_ft, envelope.height_limit * rule.height_multiplier),
    // the benchmark's height replaces the zone's, story cap included
    // (Kauaʻi CN's 2 stories)
    max_stories: Infinity,
    parking_ratio: rule.parking_ratio,
  };
  if (density === "act159") {
    // at least 4.0; a zone that sets no FAR (Infinity) gets 4.0 in place of
    // its unit cap
    levers.max_far = Number.isFinite(envelope.max_far)
      ? Math.max(ACT159_MIN_FAR, envelope.max_far)
      : ACT159_MIN_FAR;
    levers.max_units = Infinity;
    return levers;
  }
  // Infinity: the code sets no FAR, so there is nothing to multiply
  if (Number.isFinite(envelope.max_far)) levers.max_far = envelope.max_far * rule.far_multiplier;
  const limits = currentLimits(getLocality(parcel.locality), parcel.zone_class, parcel.lot_sqft);
  const cap = envelope.max_units ?? limits.max_units;
  if (cap != null) levers.max_units = Math.floor(cap * rule.density_multiplier);
  return levers;
}
