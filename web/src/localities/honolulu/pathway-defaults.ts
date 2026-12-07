// default lever values for each scenario. Kept apart from levers.ts (which
// has React hooks).

import {
  combineScenarios,
  countyLeverDefaults,
  pathwayEnvelope,
  feeSourceLevers,
  scenarioIds,
  type FeeSource,
  type ScenarioId,
  type ScenarioStack,
  type Envelope,
  type ProgramId,
  type SliderInputs,
} from "feasim-challenge";

import type { ParcelRow } from "@/lib/parcels";

// the model's levers, plus the two the citywide view adds: changes to each
// parcel's own height (ft) and FAR, in place of one value for every parcel
export interface GaugeInputs extends SliderInputs {
  /** the scenarios the levers start from, stacked (combineScenarios); none
   *  is the baseline. They pick the pathway (`program`) */
  scenarios?: ScenarioId[];
  /** whose fees: each county's schedules, or the challenge's $50,000 per
   *  unit (the model's fee_per_unit) */
  fee_source?: FeeSource;
  height_delta?: number;
  far_delta?: number;
}

// Honolulu's two pathways the scenarios run: Standard (bill6, current zoning,
// the baseline) and TOD. The tool starts every scenario from one of them;
// Bill 7, 201H and the pre-Ord. 26-7 rules stay in the engine but aren't in
// the tool

export const BILL6_DEFAULTS: GaugeInputs = {
  program: "bill6",
  scenarios: [],
  height_delta: 0,
  far_delta: 0,
  unit_type: "studio50_1br50",
  affordable_ami: "ami_80",
  market_ami: "ami_120",
  include_retail: false,
  retail_rent: 5,
  retail_share: 0.1,
  hard_cost_per_sqft: 450,
  // the original model's; each county's own default replaces it (defaultsFor)
  land_cost: 130,
  opex_ratio: 0.3,
  waivable_fee_basis: "market_units",
  park: "in_lieu",
  setback: 10,
  // B-2 and BMX open-space bonus: take it where it raises the land value
  open_space_bonus_mode: "auto",
  parking_ratio: 0.95,
  // the parking requirement at today's level (the Parking Requirement lever)
  parking_scale: 1,
  // every development fee at today's level; the fee scenario lowers it
  fee_scale: 1,
  fee_source: "county",
  permitting_months: 18,
  const_months: 12,
  leaseup_months: 9,
  equity: 0.3,
  permanent_rate: 0.0675,
  hold_years: 8,
  amort_years: 30,
  min_dscr: 1.2,
  target_return: 0.115,
};

const TOD_DEFAULTS: GaugeInputs = {
  ...BILL6_DEFAULTS,
  program: "tod",
  floor_height: 10,
  parking_ratio: 0.9,
};

export const PROGRAM_DEFAULTS: Record<string, GaugeInputs> = {
  bill6: BILL6_DEFAULTS,
  tod: TOD_DEFAULTS,
};

/**
 * the lever defaults in a county for a scenario, or several stacked
 * (combineScenarios): the pathway they run (Honolulu's Standard or TOD), the
 * county's own lever defaults (land: Honolulu $170, Maui $75, Hawaiʻi $55,
 * Kauaʻi $50; Maui's unit mix), outside Honolulu no fixed parking (the
 * county's legal minimum applies, which follows the unit mix), then the
 * scenarios' own levers (parking 0.9 stalls per unit, fees halved)
 */
export function defaultsFor(stack: ScenarioStack | undefined, county?: string): GaugeInputs {
  const scenarios = scenarioIds(stack);
  const setup = combineScenarios(scenarios, county);
  const base = PROGRAM_DEFAULTS[setup.pathway] ?? BILL6_DEFAULTS;
  const local =
    county === undefined || county === "hi-honolulu"
      ? countyLeverDefaults("hi-honolulu")
      : { ...countyLeverDefaults(county), parking_ratio: undefined };
  return { ...base, ...local, ...setup.levers, scenarios };
}

/** whether two stacks are the same scenarios */
export const sameStack = (a: ScenarioStack | undefined, b: ScenarioStack | undefined) =>
  scenarioIds(a).join() === scenarioIds(b).join();

/**
 * the levers as they would be under another stack: each lever still at
 * `inputs`' stack's default takes the other stack's default, and a lever the
 * user moved keeps its value (as a scenario switch does). For the summary's
 * breakdown of what each scenario adds
 */
export function rebaseLevers(
  inputs: GaugeInputs,
  to: ScenarioStack,
  county?: string
): GaugeInputs {
  const from = defaultsFor(inputs.scenarios, county);
  const next = defaultsFor(to, county);
  const out = { ...inputs, program: next.program, scenarios: next.scenarios };
  for (const key of new Set([...Object.keys(from), ...Object.keys(next)]) as Set<
    keyof GaugeInputs
  >) {
    if (key === "program" || key === "scenarios") continue;
    if (JSON.stringify(inputs[key]) === JSON.stringify(from[key]))
      out[key] = next[key] as never;
  }
  return out;
}

// TOD parcels with no housing or no recorded height have no limit to change
const hasNoLimits = (envelope: Envelope) =>
  envelope.status === "not_applicable" || envelope.status === "not_modeled";

// the pathway's FAR before any open-space bonus
const farWithoutBonus = (envelope: Envelope) =>
  envelope.far_without_bonus ??
  envelope.max_far - (envelope.open_space_bonus ?? 0);

/**
 * the FAR the pathway gives a parcel, with the Max FAR lever's change. With
 * the open-space bonus off the change starts from the FAR without the bonus,
 * since the model then builds max_far as given, with no plaza.
 */
export const maxFarFor = (
  envelope: Envelope,
  far_delta = 0,
  bonus_mode?: GaugeInputs["open_space_bonus_mode"]
) =>
  hasNoLimits(envelope)
    ? envelope.max_far
    : Math.max(
        0,
        (bonus_mode === "off" ? farWithoutBonus(envelope) : envelope.max_far) +
          far_delta
      );

/**
 * the model's levers for one parcel: the height and FAR changes applied to its
 * own limits, which stop at 0
 */
export function parcelLevers(
  pathway: ProgramId,
  parcel: ParcelRow,
  inputs: GaugeInputs,
  opts: Parameters<typeof pathwayEnvelope>[2] = {}
): SliderInputs {
  const { height_delta = 0, far_delta = 0, fee_source = "county", ...rest } = inputs;
  const levers = { ...rest, ...feeSourceLevers(fee_source) };
  if (height_delta === 0 && far_delta === 0) return levers;
  const envelope = pathwayEnvelope(pathway, parcel, opts);
  if (hasNoLimits(envelope)) return levers;
  return {
    ...levers,
    ...(height_delta !== 0 && {
      height_limit: Math.max(0, envelope.height_limit + height_delta),
    }),
    ...(far_delta !== 0 && {
      max_far: maxFarFor(envelope, far_delta, levers.open_space_bonus_mode),
    }),
  };
}

// An unknown program falls back to Bill 6, Honolulu's baseline pathway.
const PATHWAYS: string[] = ["bill6", "tod"];
export const pathwayOf = (program: string): ProgramId =>
  PATHWAYS.includes(program) ? (program as ProgramId) : "bill6";
