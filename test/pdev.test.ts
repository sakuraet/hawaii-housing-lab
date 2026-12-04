// Expected homes in five years (src/production/pdev.ts): Patrick Spence's
// apartment curve, refit on the tool's Honolulu parcels: the five-year chance
// of development from a project's profit ratio, with the lot's assessed land
// and building as its land cost, and the net new units it adds.

import { describe, expect, it } from "vitest";

import type { ParcelOutput } from "../src/calculations";
import {
  COUNTY_PERMITS_2020_24,
  expectedHomes,
  FIT_BASIS,
  isUrbanHonolulu,
  netNewUnits,
  PDEV,
  pdev5,
  profitRatio,
} from "../src/production/pdev";
// @ts-expect-error: a plain JavaScript script, tested for its exports
import { assessedFromRoll, unitsByTmk, withPdevFields } from "../scripts/add-map-pdev-fields.mjs";

const out = (gdv: number, cost: number, units: number, land = 0) =>
  ({ gdv, dev_total_dev_cost: cost, dev_land_cost: land, max_units: units }) as ParcelOutput;

describe("the profit ratio", () => {
  it("is value over total cost, with the county's land cost where nothing is assessed", () => {
    expect(profitRatio(out(110, 100, 10, 30))).toBeCloseTo(1.1, 12);
  });

  it("swaps the county's land cost for the lot's assessed land and building", () => {
    // cost without land 70, plus an assessed 50
    expect(profitRatio(out(110, 100, 10, 30), 50)).toBeCloseTo(110 / 120, 12);
  });

  it("an existing building raises the cost, so a built-up lot is less likely", () => {
    const vacant = profitRatio(out(120, 100, 10, 30), 30)!;
    const built = profitRatio(out(120, 100, 10, 30), 60)!;
    expect(pdev5(built)).toBeLessThan(pdev5(vacant));
  });

  it("is none when nothing is built", () => {
    expect(profitRatio(out(110, 100, 0))).toBeNull();
    expect(profitRatio(out(110, 0, 10))).toBeNull();
  });
});

describe("the five-year chance of development", () => {
  it("rises with the profit ratio", () => {
    expect(pdev5(0.8)).toBeLessThan(pdev5(1));
    expect(pdev5(1)).toBeLessThan(pdev5(1.1));
  });

  it("follows Patrick's form: 1 - (1 - annual)^5, annual logistic with the urban term", () => {
    const z = PDEV.intercept + PDEV.urban_honolulu + PDEV.slope * Math.log(1.05);
    const annual = 1 / (1 + Math.exp(-z));
    expect(pdev5(1.05, "hi-honolulu", PDEV, true)).toBeCloseTo(1 - (1 - annual) ** 5, 12);
  });

  it("is higher in urban Honolulu (TMK zone 2)", () => {
    expect(pdev5(1, "hi-honolulu", PDEV, true)).toBeGreaterThan(pdev5(1, "hi-honolulu", PDEV, false));
    expect(isUrbanHonolulu("23022013")).toBe(true); // 8-digit, the map's
    expect(isUrbanHonolulu("123022013")).toBe(true); // 9-digit
    expect(isUrbanHonolulu("11017001")).toBe(false);
    expect(isUrbanHonolulu("23022013", "hi-maui")).toBe(false);
  });

  it("holds R to the range the curve was fitted on", () => {
    expect(pdev5(3)).toBe(pdev5(PDEV.r_range[1]));
    expect(pdev5(0.1)).toBe(pdev5(PDEV.r_range[0]));
  });

  it("stays near Patrick's fit on the statewide export", () => {
    const { slope, urban_honolulu } = FIT_BASIS.bootstrap_p5_p95;
    expect(FIT_BASIS.patrick.slope).toBeGreaterThan(slope[0]);
    expect(FIT_BASIS.patrick.slope).toBeLessThan(slope[1]);
    expect(FIT_BASIS.patrick.urban_honolulu).toBeGreaterThan(urban_honolulu[0]);
    expect(FIT_BASIS.patrick.urban_honolulu).toBeLessThan(urban_honolulu[1]);
  });

  it("each island's offset follows its Census apartment permits: Maui above Oʻahu, Hawaiʻi below", () => {
    const at = (c: string) => pdev5(1, c);
    expect(at("hi-maui")).toBeGreaterThan(at("hi-honolulu"));
    expect(at("hi-hawaii")).toBeLessThan(at("hi-honolulu"));
  });
});

describe("expected homes", () => {
  it("a project adds its units minus the homes already there", () => {
    expect(netNewUnits(out(1, 1, 40), 12)).toBe(28);
    expect(netNewUnits(out(1, 1, 4), 12)).toBe(0);
    expect(netNewUnits(out(1, 1, 40))).toBe(40);
  });

  it("adds each parcel's chance times its net new units, finished share and market range", () => {
    const parcels = [
      { output: out(110, 100, 100, 30), tmk: "23022013", assessed_value: 40, existing_units: 10 },
      { output: out(90, 100, 40, 20), locality: "hi-maui", tmk: "221001001" },
      { output: out(90, 100, 0), locality: "hi-maui" }, // builds nothing
    ];
    const e = expectedHomes(parcels);
    const p1 = pdev5(110 / 110, "hi-honolulu", PDEV, true);
    const p2 = pdev5(0.9, "hi-maui");
    const permitted = (p1 * 90 + p2 * 40) * PDEV.capacity_share;
    expect(e.permitted).toBeCloseTo(permitted, 9);
    expect(e.projects).toBeCloseTo(p1 + p2, 12);
    expect(e.homes).toBeCloseTo(permitted * PDEV.finished_per_permit, 9);
    expect(e.low).toBeCloseTo(e.homes * 0.88, 9);
    expect(e.high).toBeCloseTo(e.homes * 1.25, 9);
  });

  it("the share of capacity built scales the level only, never the chance or a scenario's ratio", () => {
    const parcels = [{ output: out(105, 100, 200) }, { output: out(95, 100, 80), locality: "hi-maui" }];
    const better = [{ output: out(110, 100, 200) }, { output: out(100, 100, 80), locality: "hi-maui" }];
    const raw = { ...PDEV, capacity_share: 1 };
    const e = expectedHomes(parcels);
    expect(e.projects).toBeCloseTo(expectedHomes(parcels, raw).projects, 12);
    expect(e.permitted).toBeCloseTo(expectedHomes(parcels, raw).permitted * PDEV.capacity_share, 9);
    expect(expectedHomes(better).homes / e.homes).toBeCloseTo(
      expectedHomes(better, raw).homes / expectedHomes(parcels, raw).homes,
      12
    );
  });

  it("the share of capacity built matches the permits on the tool's Honolulu parcels", () => {
    expect(PDEV.capacity_share).toBeCloseTo(FIT_BASIS.homes_permitted_5yr / FIT_BASIS.curve_permitted_5yr, 3);
    expect(PDEV.capacity_share).toBeGreaterThan(0);
    expect(PDEV.capacity_share).toBeLessThanOrEqual(1);
  });

  it("a more profitable scenario expects more homes", () => {
    const base = expectedHomes([{ output: out(95, 100, 200) }]);
    const better = expectedHomes([{ output: out(105, 100, 200) }]);
    expect(better.homes).toBeGreaterThan(base.homes);
  });
});

describe("the map files' p-dev fields (scripts/add-map-pdev-fields.mjs)", () => {
  const roll = "TMK\tland\tbuilding\n123022013\t1050000\t291700\n111017001\t8000\t0\n";
  const units = "TMK\tcounty\tunits\n123022013\tHonolulu\t3\n123022013\tHonolulu\t2\n";

  it("adds land and building, rounded to $1,000, and leaves out nominal land", () => {
    const a = assessedFromRoll(roll);
    expect(a.get("123022013")).toBe(1_342_000);
    expect(a.has("111017001")).toBe(false);
  });

  it("adds a lot's records' units together", () => {
    expect(unitsByTmk(units).get("123022013")).toBe(5);
  });

  it("matches Honolulu's 8-digit TMKs and drops the old existing_use", () => {
    const { rows, valued, occupied } = withPdevFields(
      [
        { tmk: "23022013", existing_use: "built" },
        { tmk: "11017001" },
      ],
      assessedFromRoll(roll),
      unitsByTmk(units)
    );
    expect(rows[0]).toEqual({ tmk: "23022013", assessed_value: 1_342_000, existing_units: 5 });
    expect(rows[1]).toEqual({ tmk: "11017001" });
    expect([valued, occupied]).toEqual([1, 1]);
  });
});

describe("the card's county context", () => {
  it("every county's apartment permits are part of its total, and match the calibration targets", () => {
    for (const [county, { all, five_plus }] of Object.entries(COUNTY_PERMITS_2020_24)) {
      expect(five_plus).toBeLessThanOrEqual(all);
      if (county !== "hi-honolulu") expect(five_plus).toBe(FIT_BASIS.census_5plus_2020_24[county]);
    }
  });
});
