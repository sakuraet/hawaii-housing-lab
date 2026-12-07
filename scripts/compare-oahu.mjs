// Compares two sets of Oʻahu parcel files: UHERO's, which the tool ships with
// (web/public/data), and the public rebuild (data/oahu, scripts/build_oahu.py).
// It reports which parcels each has, how often their fields agree, and the
// engine's Honolulu results on each under every scenario, so the rebuild can
// replace UHERO's files only once the results match.
//
// Usage (from the repo root, after npm run build, python scripts/build_oahu.py
// and node scripts/add-map-pdev-fields.mjs data/oahu):
//   node scripts/compare-oahu.mjs [uhero-dir] [public-dir]
// Writes out/compare-oahu/: only_uhero.csv, only_public.csv, fields.csv and
// units.csv (the parcels whose units differ, and why), for review.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expectedHomes, parseParcelCsv, runParcels, scenarioIds, todBenchmarkRule } from "../dist/index.js";

const [uheroDir = join("web", "public", "data"), publicDir = join("data", "oahu")] = process.argv.slice(2);
const OUT = join("out", "compare-oahu");
const read = (dir, name) => JSON.parse(readFileSync(join(dir, name), "utf8"));
const sets = {
  uhero: { bill6: read(uheroDir, "parcels-bill6.json"), tod: read(uheroDir, "parcels-tod.json") },
  public: { bill6: read(publicDir, "parcels-bill6.json"), tod: read(publicDir, "parcels-tod.json") },
};
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : "-");
const count = (rows, key) => {
  const m = {};
  for (const r of rows) m[r[key] ?? ""] = (m[r[key] ?? ""] ?? 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k || "(none)"} ${v}`).join(", ");
};
const csv = (rows) => {
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const cell = (v) => (v === undefined || v === null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [keys.join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\n") + "\n";
};
mkdirSync(OUT, { recursive: true });

// ---- which parcels each set has --------------------------------------------
console.log(`UHERO: ${uheroDir}\npublic: ${publicDir}\n`);
const onlyRows = { uhero: [], public: [] };
for (const file of ["bill6", "tod"]) {
  const a = new Map(sets.uhero[file].map((r) => [String(r.tmk), r]));
  const b = new Map(sets.public[file].map((r) => [String(r.tmk), r]));
  const both = [...a.keys()].filter((t) => b.has(t));
  const onlyA = [...a.values()].filter((r) => !b.has(String(r.tmk)));
  const onlyB = [...b.values()].filter((r) => !a.has(String(r.tmk)));
  console.log(`parcels-${file}.json: UHERO ${a.size}, public ${b.size}, in both ${both.length}`);
  console.log(`  only UHERO's (${onlyA.length}): ${count(onlyA, "zone_class")}`);
  console.log(`  only public (${onlyB.length}): ${count(onlyB, "zone_class")}`);
  onlyRows.uhero.push(...onlyA.map((r) => ({ file, ...r })));
  onlyRows.public.push(...onlyB.map((r) => ({ file, ...r })));
}
writeFileSync(join(OUT, "only_uhero.csv"), csv(onlyRows.uhero));
writeFileSync(join(OUT, "only_public.csv"), csv(onlyRows.public));

// ---- do the shared parcels' fields agree? ----------------------------------
const metres = (r, s) => {
  const dy = (r.lat - s.lat) * 111320;
  const dx = (r.lng - s.lng) * 111320 * Math.cos((r.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
};
const norm = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const CHECKS = {
  zone_class: (a, b) => a.zone_class === b.zone_class,
  height: (a, b) => a.height === b.height,
  lot_sqft: (a, b) => Math.abs(a.lot_sqft - b.lot_sqft) <= 0.02 * a.lot_sqft,
  position: (a, b) => metres(a, b) <= 30,
  address: (a, b) => norm(a.address) === norm(b.address),
  region: (a, b) => (a.region ?? "") === (b.region ?? ""),
  parking_exempt: (a, b) => Boolean(a.parking_exempt) === Boolean(b.parking_exempt),
  assessed_value: (a, b) => (a.assessed_value ?? 0) === (b.assessed_value ?? 0),
  existing_units: (a, b) => (a.existing_units ?? 0) === (b.existing_units ?? 0),
};
const TOD_CHECKS = {
  tod_regime: (a, b) => a.tod_regime === b.tod_regime,
  station_area: (a, b) => a.station_area === b.station_area,
  tod_precinct: (a, b) => a.tod_precinct === b.tod_precinct,
  slu_urban: (a, b) => Boolean(a.slu_urban) === Boolean(b.slu_urban),
  tod_map_bonus_height: (a, b) => (a.tod_map_bonus_height ?? 0) === (b.tod_map_bonus_height ?? 0),
};
const differ = [];
for (const [file, checks] of [
  ["bill6", CHECKS],
  ["tod", { ...CHECKS, ...TOD_CHECKS }],
]) {
  const b = new Map(sets.public[file].map((r) => [String(r.tmk), r]));
  const shared = sets.uhero[file].filter((r) => b.has(String(r.tmk)));
  console.log(`\nparcels-${file}.json, ${shared.length} shared parcels: how often the fields agree`);
  for (const [name, same] of Object.entries(checks)) {
    if (file === "tod" && name === "parking_exempt") continue;
    const off = shared.filter((r) => !same(r, b.get(String(r.tmk))));
    console.log(`  ${name.padEnd(22)} ${pct(shared.length - off.length, shared.length).padStart(6)}  (${off.length} differ)`);
    for (const r of off) {
      const s = b.get(String(r.tmk));
      differ.push({ file, tmk: r.tmk, field: name, uhero: name === "position" ? `${r.lat} ${r.lng}` : r[name],
        public: name === "position" ? `${s.lat} ${s.lng} (${metres(r, s).toFixed(0)} m)` : s[name] });
    }
  }
}
writeFileSync(join(OUT, "fields.csv"), csv(differ));

// ---- the engine's Honolulu results on each set ------------------------------
// the dashboard's parcels for a scenario: bill6, and for TOD the bill6 parcels
// with their district fields plus the district parcels only TOD allows housing on
function rowsFor(set, tod) {
  if (!tod) return set.bill6;
  const byTmk = new Map(set.tod.map((r) => [String(r.tmk), r]));
  const merged = set.bill6.map((r) => ({ ...r, ...byTmk.get(String(r.tmk)) }));
  const seen = new Set(merged.map((r) => String(r.tmk)));
  return [...merged, ...set.tod.filter((r) => !seen.has(String(r.tmk)))];
}
const COLUMNS = ["locality", "tmk", "lot_sqft", "zone_class", "height", "land_value", "building_value",
  "existing_use", "existing_units", "transit_distance_mi", "parking_exempt"];
// each scenario's units by parcel, for the biggest differences below
const byParcel = { uhero: new Map(), public: new Map() };
function results(set, scenarioList, store) {
  const tod = scenarioList.includes("tod");
  const rows = rowsFor(set, tod);
  const table = [COLUMNS.join(","), ...rows.map((r) => [
    "hi-honolulu", `1${r.tmk}`, r.lot_sqft, r.zone_class, r.height, "", "", "", r.existing_units ?? "", "",
    r.parking_exempt ? "true" : "",
  ].join(","))].join("\n");
  const { parcels } = parseParcelCsv(table);
  const tod_districts = tod
    ? new Map(set.tod.filter((r) => r.tod_regime).map((r) => [`1${r.tmk}`, {
        tod_regime: r.tod_regime, station_area: r.station_area, tod_precinct: r.tod_precinct,
        slu_urban: r.slu_urban, tod_map_bonus_height: r.tod_map_bonus_height }]))
    : undefined;
  const runs = runParcels(parcels, {
    land_basis: "land", scenario: scenarioIds(scenarioList), fee_source: "county",
    tod_benchmark: todBenchmarkRule({ threshold_mi: 0.5 }), honolulu_tod: "districts", tod_districts,
    tod_density: "benchmark",
  });
  const byTmk = new Map(rows.map((r) => [`1${r.tmk}`, r]));
  const ran = runs.filter((r) => r.status === "run" && r.output);
  const homes = expectedHomes(ran.map((r) => ({ output: r.output, locality: r.locality, tmk: r.tmk,
    assessed_value: byTmk.get(r.tmk)?.assessed_value, existing_units: byTmk.get(r.tmk)?.existing_units })));
  store.set(scenarioList.join("+"),
    new Map(ran.map((r) => [r.tmk.slice(1), { units: r.output.max_units, row: byTmk.get(r.tmk) }])));
  return {
    parcels: rows.length,
    ran: ran.length,
    units: ran.reduce((s, r) => s + r.output.max_units, 0),
    strong_units: ran.filter((r) => r.level === "strong").reduce((s, r) => s + r.output.max_units, 0),
    homes_5yr: Math.round(homes.homes),
  };
}
console.log("\nEngine results for Honolulu, statewide-run settings (UHERO -> public, change)");
const SCENARIOS = [["baseline"], ["parking"], ["fees"], ["tod"], ["tod", "parking", "fees"]];
for (const list of SCENARIOS) {
  const a = results(sets.uhero, list, byParcel.uhero);
  const b = results(sets.public, list, byParcel.public);
  const line = Object.keys(a).map((k) => {
    const d = b[k] - a[k];
    return `${k} ${a[k].toLocaleString()} -> ${b[k].toLocaleString()} (${d >= 0 ? "+" : ""}${pct(d, a[k])})`;
  });
  console.log(`  ${list.join("+").padEnd(18)} ${line.join("; ")}`);
}
// where the units differ most, and why: a parcel only one set has, or the fields that differ
const FIELDS = ["zone_class", "height", "lot_sqft", "tod_regime", "station_area", "tod_precinct", "slu_urban",
  "tod_map_bonus_height", "parking_exempt"];
const biggest = [];
for (const key of ["baseline", "tod"]) {
  const A = byParcel.uhero.get(key);
  const B = byParcel.public.get(key);
  const diffs = [...new Set([...A.keys(), ...B.keys()])].map((tmk) => {
    const a = A.get(tmk);
    const b = B.get(tmk);
    const fields = a && b ? FIELDS.filter((f) => String(a.row[f] ?? "") !== String(b.row[f] ?? "")) : [];
    const why = !a ? "only public" : !b ? "only UHERO's"
      : fields.map((f) => `${f} ${a.row[f] ?? "-"} -> ${b.row[f] ?? "-"}`).join("; ");
    const cause = !a || !b ? why : fields.join("+") || "same fields";
    return { scenario: key, tmk, uhero_units: a?.units ?? 0, public_units: b?.units ?? 0,
      change: (b?.units ?? 0) - (a?.units ?? 0), cause, why };
  }).filter((d) => d.change !== 0);
  diffs.sort((x, y) => Math.abs(y.change) - Math.abs(x.change));
  biggest.push(...diffs);
  const total = diffs.reduce((s, d) => s + d.change, 0);
  const by = {};
  for (const d of diffs) by[d.cause] = (by[d.cause] ?? 0) + d.change;
  console.log(`\n${key}: units differ on ${diffs.length} parcels, ${total >= 0 ? "+" : ""}${total.toLocaleString()} in all; by cause:`);
  for (const [k, v] of Object.entries(by).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 10))
    console.log(`  ${k.padEnd(44)} ${v >= 0 ? "+" : ""}${v.toLocaleString()}`);
}
writeFileSync(join(OUT, "units.csv"), csv(biggest));
console.log(`\nwrote ${OUT}/only_uhero.csv, only_public.csv, fields.csv, units.csv`);
