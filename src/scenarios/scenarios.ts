// The four scenarios the tool and the statewide runs compare: the baseline
// and the three benchmark policies the challenge asks for. A scenario says,
// for a county, which pathway the engine runs and which levers it starts
// from; a lever the user sets still wins. See docs/notes/SCENARIO_LAYER.md.
//
// In Honolulu the baseline is the Standard pathway (bill6, which is current
// zoning there) and TOD is Honolulu's own TOD pathway (PD-T / IPD-T). Every
// other county runs its current zoning. Bill 7, 201H and the pre-Ord. 26-7
// rules stay in the engine but are not scenarios.

import type { ProgramId, SliderInputs } from "../calculations";
import type { TodTier } from "../parcels";

export type ScenarioId = "baseline" | "tod" | "parking" | "fees";

/** what a scenario runs in one county */
export interface ScenarioSetup {
  /** the engine pathway */
  pathway: ProgramId;
  /** levers the scenario sets, on top of the pathway defaults */
  levers: Partial<SliderInputs>;
  /** TOD only: the permit tier it starts at */
  tod_tier?: TodTier;
  /** TOD only: parcels near a major stop that the pathway's own TOD rules
   *  don't reach get the benchmark rule (src/scenarios/tod.ts) in statewide
   *  runs */
  tod_benchmark?: boolean;
  /** false: not defined for this county yet, so it runs the baseline */
  available: boolean;
  /** why it isn't available, or what is still a draft */
  note?: string;
}

export interface Scenario {
  id: ScenarioId;
  /** the button label */
  label: string;
  /** what it changes, for a policymaker */
  description: string;
  setup(locality: string): ScenarioSetup;
}

const HONOLULU = "hi-honolulu";
const isHonolulu = (locality?: string) => (locality ?? HONOLULU) === HONOLULU;

/** the baseline pathway: Honolulu's Standard pathway, current zoning elsewhere */
export const baselinePathway = (locality?: string): ProgramId =>
  isHonolulu(locality) ? "bill6" : "current";

// The scenario settings (see SCENARIO_LAYER.md, "Decisions"). Each is a lever
// value, so the tool's lever can still move it.

/** parking: stalls per unit on every parcel in every county, the average for
 *  Honolulu rentals approved through discretionary review since 2021
 *  (Hawaiʻi Appleseed, Stalled, 2025, Table 4). Against the defaults:
 *  Honolulu 0.95, Maui 1 for the default mix, Hawaiʻi County 1.25, Kauaʻi 2 */
export const SCENARIO_PARKING_RATIO = 0.9;

/** TOD: the permit tier, in PD-T and IPD-T districts alike. Approval is the
 *  full bonus; Base is the underlying zoning, so it would change no policy */
export const SCENARIO_TOD_TIER: TodTier = "with_benefits";

/** fees: every development fee times this: half, the challenge's cut,
 *  applied to each county's own fees or to the $50,000 benchmark (the Fee
 *  Basis lever, BENCHMARK_FEE_PER_UNIT) */
export const SCENARIO_FEE_SCALE = 0.5;

/** the challenge's comparability assumption: development fees total
 *  $50,000 per unit. It is a fee source, not a scenario: set as the
 *  `fee_per_unit` lever on the baseline and the fee scenario alike, so the
 *  scenario's 50% cut is $25,000 per unit. Unset, every county's own fee
 *  schedules apply (about $19,000 to $33,000 per unit) */
export const BENCHMARK_FEE_PER_UNIT = 50000;

export type FeeSource = "county" | "benchmark";

/** the levers a fee source sets, for any scenario */
export const feeSourceLevers = (source: FeeSource): Partial<SliderInputs> =>
  source === "benchmark" ? { fee_per_unit: BENCHMARK_FEE_PER_UNIT } : {};

export const SCENARIOS: readonly Scenario[] = [
  {
    id: "baseline",
    label: "Baseline",
    description:
      "Standard multi-family development in every county under today's rules and regulations. Each project is a rental apartment building priced with the county's market defaults.",
    setup: (locality) => ({ pathway: baselinePathway(locality), levers: {}, available: true }),
  },
  {
    id: "tod",
    label: "TOD",
    description:
      "More height and density near transit oriented development (TOD). In Honolulu, the city's TOD rules apply around Skyline rail stations. On Maui, Hawaiʻi Island and Kauaʻi, a benchmark rule applies in the State's TOD Pilot Areas and near each county's transit hub or a frequent bus stop. Parcels elsewhere keep today's zoning.",
    setup: (locality) =>
      isHonolulu(locality)
        ? {
            pathway: "tod",
            levers: {},
            tod_tier: SCENARIO_TOD_TIER,
            // Oʻahu keeps the city's own rules; no transit distance applies
            tod_benchmark: false,
            available: true,
          }
        : {
            pathway: baselinePathway(locality),
            levers: {},
            tod_benchmark: true,
            // the map's parcels carry their distance to the nearest of the
            // county's transit hub and its all-routes stops
            // (todScenarioStops; scripts/add-map-transit.mjs)
            available: true,
          },
  },
  {
    id: "parking",
    label: "Parking",
    description:
      "Parking set to 0.9 stalls per unit in every county, the average for Honolulu rentals approved through discretionary review.",
    setup: (locality) => ({
      pathway: baselinePathway(locality),
      levers: { parking_ratio: SCENARIO_PARKING_RATIO },
      available: true,
    }),
  },
  {
    id: "fees",
    label: "Developer Fees",
    description:
      "Every development fee cut in half. The Fee Basis lever sets what is halved: each county's own fee schedules or the common assumption of $50,000 per unit.",
    setup: (locality) => ({
      pathway: baselinePathway(locality),
      levers: { fee_scale: SCENARIO_FEE_SCALE },
      available: true,
    }),
  },
];

export const DEFAULT_SCENARIO: ScenarioId = "baseline";

/** a scenario by id; an unknown id is the baseline */
export const scenarioOf = (id: string): Scenario =>
  SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];

/** one scenario, or several stacked (["tod", "parking"]); none or
 *  ["baseline"] is the baseline */
export type ScenarioStack = string | readonly string[];

/**
 * the policy scenarios in a stack, each once, in the order of SCENARIOS (so
 * a stack's name and setup don't depend on the order it was picked in);
 * unknown ids and the baseline drop out, so an empty list is the baseline
 */
export function scenarioIds(stack: ScenarioStack | undefined): ScenarioId[] {
  const ids = new Set(typeof stack === "string" ? [stack] : (stack ?? []));
  return SCENARIOS.filter((s) => s.id !== "baseline" && ids.has(s.id)).map((s) => s.id);
}

/** whether a stack includes a scenario */
export const hasScenario = (stack: ScenarioStack | undefined, id: ScenarioId): boolean =>
  scenarioIds(stack).includes(id);

/** a stack's name: "Baseline", "TOD" or "TOD + Parking" */
export const stackLabel = (stack: ScenarioStack | undefined): string => {
  const ids = scenarioIds(stack);
  return ids.length === 0 ? scenarioOf("baseline").label : ids.map((id) => scenarioOf(id).label).join(" + ");
};

/**
 * several scenarios at once in a county. They change different things (TOD
 * the envelope near transit, Parking the parking requirement, Fees the
 * fees), so they stack:
 * - the pathway is TOD's (Honolulu's TOD pathway); the others run the
 *   baseline's;
 * - the levers are merged; where two set the same lever, the parking ratio
 *   takes the lowest and any other lever the later scenario's; near
 *   transit outside Honolulu the runner keeps the benchmark's 0.5 over
 *   Parking's 0.9;
 * - the TOD tier and benchmark come from TOD;
 * - available only if every scenario is; the notes are joined.
 * A lever the user or the run sets still wins over all of them.
 */
export function combineScenarios(stack: ScenarioStack | undefined, locality?: string): ScenarioSetup {
  const ids = scenarioIds(stack);
  const base = scenarioOf("baseline").setup(locality ?? HONOLULU);
  if (ids.length === 0) return base;
  if (ids.length === 1) return scenarioOf(ids[0]).setup(locality ?? HONOLULU);
  const setups = ids.map((id) => scenarioOf(id).setup(locality ?? HONOLULU));
  const levers: Partial<SliderInputs> = {};
  for (const s of setups) {
    for (const [key, value] of Object.entries(s.levers) as [keyof SliderInputs, never][]) {
      const prev = levers[key];
      levers[key] =
        key === "parking_ratio" && typeof prev === "number" ? (Math.min(prev, value) as never) : value;
    }
  }
  const tod = setups.find((s) => s.tod_tier !== undefined || s.tod_benchmark !== undefined);
  const note = setups.map((s) => s.note).filter(Boolean).join(" ");
  return {
    pathway: setups.find((s) => s.pathway !== base.pathway)?.pathway ?? base.pathway,
    levers,
    ...(tod?.tod_tier !== undefined && { tod_tier: tod.tod_tier }),
    ...(tod?.tod_benchmark !== undefined && { tod_benchmark: tod.tod_benchmark }),
    available: setups.every((s) => s.available),
    ...(note && { note }),
  };
}

/** a scenario's pathway and levers in a county; a stack of several is
 *  combined (combineScenarios) */
export const scenarioSetup = (id: ScenarioStack, locality?: string): ScenarioSetup =>
  typeof id === "string" ? scenarioOf(id).setup(locality ?? HONOLULU) : combineScenarios(id, locality);
