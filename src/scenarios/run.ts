// Runs the parcel table through the engine under a scenario (the baseline,
// current zoning, unless one is given): each parcel's result, or why it was
// not run, and totals by county. See docs/notes/SCENARIO_LAYER.md.

import type { ParcelOutput, SliderInputs } from "../calculations";
import { zoneKey } from "../core/zoning";
import { overallLevel, type Level } from "../feasibility";
import { getLocality } from "../localities";
import { calcParcel } from "../parcels";
import { landCostPerSqft, toParcel, type LandBasis, type StatewideParcel } from "./parcels";
import { baselinePathway, feeSourceLevers, scenarioSetup, type FeeSource, type ScenarioId } from "./scenarios";
import { benchmarkEligible, todBenchmarkLevers, TOD_BENCHMARK, type TodBenchmarkRule } from "./tod";

/** which TOD rule a parcel ran under: Honolulu's TOD pathway (a parcel in
 *  one of its special districts), the benchmark (near a major stop), or
 *  neither (the baseline) */
export type TodRuleApplied = "honolulu" | "benchmark" | "none";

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
  /** the scenario to run; default "baseline" */
  scenario?: ScenarioId;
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
  /** TOD scenario in Honolulu: "districts" (default) runs the city's TOD
   *  pathway on parcels in its special districts and the benchmark elsewhere;
   *  "benchmark" runs the benchmark on every eligible parcel, to compare the
   *  two rules on the same parcels */
  honolulu_tod?: "districts" | "benchmark";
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
  if (!zone.residential_permitted)
    return { ...run, status: "not_modeled", reason: `multi-family housing is not permitted in ${zone_class}` };
  try {
    const setup = scenarioSetup(opts.scenario ?? "baseline", p.locality);
    const set = { ...feeSourceLevers(opts.fee_source ?? "county"), ...setup.levers, ...opts.levers };
    const levers = land_cost === undefined ? set : { ...set, land_cost };
    const parcel = { ...toParcel(p), zone_class };
    // Honolulu's TOD rules only reach parcels in a TOD special district (the
    // parcel table has no district yet, so for now none); the rest keep the
    // baseline pathway, and under the benchmark get its envelope when a major
    // stop is near
    const cityTod =
      setup.pathway === "tod" && !!parcel.tod_regime && (opts.honolulu_tod ?? "districts") === "districts";
    const pathway = setup.pathway === "tod" && !cityTod ? baselinePathway(p.locality) : setup.pathway;
    const rule = opts.tod_benchmark ?? TOD_BENCHMARK;
    const benchmark = !cityTod && !!setup.tod_benchmark && benchmarkEligible(p.transit_distance_mi, rule);
    // the benchmark sets the envelope; levers the caller set still win
    const all = benchmark ? { ...levers, ...todBenchmarkLevers(pathway, parcel, rule), ...opts.levers } : levers;
    const output = calcParcel(pathway, parcel, all, pathway === "tod" ? { tier: setup.tod_tier } : {});
    const tod_rule: TodRuleApplied | undefined =
      opts.scenario === "tod" ? (cityTod ? "honolulu" : benchmark ? "benchmark" : "none") : undefined;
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
  /** units the run parcels could hold under current zoning */
  units: number;
  /** units on parcels whose verdict is "strong" */
  strong_units: number;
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
    s.units += r.output.max_units;
    if (r.level === "strong") s.strong_units += r.output.max_units;
  }
  return [...by.values()];
}
