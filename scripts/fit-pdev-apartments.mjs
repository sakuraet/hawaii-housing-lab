// Fits the five-year development curve for apartment and mixed-use zones on
// feasim's profit ratio (src/production/pdev.ts, PDEV), the step
// pdev_params.json leaves open (apartment_zones: "not fitted").
//
// Events: Honolulu building permits that add 5 or more units, issued 2017
// through June 2025 (Honolulu Open Data, dataset 4vab-c87q, the source
// Patrick Spence's p-dev work uses), matched by TMK to the tool's Honolulu
// Baseline parcels (web/public/data/parcels-bill6.json). Each parcel's profit
// ratio R is feasim's under today's rules. The model: a parcel's annual
// chance is 1 / (1 + exp(-(a + b ln R))), compounded over the 8.5 years;
// a and b by maximum likelihood. Then the share of capacity built: the
// observed homes permitted over the five-year equivalent, divided by the
// curve's chance times each parcel's capacity.
//
// Usage (from the repo root, after npm run build):
//   node scripts/fit-pdev-apartments.mjs [--permits <saved permits.json>]
// Without --permits it queries the City's open data API (about 330 rows).
// Prints the parameters to put in PDEV, with a bootstrap by plat and a
// held-out check.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { calcParcel, profitRatio } from "../dist/index.js";

const YEARS = 8.5; // January 2017 to June 2025
const args = process.argv.slice(2);
const at = args.indexOf("--permits");

async function loadPermits() {
  if (at >= 0) return JSON.parse(readFileSync(args[at + 1], "utf8"));
  const q = new URLSearchParams({
    $select: "buildingpermitno,tmk,issuedate,numunitsadd",
    $where: "numunitsadd::number >= 5 AND issuedate >= '2017-01-01T00:00:00' AND issuedate < '2026-01-01T00:00:00'",
    $limit: "50000",
  });
  const res = await fetch(`https://data.honolulu.gov/resource/4vab-c87q.json?${q}`);
  if (!res.ok) throw new Error(`permits: HTTP ${res.status}`);
  const rows = await res.json();
  writeFileSync(join("data", "permits_5plus_2017_2025.json"), JSON.stringify(rows));
  return rows;
}

const permits = await loadPermits();
// each TMK's homes added (a permit naming several TMKs is split evenly)
const added = new Map();
for (const p of permits) {
  const tmks = String(p.tmk).split(/[,\s]+/).filter(Boolean).map((t) => t.replace(/\D/g, "").slice(0, 8));
  for (const t of tmks) added.set(t, (added.get(t) ?? 0) + Number(p.numunitsadd) / tmks.length);
}

const parcels = JSON.parse(readFileSync(join("web", "public", "data", "parcels-bill6.json"), "utf8"));
const rows = [];
for (const p of parcels) {
  const o = calcParcel("bill6", p);
  const R = profitRatio(o);
  if (R == null) continue;
  rows.push({ plat: p.tmk.slice(0, 5), x: Math.log(R), R, cap: o.max_units, y: added.has(p.tmk) ? 1 : 0, homes: added.get(p.tmk) ?? 0 });
}

const chance = (a, b, x, years) => 1 - (1 - 1 / (1 + Math.exp(-(a + b * x)))) ** years;
function nll([a, b], rs) {
  let s = 0;
  for (const r of rs) {
    const p = Math.min(1 - 1e-12, Math.max(1e-12, chance(a, b, r.x, YEARS)));
    s -= r.y ? Math.log(p) : Math.log(1 - p);
  }
  return s;
}
// Newton's method, finite differences, backtracking
function fit(rs, start = [-6, 2]) {
  let t = [...start];
  const e = 1e-5;
  const f = (v) => nll(v, rs);
  for (let it = 0; it < 200; it++) {
    const f0 = f(t);
    const d = (i) => [0, 1].map((k) => (k === i ? e : 0));
    const add = (u, v, s = 1) => u.map((x, i) => x + s * v[i]);
    const g = [0, 1].map((i) => (f(add(t, d(i))) - f(add(t, d(i), -1))) / (2 * e));
    const H = [0, 1].map((i) =>
      [0, 1].map((j) => (f(add(add(t, d(i)), d(j))) - f(add(add(t, d(i)), d(j), -1)) - f(add(add(t, d(i), -1), d(j))) + f(add(add(t, d(i), -1), d(j), -1))) / (4 * e * e))
    );
    const det = H[0][0] * H[1][1] - H[0][1] * H[1][0];
    let step = det > 0 && H[0][0] > 0 ? [(H[1][1] * g[0] - H[0][1] * g[1]) / det, (H[0][0] * g[1] - H[1][0] * g[0]) / det] : g.map((x) => x * 0.01);
    let k = 1;
    while (k > 1e-6 && f(add(t, step, -k)) > f0) k /= 2;
    t = add(t, step, -k);
    if (Math.max(...step.map((s) => Math.abs(s * k))) < 1e-8) break;
  }
  return t;
}

const [a, b] = fit(rows);
const flat = fit(rows.map((r) => ({ ...r, x: 0 })));
const lr = 2 * (nll(flat, rows.map((r) => ({ ...r, x: 0 }))) - nll([a, b], rows));
const q = (arr, f) => [...arr].sort((u, v) => u - v)[Math.floor(f * (arr.length - 1))];
const rRange = [q(rows.map((r) => r.R), 0.01), q(rows.map((r) => r.R), 0.99)].map((v) => Math.round(v * 100) / 100);

// share of capacity built: observed homes permitted (per five years) over
// the curve's chance times capacity, R held to its range
const clampX = (x) => Math.min(Math.log(rRange[1]), Math.max(Math.log(rRange[0]), x));
const expected5 = rows.reduce((s, r) => s + chance(a, b, clampX(r.x), 5) * r.cap, 0);
const observed5 = (rows.reduce((s, r) => s + r.homes, 0) * 5) / YEARS;
const share = observed5 / expected5;

// bootstrap by plat (neighboring parcels move together)
const plats = [...new Set(rows.map((r) => r.plat))];
const byPlat = new Map(plats.map((p) => [p, rows.filter((r) => r.plat === p)]));
let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const bs = [];
for (let i = 0; i < 200; i++) {
  const sample = Array.from({ length: plats.length }, () => byPlat.get(plats[Math.floor(rand() * plats.length)])).flat();
  bs.push(fit(sample, [a, b])[1]);
}
bs.sort((u, v) => u - v);

console.log(`${permits.length} permits adding 5+ units; ${rows.filter((r) => r.y).length} of ${rows.length} Honolulu Baseline parcels built`);
console.log(`slope b = ${b.toFixed(3)} (bootstrap 90%: ${bs[10].toFixed(2)} to ${bs[189].toFixed(2)}), intercept a = ${a.toFixed(3)}, likelihood ratio vs a flat rate: ${lr.toFixed(1)}`);
console.log(`R range (1st-99th percentile): ${rRange.join(" to ")}`);
console.log(`homes permitted per five years: observed ${Math.round(observed5)}, curve x capacity ${Math.round(expected5)}; share of capacity built ${share.toFixed(3)}`);
// held out by plat halves
const half = new Set(plats.filter(() => rand() < 0.5));
for (const [name, inA] of [["A->B", true], ["B->A", false]]) {
  const train = rows.filter((r) => half.has(r.plat) === inA);
  const test = rows.filter((r) => half.has(r.plat) !== inA);
  const [aa, bb] = fit(train, [a, b]);
  const pred = test.reduce((s, r) => s + chance(aa, bb, r.x, YEARS), 0);
  const flatPred = (train.filter((r) => r.y).length / train.length) * test.length;
  console.log(`held out ${name}: observed ${test.filter((r) => r.y).length}, curve ${pred.toFixed(1)}, flat rate ${flatPred.toFixed(1)}`);
}

// ── neighbor-island offsets ───────────────────────────────────────────────
// No neighbor island publishes parcel-level permits, so each county's
// intercept is set from its Census building permits instead: the offset at
// which its Baseline parcels on the tool's map (web/public/data/
// parcels-<county>.json) are expected to permit as many homes in buildings
// of 5+ units in five years as the county did in 2020-2024 (Census Building
// Permits Survey, from pdev/results/county_table_AZ_OR_HI.csv). Kauaʻi
// permitted none, which no offset can match without fixing every scenario at
// zero, so it keeps Patrick's vacant-lot offset.
const { PDEV, pdev5 } = await import("../dist/index.js");
const table = readFileSync(join("pdev", "results", "county_table_AZ_OR_HI.csv"), "utf8").split(/\r?\n/).filter(Boolean);
const cols = table[0].split(",");
const census = Object.fromEntries(
  table.slice(1).map((l) => l.split(",")).filter((c) => c[2] === "HI").map((c) => {
    const r = Object.fromEntries(cols.map((k, i) => [k, c[i]]));
    return [r.county, Number(r.all_2020_24) * Number(r.mf_share_2020_24)];
  })
);
const params = { ...PDEV, slope: b, intercept_oahu: a, r_range: rRange, build_share: share };
for (const [locality, county] of [["hi-maui", "Maui County"], ["hi-hawaii", "Hawaii County"], ["hi-kauai", "Kauai County"]]) {
  const target = census[county];
  const rows = JSON.parse(readFileSync(join("web", "public", "data", `parcels-${locality}.json`), "utf8"))
    .map((p) => calcParcel("current", { ...p, locality }))
    .map((o) => ({ R: profitRatio(o), cap: o.max_units }))
    .filter((r) => r.R != null);
  const permitted = (offset) =>
    rows.reduce((s, r) => s + pdev5(r.R, locality, { ...params, island_offset: { [locality]: offset } }) * r.cap * share, 0);
  if (!(target > 0)) {
    console.log(`${locality}: Census ${Math.round(target)} homes in 5+ unit buildings, 2020-24; keeps offset ${PDEV.island_offset[locality].toFixed(3)} (expects ${Math.round(permitted(PDEV.island_offset[locality]))})`);
    continue;
  }
  let lo = -10, hi = 10;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (permitted(mid) < target) lo = mid;
    else hi = mid;
  }
  const off = Math.round(((lo + hi) / 2) * 1000) / 1000;
  console.log(`${locality}: Census ${Math.round(target)} homes in 5+ unit buildings, 2020-24; offset ${off} (was ${PDEV.island_offset[locality].toFixed(3)}, expecting ${Math.round(permitted(PDEV.island_offset[locality]))})`);
}
