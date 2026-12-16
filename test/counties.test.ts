// County configs: each county's rules against the code they come from, current zoning, and that every config is complete.
// Each describe block below was a separate test file; its first comment says what it covers.
// localities-complete comes first so it checks only the real counties, before
// current-zoning registers its test county.

import { describe, expect, it } from "vitest";
import { AFFORDABLE_RENT_INCOME_SHARE, BICYCLE_PARKING, baseFar, bicycleRequired, buildingPermitFee, calcFarBill6, commercialFracByZone, DEFAULT_CAP_RATE, excavationDepthByZone, FEES, FINANCING, FIRE_METER_CHARGE, gradingPermit, grubbingPermit, HOLD, INCOME_LIMITS, LOADING, loadingSpaces, LOT_COVERAGE, lotCoverage, lotCoverageBill6, OPEN_SPACE_FAR_CEILING, PARK_FLOOR_AREA_FRACTION, PARK_SQFT_PER_UNIT, PARKING, PARKING_MINIMUM, planReviewFee, residentialUse, stockpilingPermit, TOD_ELIGIBLE_DISTRICTS, VACANCY, waikikiOpenSpaceFrac, wastewaterFee, WSFC_MIN_FU, WSFC_PER_FU, WSFC_WAIVER_UNIT_CAP, wsfcCategory, ZONE_GROUPS, zoneName, zoneStepBack } from "./legacy/calc-shared-v0.1.0";
import { type PathwayId, type Locality, type ZoneRules } from "../src/core/locality";
import { evaluateSchedule, type Schedule, flat } from "../src/core/schedule";
import { FALLBACK_LOT_COVERAGE, currentLimits, zoneRules } from "../src/core/zoning";
import { honolulu } from "../src/localities/hi/honolulu";
import calculatorDefaults from "./data/calculator-defaults.json";
import gaugeParcels from "./data/gauge-parcels.json";
import { buildingPermitFee as buildingPermitFeeShared, calcParkArea, calcWaterFees, gradingPermit as gradingPermitShared, grubbingPermit as grubbingPermitShared, inclusionaryRent, legalParkingRatio, loadingSpaces as loadingSpacesShared, mixFixtureUnits, mixRentByAmi, planReviewFee as planReviewFeeShared, requiredAffordableUnits, wastewaterFee as wastewaterFeeShared } from "../src/calculations/calc-shared";
import { checkLocality } from "../src/core/check";
import { calcParcel, parcelInputs, pathwayEnvelope } from "../src/parcels";
import { maui } from "../src/localities/hi/maui";
import { hawaiiCounty } from "../src/localities/hi/hawaii";
import { kauai } from "../src/localities/hi/kauai";
import { calcParcel as calcParcelPkg, pathwayEnvelope as pathwayEnvelopePkg, type Parcel } from "../src";
import { registerLocality, getLocality, localityIds } from "../src/localities";

describe("localities-complete", () => {
  // Every county the model can run must have a complete config: no TODO or
  // unfilled value left from the template, every rule sourced, schedules well
  // formed (src/core/check.ts). A new county fails here until it is filled in;
  // the message names each value still to do.

  describe("every registered county's config is complete", () => {
    it.each(localityIds())("%s", (id) => {
      expect(checkLocality(getLocality(id))).toEqual([]);
    });
  });

  describe("the check catches an unfinished config", () => {
    // Honolulu as a new county would start: strict, with template leftovers
    const unfinished: Locality = JSON.parse(JSON.stringify(honolulu));
    unfinished.id = "hi-test";
    unfinished.unknown_zone = "error";
    unfinished.rules.zones["A-2"].commercial_coverage = Number.NaN;
    unfinished.rules.zones["A-2"].source = "TODO";
    unfinished.rules.zones["A-2"].lot_coverage!.bill6 = { bands: [{ upTo: 7500, inclusive: false, base: 1.5 }], source: "" };
    unfinished.rules.income_limits = { ...unfinished.rules.income_limits, 80: [1, 2, 3] };
    unfinished.assumptions.timing.permitting_months = 0;
    // a second housing parking minimum, alongside the per-sqft one
    unfinished.rules.parking.residential_stalls_by_type = { studio: -1 };
    const problems = checkLocality(unfinished);

    it.each([
      "rules.zones.A-2.commercial_coverage: not filled in",
      "rules.zones.A-2.source: still says TODO",
      "rules.zones.A-2.lot_coverage.bill6.source: no source given",
      "rules.zones.A-2.lot_coverage.bill6.bands: the last band needs upTo: null",
      "rules.zones.A-2.lot_coverage.bill6.bands[0].base: 1.5 is a share",
      "rules.income_limits.80: needs 8 household sizes, has 3",
      "assumptions.timing.permitting_months: must be more than 0",
      "rules.parking: set one of residential_sqft_per_stall, residential_stalls_per_unit and residential_stalls_by_type",
      "rules.parking.residential_stalls_by_type.studio: must be 0 or more",
    ])("%s", (expected) => {
      expect(problems.some((p) => p.startsWith(`hi-test ${expected}`))).toBe(true);
    });

    it("a strict county needs current zoning in every zone", () => {
      // Honolulu's resort and industrial zones have none under Ord. 26-7
      expect(problems).toContain("hi-test rules.zones.Resort.current: missing");
    });

    it("a bad id is caught", () => {
      expect(checkLocality({ ...honolulu, id: "Maui" })).toContain(
        'Maui id: should be a state code and a place, like "hi-maui"'
      );
    });
  });
});

describe("honolulu-config", () => {
  // Tests that Honolulu's config (src/localities/hi/honolulu) holds exactly the
  // values of the original model: a frozen copy of @uhero/feasim 0.1.0's
  // calc-shared.ts (test/legacy). The model now reads its rules from the
  // config, so comparing against the live code would compare the config with
  // itself; the frozen copy keeps this a real check.

  const { rules, assumptions } = honolulu;
  const ZONES = Object.keys(rules.zones);

  // lot sizes: an even sweep plus every band edge the FAR and coverage use
  const LOTS = [
    ...Array.from({ length: 100 }, (_, i) => i * 4073),
    ...[7500, 10000, 20000, 30000, 40000].flatMap((e) => [e - 1, e - 0.5, e, e + 0.5, e + 1]),
  ];

  // a missing schedule means no value: the code returns 0 there
  const at = (s: Schedule | undefined, x: number) => (s ? evaluateSchedule(s, x) : 0);
  // a missing coverage rule gets the engine's fallback, as in the original
  const covAt = (s: Schedule | undefined, x: number) =>
    s ? evaluateSchedule(s, x) : FALLBACK_LOT_COVERAGE;

  // every zone code that appears in the test data
  function dataZones(): string[] {
    const found = new Set<string>();
    const walk = (o: unknown): void => {
      if (Array.isArray(o)) o.forEach(walk);
      else if (o && typeof o === "object") {
        const z = (o as { zone_class?: unknown }).zone_class;
        if (typeof z === "string") found.add(z);
        Object.values(o).forEach(walk);
      }
    };
    walk(gaugeParcels);
    walk(calculatorDefaults);
    return [...found];
  }

  describe("Honolulu config: coverage of zones", () => {
    it("lists every zone the code and the test parcels use", () => {
      const used = new Set([
        ...Object.values(ZONE_GROUPS).flat(),
        ...Object.keys(LOT_COVERAGE),
        ...TOD_ELIGIBLE_DISTRICTS,
        ...Object.keys(OPEN_SPACE_FAR_CEILING),
        ...dataZones(),
      ]);
      for (const z of used) expect(ZONES, z).toContain(z);
    });

    it("an unlisted zone has no FAR in the code either", () => {
      expect(calcFarBill6("XYZ")).toBe(0);
    });
  });

  describe("Honolulu config: zoning matches the code", () => {
    const far = (z: string, p: PathwayId) => rules.zones[z].far?.[p];
    const cov = (z: string, p: PathwayId) => rules.zones[z].lot_coverage?.[p];

    it.each(ZONES)("%s: FAR in every pathway", (z) => {
      for (const lot of LOTS) {
        expect(at(far(z, "bill6"), lot), `bill6 ${lot}`).toBe(calcFarBill6(z));
        expect(at(far(z, "tod"), lot), `tod ${lot}`).toBe(baseFar(z, lot));
      }
    });

    it.each(ZONES)("%s: lot coverage in every pathway", (z) => {
      for (const lot of LOTS) {
        expect(covAt(cov(z, "tod"), lot), `tod ${lot}`).toBe(lotCoverage(z));
        expect(covAt(cov(z, "bill6"), lot), `bill6 ${lot}`).toBe(lotCoverageBill6(z));
      }
    });

    it.each(ZONES)("%s: commercial share, bonus, open space, step-back, uses", (z) => {
      const zr = rules.zones[z];
      // B-1 and B-2 retail and BMX-4's step-back changed since (see below)
      if (z !== "B-1" && z !== "B-2") expect(zr.commercial_coverage).toBe(commercialFracByZone(z));
      expect(zr.open_space_far_ceiling).toBe(OPEN_SPACE_FAR_CEILING[z]);
      for (let f = 0; f <= 8; f += 0.25) {
        expect(at(zr.open_space, f), `FAR ${f}`).toBe(waikikiOpenSpaceFrac(z, f));
      }
      if (z !== "BMX-4") expect(zr.step_back).toEqual(zoneStepBack(z));
      expect(zr.bicycle_required).toBe(bicycleRequired(z));
      // R-5 changed since (see below)
      if (z !== "R-5") expect(zr.residential_permitted).toBe(residentialUse(z, "pdt") === "permitted");
      expect(zr.name ?? z).toBe(zoneName(z));
    });
  });

  describe("Honolulu config: zone assumptions match the code", () => {
    const zone = (z: string) => assumptions.zones[z] ?? assumptions.default_zone;

    it.each([...ZONES, "low_rise", "mid_rise", "XYZ"])("%s: excavation depth", (z) => {
      expect(zone(z).excavation_depth_ft).toBe(excavationDepthByZone(z));
    });
  });

  // Values changed on purpose since 0.1.0, by the team in UHERO's package
  // (@uhero/feasim 0.2.1 and later). Everything else must still match 0.1.0.
  describe("Honolulu config: changes since 0.1.0", () => {
    it("one permitting and construction time for every zone (commit 91255fe)", () => {
      // 0.1.0 set them by zone; 0.2.1 uses 18 and 12 months everywhere
      expect(assumptions.timing).toEqual({ permitting_months: 18, construction_months: 12 });
    });

    it("rent growth 4% instead of 3.5% (commit 27716f3)", () => {
      expect(HOLD.annual_rent_growth).toBe(0.035);
      expect(assumptions.market.annual_rent_growth).toBe(0.04);
    });

    it("R-5 is not a multi-family district (ROH Table 21-5.1)", () => {
      // 0.1.0 lists no use by district beyond the industrial ones, so it treats
      // R-5 as permitted; the parcel runs would count 100,958 single-family lots
      expect(residentialUse("R-5", "pdt")).toBe("permitted");
      expect(rules.zones["R-5"].residential_permitted).toBe(false);
    });

    it("ground-floor retail in B-1 and B-2, at BMX's share (commit bbf49e1)", () => {
      expect(commercialFracByZone("B-1")).toBe(0);
      expect(commercialFracByZone("B-2")).toBe(0);
      for (const z of ["B-1", "B-2"]) {
        expect(rules.zones[z].commercial_coverage).toBe(rules.zones["BMX-3"].commercial_coverage);
      }
    });

    it("BMX-4: no step-back, a 10:1 plaza, and 350 ft on small lots (commit 3d36e15)", () => {
      expect(zoneStepBack("BMX-4")).toBeDefined();
      expect(rules.zones["BMX-4"].step_back).toBeUndefined();
      expect(rules.zones["BMX-4"].open_space_floor_per_sqft).toBe(10);
      expect(rules.zones["BMX-4"].tall_height).toEqual({ above_ft: 350, min_lot_sqft: 35000 });
      for (const z of ["B-2", "BMX-3"]) expect(rules.zones[z].open_space_floor_per_sqft).toBe(5);
    });
  });

  describe("Honolulu config: parking, loading and bicycle match the code", () => {
    it("parking minimums", () => {
      expect(rules.parking.residential_sqft_per_stall).toBe(PARKING_MINIMUM.residential_sqft_per_stall);
      expect(rules.parking.retail_sqft_per_stall).toBe(PARKING_MINIMUM.retail_sqft_per_stall);
      expect(rules.parking.joint_use).toBe(PARKING_MINIMUM.joint_use);
    });

    it("loading spaces and sizes", () => {
      expect(rules.loading.min_lot_sqft).toBe(LOADING.min_lot_sqft);
      expect(rules.loading.small_space_sqft).toBe(LOADING.small_sqft);
      expect(rules.loading.large_space_sqft).toBe(LOADING.large_sqft);
      for (let units = 0; units <= 2000; units++) {
        expect(evaluateSchedule(rules.loading.multifamily_spaces, units), `${units} units`).toBe(
          loadingSpaces(units, 0)
        );
      }
      for (let sqft = 0; sqft <= 400000; sqft += 250) {
        expect(evaluateSchedule(rules.loading.retail_spaces, sqft), `${sqft} sqft`).toBe(
          loadingSpaces(0, sqft)
        );
      }
    });

    it("bicycle parking", () => {
      for (const term of ["short_term", "long_term"] as const) {
        const { cost_per_space: _, ...rule } = BICYCLE_PARKING[term];
        expect(rules.bicycle[term]).toEqual(rule);
      }
      expect(rules.bicycle.sqft_per_space).toBe(BICYCLE_PARKING.sqft_per_space);
    });
  });

  describe("Honolulu config: fees match the code", () => {
    const f = rules.fees;

    it("building permit and plan review", () => {
      for (let v = 0; v <= 5_000_000; v += 997) {
        expect(evaluateSchedule(f.building_permit, v), `$${v}`).toBe(buildingPermitFee(v));
      }
      for (let fee = 0; fee <= 400000; fee += 113) {
        expect(evaluateSchedule(f.plan_review, fee), `$${fee}`).toBe(planReviewFee(fee));
      }
    });

    it("flat fees", () => {
      expect(f.environmental).toEqual(FEES.environment);
      expect(f.temp_occupancy_cert).toBe(FEES.administrative.temp_occupancy_cert);
      expect(f.escp).toBe(FEES.civil.escp);
      expect(f.installation_trench).toBe(FEES.civil.installation_trench);
      expect(f.service_connection).toBe(FEES.civil.service_connection);
      expect(f.school_impact_per_unit).toBe(FEES.impact.per_dwelling);
    });

    it("site permits", () => {
      for (let x = 0; x <= 200000; x += 37) {
        expect(evaluateSchedule(f.grubbing, x), `grubbing ${x}`).toBe(grubbingPermit(x));
        expect(evaluateSchedule(f.grading, x), `grading ${x}`).toBe(gradingPermit(x));
        expect(evaluateSchedule(f.stockpiling, x), `stockpiling ${x}`).toBe(stockpilingPermit(x));
      }
    });

    it("wastewater", () => {
      expect(f.wastewater.charge_per_esdu).toBe(FEES.wastewater_charge_per_esdu);
      for (let units = 1; units <= 500; units++) {
        const per_unit =
          evaluateSchedule(f.wastewater.esdu_per_unit, units) * f.wastewater.charge_per_esdu;
        expect(per_unit, `${units} units`).toBe(wastewaterFee(units, 1));
      }
    });

    it("park dedication", () => {
      expect(f.park_dedication.sqft_per_unit).toBe(PARK_SQFT_PER_UNIT);
      expect(f.park_dedication.floor_area_fraction).toBe(PARK_FLOOR_AREA_FRACTION);
      expect(f.park_dedication.application_fee).toEqual(FEES.park_dedication);
    });
  });

  describe("Honolulu config: water, tax and income limits match the code", () => {
    it("BWS water charges", () => {
      const w = rules.water;
      expect(w.wsfc_per_fu).toEqual({
        low_rise: WSFC_PER_FU.multi_low_rise,
        high_rise: WSFC_PER_FU.multi_high_rise,
      });
      for (let stories = 0; stories <= 60; stories++) {
        const low = stories <= w.low_rise_max_stories;
        expect(low ? "multi_low_rise" : "multi_high_rise").toBe(wsfcCategory(stories));
      }
      expect(w.min_fu).toBe(WSFC_MIN_FU);
      expect(w.waiver_unit_cap).toBe(WSFC_WAIVER_UNIT_CAP);
      expect(w.fire_meter_charge).toEqual(FIRE_METER_CHARGE);
    });

    it("property tax and HHFDC income limits", () => {
      expect(rules.property_tax_rate).toBe(FINANCING.rpt_residential);
      // updated to HHFDC's 2026 schedule (median $133,400), as in feasim; the
      // legacy copy has 2025's, so only the shape is the same
      expect(Object.keys(rules.income_limits)).toEqual(Object.keys(INCOME_LIMITS));
      for (const row of Object.values(rules.income_limits)) expect(row).toHaveLength(8);
      expect(rules.income_limits[80]).toEqual([86240, 98560, 110880, 123200, 133120, 142960, 152800, 162640]);
      expect(rules.income_limits[100][3]).toBe(154000);
    });
  });

  describe("Honolulu config: state rules and market assumptions match the code", () => {
    it("state rules", () => {
      expect(honolulu.state.affordable_rent_income_share).toBe(AFFORDABLE_RENT_INCOME_SHARE);
    });

    it("market assumptions", () => {
      const m = assumptions.market;
      expect(m.cap_rate).toBe(DEFAULT_CAP_RATE);
      expect(m.vacancy).toEqual({ residential: VACANCY.rental, retail: VACANCY.default });
      expect(m.cost_inflation).toBe(FINANCING.cost_inflation);
      expect(m.ami_escalation).toBe(FINANCING.ami_escalation);
      expect(m.annual_opex_growth).toBe(HOLD.annual_opex_growth);
      expect(m.annual_assessment_growth).toBe(HOLD.annual_assessment_growth);
      const { stalls_per_unit: _, ...parking } = PARKING;
      expect(m.parking).toEqual(parking);
    });
  });
});

describe("maui-config", () => {
  // Maui's config (src/localities/hi/maui) against the code it comes from:
  // zoning (MCC 19.12, 19.14, 19.18, 19.20), parking and loading (MCC 19.36B),
  // park dedication (MCC 18.16.320), fees (FY 2027 Appendix B), water (DWS
  // FY 2027 Appendix B), workforce housing (MCC 2.96) and the 2026 HHFDC
  // income limits, then a parcel run end to end.

  const ACRE = 43560;

  describe("Maui zoning (current zoning)", () => {
    const far = (zone: string, lot: number) => currentLimits(maui, zone, lot).far;
    const coverage = (zone: string, lot: number) => currentLimits(maui, zone, lot).lot_coverage;

    it.each([
      // zone, FAR, lot coverage
      ["A-2", 0.9, 0.35],
      ["H-1", 0.5, 0.25],
      ["H-M", 1.0, 0.3],
      ["H-2", 1.5, 0.35],
      ["Hotel", 1.5, 0.35],
      ["B-2", 2.0, 1.0],
      ["B-3", 4.0, 1.0],
    ])("%s: FAR %s, coverage %s", (zone, f, c) => {
      expect(far(zone as string, 20000)).toBe(f);
      expect(coverage(zone as string, 20000)).toBe(c);
      // no district limits units by lot area
      expect(currentLimits(maui, zone as string, 20000).max_units).toBeUndefined();
    });

    it("A-1: FAR 50% under 3 acres, 40% at 3 acres or more; coverage 25%", () => {
      expect(far("A-1", 10000)).toBe(0.5);
      expect(far("A-1", 3 * ACRE - 1)).toBe(0.5);
      expect(far("A-1", 3 * ACRE)).toBe(0.4);
      expect(coverage("A-1", 10000)).toBe(0.25);
    });

    it("a district with no FAR is not listed, so it stops the run", () => {
      expect(() => zoneRules(maui, "B-1")).toThrow(/no zoning rules for zone "B-1"/);
      expect(() => zoneRules(maui, "B-CT")).toThrow(/B-CT/);
    });

    it("no zone requires bicycle parking", () => {
      for (const z of Object.values(maui.rules.zones)) expect(z.bicycle_required).toBe(false);
    });
  });

  describe("Maui parking, loading and parks", () => {
    it("stalls by bedrooms (Ord. 5983): 1 for a studio or one-bedroom, 2 for two", () => {
      expect(legalParkingRatio("studio_100", maui)).toBe(1);
      expect(legalParkingRatio("one_bb_100", maui)).toBe(1);
      expect(legalParkingRatio("two_bb_100", maui)).toBe(2);
      // averaged over the mix
      expect(legalParkingRatio("one_br50_2br50", maui)).toBe(1.5);
      expect(legalParkingRatio("third_each", maui)).toBeCloseTo(4 / 3, 9);
      expect(maui.rules.parking.residential_stalls_by_type).toEqual({
        studio: 1,
        one_bb: 1,
        two_bb: 2,
        three_bb: 2,
        four_bb: 3,
      });
    });

    it("a unit type with no minimum stops the run", () => {
      const loc = JSON.parse(JSON.stringify(maui)) as typeof maui;
      loc.rules.parking.residential_stalls_by_type = { studio: 1 };
      expect(() => legalParkingRatio("one_bb_100", loc)).toThrow(/no parking minimum for unit type "one_bb"/);
    });

    it("loading by non-dwelling floor area only", () => {
      expect(loadingSpacesShared(200, 0, 1, maui)).toBe(0);
      expect(loadingSpacesShared(200, 1999, 1, maui)).toBe(0);
      expect(loadingSpacesShared(200, 2000, 1, maui)).toBe(1);
      expect(loadingSpacesShared(200, 10000, 1, maui)).toBe(1);
      expect(loadingSpacesShared(200, 10001, 1, maui)).toBe(2);
    });

    it("park land: 500 sqft per unit in excess of 3", () => {
      expect(calcParkArea(3, 10000, maui)).toBe(0);
      expect(calcParkArea(10, 10000, maui)).toBe(7 * 500);
    });
  });

  describe("Maui income limits", () => {
    it("2026 HHFDC Maui County table: 100% AMI for 4 is 50% of 2 x VLIL", () => {
      expect(maui.rules.income_limits[100][3]).toBe(148000);
      expect(maui.rules.income_limits[50][3] * 2).toBe(148000);
      expect(maui.rules.income_limits[80]).toEqual([
        82880, 94720, 106560, 118400, 127920, 137360, 146880, 156320,
      ]);
    });

    it("reproduces HHFDC's 2026 rents", () => {
      // one-bedroom at 80% AMI: $2,220; studio at 60%: $1,554
      expect(mixRentByAmi(80, "one_bb_100", maui)).toBe(2220);
      expect(mixRentByAmi(60, "studio_100", maui)).toBe(1554);
    });
  });

  describe("Maui fees (FY 2027 Appendix B)", () => {
    it("building permit fee by valuation, each step rounding up", () => {
      expect(buildingPermitFeeShared(500, maui)).toBe(30);
      expect(buildingPermitFeeShared(2000, maui)).toBe(75);
      expect(buildingPermitFeeShared(2001, maui)).toBe(85);
      expect(buildingPermitFeeShared(25000, maui)).toBe(305);
      expect(buildingPermitFeeShared(100000, maui)).toBe(880);
      expect(buildingPermitFeeShared(500000, maui)).toBe(2880);
      expect(buildingPermitFeeShared(1000000, maui)).toBe(5880);
      // $350,000 unit: $880 + 250 x $5
      expect(buildingPermitFeeShared(350000, maui)).toBe(2130);
    });

    it("plan review is 35% of the building permit fee", () => {
      expect(planReviewFeeShared(2130, maui)).toBeCloseTo(745.5, 9);
    });

    it("grading by cubic yards, per 100 or fraction", () => {
      expect(gradingPermitShared(250, maui)).toBe(180);
      expect(gradingPermitShared(500, maui)).toBe(300);
      expect(gradingPermitShared(10000, maui)).toBe(2675);
      expect(gradingPermitShared(10150, maui)).toBe(2675 + 2 * 8);
    });

    it("grubbing by acre", () => {
      expect(grubbingPermitShared(20000, maui)).toBe(100);
      expect(grubbingPermitShared(43561, maui)).toBe(150);
    });

    it("Apartment class property tax, $3.50 per $1,000", () => {
      expect(maui.rules.property_tax_rate).toBe(0.0035);
    });
  });

  describe("Maui water and wastewater", () => {
    it("ESDs per dwelling from beds and baths", () => {
      expect(mixFixtureUnits("one_bb_100", maui)).toBe(0.5);
      expect(mixFixtureUnits("two_bb_100", maui)).toBe(0.7);
      // Honolulu still counts fixture units
      expect(mixFixtureUnits("one_bb_100")).toBe(7.5);
    });

    it("$5,491 per ESD, no waiver, plus the $1,250 review fee", () => {
      const w = calcWaterFees({
        max_units: 20,
        water_chargeable_units: 20,
        living_stories: 4,
        fu_per_unit: 0.5,
        loc: maui,
      });
      expect(w.wsfc).toBeCloseTo(20 * 0.5 * 5491, 9);
      expect(w.water_meter).toBe(1250);
    });

    it("wastewater assessment: 255 gpd per unit at $4.57", () => {
      expect(wastewaterFeeShared(20, 20, maui)).toBeCloseTo(20 * 255 * 4.57, 9);
    });
  });

  describe("Maui workforce housing (MCC 2.96)", () => {
    it.each([
      // total units, workforce units: 25% of the market units, rounded up
      [9, 0],
      [10, 2],
      [25, 5],
      [26, 6],
      [28, 6],
      [100, 20],
    ])("%i units: %i workforce", (units, workforce) => {
      expect(requiredAffordableUnits(units, maui)).toBe(workforce);
      // at or above the 10-unit threshold, it meets 25% of the market units
      if (units >= 10) {
        expect(workforce).toBeGreaterThanOrEqual(Math.ceil(0.25 * (units - workforce)));
      }
    });

    it("Honolulu requires none", () => {
      expect(requiredAffordableUnits(100)).toBe(0);
    });

    it("rents at the average of the 80, 100 and 120% AMI caps", () => {
      const at = (ami: number) => mixRentByAmi(ami, "one_bb_100", maui);
      expect(inclusionaryRent("one_bb_100", maui)).toBeCloseTo((at(80) + at(100) + at(120)) / 3, 9);
    });
  });

  describe("a Maui parcel runs end to end", () => {
    // an A-2 lot of 20,000 sqft with the district's 60 ft height (made up,
    // not a real parcel): FAR 0.9 caps floor area at 18,000 sqft, under the
    // 35% coverage x 6 floors envelope (42,000 sqft)
    const parcel = { locality: "hi-maui", lot_sqft: 20000, zone_class: "A-2", height: 60 };
    // one-bedrooms, not Maui's default of all studios, as in the worked example
    const r = calcParcel("current", parcel, { unit_type: "one_bb_100" });

    it("floor area at FAR 0.9", () => {
      expect(r.buildable_sqft).toBe(18000);
    });

    it("units from 80% efficiency over 500 sqft one-bedrooms, 1 stall each", () => {
      // 18,000 x 0.8 / 500 = 28.8
      expect(r.max_units).toBe(28);
      expect(r.parking_stalls).toBe(28);
    });

    it("no bicycle parking", () => {
      expect(r.bicycle_spaces ?? 0).toBe(0);
    });

    it("6 of the 28 units are workforce housing (25% of the 22 market units)", () => {
      expect(r.affordable_units).toBe(6);
      expect(r.afd_rent_units).toBe(6);
      expect(r.mkt_rent_units).toBe(22);
    });

    it("every result is a number", () => {
      for (const [k, v] of Object.entries(r)) {
        if (typeof v === "number") expect(Number.isFinite(v), k).toBe(true);
      }
    });

    it("Maui has current zoning only; bill6 is Honolulu's", () => {
      expect(() => calcParcel("tod", parcel)).toThrow(/no "tod" pathway/);
      expect(() => calcParcel("bill6", parcel)).toThrow(/no "bill6" pathway/);
    });
  });

  describe("Maui's lever defaults", () => {
    const parcel = { locality: "hi-maui", lot_sqft: 20000, zone_class: "A-2", height: 60 };

    it("$75 land and all studios, where Honolulu has $170 and half studios", () => {
      const inputs = parcelInputs("current", parcel);
      expect(inputs.land_cost).toBe(75);
      expect(inputs.unit_type).toBe("studio_100");
      const oahu = parcelInputs("current", { ...parcel, locality: "hi-honolulu" });
      expect(oahu.land_cost).toBe(170);
      expect(oahu.unit_type).toBe("studio50_1br50");
    });

    it("a lever setting still wins", () => {
      const inputs = parcelInputs("current", parcel, { land_cost: 200, unit_type: "two_bb_100" });
      expect(inputs.land_cost).toBe(200);
      expect(inputs.unit_type).toBe("two_bb_100");
    });

    it("the land cost is what the run pays for the lot", () => {
      expect(calcParcel("current", parcel).dev_land_cost).toBe(75 * 20000);
    });
  });

  describe("the config is complete", () => {
    it("nothing left to fill in", () => {
      expect(checkLocality(maui)).toEqual([]);
    });

    it("a lever default must be a unit mix the model has", () => {
      const loc: Locality = JSON.parse(JSON.stringify(maui));
      loc.assumptions.lever_defaults = { unit_type: "lofts", source: "test" };
      expect(checkLocality(loc)).toContain(
        'hi-maui assumptions.lever_defaults.unit_type: "lofts" is not a unit mix'
      );
    });
  });
});

describe("hawaii-county-config", () => {
  // Hawaiʻi County's config (src/localities/hi/hawaii) against the code it
  // comes from: zoning, parking and loading (HCC Chapter 25, Supp. 20), fees
  // (HCC Chapters 5, 8, 10 and 21), water (DWS rates, eff. July 1, 2025),
  // property tax (Res. 574-26) and the 2026 HHFDC income limits, then parcels
  // run end to end.

  const loc = hawaiiCounty;
  const limits = (zone: string, lot: number) => currentLimits(loc, zone, lot);

  describe("Hawaiʻi County zoning: density by land area per unit", () => {
    it.each([
      // zone, lot sqft, units
      ["RM-.75", 15000, 20],
      ["RM-1", 15000, 15],
      ["RM-1.5", 15000, 10],
      ["RM-2", 15000, 7],
      ["RM-3", 15000, 5],
      ["RCX-2", 15000, 7],
      ["V-1.25", 15000, 12],
      ["CG-10", 15000, 12],
      ["CN-7.5", 15000, 12],
      ["CDH", 15000, 30],
    ])("%s on %i sqft: %i units", (zone, lot, units) => {
      expect(limits(zone, lot).max_units).toBe(units);
      // no district has an FAR
      expect(limits(zone, lot).far).toBe(Infinity);
    });

    it("RM, RCX and V: 80% coverage (20% landscaped); commercial districts: 100%", () => {
      expect(limits("RM-2", 15000).lot_coverage).toBe(0.8);
      expect(limits("V-1.25", 15000).lot_coverage).toBe(0.8);
      expect(limits("CG-10", 15000).lot_coverage).toBe(1);
      expect(limits("CDH", 15000).lot_coverage).toBe(1);
    });

    it("yards: residential 20 / 20 / 8 + 2 per story; commercial 15 / 15 / 0; CDH none", () => {
      expect(limits("RM-2", 15000).yards).toEqual({
        front_ft: 20,
        rear_ft: 20,
        side_ft: 8,
        side_ft_per_added_story: 2,
      });
      expect(limits("CV-10", 15000).yards).toEqual({ front_ft: 15, rear_ft: 15, side_ft: 0 });
      expect(limits("CDH", 15000).yards).toEqual({ front_ft: 0, rear_ft: 0, side_ft: 0 });
    });

    it("zone codes are written as on the County GIS list", () => {
      expect(zoneRules(loc, "RM-.75")).toBeDefined();
      expect(zoneRules(loc, "V-1.0")).toBeDefined();
      expect(zoneRules(loc, "V-2.0")).toBeDefined();
      expect(() => zoneRules(loc, "RM-0.75")).toThrow();
    });

    it("MCX needs a use permit for apartments, so it stops the run", () => {
      expect(() => zoneRules(loc, "MCX-20")).toThrow(/no zoning rules for zone "MCX-20"/);
    });
  });

  describe("Hawaiʻi County parking and loading", () => {
    it("1.25 stalls per unit; 1 in CDH", () => {
      expect(legalParkingRatio("one_bb_100", loc)).toBe(1.25);
      expect(limits("CDH", 15000).residential_stalls_per_unit).toBe(1);
    });

    it("multifamily loading: none under 20 units, 1 to 150, 2 to 300, +1 per 200 or major fraction", () => {
      expect(loadingSpacesShared(19, 0, 1, loc)).toBe(0);
      expect(loadingSpacesShared(20, 0, 1, loc)).toBe(1);
      expect(loadingSpacesShared(150, 0, 1, loc)).toBe(1);
      expect(loadingSpacesShared(151, 0, 1, loc)).toBe(2);
      expect(loadingSpacesShared(300, 0, 1, loc)).toBe(2);
      expect(loadingSpacesShared(399, 0, 1, loc)).toBe(2);
      expect(loadingSpacesShared(400, 0, 1, loc)).toBe(3);
    });

    it("commercial loading by floor area, from 5,000 sqft", () => {
      expect(loadingSpacesShared(0, 4999, 1, loc)).toBe(0);
      expect(loadingSpacesShared(0, 5000, 1, loc)).toBe(1);
      expect(loadingSpacesShared(0, 10001, 1, loc)).toBe(2);
      expect(loadingSpacesShared(0, 60000, 1, loc)).toBe(5);
      expect(loadingSpacesShared(0, 85000, 1, loc)).toBe(6);
    });
  });

  describe("Hawaiʻi County fees (HCC Ch. 5, 8, 10, 21)", () => {
    it("building permit fee by valuation, each step rounding up (5-7-3(b))", () => {
      expect(buildingPermitFeeShared(500, loc)).toBe(10);
      expect(buildingPermitFeeShared(2000, loc)).toBe(32.5);
      expect(buildingPermitFeeShared(2001, loc)).toBe(40);
      expect(buildingPermitFeeShared(25000, loc)).toBe(205);
      expect(buildingPermitFeeShared(50000, loc)).toBe(355);
      // $350,000 unit: $355 + 300 x $3
      expect(buildingPermitFeeShared(350000, loc)).toBe(1255);
    });

    it("plan review is 20% of the permit fee, at least $50 (5-7-1(a))", () => {
      expect(planReviewFeeShared(1255, loc)).toBeCloseTo(251, 9);
      expect(planReviewFeeShared(100, loc)).toBe(50);
    });

    it("grading by cubic yards, with the bases as written (10-11(a))", () => {
      expect(gradingPermitShared(100, loc)).toBe(5);
      expect(gradingPermitShared(250, loc)).toBe(9);
      expect(gradingPermitShared(1000, loc)).toBe(23);
      expect(gradingPermitShared(1001, loc)).toBe(27);
      expect(gradingPermitShared(10150, loc)).toBe(43);
    });

    it("grubbing: nothing to 1 acre, $5 to 6 acres, +$2 per 5 acres (10-11(b))", () => {
      expect(grubbingPermitShared(20000, loc)).toBe(0);
      expect(grubbingPermitShared(2 * 43560, loc)).toBe(5);
      expect(grubbingPermitShared(7 * 43560, loc)).toBe(7);
    });

    it("park land: 2.1 persons x 218 sqft per unit (8-6, 8-7)", () => {
      expect(calcParkArea(10, 100000, loc)).toBeCloseTo(10 * 457.8, 9);
    });

    it("no sewer connection charge (21-25(c))", () => {
      expect(wastewaterFeeShared(20, 20, loc)).toBe(0);
    });

    it("$200 temporary certificate of occupancy (5-7-6)", () => {
      expect(loc.rules.fees.temp_occupancy_cert).toBe(200);
    });
  });

  describe("Hawaiʻi County water, tax and income limits", () => {
    it("$6,095 facilities charge per dwelling unit", () => {
      expect(mixFixtureUnits("one_bb_100", loc)).toBe(1);
      expect(loc.rules.water.wsfc_per_fu.low_rise).toBe(6095);
    });

    it("Apartment class, $11.70 per $1,000", () => {
      expect(loc.rules.property_tax_rate).toBe(0.0117);
    });

    it("2026 HHFDC table reproduces HHFDC's rents", () => {
      expect(loc.rules.income_limits[100][3]).toBe(121000);
      // one-bedroom at 80% AMI: $1,815; studio at 60%: $1,270
      expect(mixRentByAmi(80, "one_bb_100", loc)).toBe(1815);
      expect(mixRentByAmi(60, "studio_100", loc)).toBe(1270);
    });

    it("no required set-aside for by-right projects", () => {
      expect(requiredAffordableUnits(100, loc)).toBe(0);
    });
  });

  describe("a Hawaiʻi County parcel runs end to end", () => {
    // an RM-2 lot of 20,000 sqft at 45 ft (made up, not a real parcel)
    const parcel = { locality: "hi-hawaii", lot_sqft: 20000, zone_class: "RM-2", height: 45 };
    // one-bedrooms, not the default half-studio mix, as in the worked example
    const r = calcParcel("current", parcel, { unit_type: "one_bb_100" });

    it("the envelope has no FAR and a 10-unit cap", () => {
      const e = pathwayEnvelope("current", parcel);
      expect(e.max_far).toBe(Infinity);
      expect(e.max_units).toBe(10);
    });

    it("10 one-bedrooms (20,000 / 2,000), only the floor area they need", () => {
      expect(r.max_units).toBe(10);
      // 10 x 500 sqft at 80% efficiency
      expect(r.buildable_sqft).toBeCloseTo(6250, 3);
    });

    it("13 stalls: 1.25 x 10 = 12.5, rounded up", () => {
      expect(r.parking_stalls).toBe(13);
    });

    it("every result is a number", () => {
      for (const [k, v] of Object.entries(r)) {
        if (typeof v === "number") expect(Number.isFinite(v), k).toBe(true);
      }
    });

    it("the zone's yards bind where density doesn't", () => {
      // RM-.75 on 10,000 sqft: density allows 13 units. At 25 ft (2 stories)
      // the yards are 20 ft front and rear and 8 + 2 = 10 ft at the sides,
      // which fit fewer units than a uniform 8 ft setback would
      const dense = { locality: "hi-hawaii", lot_sqft: 10000, zone_class: "RM-.75", height: 25 };
      expect(calcParcel("current", dense, { unit_type: "one_bb_100" }).max_units).toBe(9);
      expect(calcParcel("current", dense, { setback: 8, unit_type: "one_bb_100" }).max_units).toBe(12);
      // at 45 ft the density cap binds either way
      expect(calcParcel("current", { ...dense, height: 45 }, { unit_type: "one_bb_100" }).max_units).toBe(13);
    });

    it("a higher height limit never costs units", () => {
      // the side yard grows 2 ft a story, so it is set by the building built,
      // not the tallest one the limit allows (TMK 323016004, RM-1 in Hilo: 12
      // units at 150 ft used to fall to 7 at 160 ft and 0 at 170 ft)
      const hilo = { locality: "hi-hawaii", lot_sqft: 12736.9, zone_class: "RM-1" };
      for (const height of [45, 150, 160, 170, 300]) {
        const r = calcParcel("current", { ...hilo, height }, { height_limit: height });
        expect(r.max_units, `${height} ft`).toBe(12);
        expect(r.built_floors, `${height} ft`).toBe(2);
      }
    });

    it("the setback lever still overrides the zone's yards", () => {
      const loose = calcParcel("current", parcel, { setback: 0 });
      expect(loose.max_units).toBe(10);
    });

    it("Hawaiʻi County has current zoning only", () => {
      expect(() => calcParcel("bill6", parcel)).toThrow(/no "bill6" pathway/);
    });
  });

  describe("the config is complete", () => {
    it("nothing left to fill in", () => {
      expect(checkLocality(loc)).toEqual([]);
    });
  });
});

describe("kauai-config", () => {
  // Kauaʻi's config (src/localities/hi/kauai) against the code it comes from:
  // zoning and parking (Kauaʻi County Code Chapter 8, the CZO), fees (Chapters
  // 9, 12, 22 and 25), water (DOW Rules Part 5), property tax (FY 2026–27
  // rates, Res. 2026-11) and the 2026 HHFDC income limits, then parcels run end
  // to end.

  const loc = kauai;
  const limits = (zone: string, lot: number) => currentLimits(loc, zone, lot);

  describe("Kauaʻi zoning: density by units per acre", () => {
    it.each([
      // zone, lot sqft, units
      // 10,000 / 2,178 = 4.59: the fraction is under 65%, so 4
      ["R-20", 10000, 4],
      // 15,000 / 2,178 = 6.89: 65% or more, so 7
      ["R-20", 15000, 7],
      ["R-20", 20000, 9],
      // 15,000 / 4,356 = 3.44
      ["R-10", 15000, 3],
      // 1 acre: 6 units in R-6, 1 in R-1
      ["R-6", 43560, 6],
      ["R-1", 43560, 1],
      // commercial districts take R-10's and R-20's density
      ["CN", 20000, 4],
      ["CG", 15000, 7],
    ])("%s on %i sqft: %i units", (zone, lot, units) => {
      expect(limits(zone, lot).max_units).toBe(units);
      // no district has an FAR
      expect(limits(zone, lot).far).toBe(Infinity);
    });

    it("a fractional unit of exactly 65% counts (8-4.6)", () => {
      // 4.65 units of 2,178 sqft
      expect(limits("R-20", 4.65 * 2178).max_units).toBe(5);
    });

    it("coverage of buildings and pavement: R-1 to R-6 60%, R-10 and CN 80%, R-20 and CG 90%", () => {
      expect(limits("R-4", 15000).lot_coverage).toBe(0.6);
      expect(limits("R-10", 15000).lot_coverage).toBe(0.8);
      expect(limits("R-20", 15000).lot_coverage).toBe(0.9);
      expect(limits("CN", 15000).lot_coverage).toBe(0.8);
      expect(limits("CG", 15000).lot_coverage).toBe(0.9);
    });

    it("yards: residential 10 ft front, side and rear 5 ft or half the wall height; commercial 5 / 0 / 0", () => {
      expect(limits("R-20", 15000).yards).toEqual({
        front_ft: 10,
        rear_ft: 5,
        side_ft: 5,
        side_rear_height_fraction: 0.5,
      });
      expect(limits("CG", 15000).yards).toEqual({ front_ft: 5, rear_ft: 0, side_ft: 0 });
    });

    it("story caps: residential 4 (8-4.5(b)(2)), CN 2 (8-6.3(f)(2)), CG none", () => {
      expect(limits("R-20", 15000).max_stories).toBe(4);
      expect(limits("R-1", 15000).max_stories).toBe(4);
      expect(limits("CN", 15000).max_stories).toBe(2);
      expect(limits("CG", 15000).max_stories).toBeUndefined();
      const bad = { ...loc, rules: { ...loc.rules, zones: { ...loc.rules.zones, CN: { ...loc.rules.zones.CN, current: { ...loc.rules.zones.CN.current!, max_stories: 0 } } } } };
      expect(checkLocality(bad)).toContain("hi-kauai rules.zones.CN.current.max_stories: must be a whole number of 1 or more");
    });

    it("CN builds no more than 2 stories under its 35 ft height; TOD lifts the cap", () => {
      // no unit cap or parking, so only the envelope limits the building
      const p = { locality: "hi-kauai", tmk: "T-1", lot_sqft: 10000, zone_class: "CN", height: 35 };
      const open = { max_units: 1000, parking_ratio: 0 };
      expect(calcParcel("current", p, open).built_height).toBe(20);
      // 8 ft floors fit 4 in 35 ft; still 2
      expect(calcParcel("current", p, { ...open, floor_height: 8 }).built_height).toBe(16);
      expect(calcParcel("current", p, { ...open, max_stories: Infinity }).built_height).toBe(30);
    });

    it("residential: 4 stories even where lower floors fit 5 in 40 ft", () => {
      const p = { locality: "hi-kauai", tmk: "T-2", lot_sqft: 20000, zone_class: "R-20", height: 40 };
      expect(calcParcel("current", p, { max_units: 1000, parking_ratio: 0, floor_height: 8 }).built_height).toBe(32);
    });

    it("districts without multiple-family by right stop the run", () => {
      for (const zone of ["R-40", "RR-10", "RR-20", "IL"]) {
        expect(() => zoneRules(loc, zone)).toThrow(/no zoning rules/);
      }
    });
  });

  describe("Kauaʻi parking and loading", () => {
    it("2 stalls per unit (8-4.5(a)(5))", () => {
      expect(legalParkingRatio("one_bb_100", loc)).toBe(2);
    });

    it("no loading requirement", () => {
      expect(loadingSpacesShared(300, 60000, 1, loc)).toBe(0);
    });
  });

  describe("Kauaʻi fees (KCC Ch. 9, 12, 22, 25)", () => {
    it("building permit fee by valuation, Table 1-A", () => {
      expect(buildingPermitFeeShared(500, loc)).toBe(15);
      expect(buildingPermitFeeShared(2000, loc)).toBe(45);
      expect(buildingPermitFeeShared(25000, loc)).toBe(229);
      expect(buildingPermitFeeShared(50000, loc)).toBe(404);
      expect(buildingPermitFeeShared(100000, loc)).toBe(704);
      expect(buildingPermitFeeShared(1000000, loc)).toBe(5204);
      // "or fraction thereof": $100,001 is one more $1,000 step
      expect(buildingPermitFeeShared(100001, loc)).toBe(709);
      // $350,000 unit: $704 + 250 x $5
      expect(buildingPermitFeeShared(350000, loc)).toBe(1954);
    });

    it("plan review is 15% of the permit fee (109.5)", () => {
      expect(planReviewFeeShared(1954, loc)).toBeCloseTo(293.1, 9);
    });

    it("grading is 0.5% of the work, at an assumed $30 per cubic yard (22-7.12)", () => {
      expect(gradingPermitShared(1000, loc)).toBeCloseTo(150, 9);
      expect(grubbingPermitShared(2 * 43560, loc)).toBe(0);
    });

    it("sewer: $593 connection + $1,930 capacity per multi-family unit (25-11.1, 25-12.1)", () => {
      expect(wastewaterFeeShared(10, 10, loc)).toBe(25230);
    });

    it("park land: 1.75 acres per 1,000 at 2.1 people per unit, all but one unit (9-2.8)", () => {
      expect(calcParkArea(10, 100000, loc)).toBeCloseTo(9 * 160.083, 3);
    });
  });

  describe("Kauaʻi water, tax and income limits", () => {
    it("$9,880 facilities reserve charge per multi-family unit (Part 5, III.3(b))", () => {
      expect(mixFixtureUnits("one_bb_100", loc)).toBe(1);
      expect(loc.rules.water.wsfc_per_fu.low_rise).toBe(9880);
    });

    it("Non-Owner-Occupied Residential, top tier: $9.40 per $1,000", () => {
      expect(loc.rules.property_tax_rate).toBe(0.0094);
    });

    it("2026 HHFDC table reproduces HHFDC's rents", () => {
      expect(loc.rules.income_limits[100][3]).toBe(135900);
      // one-bedroom at 80% AMI: $2,040; studio at 60%: $1,428
      expect(mixRentByAmi(80, "one_bb_100", loc)).toBe(2040);
      expect(mixRentByAmi(60, "studio_100", loc)).toBe(1428);
    });

    it("no set-aside: multiple-family at full density is exempt from 7A (7A-1.4.2)", () => {
      expect(requiredAffordableUnits(100, loc)).toBe(0);
    });
  });

  describe("a Kauaʻi parcel runs end to end", () => {
    // an R-20 lot of 20,000 sqft at 40 ft (made up, not a real parcel)
    const parcel = { locality: "hi-kauai", lot_sqft: 20000, zone_class: "R-20", height: 40 };
    // one-bedrooms, not the default half-studio mix, as in the worked example
    const r = calcParcel("current", parcel, { unit_type: "one_bb_100" });

    it("the envelope has no FAR and a 9-unit cap", () => {
      const e = pathwayEnvelope("current", parcel);
      expect(e.max_far).toBe(Infinity);
      expect(e.max_units).toBe(9);
    });

    it("9 one-bedrooms, only the floor area they need", () => {
      expect(r.max_units).toBe(9);
      // 9 x 500 sqft at 80% efficiency
      expect(r.buildable_sqft).toBeCloseTo(5625, 3);
    });

    it("18 stalls: 2 x 9", () => {
      expect(r.parking_stalls).toBe(18);
    });

    it("every result is a number", () => {
      for (const [k, v] of Object.entries(r)) {
        if (typeof v === "number") expect(Number.isFinite(v), k).toBe(true);
      }
    });

    it("Kauaʻi has current zoning only", () => {
      expect(() => calcParcel("bill6", parcel)).toThrow(/no "bill6" pathway/);
    });
  });

  describe("the config is complete", () => {
    it("nothing left to fill in", () => {
      expect(checkLocality(loc)).toEqual([]);
    });
  });
});

describe("current-zoning", () => {
  // The "current" pathway: current zoning in any county. In Honolulu it is the
  // bill6 pathway under another name; elsewhere it reads each zone's `current`
  // rules, which can limit density by FAR, by lot area per unit, by both, or by
  // neither (height and coverage alone).

  describe("Honolulu: current is bill6", () => {
    const parcels: Parcel[] = [
      { lot_sqft: 20000, zone_class: "A-2", height: 60 },
      { lot_sqft: 10000, zone_class: "BMX-3", height: 60 },
      { lot_sqft: 10000, zone_class: "BMX-4", height: 350 },
      { lot_sqft: 7500, zone_class: "AMX-2", height: 40, parking_exempt: true },
    ];

    it.each(parcels)("$zone_class: same envelope and results", (p) => {
      expect(pathwayEnvelopePkg("current", p)).toEqual(pathwayEnvelopePkg("bill6", p));
      // including bill6's 0.95 stalls per unit
      expect(calcParcelPkg("current", p)).toEqual(calcParcelPkg("bill6", p));
      expect(calcParcelPkg("current", { ...p, locality: "hi-honolulu" })).toEqual(calcParcelPkg("bill6", p));
    });

    it("a parking lever still wins in Honolulu", () => {
      const p = parcels[0];
      const set = { parking_ratio: 0.4 };
      expect(calcParcelPkg("current", p, set)).toEqual(calcParcelPkg("bill6", p, set));
    });

    it("other counties keep their own minimum, not 0.95", () => {
      const p = { locality: "hi-maui", lot_sqft: 20000, zone_class: "A-2", height: 60 };
      // Maui: 1 stall per studio or one-bedroom (Ord. 5983)
      const r = calcParcelPkg("current", p);
      expect(r.parking_stalls).toBe(r.max_units);
    });
  });

  // a test county: Maui's rules, with districts that limit density each way
  const district = (current: ZoneRules["current"]): ZoneRules => ({
    current,
    commercial_coverage: 0,
    bicycle_required: false,
    residential_permitted: true,
    source: "test",
  });

  const testCounty: Locality = {
    ...(JSON.parse(JSON.stringify(maui)) as Locality),
    id: "zz-generic",
    name: "Test County (generic current zoning)",
  };
  testCounty.rules.zones = {
    ...testCounty.rules.zones,
    // 1 unit per 3,000 sqft of lot, no FAR (like a county's RM-3)
    "RM-3": district({ lot_area_per_unit: flat(3000, "test"), lot_coverage: flat(0.4, "test") }),
    // FAR 0.5 and 1 unit per 1,000 or 2,000 sqft: the stricter limit governs
    "FAR-D1": district({
      far: flat(0.5, "test"),
      lot_area_per_unit: flat(1000, "test"),
      lot_coverage: flat(0.5, "test"),
    }),
    "FAR-D2": district({
      far: flat(0.5, "test"),
      lot_area_per_unit: flat(2000, "test"),
      lot_coverage: flat(0.5, "test"),
    }),
    // no FAR or density limit: height, coverage and setbacks only
    ENV: district({ lot_coverage: flat(0.5, "test") }),
    "ENV-FAR": district({ far: flat(0.25, "test"), lot_coverage: flat(0.5, "test") }),
    // RM-3, with a fractional unit of 65% or more counting as a whole one
    "RM-3R": district({
      lot_area_per_unit: flat(3000, "test"),
      units_round_up_at: 0.65,
      lot_coverage: flat(0.4, "test"),
    }),
    // ENV, with side and rear yards of half the building's height
    "ENV-H": district({
      lot_coverage: flat(0.5, "test"),
      yards: { front_ft: 15, rear_ft: 5, side_ft: 5, side_rear_height_fraction: 0.5 },
    }),
  };
  registerLocality(testCounty);

  const run = (zone_class: string, lot_sqft: number, height: number) =>
    calcParcelPkg("current", { locality: testCounty.id, zone_class, lot_sqft, height }, { unit_type: "one_bb_100" });

  describe("density by lot area per unit", () => {
    it("units are the lot area over the area per unit, rounded down", () => {
      expect(currentLimits(testCounty, "RM-3", 20000)).toEqual({
        far: Infinity,
        max_units: 6,
        lot_coverage: 0.4,
      });
      expect(currentLimits(testCounty, "RM-3", 18000).max_units).toBe(6);
      expect(currentLimits(testCounty, "RM-3", 2999).max_units).toBe(0);
    });

    it("the envelope carries the unit cap and no FAR", () => {
      const e = pathwayEnvelopePkg("current", { locality: testCounty.id, zone_class: "RM-3", lot_sqft: 20000, height: 45 });
      expect(e.max_far).toBe(Infinity);
      expect(e.max_units).toBe(6);
    });

    it("a parcel builds only the units the density allows", () => {
      const r = run("RM-3", 20000, 45);
      expect(r.max_units).toBe(6);
      // 6 one-bedrooms of 500 sqft at 80% efficiency
      expect(r.buildable_sqft).toBeCloseTo((6 * 500) / 0.8, 3);
      // 1 stall per one-bedroom, Maui's minimum (Ord. 5983)
      expect(r.parking_stalls).toBe(6);
    });

    it("a lot too small for one unit builds nothing", () => {
      expect(run("RM-3", 2500, 45).max_units).toBe(0);
    });

    it("a fractional unit counts where the zone rounds up from a share", () => {
      // 19,950 / 3,000 = 6.65 units: 7 here, 6 in RM-3
      expect(currentLimits(testCounty, "RM-3R", 19950).max_units).toBe(7);
      expect(currentLimits(testCounty, "RM-3", 19950).max_units).toBe(6);
      // 6.6 units stays 6
      expect(currentLimits(testCounty, "RM-3R", 19800).max_units).toBe(6);
    });
  });

  describe("yards by building height", () => {
    it("side and rear yards of half the height are set by the building built", () => {
      // 3 stories of 10 ft would need 15 ft side and rear yards, as wide as the
      // front; a lower building keeps more plate, so the lot does better than
      // a uniform 15 ft setback at full height
      const p = { locality: testCounty.id, zone_class: "ENV-H", lot_sqft: 10000, height: 30 };
      const uniform = { ...p, zone_class: "ENV" };
      const h = calcParcelPkg("current", p, { floor_height: 10 });
      expect(h.buildable_sqft).toBeGreaterThan(
        calcParcelPkg("current", uniform, { floor_height: 10, setback: 15 }).buildable_sqft
      );
      expect(h.built_floors).toBeLessThan(3);
      // narrower than the 5 ft side and rear yards alone would give
      expect(h.buildable_sqft).toBeLessThan(
        calcParcelPkg("current", uniform, { floor_height: 10, setback: 5 }).buildable_sqft
      );
    });
  });

  describe("FAR and lot area per unit together", () => {
    it("FAR governs when it allows fewer units", () => {
      // FAR 0.5 x 20,000 = 10,000 sqft, 16 units; density allows 20
      const r = run("FAR-D1", 20000, 45);
      expect(r.max_units).toBe(16);
      expect(r.buildable_sqft).toBe(10000);
    });

    it("density governs when it allows fewer units", () => {
      // density allows 10; FAR would allow 16
      expect(run("FAR-D2", 20000, 45).max_units).toBe(10);
    });
  });

  describe("no FAR or density limit", () => {
    it("has no FAR and no unit cap", () => {
      expect(currentLimits(testCounty, "ENV", 10000)).toEqual({ far: Infinity, lot_coverage: 0.5 });
    });

    it("builds out the height and coverage envelope, more than with an FAR", () => {
      const open = run("ENV", 10000, 30);
      const capped = run("ENV-FAR", 10000, 30);
      expect(open.buildable_sqft).toBeGreaterThan(capped.buildable_sqft);
      expect(open.max_units).toBeGreaterThan(capped.max_units);
      for (const [k, v] of Object.entries(open)) {
        if (typeof v === "number") expect(Number.isFinite(v), k).toBe(true);
      }
    });
  });

  describe("the check reads current zoning", () => {
    it("the test county is complete", () => {
      expect(checkLocality(testCounty)).toEqual([]);
    });

    it("a strict county's zone needs current rules", () => {
      const loc: Locality = JSON.parse(JSON.stringify(testCounty));
      loc.rules.zones["RM-3"] = { ...loc.rules.zones["RM-3"], current: undefined };
      expect(checkLocality(loc)).toContain("zz-generic rules.zones.RM-3.current: missing");
    });

    it("lot area per unit must be more than 0, and coverage a share", () => {
      const loc: Locality = JSON.parse(JSON.stringify(testCounty));
      loc.rules.zones["RM-3"].current = {
        lot_area_per_unit: flat(0, "test"),
        lot_coverage: flat(1.4, "test"),
      };
      const problems = checkLocality(loc);
      expect(problems).toContain(
        "zz-generic rules.zones.RM-3.current.lot_area_per_unit.bands[0].base: must be more than 0"
      );
      expect(problems).toContain(
        "zz-generic rules.zones.RM-3.current.lot_coverage.bands[0].base: 1.4 is a share, so it must be 0 to 1"
      );
    });

    it("every county needs the current pathway", () => {
      expect(checkLocality({ ...testCounty, pathways: ["bill6"] })).toContain(
        "zz-generic pathways: every locality needs current (current zoning)"
      );
    });
  });
});

