// The benchmark TOD rule (src/scenarios/tod.ts) and the TOD scenario in
// statewide runs (src/scenarios/run.ts): who gets it, what envelope it gives,
// and that parcels outside the threshold keep their baseline result.

import { describe, expect, it } from "vitest";

import { currentLimits } from "../src/core/zoning";
import { getLocality } from "../src/localities";
import { calcParcel, pathwayEnvelope, type Parcel } from "../src/parcels";
import type { StatewideParcel } from "../src/scenarios/parcels";
import { runParcel, type TodDistrictFields } from "../src/scenarios/run";
import { SCENARIO_PARKING_RATIO } from "../src/scenarios/scenarios";
import {
  ACT159_MIN_FAR,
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
// Honolulu TOD district parcels (made up, with the fields of the Oʻahu TOD
// file): a BMX-3 lot in Kalihi, and an industrial lot by the airport
const KALIHI: StatewideParcel = { locality: "hi-honolulu", tmk: "T-KALIHI", lot_sqft: 52228, zone_class: "BMX-3", height: 200 };
const AIRPORT: StatewideParcel = { locality: "hi-honolulu", tmk: "T-AIRPORT", lot_sqft: 200000, zone_class: "I-2", height: 60 };
const DISTRICTS = new Map<string, TodDistrictFields>([
  ["T-KALIHI", { tod_regime: "ipdt", station_area: "Kalihi", tod_precinct: "tiz", slu_urban: true }],
  ["T-AIRPORT", { tod_regime: "ipdt", station_area: "Airport", tod_precinct: "core", slu_urban: true }],
]);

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

  it("keeps Honolulu on the city's rules: a parcel near a stop, outside the districts, keeps its baseline", () => {
    const base = runParcel(near(HNL, 0.1));
    const tod = runParcel(near(HNL, 0.1), { scenario: "tod", tod_districts: DISTRICTS });
    expect(tod.tod_rule).toBe("none");
    expect(tod.output).toEqual(base.output);
  });

  it("runs Honolulu's TOD pathway on a district parcel, at full approval, near a stop or not", () => {
    for (const p of [KALIHI, near(KALIHI, 0.1)]) {
      const tod = runParcel(p, { scenario: "tod", tod_districts: DISTRICTS });
      expect(tod.tod_rule).toBe("honolulu");
      const byHand = calcParcel("tod", { ...KALIHI, ...DISTRICTS.get("T-KALIHI") } as Parcel, {}, { tier: "with_benefits" });
      expect(tod.output!.max_units).toBe(byHand.max_units);
      expect(tod.output!.max_units).toBeGreaterThan(runParcel(KALIHI).output!.max_units);
    }
  });

  it("runs an industrial district parcel under IPD-T, which allows housing there", () => {
    expect(runParcel(AIRPORT).status).toBe("not_modeled");
    expect(runParcel(AIRPORT, { scenario: "tod" }).status).toBe("not_modeled"); // no district fields
    const tod = runParcel(AIRPORT, { scenario: "tod", tod_districts: DISTRICTS });
    expect(tod.status).toBe("run");
    expect(tod.tod_rule).toBe("honolulu");
    expect(tod.output!.max_units).toBeGreaterThan(0);
  });

  it("gives a nearby Honolulu parcel the benchmark only when asked, to compare the rules", () => {
    const base = runParcel(near(HNL));
    const tod = runParcel(near(HNL), { scenario: "tod", honolulu_tod: "benchmark" });
    expect(tod.tod_rule).toBe("benchmark");
    expect(tod.output!.height_limit).toBe(90);
    expect(tod.output!.max_units).toBeGreaterThan(base.output!.max_units);
    // the same as running the levers by hand on the baseline pathway
    const byHand = calcParcel("bill6", { ...HNL, transit_distance_mi: 0.3 } as Parcel, todBenchmarkLevers("bill6", HNL));
    expect(tod.output!.max_units).toBe(byHand.max_units);
  });

  it("follows the threshold it is given", () => {
    const rule = todBenchmarkRule({ threshold_mi: 0.25 });
    expect(runParcel(near(KAU, 0.3), { scenario: "tod", tod_benchmark: rule }).tod_rule).toBe("none");
    expect(runParcel(near(KAU, 0.2), { scenario: "tod", tod_benchmark: rule }).tod_rule).toBe("benchmark");
  });

  it("applies on the neighbor islands too, on their current zoning", () => {
    const base = runParcel(near(KAU));
    const tod = runParcel(near(KAU), { scenario: "tod" });
    expect(tod.tod_rule).toBe("benchmark");
    expect(tod.output!.max_units).toBeGreaterThanOrEqual(base.output!.max_units);
  });

  it("lets a caller's lever win over the benchmark", () => {
    const tod = runParcel(near(KAU), { scenario: "tod", levers: { height_limit: 70 } });
    expect(tod.tod_rule).toBe("benchmark");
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

describe("the TOD density option: the benchmark or Act 159's FAR 4.0", () => {
  // a Maui B-2 lot (FAR 2.0) and a Hawaiʻi County RM-1 lot (1,000 sqft per
  // unit, no FAR)
  const MAUI: StatewideParcel = { locality: "hi-maui", tmk: "T-MAUI", lot_sqft: 20000, zone_class: "B-2", height: 60 };
  const HILO: StatewideParcel = { locality: "hi-hawaii", tmk: "T-HILO", lot_sqft: 20000, zone_class: "RM-1", height: 45 };

  it("Act 159 sets FAR 4.0 where the zone's is lower and keeps a higher one", () => {
    expect(todBenchmarkLevers("current", MAUI, TOD_BENCHMARK, "act159").max_far).toBe(ACT159_MIN_FAR);
    const b3 = { ...MAUI, zone_class: "B-3" };
    const far = pathwayEnvelope("current", b3).max_far;
    expect(todBenchmarkLevers("current", b3, TOD_BENCHMARK, "act159").max_far).toBe(Math.max(ACT159_MIN_FAR, far));
  });

  it("Act 159 lifts a lot-area unit cap and gives a no-FAR zone FAR 4.0", () => {
    const levers = todBenchmarkLevers("current", HILO, TOD_BENCHMARK, "act159");
    expect(levers.max_far).toBe(4);
    expect(levers.max_units).toBe(Infinity);
    // height and parking are the benchmark's either way
    const bench = todBenchmarkLevers("current", HILO);
    expect(levers.height_limit).toBe(bench.height_limit);
    expect(levers.parking_ratio).toBe(bench.parking_ratio);
  });

  it("on a capped lot, Act 159 builds more than the benchmark, and both more than today", () => {
    const today = runParcel(near(HILO)).output!.max_units;
    const bench = runParcel(near(HILO), { scenario: "tod" }).output!.max_units;
    const act = runParcel(near(HILO), { scenario: "tod", tod_density: "act159" }).output!.max_units;
    expect(bench).toBe(today * 2);
    expect(act).toBeGreaterThan(bench);
  });

  it("does not reach Honolulu, which keeps the city's rules", () => {
    const tod = runParcel(near(HNL), { scenario: "tod", tod_density: "act159" });
    expect(tod.tod_rule).toBe("none");
    expect(tod.output).toEqual(runParcel(near(HNL)).output);
  });
});
