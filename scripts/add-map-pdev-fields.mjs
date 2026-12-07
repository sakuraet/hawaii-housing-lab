// Adds what the homes-in-five-years card (src/production/pdev.ts) needs about
// each lot to the tool's map files:
//   assessed_value  the lot's assessed land and building value, 2026 roll,
//                   rounded to $1,000: the land cost in its profit ratio.
//                   Left off where the land is assessed under $20,000
//                   (government and nominal values), so the card uses the
//                   county's land cost there
//   existing_units  dwelling units on the lot now, where any: a project adds
//                   its units minus these
//
// Inputs: data/assessed_2026.tsv, each lot's assessed land and building
//         value from the counties' public 2026 rolls
//         (scripts/fetch-assessments.mjs). Kauaʻi publishes none, so its rows
//         get no assessed_value
//         data/dwelling_units_2024.tsv (scripts/fetch-dwelling-units.mjs)
//         web/public/data/parcels-*.json: Honolulu's pathway files (8-digit
//         TMKs) and the county files (9-digit)
// Output: the same map files. An older existing_use field is removed.
//
// Usage (from the repo root):
//   node scripts/add-map-pdev-fields.mjs [dir]
// dir defaults to web/public/data; data/oahu is the Oʻahu files built by
// scripts/build_oahu.py

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** under this much assessed land, the value is nominal (government land) */
export const MIN_ASSESSED_LAND = 20000;

/** each lot's assessed land and building value, keyed by 9-digit TMK
 *  (I Z S PPP PPP), from TMK,land,building rows; lots with land under
 *  $20,000 are left out */
export function assessedFromRoll(text) {
  const out = new Map();
  for (const line of text.split(/\r?\n/).slice(1)) {
    const [tmk, land, bldg] = line.split("\t");
    if (!tmk || !(Number(land) >= MIN_ASSESSED_LAND)) continue;
    out.set(tmk, Math.round((Number(land) + (Number(bldg) || 0)) / 1000) * 1000);
  }
  return out;
}

/** dwelling units by 9-digit TMK, records of one TMK added together */
export function unitsByTmk(text) {
  const out = new Map();
  for (const line of text.split(/\r?\n/).slice(1)) {
    const [tmk, , units] = line.split("\t");
    if (!tmk) continue;
    out.set(tmk, (out.get(tmk) ?? 0) + (Number(units) || 0));
  }
  return out;
}

/** map rows with assessed_value and existing_units set where known (Honolulu's
 *  pathway files write TMKs without the county digit) */
export function withPdevFields(rows, assessed, units) {
  let valued = 0;
  let occupied = 0;
  const out = rows.map((row) => {
    const { existing_use: _old, assessed_value: _a, existing_units: _u, ...rest } = row;
    const tmk = String(row.tmk);
    const key = tmk.length === 8 ? `1${tmk}` : tmk;
    const value = assessed.get(key);
    const n = units.get(key) ?? 0;
    if (value !== undefined) valued++;
    if (n > 0) occupied++;
    return {
      ...rest,
      ...(value !== undefined ? { assessed_value: value } : {}),
      ...(n > 0 ? { existing_units: n } : {}),
    };
  });
  return { rows: out, valued, occupied };
}

function main() {
  const assessed = assessedFromRoll(readFileSync(join("data", "assessed_2026.tsv"), "utf8"));
  const units = unitsByTmk(readFileSync(join("data", "dwelling_units_2024.tsv"), "utf8"));
  const dir = process.argv[2] ?? join("web", "public", "data");
  for (const name of readdirSync(dir).filter((f) => /^parcels-.*\.json$/.test(f))) {
    const path = join(dir, name);
    const { rows, valued, occupied } = withPdevFields(JSON.parse(readFileSync(path, "utf8")), assessed, units);
    writeFileSync(path, JSON.stringify(rows));
    console.log(
      `${name}: ${rows.length.toLocaleString()} parcels, ${valued.toLocaleString()} with an assessed value, ${occupied.toLocaleString()} with homes on them`
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
