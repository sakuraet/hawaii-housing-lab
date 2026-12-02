// Expected homes in five years (src/production/pdev.ts): the five-year
// chance of development from a project's profit ratio and its lot's existing
// use, and the homes it adds up to.

import { describe, expect, it } from "vitest";

import type { ParcelOutput } from "../src/calculations";
import { COUNTY_PERMITS_2020_24, expectedHomes, FIT_BASIS, lotUseOf, PDEV, pdev5, profitRatio } from "../src/production/pdev";

const out = (gdv: number, cost: number, units: number) =>
  ({ gdv, dev_total_dev_cost: cost, max_units: units }) as ParcelOutput;

describe("a lot's existing use", () => {
  it("comes from its building-to-land value ratio, as Patrick's classes", () => {
    expect(lotUseOf(1_000_000, 0)).toBe("vacant");
    expect(lotUseOf(1_000_000, 200_000)).toBe("light");
    expect(lotUseOf(1_000_000, 500_000)).toBe("medium");
    expect(lotUseOf(1_000_000, 2_000_000)).toBe("built");
  });

  it("is unknown under $20,000 of land (government and nominal values)", () => {
    expect(lotUseOf(8_000, 0)).toBe("unknown");
  });
});

describe("the five-year chance of development", () => {
  it("rises with the profit ratio", () => {
    expect(pdev5(0.8)).toBeLessThan(pdev5(1));
    expect(pdev5(1)).toBeLessThan(pdev5(1.1));
  });

  it("is highest on a vacant lot, several times a built-up one's", () => {
    const at = (u: Parameters<typeof pdev5>[3]) => pdev5(1.2, "hi-honolulu", PDEV, u);
    expect(at("vacant")).toBeGreaterThan(at("light"));
    expect(at("light")).toBeGreaterThan(at("built"));
    expect(at("vacant") / at("built")).toBeGreaterThan(5);
    // unknown use sits between the classes
    expect(at("unknown")).toBeLessThan(at("vacant"));
    expect(at("unknown")).toBeGreaterThan(at("built"));
  });

  it("follows Patrick's form: 1 - (1 - annual)^5, annual logistic", () => {
    const z = PDEV.intercept_oahu + PDEV.use_offset.light + PDEV.slope * Math.log(1.05);
    const annual = 1 / (1 + Math.exp(-z));
    expect(pdev5(1.05, "hi-honolulu", PDEV, "light")).toBeCloseTo(1 - (1 - annual) ** 5, 12);
  });

  it("holds R to the range the curve was fitted on", () => {
    expect(pdev5(3)).toBe(pdev5(PDEV.r_range[1]));
    expect(pdev5(0.1)).toBe(pdev5(PDEV.r_range[0]));
  });

  it("each island's offset follows its Census apartment permits: Maui above Oʻahu, Hawaiʻi below", () => {
    const at = (c: string) => pdev5(1, c);
    expect(at("hi-maui")).toBeGreaterThan(at("hi-honolulu"));
    expect(at("hi-hawaii")).toBeLessThan(at("hi-honolulu"));
    expect(FIT_BASIS.census_5plus_2020_24["hi-maui"]).toBeGreaterThan(FIT_BASIS.census_5plus_2020_24["hi-hawaii"]);
  });

  it("the fitting data: vacant lots built far more often than built-up ones", () => {
    const rate = ([lotYears, events]: [number, number]) => events / lotYears;
    expect(rate(FIT_BASIS.by_use.vacant)).toBeGreaterThan(5 * rate(FIT_BASIS.by_use.built));
  });
});

describe("expected homes", () => {
  it("the profit ratio is value over total cost, none when nothing is built", () => {
    expect(profitRatio(out(110, 100, 10))).toBeCloseTo(1.1, 12);
    expect(profitRatio(out(110, 100, 0))).toBeNull();
    expect(profitRatio(out(110, 0, 10))).toBeNull();
  });

  it("adds each parcel's chance times its units, build share, finished share and market range", () => {
    const parcels = [
      { output: out(110, 100, 100), locality: "hi-honolulu", existing_use: "vacant" as const },
      { output: out(90, 100, 40), locality: "hi-maui" },
      { output: out(90, 100, 0), locality: "hi-maui" }, // builds nothing
    ];
    const e = expectedHomes(parcels);
    const p1 = pdev5(1.1, "hi-honolulu", PDEV, "vacant");
    const p2 = pdev5(0.9, "hi-maui", PDEV, "unknown");
    const permitted = (p1 * 100 + p2 * 40) * PDEV.build_share;
    expect(e.permitted).toBeCloseTo(permitted, 9);
    expect(e.projects).toBeCloseTo(p1 + p2, 12);
    expect(e.homes).toBeCloseTo(permitted * PDEV.finished_per_permit, 9);
    expect(e.low).toBeCloseTo(e.homes * 0.88, 9);
    expect(e.high).toBeCloseTo(e.homes * 1.25, 9);
  });

  it("a more profitable scenario expects more homes", () => {
    const base = expectedHomes([{ output: out(95, 100, 200) }]);
    const better = expectedHomes([{ output: out(105, 100, 200) }]);
    expect(better.homes).toBeGreaterThan(base.homes);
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
