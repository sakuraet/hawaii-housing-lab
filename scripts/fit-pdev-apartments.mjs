// Fits the five-year development curve for apartment and mixed-use zones
// (src/production/pdev.ts, PDEV), the step Patrick Spence's p-dev work leaves
// open (pdev_params.json: apartment_zones "not fitted"), and prints the
// parameters to copy into PDEV. See docs/notes/PDEV.md.
//
// Panel, as Patrick's apartment-zone rates: each of the tool's Honolulu
// Baseline lots (web/public/data/parcels-bill6.json) in each tax year
// 2017-2025, with that year's assessed land and building value, and whether
// a building permit adding 5+ units was issued that year (Honolulu Open Data
// 4vab-c87q). A lot leaves the panel once built; lots assessed under $20,000
// of land (government and nominal values) are left out, as his were.
//
// Model: annual chance = 1 / (1 + exp(-(a + b ln R + use))), R = feasim's
// profit ratio under today's rules (value over total cost, land at the
// county's land cost), use = the lot's existing use from its building-to-land
// value ratio (vacant, light, medium, built). Fitted by maximum likelihood;
// checked on held-out years and plats.
//
// Inputs: data/hhdb_lot_assessments.tsv (scripts/sql/hhdb_lot_assessments.sql,
// UHERO's housing database, not redistributed) and the permits, from the
// City's open data API unless --permits <saved json> is given.
//
// Usage (from the repo root, after npm run build):
//   node scripts/fit-pdev-apartments.mjs [--permits <permits.json>]

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { calcParcel, LOT_USES, lotUseOf, profitRatio } from "../dist/index.js";

const args = process.argv.slice(2);
const at = args.indexOf("--permits");
const USES = LOT_USES.filter((u) => u !== "unknown"); // vacant is the reference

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

// ── inputs ──────────────────────────────────────────────────────────────
const permits = await loadPermits();
const firstYear = new Map(); // 8-digit TMK -> first permit year
const homesAdded = new Map(); // 8-digit TMK -> homes, 2017 to mid-2025
for (const p of permits) {
  const tmks = String(p.tmk).split(/[,\s]+/).filter(Boolean).map((t) => t.replace(/\D/g, "").slice(0, 8));
  const yr = Number(p.issuedate.slice(0, 4));
  for (const t of tmks) {
    firstYear.set(t, Math.min(firstYear.get(t) ?? 9999, yr));
    homesAdded.set(t, (homesAdded.get(t) ?? 0) + Number(p.numunitsadd) / tmks.length);
  }
}
const assessed = new Map(); // 8-digit Oʻahu TMK -> year -> [land, building]
for (const line of readFileSync(join("data", "hhdb_lot_assessments.tsv"), "utf8").split(/\r?\n/).slice(1)) {
  if (!line.startsWith("1-")) continue;
  const [lot, year, , land, bldg] = line.split("\t");
  const [, z, s, plat, parcel] = lot.split("-");
  const tmk = z + s + plat + parcel;
  if (!assessed.has(tmk)) assessed.set(tmk, new Map());
  assessed.get(tmk).set(Number(year), [Number(land), Number(bldg)]);
}

// ── panel ───────────────────────────────────────────────────────────────
const parcels = JSON.parse(readFileSync(join("web", "public", "data", "parcels-bill6.json"), "utf8"));
const panel = [];
const lots = []; // for the capacity share: each lot's chance inputs today
for (const p of parcels) {
  const o = calcParcel("bill6", p);
  const R = profitRatio(o);
  const years = assessed.get(p.tmk);
  if (R == null || !years) continue;
  const now = years.get(2026);
  lots.push({ x: Math.log(R), cap: o.max_units, use: now ? lotUseOf(now[0], now[1]) : "unknown", homes: homesAdded.get(p.tmk) ?? 0, built: firstYear.has(p.tmk) });
  const built = firstYear.get(p.tmk) ?? 9999;
  for (let Y = 2017; Y <= 2025 && Y <= built; Y++) {
    const v = years.get(Y);
    if (!v) continue;
    const use = lotUseOf(v[0], v[1]);
    if (use === "unknown") continue;
    panel.push({ plat: p.tmk.slice(0, 5), Y, T: Y === 2025 ? 0.5 : 1, y: built === Y ? 1 : 0, x: Math.log(R), use });
  }
}
const row = (r) => [1, r.x, ...USES.slice(1).map((u) => (r.use === u ? 1 : 0))];
const NAMES = ["a", "b", ...USES.slice(1)];

// ── maximum likelihood (Newton, finite-difference derivatives) ──────────
const nll = (beta, rs) => {
  let s = 0;
  for (const r of rs) {
    const z = row(r).reduce((acc, v, i) => acc + v * beta[i], 0);
    const p = Math.min(1 - 1e-12, Math.max(1e-12, 1 - (1 - 1 / (1 + Math.exp(-z))) ** r.T));
    s -= r.y ? Math.log(p) : Math.log(1 - p);
  }
  return s;
};
function solve(A, g) {
  const n = g.length;
  const M = A.map((r, i) => [...r, g[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c || M[c][c] === 0) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function fit(rs, start) {
  let t = start ? [...start] : [-7, 0, ...USES.slice(1).map(() => 0)];
  const e = 1e-5;
  const n = t.length;
  const f = (v) => nll(v, rs);
  const add = (u, i, s) => u.map((x, k) => (k === i ? x + s : x));
  for (let it = 0; it < 60; it++) {
    const f0 = f(t);
    const g = t.map((_, i) => (f(add(t, i, e)) - f(add(t, i, -e))) / (2 * e));
    const H = t.map((_, i) =>
      t.map((_, j) => (f(add(add(t, i, e), j, e)) - f(add(add(t, i, e), j, -e)) - f(add(add(t, i, -e), j, e)) + f(add(add(t, i, -e), j, -e))) / (4 * e * e))
    );
    let step = solve(H, g);
    if (step.some((v) => !Number.isFinite(v))) step = g.map((v) => v * 0.01);
    let k = 1;
    while (k > 1e-8 && f(t.map((v, i) => v - k * step[i])) > f0) k /= 2;
    t = t.map((v, i) => v - k * step[i]);
    if (Math.max(...step.map((s) => Math.abs(s * k))) < 1e-7) break;
  }
  return t;
}

const beta = fit(panel);
const chance5 = (b, x, use) => {
  const z = b[0] + b[1] * x + (USES.indexOf(use) > 0 ? b[1 + USES.indexOf(use)] : 0);
  return 1 - (1 - 1 / (1 + Math.exp(-z))) ** 5;
};
// unknown use: the average of the classes' annual log-odds, weighted by
// lot-years
const mix = USES.map((u) => panel.filter((r) => r.use === u).length / panel.length);
const unknownOffset = USES.reduce((s, u, i) => s + mix[i] * (i > 0 ? beta[1 + i] : 0), 0);
const q = (arr, f) => [...arr].sort((u, v) => u - v)[Math.floor(f * (arr.length - 1))];
const rRange = [q(panel.map((r) => Math.exp(r.x)), 0.01), q(panel.map((r) => Math.exp(r.x)), 0.99)].map((v) => Math.round(v * 100) / 100);
const clampX = (x) => Math.min(Math.log(rRange[1]), Math.max(Math.log(rRange[0]), x));
const useOff = (u) => (u === "unknown" ? unknownOffset : USES.indexOf(u) > 0 ? beta[1 + USES.indexOf(u)] : 0);
const lotChance = (l, b = beta) => {
  const z = b[0] + b[1] * clampX(l.x) + useOff(l.use);
  return 1 - (1 - 1 / (1 + Math.exp(-z))) ** 5;
};

// share of capacity built: homes permitted per five years over the curve's
// chance times capacity, on today's lots
const observed5 = (lots.reduce((s, l) => s + l.homes, 0) * 5) / 8.5;
const expected5 = lots.reduce((s, l) => s + lotChance(l) * l.cap, 0);
const share = observed5 / expected5;

console.log(`panel: ${panel.length} lot-years, ${panel.filter((r) => r.y).length} projects, ${new Set(panel.map((r) => r.plat)).size} plats`);
for (const u of USES) {
  const sub = panel.filter((r) => r.use === u);
  console.log(`  ${u.padEnd(7)} ${String(sub.length).padStart(6)} lot-years, ${sub.filter((r) => r.y).length} projects`);
}
console.log(`fit: ${NAMES.map((n, i) => `${n}=${beta[i].toFixed(3)}`).join(" ")}; unknown use offset ${unknownOffset.toFixed(3)}`);
console.log(`R range (1st-99th percentile): ${rRange.join(" to ")}`);
console.log(`homes permitted per five years: observed ${Math.round(observed5)}, curve x capacity ${Math.round(expected5)}; build_share ${share.toFixed(3)}`);
// held out by years
for (const [name, train] of [["2017-21 -> 2022-25", (r) => r.Y <= 2021], ["2022-25 -> 2017-21", (r) => r.Y >= 2022]]) {
  const b = fit(panel.filter(train), beta);
  const test = panel.filter((r) => !train(r));
  const pred = test.reduce((s, r) => s + (1 - (1 - (1 - (1 - chance5(b, r.x, r.use)) ** (1 / 5))) ** r.T), 0);
  console.log(`held out ${name}: observed ${test.filter((r) => r.y).length}, predicted ${pred.toFixed(1)}`);
}

// ── neighbor islands: offsets matched to Census permits ────────────────
const { PDEV, pdev5 } = await import("../dist/index.js");
const table = readFileSync(join("pdev", "results", "county_table_AZ_OR_HI.csv"), "utf8").split(/\r?\n/).filter(Boolean);
const cols = table[0].split(",");
const census = Object.fromEntries(
  table.slice(1).map((l) => l.split(",")).filter((c) => c[2] === "HI").map((c) => {
    const r = Object.fromEntries(cols.map((k, i) => [k, c[i]]));
    return [r.county, Number(r.all_2020_24) * Number(r.mf_share_2020_24)];
  })
);
// each parcel's existing use is on the map files (scripts/add-map-existing-use.mjs)
const use_offset = Object.fromEntries(LOT_USES.map((u) => [u, useOff(u)]));
const params = { ...PDEV, slope: beta[1], intercept_oahu: beta[0], use_offset, r_range: rRange, build_share: share };
const offsets = {};
for (const [locality, county] of [["hi-maui", "Maui County"], ["hi-hawaii", "Hawaii County"], ["hi-kauai", "Kauai County"]]) {
  const target = census[county];
  const rs = JSON.parse(readFileSync(join("web", "public", "data", `parcels-${locality}.json`), "utf8")).map((p) => {
    const o = calcParcel("current", { ...p, locality });
    return { R: profitRatio(o), cap: o.max_units, use: p.existing_use ?? "unknown" };
  }).filter((r) => r.R != null);
  const permitted = (off) => rs.reduce((s, r) => s + pdev5(r.R, locality, { ...params, island_offset: { [locality]: off } }, r.use) * r.cap * share, 0);
  if (!(target > 0)) {
    offsets[locality] = PDEV.island_offset[locality];
    console.log(`${locality}: Census ${Math.round(target)}; keeps offset ${offsets[locality].toFixed(3)} (expects ${Math.round(permitted(offsets[locality]))})`);
    continue;
  }
  let lo = -10, hi = 10;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (permitted(mid) < target) lo = mid;
    else hi = mid;
  }
  offsets[locality] = Math.round(((lo + hi) / 2) * 1000) / 1000;
  console.log(`${locality}: Census ${Math.round(target)} homes in 5+ unit buildings, 2020-24; offset ${offsets[locality]}`);
}
console.log("\nPDEV:", JSON.stringify({ slope: +beta[1].toFixed(3), intercept_oahu: +beta[0].toFixed(3), use_offset: Object.fromEntries(Object.entries(use_offset).map(([k, v]) => [k, +v.toFixed(3)])), island_offset: { "hi-honolulu": 0, ...offsets }, r_range: rRange, build_share: +share.toFixed(3) }));
