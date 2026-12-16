// The scenarios, the benchmark TOD rule, the statewide parcel table and the parcel runner.
// Each describe block below was a separate test file; its first comment says what it covers.

import { describe, expect, it } from "vitest";
import sample from "../data/sample/parcels.csv?raw";
import { type ProgramId } from "../src/calculations";
import { calcParcel, countyLeverDefaults, DEFAULT_INPUTS, parcelInputs, type Parcel, pathwayEnvelope } from "../src/parcels";
import { parseParcelCsv, type StatewideParcel, landCostPerSqft, PARCEL_COLUMNS, toParcel } from "../src/scenarios/parcels";
import { runParcels, summarizeRuns, runParcel, type TodDistrictFields, multifamilyMinUnits } from "../src/scenarios/run";
import { BENCHMARK_FEE_PER_UNIT, SCENARIOS, SCENARIO_FEE_SCALE, SCENARIO_TOD_TIER, feeSourceLevers, SCENARIO_PARKING_RATIO, baselinePathway, combineScenarios, hasScenario, scenarioIds, scenarioOf, scenarioSetup, stackLabel } from "../src/scenarios/scenarios";
import { currentLimits, zoneKey } from "../src/core/zoning";
import { getLocality, registerLocality } from "../src/localities";
import { ACT159_MIN_FAR, benchmarkEligible, todBenchmarkLevers, todBenchmarkRule, TOD_BENCHMARK } from "../src/scenarios/tod";
import { checkLocality } from "../src/core/check";
import { type Locality } from "../src/core/locality";
import { kauai } from "../src/localities/hi/kauai";
import { maui } from "../src/localities/hi/maui";

describe("scenarios", () => {
  // The four scenarios (src/scenarios/scenarios.ts): what each runs in each
  // county, the fee levers the fee scenario uses (a share of the fees, and the
  // challenge's $50,000-per-unit benchmark), and the parcel runner with a
  // scenario.

  const COUNTIES = ["hi-honolulu", "hi-maui", "hi-hawaii", "hi-kauai"];

  describe("the scenarios", () => {
    it("baseline, TOD, parking and fees, in that order", () => {
      expect(SCENARIOS.map((s) => s.id)).toEqual(["baseline", "tod", "parking", "fees"]);
    });

    it("an unknown id is the baseline", () => {
      expect(scenarioOf("bill7").id).toBe("baseline");
    });

    it("Honolulu's baseline is the Standard pathway; the others' is current zoning", () => {
      expect(scenarioSetup("baseline", "hi-honolulu")).toEqual({ pathway: "bill6", levers: {}, available: true });
      for (const c of COUNTIES.slice(1)) expect(scenarioSetup("baseline", c).pathway).toBe("current");
    });

    it("TOD runs Honolulu's TOD pathway; elsewhere the baseline pathway, with the benchmark near a major stop", () => {
      expect(scenarioSetup("tod", "hi-honolulu")).toMatchObject({
        pathway: "tod",
        tod_tier: SCENARIO_TOD_TIER,
        available: true,
      });
      expect(SCENARIO_TOD_TIER).toBe("with_benefits");
      for (const c of COUNTIES.slice(1)) {
        const s = scenarioSetup("tod", c);
        expect(s.available).toBe(true);
        expect(s.tod_benchmark).toBe(true);
        expect(s.pathway).toBe("current");
        expect(s.levers).toEqual({});
        expect(s.tod_tier).toBeUndefined();
      }
    });

    it("parking and fees run the baseline pathway with one lever each, in every county", () => {
      for (const c of COUNTIES) {
        const base = scenarioSetup("baseline", c).pathway;
        expect(scenarioSetup("parking", c)).toMatchObject({
          pathway: base,
          levers: { parking_ratio: SCENARIO_PARKING_RATIO },
        });
        expect(scenarioSetup("fees", c)).toMatchObject({
          pathway: base,
          levers: { fee_scale: SCENARIO_FEE_SCALE },
        });
      }
    });
  });

  describe("the fee lever", () => {
    const parcel = { lot_sqft: 20000, zone_class: "A-2", height: 60 };

    it("1 changes nothing", () => {
      expect(calcParcel("bill6", parcel, { fee_scale: 1 })).toEqual(calcParcel("bill6", parcel));
    });

    it("0.5 halves every fee line but construction management", () => {
      const full = calcParcel("bill6", parcel).soft_cost_breakdown!;
      const half = calcParcel("bill6", parcel, { fee_scale: 0.5 }).soft_cost_breakdown!;
      for (const [k, v] of Object.entries(full)) {
        if (k === "total") continue;
        const expected = k === "construction_mgmt" ? v : v * 0.5;
        expect(half[k as keyof typeof half], k).toBeCloseTo(expected, 6);
      }
    });

    it("lower fees never lower the return", () => {
      for (const locality of COUNTIES) {
        const p =
          locality === "hi-honolulu"
            ? parcel
            : { locality, lot_sqft: 20000, zone_class: locality === "hi-kauai" ? "R-20" : locality === "hi-hawaii" ? "RM-2" : "A-2", height: 45 };
        const pathway = scenarioSetup("baseline", locality).pathway;
        expect(calcParcel(pathway, p, { fee_scale: 0.5 }).dev_roc).toBeGreaterThanOrEqual(
          calcParcel(pathway, p).dev_roc
        );
      }
    });
  });

  describe("the challenge's $50,000-per-unit fee benchmark", () => {
    const cases: [string, ProgramId, Record<string, unknown>][] = [
      ["hi-honolulu", "bill6", { lot_sqft: 20000, zone_class: "A-2", height: 60 }],
      ["hi-maui", "current", { locality: "hi-maui", lot_sqft: 20000, zone_class: "A-2", height: 60 }],
      ["hi-hawaii", "current", { locality: "hi-hawaii", lot_sqft: 17000, zone_class: "CV-10", height: 45 }],
      ["hi-kauai", "current", { locality: "hi-kauai", lot_sqft: 20000, zone_class: "R-20", height: 40 }],
    ];
    const fees = (b: Record<string, number>) =>
      Object.entries(b).reduce((s, [k, v]) => (k === "total" || k === "construction_mgmt" ? s : s + v), 0);

    it.each(cases)("%s: the fees come to $50,000 a unit, and the cut to $25,000", (_, pathway, p) => {
      const parcel = p as unknown as Parcel;
      const county = calcParcel(pathway, parcel);
      const bench = calcParcel(pathway, parcel, feeSourceLevers("benchmark"));
      const cut = calcParcel(pathway, parcel, { ...feeSourceLevers("benchmark"), fee_scale: SCENARIO_FEE_SCALE });
      const units = bench.max_units;
      expect(units).toBe(county.max_units);
      expect(fees(bench.soft_cost_breakdown! as unknown as Record<string, number>)).toBeCloseTo(BENCHMARK_FEE_PER_UNIT * units, 4);
      expect(fees(cut.soft_cost_breakdown! as unknown as Record<string, number>)).toBeCloseTo(25000 * units, 4);
      // construction management isn't a fee
      expect(bench.soft_cost_breakdown!.construction_mgmt).toBeCloseTo(county.soft_cost_breakdown!.construction_mgmt, 6);
      // each county's own fees are under the benchmark
      expect(fees(county.soft_cost_breakdown! as unknown as Record<string, number>) / units).toBeLessThan(BENCHMARK_FEE_PER_UNIT);
    });

    it("the lines keep the county's proportions", () => {
      const [, pathway, p] = cases[1];
      const parcel = p as unknown as Parcel;
      const county = calcParcel(pathway, parcel).soft_cost_breakdown!;
      const bench = calcParcel(pathway, parcel, feeSourceLevers("benchmark")).soft_cost_breakdown!;
      const ratio = bench.park_dedication / county.park_dedication;
      expect(bench.building_permit / county.building_permit).toBeCloseTo(ratio, 9);
      expect(bench.wsfc / county.wsfc).toBeCloseTo(ratio, 9);
    });

    it("the county source sets nothing", () => {
      expect(feeSourceLevers("county")).toEqual({});
    });

    it("the runner applies the fee source to the baseline and the fee scenario alike", () => {
      const { parcels } = parseParcelCsv(sample);
      const base = runParcels(parcels, { fee_source: "benchmark" });
      const cut = runParcels(parcels, { scenario: "fees", fee_source: "benchmark" });
      cut.forEach((r, i) => {
        const b = base[i].output;
        if (r.status !== "run" || !r.output || !b) return;
        expect(b.soft_cost - b.soft_cost_breakdown!.construction_mgmt).toBeCloseTo(BENCHMARK_FEE_PER_UNIT * b.max_units, 2);
        expect(r.output.dev_roc).toBeGreaterThanOrEqual(b.dev_roc);
      });
    });
  });

  describe("each county's land cost default", () => {
    it("Honolulu $170, Maui $75, Hawaiʻi $55, Kauaʻi $50; a lever setting still wins", () => {
      const expected = { "hi-honolulu": 170, "hi-maui": 75, "hi-hawaii": 55, "hi-kauai": 50 };
      // a multi-family zone in each county
      const zone: Record<string, string> = { "hi-honolulu": "A-2", "hi-maui": "A-2", "hi-hawaii": "RM-2", "hi-kauai": "R-20" };
      for (const [locality, land] of Object.entries(expected)) {
        expect(countyLeverDefaults(locality).land_cost, locality).toBe(land);
        const p = { locality, lot_sqft: 20000, zone_class: zone[locality], height: 45 };
        expect(parcelInputs(baselinePathway(locality), p).land_cost, locality).toBe(land);
        expect(parcelInputs(baselinePathway(locality), p, { land_cost: 99 }).land_cost).toBe(99);
      }
      // a parcel with no locality is Honolulu's
      expect(parcelInputs("bill6", { lot_sqft: 20000, zone_class: "A-2", height: 60 }).land_cost).toBe(170);
    });

    it("Maui and Hawaiʻi County default to all studios; Honolulu and Kauaʻi keep half studios", () => {
      expect(countyLeverDefaults("hi-maui").unit_type).toBe("studio_100");
      expect(countyLeverDefaults("hi-hawaii").unit_type).toBe("studio_100");
      expect(countyLeverDefaults("hi-honolulu").unit_type).toBeUndefined();
      expect(countyLeverDefaults("hi-kauai").unit_type).toBeUndefined();
      const p = { locality: "hi-hawaii", lot_sqft: 17000, zone_class: "CV-10", height: 45 };
      expect(parcelInputs("current", p).unit_type).toBe("studio_100");
    });

    it("the pathway defaults keep the original model's $130", () => {
      expect(DEFAULT_INPUTS.bill6.land_cost).toBe(130);
    });
  });

  describe("the parcel runner with a scenario", () => {
    const { parcels } = parseParcelCsv(sample);
    const base = runParcels(parcels);

    it("the baseline is the default", () => {
      expect(runParcels(parcels, { scenario: "baseline" })).toEqual(base);
    });

    it("parking: 0.9 stalls per unit in every county", () => {
      const parking = runParcels(parcels, { scenario: "parking" });
      let checked = 0;
      for (const r of parking) {
        if (r.status !== "run" || !r.output) continue;
        const units = r.output.max_units;
        // Honolulu rounds a half up; Hawaiʻi County rounds any fraction up
        if (r.locality === "hi-honolulu") expect(r.output.parking_stalls).toBe(Math.floor(0.9 * units + 0.5 + 1e-9));
        else if (r.locality === "hi-hawaii") expect(r.output.parking_stalls).toBe(Math.ceil(0.9 * units - 1e-9));
        else continue;
        checked++;
      }
      expect(checked).toBeGreaterThan(0);
    });

    it("fees: a higher return and never fewer units", () => {
      // in Honolulu, cheaper fees can make the open-space bonus worth taking,
      // so a few parcels build more
      const fees = runParcels(parcels, { scenario: "fees" });
      fees.forEach((r, i) => {
        if (r.status !== "run" || !r.output || !base[i].output) return;
        expect(r.output.max_units).toBeGreaterThanOrEqual(base[i].output!.max_units);
        expect(r.output.dev_roc).toBeGreaterThanOrEqual(base[i].output!.dev_roc);
      });
    });

    it("fees: lower fees can make the open-space bonus pay", () => {
      const p = { lot_sqft: 7640, zone_class: "BMX-3", height: 200 };
      // at $130 land, this lot takes the open-space bonus at 60% of fees, but
      // not at 70%
      const at = (fee_scale: number) => calcParcel("bill6", p, { land_cost: 130, fee_scale }).max_units;
      expect(at(0.7)).toBe(at(1));
      expect(at(0.6)).toBeGreaterThan(at(1));
    });

    it("TOD: parcels outside a TOD district and away from a major stop keep the baseline", () => {
      // no transit distance: no district (none in the table yet), no benchmark
      const far = parcels.map(({ transit_distance_mi: _, ...p }) => p);
      const tod = runParcels(far, { scenario: "tod" });
      expect(summarizeRuns(tod)).toEqual(summarizeRuns(runParcels(far)));
    });

    it("TOD: parcels near a major stop get the benchmark rule outside Honolulu, and never fewer units", () => {
      const tod = runParcels(parcels, { scenario: "tod" });
      tod.forEach((r, i) => {
        const b = base[i];
        if (r.status !== "run" || !r.output || !b.output) return;
        // Honolulu keeps the city's own rules: no transit distance applies
        const nearby = parcels[i].locality !== "hi-honolulu" && (parcels[i].transit_distance_mi ?? Infinity) <= 0.5;
        expect(r.tod_rule).toBe(nearby ? "benchmark" : "none");
        if (nearby) expect(r.output.max_units).toBeGreaterThanOrEqual(b.output.max_units);
        else expect(r.output).toEqual(b.output);
      });
    });

    it("a lever set for the run still wins over the scenario's", () => {
      // Kauaʻi's own 2 stalls per unit set back: its baseline again
      const kauai = parcels.filter((p) => p.locality === "hi-kauai");
      expect(kauai.length).toBeGreaterThan(0);
      expect(runParcels(kauai, { scenario: "parking", levers: { parking_ratio: 2 } })).toEqual(runParcels(kauai));
    });
  });

  describe("stacked scenarios", () => {
    const { parcels } = parseParcelCsv(sample);
    const base = runParcels(parcels);

    it("a stack's ids: each once, in the scenarios' order, without the baseline", () => {
      expect(scenarioIds(["fees", "tod", "fees", "baseline", "bill7"])).toEqual(["tod", "fees"]);
      expect(scenarioIds("parking")).toEqual(["parking"]);
      expect(scenarioIds(undefined)).toEqual([]);
      expect(hasScenario(["parking", "fees"], "fees")).toBe(true);
      expect(hasScenario("tod", "fees")).toBe(false);
      expect(stackLabel(["fees", "tod"])).toBe("TOD + Developer Fees");
      expect(stackLabel([])).toBe("Baseline");
    });

    it("none, or one, is that scenario's own setup", () => {
      for (const c of COUNTIES) {
        expect(combineScenarios([], c)).toEqual(scenarioSetup("baseline", c));
        for (const s of SCENARIOS) expect(combineScenarios([s.id], c)).toEqual(scenarioSetup(s.id, c));
      }
    });

    it("all three: TOD's pathway and benchmark, Parking's cut and the fee cut", () => {
      for (const c of COUNTIES) {
        const all = combineScenarios(["tod", "parking", "fees"], c);
        const tod = scenarioSetup("tod", c);
        expect(all.pathway).toBe(tod.pathway);
        expect(all.tod_tier).toBe(tod.tod_tier);
        expect(all.tod_benchmark).toBe(tod.tod_benchmark);
        expect(all.levers).toEqual({ parking_ratio: SCENARIO_PARKING_RATIO, fee_scale: SCENARIO_FEE_SCALE });
        expect(all.available).toBe(true);
        // the order picked doesn't matter
        expect(combineScenarios(["fees", "parking", "tod"], c)).toEqual(all);
      }
    });

    it("parking and fees together: both levers on the baseline pathway", () => {
      const pf = scenarioSetup(["parking", "fees"], "hi-maui");
      expect(pf.pathway).toBe("current");
      expect(pf.levers).toEqual({ parking_ratio: SCENARIO_PARKING_RATIO, fee_scale: SCENARIO_FEE_SCALE });
    });

    it("the runner: a one-scenario stack matches that scenario", () => {
      for (const s of SCENARIOS) {
        expect(runParcels(parcels, { scenario: [s.id] })).toEqual(runParcels(parcels, { scenario: s.id }));
      }
    });

    it("the runner: the full stack never builds fewer units, and caps the parking", () => {
      const all = runParcels(parcels, { scenario: ["tod", "parking", "fees"] });
      all.forEach((r, i) => {
        const b = base[i];
        if (r.status !== "run" || !r.output || !b.output) return;
        expect(r.output.max_units).toBeGreaterThanOrEqual(b.output.max_units);
        // 0.9 stalls per unit at most, rounded
        expect(r.output.parking_stalls).toBeLessThanOrEqual(r.output.max_units);
        // TOD is in the stack, so each parcel says which TOD rule it ran under
        expect(r.tod_rule).toBeDefined();
      });
    });
  });
});

describe("tod", () => {
  // The benchmark TOD rule (src/scenarios/tod.ts) and the TOD scenario in
  // statewide runs (src/scenarios/run.ts): who gets it, what envelope it gives,
  // and that parcels outside the threshold keep their baseline result.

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
        parking_ratio: 0.5,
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
      expect(levers.parking_ratio).toBe(0.5);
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
});

describe("statewide-parcels", () => {
  // The statewide parcel table (src/scenarios/parcels.ts): reading the CSV,
  // the rows it leaves out, the land cost it gives the engine, and the sample
  // in data/sample/parcels.csv running end to end in every county.

  const HEADER = PARCEL_COLUMNS.join(",");
  const csv = (...rows: string[]) => [HEADER, ...rows].join("\n");
  const GOOD = "hi-maui,T-1,15000,A-2,45,1400000,100000,vacant,0,0.5,false";

  describe("reading the CSV", () => {
    it("reads a row into a parcel", () => {
      const { parcels, problems } = parseParcelCsv(csv(GOOD));
      expect(problems).toEqual([]);
      expect(parcels).toEqual([
        {
          locality: "hi-maui",
          tmk: "T-1",
          lot_sqft: 15000,
          zone_class: "A-2",
          height: 45,
          land_value: 1400000,
          building_value: 100000,
          existing_use: "vacant",
          existing_units: 0,
          transit_distance_mi: 0.5,
          parking_exempt: false,
        },
      ]);
    });

    it("blank transit distance and parking exemption are left out", () => {
      const { parcels } = parseParcelCsv(csv("hi-maui,T-1,15000,A-2,45,1400000,0,vacant,0,,"));
      expect(parcels[0]).not.toHaveProperty("transit_distance_mi");
      expect(parcels[0]).not.toHaveProperty("parking_exempt");
    });

    it("values and use not known yet may be blank", () => {
      const { parcels, problems } = parseParcelCsv(csv("hi-maui,T-1,15000,A-2,45,,,,,,"));
      expect(problems).toEqual([]);
      expect(parcels[0]).toEqual({
        locality: "hi-maui",
        tmk: "T-1",
        lot_sqft: 15000,
        zone_class: "A-2",
        height: 45,
      });
    });

    it("other columns are ignored", () => {
      const { parcels, problems } = parseParcelCsv(`${HEADER},join_status\n${GOOD},matched`);
      expect(problems).toEqual([]);
      expect(parcels[0]).not.toHaveProperty("join_status");
    });

    it("skips comments, blank lines and Windows line endings", () => {
      const { parcels, problems } = parseParcelCsv(`# a comment\r\n${HEADER}\r\n\r\n${GOOD}\r\n`);
      expect(problems).toEqual([]);
      expect(parcels).toHaveLength(1);
    });

    it("columns may come in any order", () => {
      const cols = [...PARCEL_COLUMNS].reverse();
      const values = GOOD.split(",").reverse();
      const { parcels } = parseParcelCsv(`${cols.join(",")}\n${values.join(",")}`);
      expect(parcels[0].tmk).toBe("T-1");
      expect(parcels[0].lot_sqft).toBe(15000);
    });

    it("a header without every column reads nothing", () => {
      expect(parseParcelCsv("locality,tmk\nhi-maui,T-1")).toEqual({
        parcels: [],
        problems: [
          "header: missing lot_sqft, zone_class, height, land_value, building_value, existing_use, existing_units, transit_distance_mi, parking_exempt",
        ],
      });
    });
  });

  describe("rows with problems are left out and named", () => {
    it.each([
      ["hi-oahu,T-1,15000,A-2,45,1400000,0,vacant,0,,", 'locality: unknown "hi-oahu"'],
      ["hi-maui,,15000,A-2,45,1400000,0,vacant,0,,", "tmk: missing"],
      ["hi-maui,T-1,0,A-2,45,1400000,0,vacant,0,,", "lot_sqft: must be more than 0"],
      ["hi-maui,T-1,abc,A-2,45,1400000,0,vacant,0,,", 'lot_sqft: "abc" is not a number'],
      ["hi-maui,T-1,15000,A-2,45,-1,0,vacant,0,,", "land_value: must be at least 0"],
      ["hi-maui,T-1,15000,A-2,45,1400000,0,house,0,,", 'existing_use: "house" is not one of'],
      ["hi-maui,T-1,15000,A-2,45,1400000,0,vacant,1.5,,", "existing_units: must be a whole number"],
      ["hi-maui,T-1,15000,A-2,45,1400000,0,vacant,0,,yes", 'parking_exempt: "yes" is not true'],
      ["hi-maui,T-1,15000,A-2,45", "5 fields, the header has 11"],
      ['hi-maui,"T,1",15000,A-2,45,1400000,0,vacant,0,,', "quoted fields are not supported"],
    ])("%s", (row, problem) => {
      const { parcels, problems } = parseParcelCsv(csv(GOOD, row));
      expect(parcels).toHaveLength(1);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`row 3: ${problem}`);
    });
  });

  describe("land cost from assessed value", () => {
    const p: StatewideParcel = {
      locality: "hi-kauai",
      tmk: "T-2",
      lot_sqft: 10000,
      zone_class: "R-4",
      height: 30,
      land_value: 550000,
      building_value: 300000,
      existing_use: "single_family",
      existing_units: 1,
    };

    it("land alone, or land and buildings for a lot torn down", () => {
      expect(landCostPerSqft(p)).toBe(55);
      expect(landCostPerSqft(p, "total")).toBe(85);
    });

    it("undefined when the values are not known, so the default applies", () => {
      const { land_value, building_value, ...unknown } = p;
      expect(landCostPerSqft(unknown)).toBeUndefined();
      expect(landCostPerSqft({ ...unknown, land_value }, "total")).toBeUndefined();
      expect(landCostPerSqft({ ...unknown, land_value })).toBe(55);
      // the engine's own default land cost, as with no lever
      const parcel = toParcel(unknown);
      expect(calcParcel("current", parcel, { land_cost: landCostPerSqft(unknown) })).toEqual(
        calcParcel("current", parcel)
      );
    });

    it("is the land cost the pro forma carries", () => {
      const r = calcParcel("current", toParcel(p), { land_cost: landCostPerSqft(p, "total") });
      expect(r.dev_land_cost).toBeCloseTo(850000, 6);
    });
  });

  describe("the sample table", () => {
    const { parcels, problems } = parseParcelCsv(sample);

    it("reads every row, in all four counties", () => {
      expect(problems).toEqual([]);
      expect(new Set(parcels.map((p) => p.locality))).toEqual(
        new Set(["hi-honolulu", "hi-maui", "hi-hawaii", "hi-kauai"])
      );
    });

    // single-family zones the configs do not list yet (the missing-middle
    // scenario adds them) stop with an error, so only the rest run here
    const runnable = parcels.filter(
      (p) => !["R-3", "RS-10"].includes(p.zone_class)
    );

    it.each(runnable.map((p) => [p.tmk, p] as const))("%s runs on current zoning", (_, p) => {
      const r = calcParcel("current", toParcel(p), { land_cost: landCostPerSqft(p) });
      expect(r.tmk).toBe(p.tmk);
      // every sample row has a land value
      expect(r.dev_land_cost).toBeCloseTo(p.land_value!, 6);
      for (const [k, v] of Object.entries(r)) {
        if (typeof v === "number") expect(Number.isFinite(v), k).toBe(true);
      }
    });
  });
});

describe("run-parcels", () => {
  // Matching parcel data's zone names to a county's config (zoneKey) and
  // running the parcel table on current zoning (src/scenarios/run.ts).

  describe("zone names in parcel data", () => {
    it("a listed zone is itself", () => {
      expect(zoneKey(kauai, "R-20")).toBe("R-20");
      expect(zoneKey(getLocality("hi-hawaii"), "RM-.75")).toBe("RM-.75");
    });

    it("Kauaʻi: overlays after the base district are dropped", () => {
      expect(zoneKey(kauai, "R-10/ST-P")).toBe("R-10");
      expect(zoneKey(kauai, "R-6/PD")).toBe("R-6");
      expect(zoneKey(kauai, "CG/ST-P")).toBe("CG");
    });

    it("Maui: the map's H is the Hotel district", () => {
      expect(zoneKey(maui, "H")).toBe("Hotel");
    });

    it("a zone with no match stays as written, for the lookup to report", () => {
      expect(zoneKey(kauai, "R-8")).toBe("R-8");
      expect(zoneKey(kauai, "PD/ST-CE")).toBe("PD/ST-CE");
      expect(zoneKey(maui, "R-3")).toBe("R-3");
    });

    it("an alias to a zone the config does not list is a config problem", () => {
      const loc: Locality = { ...maui, zone_names: { aliases: { X: "Nowhere" }, source: "test" } };
      expect(checkLocality(loc)).toContain('hi-maui zone_names.aliases.X: "Nowhere" is not a listed zone');
    });
  });

  const parcel = (p: Partial<StatewideParcel>): StatewideParcel => ({
    locality: "hi-kauai",
    tmk: "T-1",
    lot_sqft: 20000,
    zone_class: "R-20",
    height: 40,
    ...p,
  });

  describe("running a parcel", () => {
    it("an overlay parcel runs on its base district's rules", () => {
      const r = runParcel(parcel({ zone_class: "R-20/ST-P", land_value: 900000 }));
      expect(r.status).toBe("run");
      expect(r.zone_label).toBe("R-20/ST-P");
      expect(r.zone_class).toBe("R-20");
      expect(r.output).toEqual(
        calcParcel("current", { locality: "hi-kauai", tmk: "T-1", lot_sqft: 20000, zone_class: "R-20", height: 40 }, {
          land_cost: 45,
        })
      );
      expect(r.land_cost_source).toBe("assessed");
      expect(r.level).toMatch(/poor|marginal|strong/);
    });

    it("without a land value, the engine's default land cost, and the run says so", () => {
      const r = runParcel(parcel({}));
      expect(r.land_cost_source).toBe("default");
      expect(r.output).toEqual(calcParcel("current", { locality: "hi-kauai", tmk: "T-1", lot_sqft: 20000, zone_class: "R-20", height: 40 }));
    });

    it("a zone the config does not list is not modeled, not an error", () => {
      const r = runParcel(parcel({ zone_class: "A" }));
      expect(r.status).toBe("not_modeled");
      expect(r.reason).toBe('no rules for zone "A"');
      expect(r.output).toBeUndefined();
    });

    it("a zone that does not allow multi-family housing is not modeled", () => {
      const r = runParcel(parcel({ locality: "hi-honolulu", zone_class: "I-2", height: 60 }));
      expect(r.status).toBe("not_modeled");
      expect(r.reason).toMatch(/not permitted in I-2/);
    });

    it("a single-family zone is not modeled (Honolulu R-5, ROH Table 21-5.1)", () => {
      const r = runParcel(parcel({ locality: "hi-honolulu", zone_class: "R-5" }));
      expect(r.status).toBe("not_modeled");
      expect(r.reason).toMatch(/not permitted in R-5/);
    });

    it("an engine error is caught and reported, and the rest still run", () => {
      // a county whose R-20 is listed but has no current zoning: the engine
      // falls back to a bill6 coverage the zone does not have, and stops
      const broken: Locality = JSON.parse(JSON.stringify(kauai));
      broken.id = "zz-broken";
      delete broken.rules.zones["R-20"].current;
      registerLocality(broken);
      const runs = runParcels([parcel({ locality: "zz-broken" }), parcel({})]);
      expect(runs[0].status).toBe("error");
      expect(runs[0].reason).toMatch(/no bill6 lot coverage for zone "R-20"/);
      expect(runs[1].status).toBe("run");
    });
  });

  describe("the sample table", () => {
    const { parcels } = parseParcelCsv(sample);
    const runs = runParcels(parcels);

    it("every row is run or named as not modeled", () => {
      expect(runs.filter((r) => r.status === "error")).toEqual([]);
      // the single-family zones the configs do not list yet
      expect(runs.filter((r) => r.status === "not_modeled").map((r) => r.zone_label).sort()).toEqual(["R-3", "R-5", "R-5", "RS-10"]);
    });

    it("totals by county add up", () => {
      const summary = summarizeRuns(runs);
      expect(summary.map((s) => s.locality)).toEqual(["hi-honolulu", "hi-maui", "hi-hawaii", "hi-kauai"]);
      for (const s of summary) {
        expect(s.run + s.not_modeled + s.error).toBe(s.parcels);
        expect(s.strong_units).toBeLessThanOrEqual(s.units);
        expect(s.multifamily).toBeLessThanOrEqual(s.run);
      }
      expect(summary.reduce((n, s) => n + s.parcels, 0)).toBe(parcels.length);
      const units = runs.reduce((n, r) => n + (r.output?.max_units ?? 0), 0);
      expect(summary.reduce((n, s) => n + s.units, 0)).toBe(units);
      const multifamily = runs.filter(
        (r) => r.status === "run" && (r.output?.max_units ?? 0) >= multifamilyMinUnits(r.locality)
      ).length;
      expect(summary.reduce((n, s) => n + s.multifamily, 0)).toBe(multifamily);
    });

    it("multi-family minimum: Hawaiʻi County and Maui 3 units, Kauaʻi 2, 2 elsewhere", () => {
      expect(multifamilyMinUnits("hi-hawaii")).toBe(3);
      expect(multifamilyMinUnits("hi-kauai")).toBe(2);
      expect(multifamilyMinUnits("hi-maui")).toBe(3);
      expect(multifamilyMinUnits("hi-honolulu")).toBe(2);
    });
  });
});
