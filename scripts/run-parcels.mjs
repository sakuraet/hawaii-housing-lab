// Runs a parcel table through the engine under a scenario (the baseline,
// current zoning, by default) and writes the results, totals by county, and
// the zones not modeled.
//
// Usage (from the repo root, after npm run build):
//   node scripts/run-parcels.mjs <parcels.csv> [out-dir] [--basis land|total]
//     [--scenario baseline|tod|parking|fees] [--fee-source county|benchmark]
//     [--tod-threshold 0.5] [--honolulu-tod districts|benchmark]
//
// TOD: parcels need transit_distance_mi (scripts/transit-distances.mjs
// --parcels fills it). --tod-threshold is the benchmark rule's distance in
// miles (0.25 for the sensitivity case); --honolulu-tod benchmark runs the
// benchmark on Honolulu's TOD districts too, to compare the two rules.
//
// The table has the columns of PARCEL_COLUMNS (src/scenarios/parcels.ts);
// extra columns are ignored. out-dir defaults to out/parcel-runs, which git
// ignores. It writes:
//   runs.csv         one row per parcel: status, reason, verdict, key outputs
//   summary.csv      totals by county (summarizeRuns)
//   not_modeled.csv  parcels not run, by county, zone and reason, most first
//   problems.txt     rows the parser left out, and why

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { SCENARIOS, parseParcelCsv, runParcels, summarizeRuns, todBenchmarkRule } from "../dist/index.js";

const args = process.argv.slice(2);
const basisAt = args.indexOf("--basis");
const land_basis = basisAt >= 0 ? args.splice(basisAt, 2)[1] : "land";
const scenarioAt = args.indexOf("--scenario");
const scenario = scenarioAt >= 0 ? args.splice(scenarioAt, 2)[1] : "baseline";
// whose fees: each county's schedules, or the challenge's $50,000 per unit
const feeAt = args.indexOf("--fee-source");
const fee_source = feeAt >= 0 ? args.splice(feeAt, 2)[1] : "county";
const thresholdAt = args.indexOf("--tod-threshold");
const tod_threshold = thresholdAt >= 0 ? Number(args.splice(thresholdAt, 2)[1]) : 0.5;
const hnlAt = args.indexOf("--honolulu-tod");
const honolulu_tod = hnlAt >= 0 ? args.splice(hnlAt, 2)[1] : "districts";
const [input, outDir = join("out", "parcel-runs")] = args;
if (
  !input ||
  (land_basis !== "land" && land_basis !== "total") ||
  !SCENARIOS.some((s) => s.id === scenario) ||
  (fee_source !== "county" && fee_source !== "benchmark") ||
  !(tod_threshold > 0) ||
  (honolulu_tod !== "districts" && honolulu_tod !== "benchmark")
) {
  console.error(
    "usage: node scripts/run-parcels.mjs <parcels.csv> [out-dir] [--basis land|total] [--scenario baseline|tod|parking|fees] [--fee-source county|benchmark] [--tod-threshold mi] [--honolulu-tod districts|benchmark]"
  );
  process.exit(1);
}

const { parcels, problems } = parseParcelCsv(readFileSync(input, "utf8"));
const runs = runParcels(parcels, {
  land_basis,
  scenario,
  fee_source,
  tod_benchmark: todBenchmarkRule({ threshold_mi: tod_threshold }),
  honolulu_tod,
});
const summary = summarizeRuns(runs);

// quotes a field only when it needs it (reasons quote zone names)
const field = (v) => {
  const s = v === undefined || v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (header, rows) => [header, ...rows].map((r) => r.map(field).join(",")).join("\n") + "\n";

// the outputs worth scanning a parcel by; the full output is in the engine
const OUTPUTS = [
  "height_limit",
  "buildable_sqft",
  "max_units",
  "affordable_units",
  "parking_stalls",
  "dev_land_cost",
  "dev_total_dev_cost",
  "dev_profit",
  "dev_roc",
  "dev_levered_irr",
  "rlv",
  "rlv_sqft",
];
const runRows = runs.map((r) => [
  r.tmk,
  r.locality,
  r.zone_label,
  r.zone_class,
  r.status,
  r.reason,
  r.land_cost_source,
  r.level,
  r.tod_rule,
  ...OUTPUTS.map((k) => r.output?.[k]),
]);

const SUMMARY = ["locality", "parcels", "run", "not_modeled", "error", "default_land_cost", "units", "strong_units"];

const notRun = new Map();
for (const r of runs) {
  if (r.status === "run") continue;
  const key = [r.locality, r.zone_label, r.status, r.reason].join("\u0000");
  notRun.set(key, (notRun.get(key) ?? 0) + 1);
}
const notRunRows = [...notRun]
  .map(([key, n]) => [...key.split("\u0000"), n])
  .sort((a, b) => b[4] - a[4] || a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "runs.csv"),
  csv(["tmk", "locality", "zone_label", "zone_class", "status", "reason", "land_cost_source", "level", "tod_rule", ...OUTPUTS], runRows)
);
writeFileSync(join(outDir, "summary.csv"), csv(SUMMARY, summary.map((s) => SUMMARY.map((k) => s[k]))));
writeFileSync(join(outDir, "not_modeled.csv"), csv(["locality", "zone_label", "status", "reason", "parcels"], notRunRows));
writeFileSync(join(outDir, "problems.txt"), problems.length ? problems.join("\n") + "\n" : "");

console.log(`${parcels.length} parcels run from ${input} (scenario: ${scenario}, fees: ${fee_source}, land basis: ${land_basis}${scenario === "tod" ? `, TOD threshold: ${tod_threshold} mi` : ""})`);
if (problems.length) console.log(`${problems.length} rows left out; see problems.txt`);
console.table(summary);
if (scenario === "tod") {
  const rules = {};
  for (const r of runs) if (r.status === "run") rules[`${r.locality} ${r.tod_rule}`] = (rules[`${r.locality} ${r.tod_rule}`] ?? 0) + 1;
  console.log(`TOD rule by parcel (threshold ${tod_threshold} mi, Honolulu: ${honolulu_tod}):`);
  console.table(rules);
}
if (notRunRows.length) {
  console.log("zones not run, most parcels first:");
  console.table(notRunRows.slice(0, 15).map(([locality, zone, status, reason, n]) => ({ locality, zone, status, reason, n })));
}
console.log(`written to ${outDir}`);
