// Expected homes in five years (src/production/pdev.ts): the five-year
// chance of development from a project's profit ratio, and the homes it
// adds up to.

import { describe, expect, it } from "vitest";

import type { ParcelOutput } from "../src/calculations";
import { expectedHomes, INTERCEPT_BASIS, PDEV, pdev5, profitRatio } from "../src/production/pdev";

const out = (gdv: number, cost: number, units: number) =>
  ({ gdv, dev_total_dev_cost: cost, max_units: units }) as ParcelOutput;

describe("the five-year chance of development", () => {
  it("rises with the profit ratio", () => {
    expect(pdev5(0.8)).toBeLessThan(pdev5(1));
    expect(pdev5(1)).toBeLessThan(pdev5(1.1));
  });

  it("follows Patrick's formula: 1 - (1 - annual)^5 on his profit slope", () => {
    const annual = 1 / (1 + Math.exp(-(PDEV.intercept_oahu + PDEV.slope * Math.log(1.05))));
    expect(pdev5(1.05)).toBeCloseTo(1 - (1 - annual) ** 5, 12);
    expect(PDEV.slope).toBe(2.111);
  });

  it("holds R to the range the curves were fitted on", () => {
    expect(pdev5(3)).toBe(pdev5(PDEV.r_range[1]));
    expect(pdev5(0.1)).toBe(pdev5(PDEV.r_range[0]));
  });

  it("keeps the islands' order from the vacant-lot curve: Hawaiʻi > Kauaʻi > Oʻahu > Maui", () => {
    const at = (c: string) => pdev5(1, c);
    expect(at("hi-hawaii")).toBeGreaterThan(at("hi-kauai"));
    expect(at("hi-kauai")).toBeGreaterThan(at("hi-honolulu"));
    expect(at("hi-honolulu")).toBeGreaterThan(at("hi-maui"));
  });

  it("is calibrated near the apartment-zone rate: about 0.24% of lots in five years at break-even or so", () => {
    const target = 1 - (1 - INTERCEPT_BASIS.annual_rate) ** 5;
    expect(target).toBeCloseTo(0.00244, 4);
    // the calibration matches an average over parcels; at R = 1 the chance is
    // the same order
    expect(pdev5(1)).toBeGreaterThan(target / 10);
    expect(pdev5(1)).toBeLessThan(target * 10);
  });
});

describe("expected homes", () => {
  it("the profit ratio is value over total cost, none when nothing is built", () => {
    expect(profitRatio(out(110, 100, 10))).toBeCloseTo(1.1, 12);
    expect(profitRatio(out(110, 100, 0))).toBeNull();
    expect(profitRatio(out(110, 0, 10))).toBeNull();
  });

  it("adds each parcel's chance times its units, finished share and market range", () => {
    const parcels = [
      { output: out(110, 100, 100), locality: "hi-honolulu" },
      { output: out(90, 100, 40), locality: "hi-maui" },
      { output: out(90, 100, 0), locality: "hi-maui" }, // builds nothing
    ];
    const e = expectedHomes(parcels);
    const permitted = pdev5(1.1, "hi-honolulu") * 100 + pdev5(0.9, "hi-maui") * 40;
    expect(e.permitted).toBeCloseTo(permitted, 9);
    expect(e.projects).toBeCloseTo(pdev5(1.1, "hi-honolulu") + pdev5(0.9, "hi-maui"), 12);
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
