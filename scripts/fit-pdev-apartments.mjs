// Refits Patrick Spence's apartment curve (pdev/pdev_params.json,
// apartment_curve; pdev/code/apartments) on the tool's own Honolulu parcels,
// extends it to the other counties, and prints the parameters to copy into
// PDEV and FIT_BASIS (src/production/pdev.ts). See docs/appendices/homes-in-five-years.md.
//
// Patrick's specification, unchanged:
//   panel  each lot in each tax year 2017-2025 (2025 counts half a year),
//          with that year's assessed land L and building B, and whether a
//          permit for a new building of 5+ units was issued that year
//          (Honolulu Open Data 4vab-c87q, from 2012). A lot with such a permit
//          in the five years before is left out of that year
//   R      feasim's value over its cost excluding land plus L + B, with value
//          scaled by the Honolulu house price index and cost by the
//          construction materials price index to each year (FRED, Q4 of the
//          year before, relative to 2025Q2; the series in
//          pdev/code/apartments/fred_q.py)
//   model  annual chance = 1 / (1 + exp(-(a + b ln R + c urban))), urban =
//          TMK zone 2; maximum likelihood, plats resampled for the bootstrap
//          (5th-95th percentiles: a few resamples with no urban projects run
//          off, so standard deviations overstate the spread)
//   homes  the chance over five years times net new units: feasim's units
//          minus the dwelling units on the lot now
//
// What differs from his fit: the lots are the tool's Honolulu Baseline map
// (web/public/data/parcels-bill6.json, the parcels the dashboard shows)
// rather than the statewide export, and lot-years with land assessed under
// $20,000 (government and nominal values) are left out, as the card uses the
// county's land cost for those lots. A permit naming several lots splits its
// homes among them, where his gives each lot all of them.
//
// Calibration (not part of his fit): the curve gets the number of projects
// right but expects more homes than the permits added, as projects build less
// than the rules allow. capacity_share = homes the 2017 to mid-2025 permits
// added on these parcels, per five years, over the curve times net new units
// at today's profit ratios.
//
// Neighbor islands: each county's offset is set so its Baseline map parcels
// permit as many homes in 5+ unit buildings in five years as the county did
// in 2020-2024 (Census, pdev/results/county_table_AZ_OR_HI.csv). Kauaʻi
// permitted none and keeps Patrick's vacant-lot difference from Oʻahu.
//
// Inputs: data/hhdb_lot_assessments.tsv (scripts/sql/hhdb_lot_assessments.sql,
// UHERO's housing database, not redistributed); the map files with
// assessed_value and existing_units (scripts/add-map-pdev-fields.mjs); the
// permits, from the City's open data API unless --permits <saved json> is
// given.
//
// Usage (from the repo root, after npm run build):
//   node scripts/fit-pdev-apartments.mjs [--permits <permits.json>]

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { calcParcel, isUrbanHonolulu, netNewUnits, PDEV, pdev5, profitRatio } from "../dist/index.js";

const args = process.argv.slice(2);
const at = args.indexOf("--permits");
const MIN_LAND = 20000;
const BOOTSTRAP = 200;

async function loadPermits() {
  if (at >= 0) return JSON.parse(readFileSync(args[at + 1], "utf8"));
  const q = new URLSearchParams({
    $select: "buildingpermitno,tmk,issuedate,numunitsadd,newbuilding",
    $where:
      "newbuilding = 'Y' AND numunitsadd::number >= 5 AND issuedate >= '2012-01-01T00:00:00' AND issuedate < '2026-01-01T00:00:00'",
    $limit: "50000",
  });
  const res = await fetch(`https://data.honolulu.gov/resource/4vab-c87q.json?${q}`);
  if (!res.ok) throw new Error(`permits: HTTP ${res.status}`);
  const rows = await res.json();
  writeFileSync(join("data", "permits_5plus_2012_2025.json"), JSON.stringify(rows));
  return rows;
}

/** quarterly FRED series as Patrick saved them: "2004Q1:121.630 ..." */
function fredSeries(name) {
  const src = readFileSync(join("pdev", "code", "apartments", "fred_q.py"), "utf8");
  const m = src.match(new RegExp(`^${name} = "([^"]+)"`, "m"));
  if (!m) throw new Error(`fred_q.py: no ${name}`);
  return new Map(m[1].split(/\s+/).map((t) => t.split(":")).map(([q, v]) => [q, Number(v)]));
}

// ── inputs ──────────────────────────────────────────────────────────────
const permits = await loadPermits();
const permitYears = new Map(); // 8-digit TMK -> years with a 5+ unit permit
const homesAdded = new Map(); // "tmk|year" -> homes
for (const p of permits) {
  const tmks = [...new Set(String(p.tmk).split(/[,\s]+/).filter(Boolean).map((t) => t.replace(/\D/g, "").slice(0, 8)))];
  const yr = Number(p.issuedate.slice(0, 4));
  for (const t of tmks) {
    if (!permitYears.has(t)) permitYears.set(t, new Set());
    permitYears.get(t).add(yr);
    homesAdded.set(`${t}|${yr}`, (homesAdded.get(`${t}|${yr}`) ?? 0) + Number(p.numunitsadd) / tmks.length);
  }
}
const assessed = new Map(); // 8-digit Oʻahu TMK -> year -> [land, building]
for (const line of readFileSync(join("data", "hhdb_lot_assessments.tsv"), "utf8").split(/\r?\n/).slice(1)) {
  if (!line.startsWith("1-")) continue;
  const [lot, year, , land, bldg] = line.split("\t");
  const [, z, s, plat, parcel] = lot.split("-");
  const tmk = z + s + plat + parcel;
  if (!assessed.has(tmk)) assessed.set(tmk, new Map());
  assessed.get(tmk).set(Number(year), [Number(land), Number(bldg) || 0]);
}
const HPI = fredSeries("HPI");
const PPI = fredSeries("PPI");
const NOW = "2025Q2";

// ── panel ───────────────────────────────────────────────────────────────
const parcels = JSON.parse(readFileSync(join("web", "public", "data", "parcels-bill6.json"), "utf8"));
const panel = [];
const today = []; // each lot's inputs today, for the level check
const lots = new Set();
for (const p of parcels) {
  const o = calcParcel("bill6", p);
  if (profitRatio(o) == null) continue;
  const net = netNewUnits(o, p.existing_units);
  const urban = isUrbanHonolulu(p.tmk) ? 1 : 0;
  const years = assessed.get(p.tmk);
  const permitted = permitYears.get(p.tmk) ?? new Set();
  let homes = 0;
  for (let Y = 2017; Y <= 2025; Y++) homes += homesAdded.get(`${p.tmk}|${Y}`) ?? 0;
  today.push({ R: profitRatio(o, p.assessed_value), urban, net, homes });
  if (!years) continue;
  const costExLand = o.dev_total_dev_cost - o.dev_land_cost;
  for (let Y = 2017; Y <= 2025; Y++) {
    const v = years.get(Y);
    if (!v || !(v[0] >= MIN_LAND)) continue;
    if ([1, 2, 3, 4, 5].some((k) => permitted.has(Y - k))) continue;
    const q = `${Y - 1}Q4`;
    const R = (o.gdv * (HPI.get(q) / HPI.get(NOW))) / (costExLand * (PPI.get(q) / PPI.get(NOW)) + v[0] + v[1]);
    const y = permitted.has(Y) ? 1 : 0;
    panel.push({
      plat: p.tmk.slice(0, 5),
      Y,
      T: Y === 2025 ? 0.5 : 1,
      y,
      R,
      x: [1, Math.log(Math.min(5, Math.max(0.2, R))), urban],
      net,
      homes: y ? (homesAdded.get(`${p.tmk}|${Y}`) ?? 0) : 0,
    });
    lots.add(p.tmk);
  }
}

// ── maximum likelihood: analytic gradient, Hessian by differences ──────
const sig = (z) => 1 / (1 + Math.exp(-z));
const dot = (x, t) => x[0] * t[0] + x[1] * t[1] + x[2] * t[2];
function nll(t, rs, w) {
  let s = 0;
  for (let i = 0; i < rs.length; i++) {
    const r = rs[i];
    const wt = w ? w[i] : 1;
    if (!wt) continue;
    const q = Math.min(1 - 1e-12, Math.max(1e-12, 1 - (1 - sig(dot(r.x, t))) ** r.T));
    s -= wt * (r.y ? Math.log(q) : Math.log(1 - q));
  }
  return s;
}
// d(-ll)/dz: y: -T s (1-s)^T / q; no event: T s
function grad(t, rs, w) {
  const g = [0, 0, 0];
  for (let i = 0; i < rs.length; i++) {
    const r = rs[i];
    const wt = w ? w[i] : 1;
    if (!wt) continue;
    const s = sig(dot(r.x, t));
    const keep = (1 - s) ** r.T;
    const d = r.y ? (-r.T * s * keep) / Math.max(1e-12, 1 - keep) : r.T * s;
    for (let k = 0; k < 3; k++) g[k] += wt * d * r.x[k];
  }
  return g;
}
function solve3(A, b) {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) {
    let piv = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < 3; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= 3; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[3] / r[i]);
}
function fit(rs, w, start) {
  const rate = rs.reduce((s, r) => s + r.y, 0) / rs.length;
  let t = start ? [...start] : [Math.log(rate), 0, 0];
  const e = 1e-4;
  for (let it = 0; it < 100; it++) {
    const g = grad(t, rs, w);
    const H = [0, 1, 2].map((i) => {
      const up = grad(t.map((v, k) => (k === i ? v + e : v)), rs, w);
      const dn = grad(t.map((v, k) => (k === i ? v - e : v)), rs, w);
      return up.map((u, k) => (u - dn[k]) / (2 * e));
    });
    let step = solve3(H, g);
    if (step.some((v) => !Number.isFinite(v))) step = g.map((v) => v * 1e-3);
    const f0 = nll(t, rs, w);
    let k = 1;
    while (k > 1e-8 && nll(t.map((v, i) => v - k * step[i]), rs, w) > f0) k /= 2;
    t = t.map((v, i) => v - k * step[i]);
    if (Math.max(...step.map((s) => Math.abs(s * k))) < 1e-8) break;
  }
  return t;
}
const chance = (t, r) => 1 - (1 - sig(dot(r.x, t))) ** r.T;

const beta = fit(panel);
const pct = (arr, f) => {
  const s = [...arr].sort((u, v) => u - v);
  return s[Math.floor(f * (s.length - 1))];
};
const rRange = [pct(panel.map((r) => r.R), 0.01), pct(panel.map((r) => r.R), 0.99)].map((v) => Math.round(v * 100) / 100);

// bootstrap: plats resampled (Poisson weights), a fixed seed
let seed = 7;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const poisson1 = () => {
  const L = Math.exp(-1);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > L);
  return k - 1;
};
const plats = [...new Set(panel.map((r) => r.plat))];
const boots = [];
for (let b = 0; b < BOOTSTRAP; b++) {
  const pw = new Map(plats.map((pl) => [pl, poisson1()]));
  boots.push(fit(panel, panel.map((r) => pw.get(r.plat)), beta));
}
const sd = [0, 1, 2].map((k) => {
  const m = boots.reduce((s, t) => s + t[k], 0) / boots.length;
  return Math.sqrt(boots.reduce((s, t) => s + (t[k] - m) ** 2, 0) / (boots.length - 1));
});

const p5p95 = [0, 1, 2].map((k) => [pct(boots.map((t) => t[k]), 0.05), pct(boots.map((t) => t[k]), 0.95)]);

const events = panel.filter((r) => r.y);
console.log(`panel: ${panel.length} lot-years, ${lots.size} parcels, ${events.length} projects (${Math.round(events.reduce((s, r) => s + r.homes, 0))} homes), ${plats.length} plats`);
console.log(`fit: intercept ${beta[0].toFixed(3)} (sd ${sd[0].toFixed(3)}), ln R ${beta[1].toFixed(3)} (sd ${sd[1].toFixed(3)}), urban Honolulu ${beta[2].toFixed(3)} (sd ${sd[2].toFixed(3)})`);
console.log(`   bootstrap 5th-95th percentiles: ${p5p95.map(([l, h]) => `${l.toFixed(2)} to ${h.toFixed(2)}`).join("; ")}`);
console.log(`   Patrick's, statewide export: -8.683 (0.492), 3.317 (1.386), 1.136 (0.533)`);
console.log(`R range (1st-99th percentile): ${rRange.join(" to ")}`);
const predUnits = panel.reduce((s, r) => s + chance(beta, r) * r.net, 0);
console.log(`homes, all years: predicted ${Math.round(predUnits)} (net new units), observed ${Math.round(events.reduce((s, r) => s + r.homes, 0))}`);
for (const [name, train] of [["2017-21 -> 2022-25", (r) => r.Y <= 2021], ["2022-25 -> 2017-21", (r) => r.Y >= 2022]]) {
  const b = fit(panel.filter(train), undefined, beta);
  const test = panel.filter((r) => !train(r));
  console.log(`held out ${name}: observed ${test.filter((r) => r.y).length}, predicted ${test.reduce((s, r) => s + chance(b, r), 0).toFixed(1)}`);
}

// ── the level today: the dashboard's Baseline against the permits ───────
const params0 = { ...PDEV, intercept: beta[0], slope: beta[1], urban_honolulu: beta[2], r_range: rRange };
const observed5 = (today.reduce((s, l) => s + l.homes, 0) * 5) / 8.5;
const expected5 = today.reduce((s, l) => s + (l.R == null ? 0 : pdev5(l.R, "hi-honolulu", params0, l.urban === 1) * l.net), 0);
const share = observed5 / expected5;
const params = { ...params0, capacity_share: share };
console.log(`Honolulu Baseline, homes permitted per five years: curve ${Math.round(expected5)}, permits 2017-mid 2025 on these lots ${Math.round(observed5)}; capacity_share ${share.toFixed(3)}`);

// ── neighbor islands: offsets matched to Census permits ────────────────
const table = readFileSync(join("pdev", "results", "county_table_AZ_OR_HI.csv"), "utf8").split(/\r?\n/).filter(Boolean);
const cols = table[0].split(",");
const census = Object.fromEntries(
  table
    .slice(1)
    .map((l) => l.split(","))
    .filter((c) => c[2] === "HI")
    .map((c) => {
      const r = Object.fromEntries(cols.map((k, i) => [k, c[i]]));
      return [r.county, Number(r.all_2020_24) * Number(r.mf_share_2020_24)];
    })
);
const offsets = {};
for (const [locality, county] of [["hi-maui", "Maui County"], ["hi-hawaii", "Hawaii County"], ["hi-kauai", "Kauai County"]]) {
  const target = census[county];
  const rs = JSON.parse(readFileSync(join("web", "public", "data", `parcels-${locality}.json`), "utf8"))
    .map((p) => {
      const o = calcParcel("current", { ...p, locality });
      return { R: profitRatio(o, p.assessed_value), net: netNewUnits(o, p.existing_units) * share };
    })
    .filter((r) => r.R != null);
  const permitted = (off) =>
    rs.reduce((s, r) => s + pdev5(r.R, locality, { ...params, island_offset: { [locality]: off } }) * r.net, 0);
  if (!(target > 0)) {
    offsets[locality] = PDEV.island_offset[locality];
    console.log(`${locality}: Census ${Math.round(target)}; keeps offset ${offsets[locality].toFixed(3)} (expects ${Math.round(permitted(offsets[locality]))})`);
    continue;
  }
  let lo = -10;
  let hi = 10;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (permitted(mid) < target) lo = mid;
    else hi = mid;
  }
  offsets[locality] = Math.round(((lo + hi) / 2) * 1000) / 1000;
  console.log(`${locality}: Census ${Math.round(target)} homes in 5+ unit buildings, 2020-24; offset ${offsets[locality]}`);
}

const r3 = (v) => Math.round(v * 1000) / 1000;
console.log(
  "\nPDEV:",
  JSON.stringify({
    intercept: r3(beta[0]),
    slope: r3(beta[1]),
    urban_honolulu: r3(beta[2]),
    island_offset: { "hi-honolulu": 0, ...offsets },
    r_range: rRange,
    capacity_share: r3(share),
  })
);
console.log(
  "FIT_BASIS:",
  JSON.stringify({
    lot_years: panel.length,
    parcels: lots.size,
    events: events.length,
    bootstrap_p5_p95: {
      intercept: p5p95[0].map((v) => +v.toFixed(2)),
      slope: p5p95[1].map((v) => +v.toFixed(2)),
      urban_honolulu: p5p95[2].map((v) => +v.toFixed(2)),
    },
    homes_permitted_5yr: Math.round(observed5),
    curve_permitted_5yr: Math.round(expected5),
  })
);
