// Builds a local page comparing the baseline run with the TOD runs on the
// parcels the benchmark TOD rule reaches (tod_rule = "benchmark"), for each
// bus rule that has a run:
//
//   main      out/runs-tod           one route every 15 minutes at the peak
//                                    (data/transit_distances.csv)
//   combined  out/runs-tod-combined  all routes at a stop together, the
//                                    sensitivity rule (Oʻahu from
//                                    data/transit_distances_combined.csv, the
//                                    other counties from
//                                    data/transit_distances_neighbor_combined.csv)
//
//   node scripts/tod-compare.mjs [out.html]
//
// Default out/tod-compare/index.html. The baseline is out/runs-baseline. A
// rule whose run or distance files are missing is left off the page. Skyline
// station points come from src/scenarios/transit.ts and the qualifying bus
// stops from data/bus_stop_frequency.csv. The page is a single HTML file with
// the data inside; it loads Leaflet and map tiles online.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const [outFile = "out/tod-compare/index.html"] = process.argv.slice(2);

const RULES = [
  {
    id: "main",
    label: "Main rule",
    note: "one bus route every 15 minutes in the morning peak",
    runs: "out/runs-tod",
    distances: [["data/transit_distances.csv", () => true]],
    busFlag: "frequent_route",
  },
  {
    id: "combined",
    label: "All routes",
    note: "all bus routes at a stop added together (sensitivity)",
    runs: "out/runs-tod-combined",
    distances: [
      ["data/transit_distances_combined.csv", (loc) => loc === "hi-honolulu"],
      ["data/transit_distances_neighbor_combined.csv", (loc) => loc !== "hi-honolulu"],
    ],
    busFlag: "frequent_combined",
  },
];

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, j) => [h, r[j]])));
}
const read = (f) => parseCsv(readFileSync(f, "utf8"));

const LEVEL = { poor: 0, marginal: 1, strong: 2 };
const ISLAND = { "hi-honolulu": "OAH", "hi-maui": "MAU", "hi-kauai": "KAU", "hi-hawaii": "HAW" };
const base = new Map(read("out/runs-baseline/runs.csv").map((r) => [r.tmk, r]));
const busStops = existsSync("data/bus_stop_frequency.csv") ? read("data/bus_stop_frequency.csv") : [];

const rules = [];
for (const rule of RULES) {
  const runsFile = `${rule.runs}/runs.csv`;
  const missing = [runsFile, ...rule.distances.map(([f]) => f)].filter((f) => !existsSync(f));
  if (missing.length) {
    console.warn(`${rule.id}: skipped, missing ${missing.join(", ")}`);
    continue;
  }
  const tod = read(runsFile).filter((r) => r.tod_rule === "benchmark");
  const want = new Set(tod.map((r) => r.tmk));
  const where = new Map();
  for (const [file, keep] of rule.distances)
    for (const r of read(file)) if (want.has(r.tmk) && keep(r.locality)) where.set(r.tmk, r);

  const parcels = [];
  let skipped = 0;
  for (const t of tod) {
    const b = base.get(t.tmk), w = where.get(t.tmk);
    if (!b || !w || b.status !== "run") { skipped++; continue; }
    // [tmk, lat, lon, zone, stop kind, stop name, distance mi, base units,
    //  tod units, base level, tod level, base height, tod height, island]
    parcels.push([
      t.tmk, +(+w.lat).toFixed(5), +(+w.lon).toFixed(5), t.zone_class,
      w.stop_kind === "rail" ? 1 : 0, w.stop_name, +(+w.transit_distance_mi).toFixed(3),
      +b.max_units, +t.max_units, LEVEL[b.level] ?? -1, LEVEL[t.level] ?? -1,
      Math.round(+b.height_limit), Math.round(+t.height_limit), ISLAND[t.locality] ?? t.locality,
    ]);
  }
  // the bus stops that count under this rule: [name, lat, lon, island]
  const stops = busStops
    .filter((s) => s[rule.busFlag] === "true")
    .map((s) => [s.name, +(+s.lat).toFixed(5), +(+s.lon).toFixed(5), ISLAND[s.locality] ?? s.locality]);
  rules.push({ id: rule.id, label: rule.label, note: rule.note, parcels, stops });
  console.log(`${rule.id}: ${parcels.length} parcels, ${stops.length} bus stops` + (skipped ? ` (${skipped} skipped: no baseline run or location)` : ""));
}

const src = readFileSync("src/scenarios/transit.ts", "utf8");
const stations = [...src.matchAll(/\{ id: (\d+), name: "([^"]+)",[^}]*?lat: ([\d.-]+), lon: ([\d.-]+), segment: (\w+|"[^"]+") \}/g)]
  .map((m) => [m[2], +m[3], +m[4], m[5].replace(/"/g, "")]);

const data = { rules, stations, built: new Date().toISOString().slice(0, 10) };
const template = readFileSync(new URL("./tod-compare.template.html", import.meta.url), "utf8");
const html = template.replace("/*__DATA__*/null", JSON.stringify(data).replace(/</g, "\\u003c"));
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, html);
console.log(`${stations.length} stations → ${outFile}`);
