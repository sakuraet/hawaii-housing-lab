// Adds each parcel's existing use (vacant, light, medium, built, unknown) to
// the tool's map files, for the homes-in-five-years card
// (src/production/pdev.ts, lotUseOf). Only the class goes into the map files,
// never the assessed values it comes from.
//
// Input:  data/hhdb_lot_assessments.tsv, each lot's assessed land and
//         building value by tax year, from UHERO's housing database
//         (scripts/sql/hhdb_lot_assessments.sql; not redistributed); the 2026
//         roll is used
//         web/public/data/parcels-*.json: Honolulu's pathway files (8-digit
//         TMKs) and the county files (9-digit)
// Output: the same map files, each row given existing_use where known.
//         Kauaʻi publishes no assessed values, so its rows have none and the
//         card uses the classes' average.
//
// Usage (from the repo root, after npm run build):
//   node scripts/add-map-existing-use.mjs

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** the 2026 roll's class per lot, keyed by 9-digit TMK (I Z S PPP PPP),
 *  from the database export's lot,tax_year,nrec,land,bldg rows */
export function classesFromAssessments(text, lotUseOf, year = "2026") {
  const out = new Map();
  for (const line of text.split(/\r?\n/).slice(1)) {
    const [lot, tax_year, , land, bldg] = line.split("\t");
    if (tax_year !== year) continue;
    out.set(lot.replaceAll("-", ""), lotUseOf(Number(land), Number(bldg)));
  }
  return out;
}

/** map rows with existing_use set where the lot has a class (Honolulu's
 *  pathway files write TMKs without the county digit) and removed elsewhere */
export function withExistingUse(rows, classes) {
  let hits = 0;
  const out = rows.map((row) => {
    const { existing_use: _old, ...rest } = row;
    const tmk = String(row.tmk);
    const use = classes.get(tmk.length === 8 ? `1${tmk}` : tmk);
    if (!use) return rest;
    hits++;
    return { ...rest, existing_use: use };
  });
  return { rows: out, hits };
}

async function main() {
  const { lotUseOf } = await import(pathToFileURL(join(process.cwd(), "dist", "index.js")).href);
  const classes = classesFromAssessments(readFileSync(join("data", "hhdb_lot_assessments.tsv"), "utf8"), lotUseOf);
  const dir = join("web", "public", "data");
  for (const name of readdirSync(dir).filter((f) => /^parcels-.*\.json$/.test(f))) {
    const path = join(dir, name);
    const { rows, hits } = withExistingUse(JSON.parse(readFileSync(path, "utf8")), classes);
    writeFileSync(path, JSON.stringify(rows));
    console.log(`${name}: ${hits.toLocaleString()} of ${rows.length.toLocaleString()} parcels classed`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
