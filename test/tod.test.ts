// The benchmark TOD rule (src/scenarios/tod.ts) and the TOD scenario in
// statewide runs (src/scenarios/run.ts): who gets it, what envelope it gives,
// and that parcels outside the threshold keep their baseline result.

import { describe, expect, it } from "vitest";

import { currentLimits } from "../src/core/zoning";
import { getLocality } from "../src/localities";
import { calcParcel, pathwayEnvelope, type Parcel } from "../src/parcels";
import type { StatewideParcel } from "../src/scenarios/parcels";
import { runParcel } from "../src/scenarios/run";
import { SCENARIO_PARKING_RATIO } from "../src/scenarios/scenarios";
import {
  benchmarkEligible,
  todBenchmarkLevers,
  todBenchmarkRule,
  TOD_BENCHMARK,
} from "../src/scenarios/tod";

const HNL: StatewideParcel = {
  locality: "hi-honolulu",
  tmk: "T-HNL",
  lot_sqft: 20000,
  zone_class: "A-2",
  height: 60,
};
// a Kauaʻi district with a units-per-acre cap
const KAU: StatewideParcel = { locality: "hi-kauai", tmk: "T-KAU", lot_sqft: 43560, zone_class: "R-20", height: 0 };
const near = (p: StatewideParcel, mi = 0.3): StatewideParcel => ({ ...p, transit_distance_mi: mi });

describe("benchmark rule settings", () => {
  it("is ½ mile, height × 1.5 (65 ft floor), FAR and density × 2, market parking", () => {
    expect(TOD_BENCHMARK).toEqual({
      threshold_mi: 0.5,
      height_multiplier: 1.5,
      min_height_ft: 65,
      far_multiplier: 2,
      density_multiplier: 2,
      parking_ratio: SCENARIO_PARKING_RATIO,
    });
    expect(todBenchmarkRule({ threshold_mi: 0.25 }).threshold_mi).toBe(0.25);
    expect(todBenchmarkRule({ threshold_mi: 0.25 }).far_multiplier).toBe(2);
  });

  it("reaches parcels within the threshold, not unknown or farther ones", () => {
    expect(benchmarkEligible(0.5)).toBe(true);
    expect(benchmarkEligible(0.51)).toBe(false);
    expect(benchmarkEligible(undefined)).toBe(false);
    expect(benchmarkEligible(0.3, todBenchmarkRule({ threshold_mi: 0.25 }))).toBe(false);
  });
});

describe("todBenchmarkLevers", () => {
  it("multiplies Honolulu's baseline height and FAR", () => {
    const parcel: Parcel = { ...HNL };
    const env = pathwayEnvelope("bill6", parcel);
    const levers = todBenchmarkLevers("bill6", parcel);
    expect(levers.height_limit).toBe(90);
    expect(levers.max_far).toBeCloseTo(env.max_far * 2, 9);
    expect(levers.parking_ratio).toBe(SCENARIO_PARKING_RATIO);
    expect(levers.max_units).toBeUndefined(); // Honolulu sets no lot area per unit
  });

  it("lifts a low height to 65 ft", () => {
    expect(todBenchmarkLevers("bill6", { ...HNL, height: 30 }).height_limit).toBe(65);
  });

  it("doubles a density cap", () => {
    const parcel: Parcel = { ...KAU };
    const cap = currentLimits(getLocality("hi-kauai"), "R-20", KAU.lot_sqft).max_units!;
    expect(cap).toBeGreaterThan(0);
    expect(todBenchmarkLevers("current", parcel).max_units).toBe(cap * 2);
  });
});

describe("the TOD scenario in statewide runs", () => {
  it("leaves a parcel with no transit distance at its baseline", () => {
    const base = runParcel(HNL);
    const tod = runParcel(HNL, { scenario: "tod" });
    expect(tod.tod_rule).toBe("none");
    expect(tod.output).toEqual(base.output);
  });

  it("gives a nearby Honolulu parcel the benchmark envelope and more units", () => {
    const base = runParcel(near(HNL));
    const tod = runParcel(near(HNL), { scenario: "tod" });
    expect(tod.tod_rule).toBe("benchmark");
    expect(tod.output!.height_limit).toBe(90);
    expect(tod.output!.max_units).toBeGreaterThan(base.output!.max_units);
    // the same as running the levers by hand on the baseline pathway
    const byHand = calcParcel("bill6", { ...HNL, transit_distance_mi: 0.3 } as Parcel, todBenchmarkLevers("bill6", HNL));
    expect(tod.output!.max_units).toBe(byHand.max_units);
  });

  it("follows the threshold it is given", () => {
    const rule = todBenchmarkRule({ threshold_mi: 0.25 });
    expect(runParcel(near(HNL, 0.3), { scenario: "tod", tod_benchmark: rule }).tod_rule).toBe("none");
    expect(runParcel(near(HNL, 0.2), { scenario: "tod", tod_benchmark: rule }).tod_rule).toBe("benchmark");
  });

  it("applies on the neighbor islands too, on their current zoning", () => {
    const base = runParcel(near(KAU));
    const tod = runParcel(near(KAU), { scenario: "tod" });
    expect(tod.tod_rule).toBe("benchmark");
    expect(tod.output!.max_units).toBeGreaterThanOrEqual(base.output!.max_units);
  });

  it("lets a caller's lever win over the benchmark", () => {
    const tod = runParcel(near(HNL), { scenario: "tod", levers: { height_limit: 70 } });
    expect(tod.output!.height_limit).toBe(70);
  });

  it("does not touch other scenarios", () => {
    const parking = runParcel(near(HNL), { scenario: "parking" });
    expect(parking.tod_rule).toBeUndefined();
    expect(parking.output!.height_limit).toBe(60);
  });

  it("skips zones that do not allow multi-family housing", () => {
    const r = runParcel(near({ ...HNL, zone_class: "R-5", height: 30 }), { scenario: "tod" });
    expect(r.status).toBe("not_modeled");
  });
});
