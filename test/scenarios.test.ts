// The four scenarios (src/scenarios/scenarios.ts): what each runs in each
// county, the fee levers the fee scenario uses (a share of the fees, and the
// challenge's $50,000-per-unit benchmark), and the parcel runner with a
// scenario.

import { describe, expect, it } from "vitest";

import sample from "../data/sample/parcels.csv?raw";
import type { ProgramId } from "../src/calculations";
import { calcParcel, countyLeverDefaults, DEFAULT_INPUTS, parcelInputs, type Parcel } from "../src/parcels";
import { parseParcelCsv } from "../src/scenarios/parcels";
import { runParcels, summarizeRuns } from "../src/scenarios/run";
import {
  BENCHMARK_FEE_PER_UNIT,
  SCENARIOS,
  SCENARIO_FEE_SCALE,
  SCENARIO_TOD_TIER,
  feeSourceLevers,
  SCENARIO_PARKING_RATIO,
  baselinePathway,
  combineScenarios,
  hasScenario,
  scenarioIds,
  scenarioOf,
  scenarioSetup,
  stackLabel,
} from "../src/scenarios/scenarios";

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
