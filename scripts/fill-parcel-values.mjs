// Fills each lot's assessed land and building value and its existing dwelling
// units into a parcel CSV, so scripts/scenario-areas.mjs can run on it. The
// statewide parcel tables leave these columns blank.
//
// Usage (from the repo root):
//   node scripts/fill-parcel-values.mjs <parcels.csv> <out.csv>
//
// Inputs: data/assessed_2026.tsv (scripts/fetch-assessments.mjs) and
//         data/dwelling_units_2024.tsv (scripts/fetch-dwelling-units.mjs),
//         both keyed by 9-digit TMK.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("usage: node scripts/fill-parcel-values.mjs <parcels.csv> <out.csv>");
  process.exit(1);
}

const rows = (file) =>
  readFileSync(join("data", file), "utf8").trim().split(/\r?\n/).slice(1).map((line) => line.split("\t"));
const assessed = new Map(rows("assessed_2026.tsv").map(([tmk, land, building]) => [tmk, [land, building]]));
const units = new Map(rows("dwelling_units_2024.tsv").map(([tmk, , n]) => [tmk, n]));

const lines = readFileSync(input, "utf8").trim().split(/\r?\n/);
const header = lines[0].split(",");
const col = (name) => header.indexOf(name);
let valued = 0;
let occupied = 0;
const filled = lines.slice(1).map((line) => {
  const r = line.split(",");
  const tmk = r[col("tmk")];
  if (assessed.has(tmk)) {
    [r[col("land_value")], r[col("building_value")]] = assessed.get(tmk);
    valued++;
  }
  if (units.has(tmk)) {
    r[col("existing_units")] = units.get(tmk);
    occupied++;
  }
  return r.join(",");
});

writeFileSync(output, [lines[0], ...filled].join("\n") + "\n");
console.log(`${output}: ${filled.length.toLocaleString()} parcels, ${valued.toLocaleString()} with assessed values, ${occupied.toLocaleString()} with existing units`);
