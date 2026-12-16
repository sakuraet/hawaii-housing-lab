// The engine's rule readers (zoning, schedules, fees, parking, market) and running a parcel under any county's config.
// Each describe block below was a separate test file; its first comment says what it covers.

import { describe, expect, it } from "vitest";
import { baseFar, calcFarBill6, commercialFracByZone, excavationDepthByZone, envelopeCoverage, lotCoverage, lotCoverageBill6, openSpaceBonus, openSpaceBonusOver, permitsGroundFloorRetail, waikikiOpenSpaceFrac, zoneName, zoneStepBack, buildingPermitFee as buildingPermitFeeShared, calcParkArea, calcSoftCosts, calcWaterFees, gradingPermit as gradingPermitShared, grubbingPermit as grubbingPermitShared, planReviewFee as planReviewFeeShared, stockpilingPermit as stockpilingPermitShared, wastewaterFee, wsfcCategory, type SoftCostInputs, article6Parking, bicycleRequired, bicycleSpaces, legalParkingRatio, loadingSpaces, loadingSqft, calcParkingIncome, calcPropertyTax, exitCapRate, HOLD, holdEgi, mixRentByAmi, podiumEnvelope, rentByAmi, resolveCapRate } from "../src/calculations/calc-shared";
import { type Locality } from "../src/core/locality";
import { flat, evaluateSchedule, type Schedule } from "../src/core/schedule";
import { FALLBACK_LOT_COVERAGE, zoneCoverage, zoneFar, zoneRules } from "../src/core/zoning";
import { honolulu } from "../src/localities/hi/honolulu";
import { buildingPermitFee, calcFAR, gradingPermit, grubbingPermit, lotCoverage as lotCoverageLegacy, planReviewFee, stockpilingPermit } from "./legacy/calc-shared-v0.1.0";
import { calcParcel } from "../src/parcels";
import { calcParcel as calcParcelPkg, calcSingle, DEFAULT_INPUTS, parcelInputs, type Parcel } from "../src";
import { getLocality, localityIds, registerLocality } from "../src/localities";

describe("zoning", () => {
  // Tests for the zoning lookups (src/core/zoning.ts): the engine reads a
  // locality's rules, and what a zone missing from its config gets.

  // Honolulu with one made-up zone and the strict policy, as a new county
  // would be set up
  const strict: Locality = {
    ...honolulu,
    id: "test-strict",
    name: "Test County",
    unknown_zone: "error",
    rules: {
      ...honolulu.rules,
      zones: {
        "R-TEST": {
          far: { bill6: flat(1.25, "test"), tod: flat(2.0, "test") },
          lot_coverage: { bill6: flat(0.5, "test") },
          commercial_coverage: 0.25,
          open_space_far_ceiling: 3.0,
          open_space: flat(0.2, "test"),
          step_back: { trigger_ft: 50, above_ft: 50, ft_per_10ft: 2 },
          bicycle_required: true,
          residential_permitted: true,
          source: "test",
        },
      },
    },
    assumptions: {
      ...honolulu.assumptions,
      zones: {
        "R-TEST": { excavation_depth_ft: 2 },
      },
      default_zone: { excavation_depth_ft: 10 },
    },
  };

  describe("zone lookups", () => {
    it("Honolulu gives an unlisted zone no FAR, as the original model did", () => {
      expect(zoneRules(honolulu, "XYZ")).toBeUndefined();
      expect(zoneFar(honolulu, "XYZ", "bill6", 20000)).toBe(0);
    });

    it("a strict locality stops on an unlisted zone", () => {
      expect(() => zoneFar(strict, "A-2", "bill6", 20000)).toThrow(/no zoning rules for zone "A-2"/);
    });

    it("the FAR functions read whichever locality they are given", () => {
      expect(calcFarBill6("R-TEST", strict)).toBe(1.25);
      expect(baseFar("R-TEST", 20000, strict)).toBe(2.0);
      // and default to Honolulu
      expect(calcFarBill6("A-2")).toBe(3.0);
    });

    it("a pathway with no FAR in a zone gives 0", () => {
      expect(zoneFar(strict, "R-TEST", "current", 20000)).toBe(0);
    });
  });

  describe("coverage, open space, commercial share and step-backs", () => {
    it("Honolulu gives a zone with no coverage rule the 60% fallback", () => {
      expect(zoneCoverage(honolulu, "I-2", "bill6", 20000)).toBe(FALLBACK_LOT_COVERAGE);
      expect(lotCoverage("XYZ")).toBe(FALLBACK_LOT_COVERAGE);
    });

    it("a strict locality stops on a pathway with no coverage rule", () => {
      expect(() => lotCoverage("R-TEST", strict)).toThrow(/no tod lot coverage for zone "R-TEST"/);
    });

    it("the functions read whichever locality they are given", () => {
      expect(lotCoverageBill6("R-TEST", strict)).toBe(0.5);
      expect(commercialFracByZone("R-TEST", strict)).toBe(0.25);
      expect(permitsGroundFloorRetail("R-TEST", strict)).toBe(true);
      // the bonus is the gap from the TOD base FAR (2.0) to the ceiling (3.0)
      expect(openSpaceBonus("R-TEST", strict)).toBe(1.0);
      expect(openSpaceBonusOver("R-TEST", 2.5, strict)).toBe(0.5);
      expect(waikikiOpenSpaceFrac("R-TEST", 1.0, strict)).toBe(0.2);
      // 20% open space caps coverage at 80%
      expect(envelopeCoverage("R-TEST", 1.0, 0.9, strict)).toBe(0.8);
      expect(zoneStepBack("R-TEST", strict)).toEqual({ trigger_ft: 50, above_ft: 50, ft_per_10ft: 2 });
    });

    it("zoneStepBack returns a copy, so the config can't be changed through it", () => {
      const step_back = zoneStepBack("A-2");
      step_back!.trigger_ft = 999;
      expect(zoneStepBack("A-2")!.trigger_ft).toBe(40);
    });
  });

  describe("excavation and zone names", () => {
    it("excavation depth reads the locality's zone assumptions", () => {
      expect(excavationDepthByZone("R-TEST", strict)).toBe(2);
    });

    it("a zone with no estimate of its own gets the locality's default", () => {
      expect(excavationDepthByZone("OTHER", strict)).toBe(10);
      expect(excavationDepthByZone("XYZ")).toBe(4);
    });

    it("zone names come from the config", () => {
      expect(zoneName("Apart")).toBe("Apartment Precinct");
      expect(zoneName("A-2")).toBe("A-2");
      expect(zoneName("R-TEST", strict)).toBe("R-TEST");
    });
  });
});

describe("schedule", () => {
  // Tests for the schedule rule shape (src/core/schedule.ts). Each case writes
  // one of Honolulu's current formulas as a schedule and checks it gives the
  // same number as the code, exactly, across a sweep of inputs. This shows the
  // shape can hold the county rules before any of them move into config.

  // 0 to 400,000 in uneven steps, plus every band edge the formulas use
  const EDGES = [
    100, 101, 500, 1000, 1100, 7500, 10000, 15000, 15001, 16000, 20000, 30000,
    40000, 50000, 100000, 500000, 2000000,
  ];
  const SWEEP = [
    ...Array.from({ length: 400 }, (_, i) => i * 1013),
    ...EDGES.flatMap((e) => [e - 1, e - 0.5, e, e + 0.5, e + 1]),
  ];

  function expectSame(schedule: Schedule, formula: (x: number) => number) {
    for (const x of SWEEP) {
      expect(evaluateSchedule(schedule, x), `x = ${x}`).toBe(formula(x));
    }
  }

  describe("evaluateSchedule", () => {
    it("returns a flat value whatever x is", () => {
      const s = flat(2.5, "ROH Table 21-3.4");
      expect(evaluateSchedule(s, 0)).toBe(2.5);
      expect(evaluateSchedule(s, 1e9)).toBe(2.5);
    });

    it("returns 0 when no band holds x", () => {
      const s: Schedule = {
        bands: [{ upTo: 10, inclusive: true, base: 1 }],
        source: "test",
      };
      expect(evaluateSchedule(s, 11)).toBe(0);
    });
  });

  describe("schedules reproduce Honolulu's formulas exactly", () => {
    it("lot-scaled FAR, low-density apartment (Table 21-3.3, pre Ord. 26-7)", () => {
      const s: Schedule = {
        bands: [
          { upTo: 10000, inclusive: false, base: 0.3, rate: 0.00003 },
          { upTo: 40000, inclusive: true, base: 0.5, rate: 0.00001 },
          { upTo: null, inclusive: true, base: 0.9 },
        ],
        source: "ROH Table 21-3.3",
      };
      expectSame(s, (x) => calcFAR("A-1", x));
    });

    it("lot-scaled FAR, A-3 (four bands)", () => {
      const s: Schedule = {
        bands: [
          { upTo: 10000, inclusive: false, base: 0.6, rate: 0.00014 },
          { upTo: 20000, inclusive: true, base: 1.6, rate: 0.00004 },
          { upTo: 40000, inclusive: true, base: 2.0, rate: 0.00002 },
          { upTo: null, inclusive: true, base: 2.8 },
        ],
        source: "ROH Table 21-3.3",
      };
      expectSame(s, (x) => calcFAR("A-3", x));
    });

    it("tiered lot coverage, apartment districts", () => {
      const s: Schedule = {
        bands: [
          { upTo: 7500, inclusive: false, base: 0.6 },
          { upTo: 20000, inclusive: true, base: 0.5 },
          { upTo: null, inclusive: true, base: 0.4 },
        ],
        source: "ROH Table 21-3.3",
      };
      expectSame(s, (x) => lotCoverageLegacy("A-2", x));
    });

    it("building permit fee (Table 18-A)", () => {
      const s: Schedule = {
        bands: [
          { upTo: 500, inclusive: true, base: 20 },
          { upTo: 1000, inclusive: true, base: 8, rate: 2.5, per: 100 },
          { upTo: 20000, inclusive: true, base: 12, rate: 2.2, per: 100 },
          { upTo: 50000, inclusive: true, base: 82, rate: 18, per: 1000, over: 20000 },
          { upTo: 100000, inclusive: true, base: 286, rate: 14, per: 1000, over: 50000 },
          { upTo: 500000, inclusive: true, base: 700, rate: 10, per: 1000, over: 100000 },
          { upTo: 2000000, inclusive: true, base: 3200, rate: 5, per: 1000, over: 500000 },
          { upTo: null, inclusive: true, base: 4300, rate: 4.5, per: 1000, over: 2000000 },
        ],
        source: "ROH 18-7.5, Table 18-A",
      };
      expectSame(s, buildingPermitFee);
    });

    it("plan review fee: 10% of the permit fee, $200 to $25,000", () => {
      const s: Schedule = {
        bands: [{ upTo: null, inclusive: true, base: 0, rate: 0.1 }],
        min: 200,
        max: 25000,
        source: "ROH 18-6.1",
      };
      expectSame(s, planReviewFee);
    });

    it("grubbing permit (stepped)", () => {
      const s: Schedule = {
        bands: [
          { upTo: 15001, inclusive: false, base: 0 },
          { upTo: 16000, inclusive: true, base: 125 },
          { upTo: null, inclusive: true, base: 125, rate: 15, over: 16000, step: 1000 },
        ],
        source: "ROH 18A-2.4(b)",
      };
      expectSame(s, grubbingPermit);
    });

    it("grading permit (stepped)", () => {
      const s: Schedule = {
        bands: [
          { upTo: 1000, inclusive: true, base: 505, rate: 55, step: 100 },
          { upTo: 10000, inclusive: false, base: 1000, rate: 55, over: 1000, step: 1000 },
          { upTo: null, inclusive: true, base: 1495, rate: 35, over: 10000, step: 1000 },
        ],
        source: "ROH 18A-2.4",
      };
      expectSame(s, gradingPermit);
    });

    it("stockpiling permit (stepped)", () => {
      const s: Schedule = {
        bands: [
          { upTo: 101, inclusive: false, base: 0 },
          { upTo: 1100, inclusive: true, base: 70 },
          { upTo: null, inclusive: true, base: 70, rate: 15, over: 1100, step: 1000 },
        ],
        source: "ROH 18A-2.4(c)",
      };
      expectSame(s, stockpilingPermit);
    });
  });
});

describe("fees", () => {
  // Tests that the fee and water charge functions read the locality they are
  // given (src/calculations/calc-shared.ts), and default to Honolulu.

  // Honolulu with simple, different fees and water charges
  const other: Locality = {
    ...honolulu,
    id: "test-fees",
    name: "Test County",
    rules: {
      ...honolulu.rules,
      fees: {
        building_permit: flat(1000, "test"),
        plan_review: { ...flat(0, "test"), min: 50 },
        environmental: { ea: 1, eis: 2 },
        temp_occupancy_cert: 3,
        escp: 4,
        installation_trench: 5,
        service_connection: 6,
        grubbing: flat(7, "test"),
        grading: flat(8, "test"),
        stockpiling: flat(9, "test"),
        wastewater: { charge_per_esdu: 1000, esdu_per_unit: flat(1, "test") },
        park_dedication: {
          sqft_per_unit: 50,
          floor_area_fraction: 0.2,
          application_fee: { exempt: 10, in_lieu: 20 },
        },
        school_impact_per_unit: 0,
        source: "test",
      },
      water: {
        wsfc_per_fu: { low_rise: 100, high_rise: 50 },
        low_rise_max_stories: 5,
        min_fu: 10,
        waiver_unit_cap: 2,
        fire_meter_charge: { "4": 1000, "6": 2000, "8": 3000 },
        source: "test",
      },
    },
  };

  describe("fee functions read the locality", () => {
    it("building permit and plan review", () => {
      expect(buildingPermitFeeShared(300000, other)).toBe(1000);
      expect(buildingPermitFeeShared(300000)).toBe(2700);
      expect(planReviewFeeShared(1000, other)).toBe(50);
      expect(planReviewFeeShared(1000)).toBe(200);
    });

    it("wastewater and site permits", () => {
      expect(wastewaterFee(10, 4, other)).toBe(4000);
      expect(wastewaterFee(10, 4)).toBeCloseTo(4 * 0.7 * 7539, 9);
      expect(grubbingPermitShared(20000, other)).toBe(7);
      expect(gradingPermitShared(500, other)).toBe(8);
      expect(stockpilingPermitShared(500, other)).toBe(9);
    });

    it("park dedication land", () => {
      // lesser of 50 sqft x 10 units and 20% of 10,000 sqft
      expect(calcParkArea(10, 10000, other)).toBe(500);
      // lesser of 110 x 10 and 10% of 10,000
      expect(calcParkArea(10, 10000)).toBe(1000);
    });
  });

  describe("water charges read the locality", () => {
    it("the low-rise story limit", () => {
      expect(wsfcCategory(4, other)).toBe("multi_low_rise");
      expect(wsfcCategory(4)).toBe("multi_high_rise");
    });

    it("WSFC and meter cost", () => {
      // 10 units x 7.5 FU at $100 (4 stories is low-rise here); a 4-story
      // building takes a 6" meter (the meter-size assumption is the same everywhere)
      expect(
        calcWaterFees({ max_units: 10, water_chargeable_units: 10, living_stories: 4, fu_per_unit: 7.5, loc: other })
      ).toEqual({ wsfc: 7500, water_meter: 2000, total_fu: 75 });
    });
  });

  describe("calcSoftCosts uses one locality throughout", () => {
    const inputs: SoftCostInputs = {
      hard_cost: 5_000_000,
      lot_sqft: 20000,
      max_units: 10,
      affordable_units: 0,
      excavation_depth: 4,
      park: "exempt",
      park_area: 0,
      land_cost_per_sqft: 200,
      waivable_fee_basis: "all_units",
      impact_fee_per_unit: 0,
      living_stories: 4,
      fu_per_unit: 7.5,
    };

    it("adds up the other locality's fees", () => {
      const b = calcSoftCosts({ ...inputs, loc: other });
      expect(b.environmental).toBe(3);
      expect(b.building_permit).toBe(10 * 1000);
      expect(b.plan_review).toBe(10 * 50);
      expect(b.wastewater).toBe(10 * 1000);
      expect(b.wsfc).toBe(7500);
      expect(b.water_meter).toBe(2000);
      expect(b.temp_occupancy).toBe(3);
      expect(b.park_dedication).toBe(10);
      expect(b.escp).toBe(4);
      expect(b.utilities).toBe((5 + 6) * 10);
      expect([b.grubbing, b.grading, b.stockpiling]).toEqual([7, 8, 9]);
    });

    it("defaults to Honolulu", () => {
      expect(calcSoftCosts(inputs)).toEqual(calcSoftCosts({ ...inputs, loc: honolulu }));
      expect(calcSoftCosts(inputs).environmental).toBe(1800);
    });
  });
});

describe("parking", () => {
  // Tests that the parking, loading and bicycle parking functions read the
  // locality they are given (src/calculations/calc-shared.ts), and default to
  // Honolulu.

  // Honolulu with different parking rules, as another county might have
  const other: Locality = {
    ...honolulu,
    id: "test-parking",
    name: "Test County",
    rules: {
      ...honolulu.rules,
      zones: {
        ...honolulu.rules.zones,
        "A-2": { ...honolulu.rules.zones["A-2"], bicycle_required: false },
      },
      parking: {
        residential_sqft_per_stall: 500,
        retail_sqft_per_stall: 250,
        joint_use: 0.8,
        source: "test",
      },
      loading: {
        min_lot_sqft: 10000,
        multifamily_spaces: flat(3, "test"),
        retail_spaces: flat(1, "test"),
        small_space_sqft: 100,
        large_space_sqft: 300,
        source: "test",
      },
      bicycle: {
        short_term: { units_per_space: 5, retail_sqft_per_space: 1000, stalls_per_space: 5 },
        long_term: { units_per_space: 1, retail_sqft_per_space: 6000, stalls_per_space: 15 },
        sqft_per_space: 20,
        source: "test",
      },
    },
  };

  describe("parking, loading and bicycle parking read the locality", () => {
    it("minimum stalls per unit", () => {
      // a 500 sqft one-bedroom: 1 per 1,000 sqft in Honolulu, 1 per 500 here
      expect(legalParkingRatio("one_bb_100")).toBe(0.5);
      expect(legalParkingRatio("one_bb_100", other)).toBe(1);
    });

    it("loading spaces and their area", () => {
      expect(loadingSpaces(100, 0)).toBe(1);
      // 3 + 1 at 80% joint use, rounded half up
      expect(loadingSpaces(100, 5000, 0.8, other)).toBe(3);
      expect(loadingSqft(1, other)).toBe(100);
      // 3 spaces: one large (a third, rounded), two small
      expect(loadingSqft(3, other)).toBe(300 + 2 * 100);
    });

    it("the Article 6 inputs", () => {
      expect(article6Parking(9000, false, other)).toEqual({
        retail_stalls_per_sqft: 1 / 250,
        joint_use: 0.8,
        loading: false,
        bicycle: true,
      });
      expect(article6Parking(9000).loading).toBe(true);
    });

    it("bicycle parking", () => {
      expect(bicycleRequired("A-2")).toBe(true);
      expect(bicycleRequired("A-2", other)).toBe(false);
      expect(bicycleRequired("I-2")).toBe(false);
      // a zone Honolulu's config does not list requires it
      expect(bicycleRequired("XYZ")).toBe(true);
      expect(bicycleSpaces(20, 0, 0, other)).toEqual({ short_term: 4, long_term: 20 });
      expect(bicycleSpaces(20, 0, 0)).toEqual({ short_term: 2, long_term: 10 });
    });
  });
});

describe("market", () => {
  // Tests that rents, the cap rate, property tax and parking costs read the
  // locality they are given (src/calculations/calc-shared.ts), and default to
  // Honolulu.

  const market = honolulu.assumptions.market;

  // Honolulu with half the incomes, a different rent share, tax rate, cap rate
  // and doubled parking costs
  const other: Locality = {
    ...honolulu,
    id: "test-market",
    name: "Test County",
    state: { ...honolulu.state, affordable_rent_income_share: 0.25 },
    rules: {
      ...honolulu.rules,
      property_tax_rate: 0.01,
      income_limits: Object.fromEntries(
        Object.entries(honolulu.rules.income_limits).map(([ami, row]) => [ami, row.map((v) => v / 2)])
      ),
    },
    assumptions: {
      ...honolulu.assumptions,
      market: {
        ...market,
        cap_rate: 0.06,
        parking: {
          ...market.parking,
          cost_per_sqft: 2 * market.parking.cost_per_sqft,
          surface_cost_per_sqft: 2 * market.parking.surface_cost_per_sqft,
          monthly_rent_per_stall: 50,
        },
      },
    },
  };

  describe("rents read the locality's income limits and rent share", () => {
    it("a one-bedroom at 80% AMI", () => {
      // Honolulu: average of the 1- and 2-person 80% incomes (HHFDC 2026) x 30% / 12
      expect(rentByAmi("ami_80", "one_bb")).toBe(Math.floor((((86240 + 98560) / 2) * 0.3) / 12));
      expect(rentByAmi("ami_80", "one_bb", other)).toBe(
        Math.floor((((86240 + 98560) / 4) * 0.25) / 12)
      );
    });

    it("a unit mix", () => {
      expect(mixRentByAmi("ami_80", "one_bb_100", other)).toBe(rentByAmi("ami_80", "one_bb", other));
    });
  });

  describe("cap rate, property tax and parking", () => {
    it("cap rate: the slider override wins, else the locality's", () => {
      expect(resolveCapRate(undefined, other)).toBe(0.06);
      expect(resolveCapRate(0.07, other)).toBe(0.07);
      expect(resolveCapRate()).toBe(0.051);
    });

    it("property tax", () => {
      expect(calcPropertyTax(1_000_000, 4_000_000, false, other)).toBe(50_000);
      expect(calcPropertyTax(1_000_000, 4_000_000, true, other)).toBe(10_000);
      expect(calcPropertyTax(1_000_000, 4_000_000)).toBeCloseTo(17_500, 9);
    });

    it("parking income", () => {
      expect(calcParkingIncome(10, other)).toBe(10 * 50 * 12);
      expect(calcParkingIncome(10)).toBe(10 * 100 * 12);
    });

    it("parking cost in the building envelope", () => {
      const inputs = {
        plates: [8000, 8000, 8000, 8000],
        far_cap: 24000,
        retail_cap: 0,
        retail_share: 0,
        unit_size: 500,
        parking_ratio: 1,
      };
      const hnl = podiumEnvelope(inputs);
      const oth = podiumEnvelope({ ...inputs, loc: other });
      // same stall sizes, so the same layout at twice the cost
      expect(hnl.stalls).toBeGreaterThan(0);
      expect(oth.stalls).toBe(hnl.stalls);
      expect(hnl.parking_cost).toBeGreaterThan(0);
      expect(oth.parking_cost).toBeCloseTo(2 * hnl.parking_cost, 6);
    });
  });

  describe("the hold in every county", () => {
    const cases = [
      ["hi-maui", "B-2", 0.039],
      ["hi-hawaii", "RM-2", 0.047],
      ["hi-kauai", "R-20", 0.036],
    ] as const;

    it("rents age off the county's own growth", () => {
      for (const [, , g] of cases) {
        expect(holdEgi(100, 0, 8, g)).toBeCloseTo(100 * (1 + g - HOLD.age_rent_drag) ** 8, 9);
        expect(holdEgi(100, 100, 8, g)).toBeCloseTo(100 * (1 + g) ** 8, 9);
      }
    });

    it.each(cases)("%s %s: rent aging lowers the IRR, and the exit cap widens with the hold", (locality, zone_class) => {
      const parcel = { locality, lot_sqft: 20000, zone_class, height: 45 };
      const run = () => calcParcel("current", parcel);
      const aged = run();
      const saved = HOLD.age_rent_drag;
      (HOLD as { age_rent_drag: number }).age_rent_drag = 0;
      const unaged = run();
      (HOLD as { age_rent_drag: number }).age_rent_drag = saved;
      expect(aged.dev_levered_irr!).toBeLessThan(unaged.dev_levered_irr!);
      // a cost-side return, so it doesn't change
      expect(aged.dev_roc).toBe(unaged.dev_roc);
      expect(aged.dev_exit_cap).toBe(Math.round(exitCapRate(aged.dev_entry_cap!, 8) * 10000) / 10000);
    });
  });
});

describe("locality", () => {
  // End-to-end tests for running a parcel under another county's config
  // (src/localities): a parcel names its county with `locality`, the bill6
  // pathway reads every rule and estimate from that county, and pathways the
  // county does not have are refused.

  // a test county: Honolulu's rules and market under another id, with only
  // the bill6 pathway, as the neighbor-island counties will be set up
  function testCounty(id: string, change: (loc: Locality) => Locality = (l) => l): Locality {
    const base: Locality = {
      // a deep copy, so a test can change it without touching Honolulu's
      ...(JSON.parse(JSON.stringify(honolulu)) as Locality),
      id,
      name: `Test County (${id})`,
      pathways: ["bill6"],
    };
    return change(base);
  }

  const parcel: Parcel = { lot_sqft: 20000, zone_class: "A-2", height: 60 };

  // bill6 at the county's parking minimum: DEFAULT_INPUTS sets 0.95 stalls per
  // unit, which would hide the county's parking rule
  const runBill6 = (p: Parcel) => calcSingle({ ...parcelInputs("bill6", p), parking_ratio: undefined });
  const honoluluResult = runBill6(parcel);

  // run the parcel under a county that differs from Honolulu in one way
  function runChanged(id: string, change: (loc: Locality) => Locality) {
    registerLocality(testCounty(id, change));
    return runBill6({ ...parcel, locality: id });
  }

  describe("choosing the county", () => {
    it("a parcel with no locality runs on Honolulu, unchanged", () => {
      expect(parcelInputs("bill6", parcel)).not.toHaveProperty("locality");
      expect(runBill6({ ...parcel, locality: "hi-honolulu" })).toEqual(honoluluResult);
    });

    it("an exact copy of Honolulu's config gives Honolulu's results", () => {
      registerLocality(testCounty("test-copy"));
      expect(runBill6({ ...parcel, locality: "test-copy" })).toEqual(honoluluResult);
      expect(parcelInputs("bill6", { ...parcel, locality: "test-copy" }).locality).toBe("test-copy");
    });

    it("an unknown locality id is an error", () => {
      expect(() => getLocality("hi-nowhere")).toThrow(/Unknown locality "hi-nowhere"/);
      expect(() => calcParcelPkg("bill6", { ...parcel, locality: "hi-nowhere" })).toThrow();
    });

    it("registered localities are listed", () => {
      registerLocality(testCounty("test-listed"));
      expect(localityIds()).toEqual(expect.arrayContaining(["hi-honolulu", "test-listed"]));
    });
  });

  describe("pathways a county does not have are refused", () => {
    registerLocality(testCounty("test-bill6-only"));
    const there = { ...parcel, locality: "test-bill6-only" };

    it.each(["tod"] as const)("%s", (program) => {
      expect(() => calcParcelPkg(program, there)).toThrow(/has no "\w+" pathway/);
      expect(() => calcSingle({ ...DEFAULT_INPUTS[program], program, locality: "test-bill6-only" })).toThrow(
        /has no "\w+" pathway/
      );
    });

    it("bill6 runs", () => {
      expect(calcParcelPkg("bill6", there).max_units).toBeGreaterThan(0);
    });
  });

  describe("a strict county stops on a zone it has no rules for", () => {
    it("refuses an unlisted zone", () => {
      registerLocality(testCounty("test-strict", (l) => ({ ...l, unknown_zone: "error" })));
      expect(() => calcParcelPkg("bill6", { ...parcel, zone_class: "XYZ", locality: "test-strict" })).toThrow(
        /no zoning rules for zone "XYZ"/
      );
    });
  });

  // One change per rule group. If the bill6 path still read Honolulu's value
  // anywhere, that change would not reach the result and the test would fail.
  describe("the bill6 pathway reads every group from the parcel's county", () => {
    const zoneA2 = (l: Locality, edit: (z: Locality["rules"]["zones"][string]) => void) => {
      edit(l.rules.zones["A-2"]);
      return l;
    };

    const cases: [string, (l: Locality) => Locality, (r: ReturnType<typeof calcParcelPkg>) => void][] = [
      [
        "zoning FAR",
        (l) => zoneA2(l, (z) => { z.far!.bill6 = flat(1.5, "test"); }),
        (r) => expect(r.buildable_sqft).toBeLessThan(honoluluResult.buildable_sqft),
      ],
      [
        "lot coverage",
        (l) => zoneA2(l, (z) => { z.lot_coverage!.bill6 = flat(0.3, "test"); }),
        (r) => expect(r).not.toEqual(honoluluResult),
      ],
      [
        "parking minimum",
        (l) => { l.rules.parking.residential_sqft_per_stall = 250; return l; },
        (r) => expect(r.parking_stalls).toBeGreaterThan(honoluluResult.parking_stalls),
      ],
      [
        "loading",
        (l) => { l.rules.loading.multifamily_spaces = flat(5, "test"); return l; },
        (r) => expect(r.loading_spaces).toBeGreaterThan(honoluluResult.loading_spaces ?? 0),
      ],
      [
        "bicycle parking",
        (l) => { l.rules.bicycle.long_term.units_per_space = 1; return l; },
        (r) => expect(r.bicycle_long_term).toBeGreaterThan(honoluluResult.bicycle_long_term ?? 0),
      ],
      [
        "building permit fee",
        (l) => { l.rules.fees.building_permit = flat(50000, "test"); return l; },
        (r) => expect(r.soft_cost_breakdown!.building_permit).toBeGreaterThan(honoluluResult.soft_cost_breakdown!.building_permit),
      ],
      [
        "water charges",
        (l) => { l.rules.water.wsfc_per_fu = { low_rise: 1000, high_rise: 1000 }; return l; },
        (r) => expect(r.soft_cost_breakdown!.wsfc).toBeGreaterThan(honoluluResult.soft_cost_breakdown!.wsfc),
      ],
      [
        "school impact fee",
        (l) => { l.rules.fees.school_impact_per_unit = 5000; return l; },
        (r) => expect(r.soft_cost_breakdown!.impact).toBeGreaterThan(honoluluResult.soft_cost_breakdown!.impact),
      ],
      [
        "property tax",
        (l) => { l.rules.property_tax_rate = 0.01; return l; },
        (r) => expect(r.property_tax).toBeGreaterThan(honoluluResult.property_tax),
      ],
      [
        "income limits (rents)",
        (l) => {
          l.rules.income_limits = Object.fromEntries(
            Object.entries(l.rules.income_limits).map(([ami, row]) => [ami, row.map((v) => v * 1.2)])
          );
          return l;
        },
        (r) => expect(r.pri).toBeGreaterThan(honoluluResult.pri),
      ],
      [
        "cap rate",
        (l) => { l.assumptions.market.cap_rate = 0.07; return l; },
        (r) => expect(r.cap_rate).toBe(0.07),
      ],
      [
        "vacancy",
        (l) => { l.assumptions.market.vacancy.residential = 0.2; return l; },
        (r) => expect(r.residential_egi).toBeLessThan(honoluluResult.residential_egi),
      ],
      [
        "cost inflation",
        (l) => { l.assumptions.market.cost_inflation = 1.2; return l; },
        (r) => expect(r.hard_cost).toBeGreaterThan(honoluluResult.hard_cost),
      ],
      [
        "AMI growth",
        (l) => { l.assumptions.market.ami_escalation = 1.1; return l; },
        (r) => expect(r.pri).toBeGreaterThan(honoluluResult.pri),
      ],
      [
        "hold-period growth",
        (l) => { l.assumptions.market.annual_rent_growth = 0.08; return l; },
        (r) => expect(r).not.toEqual(honoluluResult),
      ],
      [
        "parking cost",
        (l) => { l.assumptions.market.parking.cost_per_sqft = 400; return l; },
        (r) => expect(r).not.toEqual(honoluluResult),
      ],
    ];

    it.each(cases)("%s", (name, change, check) => {
      const id = `test-${name.replace(/\W+/g, "-")}`;
      check(runChanged(id, change));
    });

    // DEFAULT_INPUTS sets permitting and construction months for every
    // pathway, so a parcel run uses those; the county's timing applies when the
    // inputs leave them unset
    it("permitting and construction months, when the inputs leave them unset", () => {
      registerLocality(
        testCounty("test-timing", (l) => {
          l.assumptions.timing = { permitting_months: 36, construction_months: 40 };
          return l;
        })
      );
      const inputs = { program: "bill6" as const, lot_sqft: 20000, zone_class: "A-2", height_limit: 60 };
      const r = calcSingle({ ...inputs, locality: "test-timing" });
      expect(r.permitting_months).toBe(36);
      expect(r.const_months).toBe(40);
      expect(calcSingle(inputs).permitting_months).toBe(18);
    });
  });
});
