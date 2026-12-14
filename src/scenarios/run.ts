// Runs the parcel table through the engine under a scenario (the baseline,
// current zoning, unless one is given): each parcel's result, or why it was
// not run, and totals by county. See docs/MODEL_AND_ASSUMPTIONS.md.

import type { ParcelOutput, SliderInputs } from "../calculations";
import { zoneKey } from "../core/zoning";
import { overallLevel, type Level } from "../feasibility";
import { getLocality } from "../localities";
import { calcParcel, type Parcel } from "../parcels";
import { landCostPerSqft, toParcel, type LandBasis, type StatewideParcel } from "./parcels";
import { baselinePathway, feeSourceLevers, hasScenario, scenarioSetup, type FeeSource, type ScenarioStack } from "./scenarios";
import { benchmarkEligible, todBenchmarkLevers, TOD_BENCHMARK, type TodBenchmarkRule, type TodDensity } from "./tod";

/** which TOD rule a parcel ran under: Honolulu's TOD pathway (a parcel in
 *  one of its special districts), the benchmark (near a major stop), or
 *  neither (the baseline) */
export type TodRuleApplied = "honolulu" | "benchmark" | "none";

/** a parcel's TOD special district fields (Honolulu's TOD pathway), from the
 *  Oʻahu TOD parcel file (web/public/data/parcels-tod.json) */
export type TodDistrictFields = Pick<
  Parcel,
  "tod_regime" | "station_area" | "tod_precinct" | "slu_urban" | "tod_map_bonus_height"
>;

/** run: the engine ran; not_modeled: the zone has no rules in the county's
 *  config, or does not allow multi-family housing; error: the engine
 *  stopped (a config gap to fix) */
export type RunStatus = "run" | "not_modeled" | "error";

export interface ParcelRun {
  tmk: string;
  locality: string;
  /** the zone as the parcel table writes it */
  zone_label: string;
  /** the config's zone it was matched to (zoneKey) */
  zone_class: string;
  status: RunStatus;
  /** why it was not run, or the engine's error */
  reason?: string;
  /** "assessed" = the parcel's own land value; "default" = the engine's
   *  default land cost, used where the value is not known */
  land_cost_source: "assessed" | "default";
  output?: ParcelOutput;
  /** the feasibility verdict on the output */
  level?: Level;
  /** TOD scenario only: which rule the parcel ran under */
  tod_rule?: TodRuleApplied;
}

export interface RunOptions {
  /** the scenario to run, or several stacked (["tod", "parking"],
   *  combineScenarios); default "baseline" */
  scenario?: ScenarioStack;
  /** whose fees: each county's schedules (default) or the challenge's
   *  $50,000 per unit */
  fee_source?: FeeSource;
  /** levers for every parcel, on top of the scenario's */
  levers?: Partial<SliderInputs>;
  /** which assessed values make the land cost; default "land" */
  land_basis?: LandBasis;
  /** TOD scenario: the benchmark rule's settings (threshold, multipliers);
   *  default TOD_BENCHMARK */
  tod_benchmark?: TodBenchmarkRule;
  /** TOD scenario outside Honolulu: how density rises, the team's benchmark
   *  (FAR and density × 2, default) or Act 159's FAR 4.0 */
  tod_density?: TodDensity;
  /** TOD scenario in Honolulu: "districts" (default) runs only the city's own
   *  rules, its TOD pathway on parcels in its special districts, and the
   *  baseline everywhere else; no transit distance applies on Oʻahu.
   *  "benchmark" instead runs the benchmark on every Oʻahu parcel near a major
   *  stop, districts included, only to compare the two rules when testing
   *  locally */
  honolulu_tod?: "districts" | "benchmark";
  /** TOD scenario: Honolulu's TOD special district parcels by TMK; without
   *  them no Honolulu parcel is in a district, and TOD matches the baseline
   *  there */
  tod_districts?: ReadonlyMap<string, TodDistrictFields>;
}

/** one parcel under a scenario (the baseline unless one is given) */
export function runParcel(p: StatewideParcel, opts: RunOptions = {}): ParcelRun {
  const loc = getLocality(p.locality);
  const zone_class = zoneKey(loc, p.zone_class);
  const land_cost = landCostPerSqft(p, opts.land_basis);
  const run: ParcelRun = {
    tmk: p.tmk,
    locality: p.locality,
    zone_label: p.zone_class,
    zone_class,
    status: "run",
    land_cost_source: land_cost === undefined ? "default" : "assessed",
  };
  const zone = loc.rules.zones[zone_class];
  if (!zone) return { ...run, status: "not_modeled", reason: `no rules for zone "${p.zone_class}"` };
  const setup = scenarioSetup(opts.scenario ?? "baseline", p.locality);
  // Honolulu's TOD rules reach only parcels in a TOD special district, and
  // there they decide where housing is allowed (IPD-T allows it on
  // industrial land); every other Honolulu parcel keeps the baseline
  const hnlMode = opts.honolulu_tod ?? "districts";
  const district = setup.pathway === "tod" ? opts.tod_districts?.get(p.tmk) : undefined;
  const cityTod = !!district?.tod_regime && hnlMode === "districts";
  if (!zone.residential_permitted && !cityTod)
    return { ...run, status: "not_modeled", reason: `multi-family housing is not permitted in ${zone_class}` };
  try {
    const set = { ...feeSourceLevers(opts.fee_source ?? "county"), ...setup.levers, ...opts.levers };
    const levers = land_cost === undefined ? set : { ...set, land_cost };
    const parcel = { ...toParcel(p), zone_class, ...(cityTod && district) };
    const pathway = setup.pathway === "tod" && !cityTod ? baselinePathway(p.locality) : setup.pathway;
    const rule = opts.tod_benchmark ?? TOD_BENCHMARK;
    // the benchmark near a major stop: in the other counties, where the
    // scenario sets it; on Oʻahu only when asked, to compare the two rules
    const benchmarkHere =
      p.locality === "hi-honolulu" ? setup.pathway === "tod" && hnlMode === "benchmark" : !!setup.tod_benchmark;
    const benchmark = !cityTod && benchmarkHere && benchmarkEligible(p.transit_distance_mi, rule);
    // the benchmark sets the envelope; levers the caller set still win. A
    // stacked scenario's parking ratio is kept where it is lower (Parking's
    // 0.9 is not, against the benchmark's 0.5)
    const bench = benchmark ? todBenchmarkLevers(pathway, parcel, rule, opts.tod_density) : undefined;
    const stackParking = setup.levers.parking_ratio;
    const all = bench
      ? {
          ...levers,
          ...bench,
          ...(stackParking !== undefined &&
            bench.parking_ratio !== undefined && { parking_ratio: Math.min(stackParking, bench.parking_ratio) }),
          ...opts.levers,
        }
      : levers;
    const output = calcParcel(pathway, parcel, all, pathway === "tod" ? { tier: setup.tod_tier } : {});
    const tod_rule: TodRuleApplied | undefined =
      hasScenario(opts.scenario, "tod") ? (cityTod ? "honolulu" : benchmark ? "benchmark" : "none") : undefined;
    return { ...run, output, level: overallLevel(output), ...(tod_rule && { tod_rule }) };
  } catch (e) {
    return { ...run, status: "error", reason: e instanceof Error ? e.message : String(e) };
  }
}

/** every parcel under a scenario (the baseline unless one is given) */
export function runParcels(parcels: StatewideParcel[], opts: RunOptions = {}): ParcelRun[] {
  return parcels.map((p) => runParcel(p, opts));
}

/** a county's totals */
export interface RunSummary {
  locality: string;
  parcels: number;
  run: number;
  not_modeled: number;
  error: number;
  /** parcels run on the engine's default land cost */
  default_land_cost: number;
  /** run parcels that hold at least the county's multi-family minimum
   *  (multifamilyMinUnits): the map shows only these on Kauaʻi, Hawaiʻi
   *  County and Maui (scripts/export_map.py) */
  multifamily: number;
  /** units the run parcels could hold under current zoning */
  units: number;
  /** units on parcels whose verdict is "strong" */
  strong_units: number;
}

/** the fewest units a multi-family project holds, by county, where the
 *  county code defines it: Kauaʻi's multiple-family dwelling has two or more
 *  units (docs/appendices/county-kauai.md, Two-unit filter); Hawaiʻi County's has three
 *  or more, two being a double-family dwelling (docs/appendices/county-hawaii.md,
 *  Three-unit filter); Maui's has three or more, two being a duplex
 *  (docs/appendices/county-maui.md, Three-unit filter). Where density leaves a lot
 *  fewer, only a single- or two-family home fits */
export const MULTIFAMILY_MIN_UNITS: Readonly<Record<string, number>> = {
  "hi-kauai": 2,
  "hi-hawaii": 3,
  "hi-maui": 3,
};

/** a county's multi-family minimum: two units where the code sets none */
export function multifamilyMinUnits(locality: string): number {
  return MULTIFAMILY_MIN_UNITS[locality] ?? 2;
}

/** totals by county, in the order counties first appear */
export function summarizeRuns(runs: ParcelRun[]): RunSummary[] {
  const by = new Map<string, RunSummary>();
  for (const r of runs) {
    let s = by.get(r.locality);
    if (!s) {
      s = {
        locality: r.locality,
        parcels: 0,
        run: 0,
        not_modeled: 0,
        error: 0,
        multifamily: 0,
        default_land_cost: 0,
        units: 0,
        strong_units: 0,
      };
      by.set(r.locality, s);
    }
    s.parcels += 1;
    s[r.status] += 1;
    if (r.status !== "run" || !r.output) continue;
    if (r.land_cost_source === "default") s.default_land_cost += 1;
    if (r.output.max_units >= multifamilyMinUnits(r.locality)) s.multifamily += 1;
    s.units += r.output.max_units;
    if (r.level === "strong") s.strong_units += r.output.max_units;
  }
  return [...by.values()];
}
