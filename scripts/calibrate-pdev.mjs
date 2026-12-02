// Calibrates the Oʻahu intercept of the five-year development curve
// (src/production/pdev.ts) to the apartment-zone build rate Patrick Spence
// measured: the intercept for which the tool's Honolulu Baseline parcels
// (web/public/data/parcels-bill6.json, lots of 5,000 sq ft or more) have, on
// average, the five-year chance that rate gives. The profit slope stays his.
//
// Usage (from the repo root, after npm run build):
//   node scripts/calibrate-pdev.mjs
// Prints the intercept to put in PDEV.intercept_oahu, and what it implies.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { calcParcel, expectedHomes, INTERCEPT_BASIS, PDEV, pdev5, profitRatio } from "../dist/index.js";

const parcels = JSON.parse(readFileSync(join("web", "public", "data", "parcels-bill6.json"), "utf8"));
const runs = parcels.map((p) => ({ p, output: calcParcel("bill6", p) }));
const target = 1 - (1 - INTERCEPT_BASIS.annual_rate) ** 5;
const sample = runs.filter((r) => r.p.lot_sqft >= INTERCEPT_BASIS.min_lot_sqft && profitRatio(r.output) != null);

const meanAt = (a) => {
  const params = { ...PDEV, intercept_oahu: a };
  return sample.reduce((s, r) => s + pdev5(profitRatio(r.output), "hi-honolulu", params), 0) / sample.length;
};
let lo = -20;
let hi = 0;
for (let i = 0; i < 80; i++) {
  const mid = (lo + hi) / 2;
  if (meanAt(mid) < target) lo = mid;
  else hi = mid;
}
const a = Math.round(((lo + hi) / 2) * 1000) / 1000;
const out = expectedHomes(runs.map((r) => ({ output: r.output, locality: "hi-honolulu" })), { ...PDEV, intercept_oahu: a });
console.log(`target five-year chance per lot: ${(target * 100).toFixed(3)}% (annual ${(INTERCEPT_BASIS.annual_rate * 100).toFixed(4)}%)`);
console.log(`calibrated on ${sample.length} of ${parcels.length} Honolulu Baseline parcels`);
console.log(`intercept_oahu: ${a} (now ${PDEV.intercept_oahu})`);
console.log(
  `Honolulu Baseline, five years: ${out.projects.toFixed(1)} projects, ${Math.round(out.permitted).toLocaleString()} homes permitted, ${Math.round(out.homes).toLocaleString()} finished (${Math.round(out.low).toLocaleString()} to ${Math.round(out.high).toLocaleString()})`
);
