// Distance from each parcel near a major transit stop to the nearest one, for
// the transit-oriented density scenario. Major stops are Oʻahu's Skyline
// stations open by a date (src/scenarios/transit.ts) and bus stops served
// every 15 minutes or better at the weekday peak (scripts/bus-stops.mjs).
// Parcels come from the State GIS statewide parcel layer.
//
// Usage (from the repo root, after npm run build, and scripts/bus-stops.mjs
// for bus stops):
//   node scripts/transit-distances.mjs [--as-of 2031-12-31] [--radius 0.5]
//        [--bus data/bus_stop_frequency.csv] [--bus-rule route|combined|hubs|scenario|none]
//        [--parcels <parcels.csv>] [--out <distances.csv>] [--centroids <csv>]
//
// --as-of     rail: count stations open on this date (default 2031-12-31, the
//             end of the five-year horizon: segments 1-3, not the two
//             deferred stations); "all" counts every station.
// --radius    miles; parcels farther than this from every major stop are left
//             out (default 0.5, the TOD threshold).
// --bus       the stop table bus-stops.mjs writes; default
//             data/bus_stop_frequency.csv. Rail only when it is missing.
// --bus-rule  which bus stops count: "route" (one route every 15 minutes, the
//             main rule; default), "combined" (all routes together, the
//             sensitivity rule), "hubs" (the neighbor islands' transit hubs,
//             NEIGHBOR_ISLAND_HUBS in src/scenarios/transit.ts, the stops the
//             TOD scenario uses there; no bus stop table needed), "scenario"
//             (the TOD scenario's neighbor-island stops: the hubs, the
//             all-routes stops and the TOD Pilot Areas, todScenarioStops and
//             TOD_SCENARIO_AREAS; needs --centroids for the Līhuʻe area) or
//             "none" (rail only).
// --parcels   a parcel table (PARCEL_COLUMNS). Rows whose TMK is within the
//             radius get transit_distance_mi filled in; every other row is
//             left as it is. Written next to it as <name>_tod.csv.
// --out       default data/transit_distances.csv (git ignores data/).
// --centroids each parcel's centroid from a local file
//             (scripts/parcel-centroids.py writes data/parcel_centroids.csv
//             from the downloaded parcel layer), in place of querying the
//             State's map service, which often fails the large queries. Same
//             parcels, centroid formula and distances; much faster.
//
// A parcel's distance is from its outer ring's centroid to the stop. TMKs are
// the state's 9 digits, the first being the county (1 Honolulu, 2 Maui,
// 3 Hawaiʻi, 4 Kauaʻi), as in data/parcels_statewide.csv (scripts/export_parcels.py).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  localityOfTmk,
  nearestOf,
  nearestStation,
  parseCentroids,
  NEIGHBOR_ISLAND_HUBS,
  parseCsv,
  parcelsNearStops,
  railStops,
  TOD_SCENARIO_AREAS,
  todScenarioStops,
  ringCentroid,
  todPrecinct,
} from "../dist/index.js";

const PARCELS_URL = "https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/25/query";
const PAGE = 1000; // the layer's maxRecordCount
const CHUNK = 25; // stops per query; a failing group is split in half

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const asOfArg = flag("as-of", "2031-12-31");
const asOf = asOfArg === "all" ? undefined : asOfArg;
const radius = Number(flag("radius", "0.5"));
const busPath = flag("bus", join("data", "bus_stop_frequency.csv"));
const busRule = flag("bus-rule", "route");
const parcelsPath = flag("parcels");
const outPath = flag("out", join("data", "transit_distances.csv"));
const centroidsPath = flag("centroids");
if (
  !(radius > 0) ||
  (asOf !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) ||
  !["route", "combined", "hubs", "scenario", "none"].includes(busRule)
) {
  console.error(
    "usage: node scripts/transit-distances.mjs [--as-of YYYY-MM-DD|all] [--radius mi] [--bus csv] [--bus-rule route|combined|hubs|scenario|none] [--parcels csv] [--out csv] [--centroids csv]"
  );
  process.exit(1);
}

const rail = railStops({ asOf });
let bus = [];
if (busRule === "hubs") bus = [...NEIGHBOR_ISLAND_HUBS];
else if (busRule === "scenario") {
  if (!existsSync(busPath)) throw new Error(`${busPath} not found: run scripts/bus-stops.mjs first`);
  bus = todScenarioStops(parseCsv(readFileSync(busPath, "utf8")));
}
else if (busRule !== "none") {
  if (existsSync(busPath)) {
    const column = busRule === "route" ? "frequent_route" : "frequent_combined";
    bus = parseCsv(readFileSync(busPath, "utf8"))
      .filter((r) => r[column] === "true")
      .map((r) => ({ kind: "bus", id: r.id, name: r.name, lat: Number(r.lat), lon: Number(r.lon), locality: r.locality }));
  } else console.warn(`${busPath} not found: rail stations only. Run scripts/bus-stops.mjs first for bus stops.`);
}
const stops = [...rail, ...bus];
const byLocality = Map.groupBy(stops, (s) => s.locality);
console.log(`${rail.length} rail stations open by ${asOf ?? "any date"}, ${bus.length} bus stops (rule: ${busRule}), radius ${radius} mi`);
for (const [loc, list] of byLocality) console.log(`  ${loc}: ${list.length} stops`);

/** one parcel query; the public server sometimes fails a query it answers on
 *  a second try, so up to 3 tries, 2 and 4 s apart */
async function query(body) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(PARCELS_URL, { method: "POST", body });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(JSON.stringify(json.error));
      return json;
    } catch (e) {
      if (attempt === 3) throw new Error(`parcel query failed 3 times: ${e.message}`);
      console.warn(`  parcel query failed (${e.message}); retrying`);
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
}

/** parcelsNear, splitting the stops in half when the server keeps failing a
 *  query: a heavy one (many dense stops) can fail every time */
async function parcelsNearSplitting(points) {
  try {
    return await parcelsNear(points);
  } catch (e) {
    if (points.length === 1) throw e;
    console.warn(`  splitting ${points.length} stops into two queries`);
    const half = Math.ceil(points.length / 2);
    return [...(await parcelsNearSplitting(points.slice(0, half))), ...(await parcelsNearSplitting(points.slice(half)))];
  }
}

/** every parcel within `radius` of any of `points`, paged */
async function parcelsNear(points) {
  const features = [];
  for (let offset = 0; ; offset += PAGE) {
    const body = new URLSearchParams({
      geometry: JSON.stringify({ points: points.map((s) => [s.lon, s.lat]), spatialReference: { wkid: 4326 } }),
      geometryType: "esriGeometryMultipoint",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
      distance: String(radius),
      units: "esriSRUnit_StatuteMile",
      outFields: "tmk_txt",
      outSR: "4326",
      returnGeometry: "true",
      orderByFields: "objectid",
      resultOffset: String(offset),
      resultRecordCount: String(PAGE),
      f: "json",
    });
    const json = await query(body);
    features.push(...json.features);
    if (!json.exceededTransferLimit && json.features.length < PAGE) return features;
  }
}

/** keeps a parcel whose centroid is within the radius of a stop in its county */
function keep(tmk, locality, lat, lon, list) {
  if (byTmk.has(tmk)) return;
  const near = nearestOf(lat, lon, list);
  if (!near || near.distance_mi > radius) return;
  const station = locality === "hi-honolulu" ? nearestStation(lat, lon, { asOf }) : null;
  byTmk.set(tmk, { tmk, locality: localityOfTmk(tmk) ?? locality, lat, lon, near, station });
}

const byTmk = new Map();
if (centroidsPath) {
  // local centroids: every parcel, matched to its county's stops by TMK
  const points = parseCentroids(readFileSync(centroidsPath, "utf8"));
  // the TOD scenario's polygon areas (the Līhuʻe Town Core pilot area) too
  const areas = busRule === "scenario" ? TOD_SCENARIO_AREAS : undefined;
  for (const [tmk, hit] of parcelsNearStops(points, stops, { radius_mi: radius, asOf, areas })) byTmk.set(tmk, hit);
  console.log(`  ${points.length} parcel centroids read from ${centroidsPath}`);
}
for (const [locality, list] of centroidsPath ? [] : byLocality) {
  let fetched = 0;
  for (let i = 0; i < list.length; i += CHUNK) {
    const features = await parcelsNearSplitting(list.slice(i, i + CHUNK));
    fetched += features.length;
    for (const f of features) {
      const tmk = f.attributes.tmk_txt;
      if (byTmk.has(tmk) || !f.geometry?.rings?.length) continue;
      const { lat, lon } = ringCentroid(f.geometry.rings[0]);
      // a parcel near a chunk boundary may be fetched twice; the nearest
      // stop of its own county wins either way. A parcel whose polygon
      // reaches in but whose centroid does not is left out
      keep(tmk, locality, lat, lon, list);
    }
  }
  console.log(`  ${locality}: ${fetched} parcels fetched`);
}

const rows = [...byTmk.values()].sort((a, b) => a.tmk.localeCompare(b.tmk));
const quote = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
const header = [
  "tmk", "locality", "lat", "lon", "transit_distance_mi", "stop_kind", "stop_id", "stop_name",
  "precinct", "rail_distance_mi", "rail_station", "rail_segment",
];
const lines = rows.map((r) =>
  [
    r.tmk, r.locality, r.lat.toFixed(6), r.lon.toFixed(6), r.near.distance_mi.toFixed(4),
    r.near.point.kind, r.near.point.id, r.near.point.name, todPrecinct(r.near.distance_mi) ?? "",
    r.station ? r.station.distance_mi.toFixed(4) : "", r.station?.station.name ?? "", r.station?.station.segment ?? "",
  ].map(quote).join(",")
);
writeFileSync(outPath, [header.join(","), ...lines].join("\n") + "\n");

console.log(`${rows.length} parcels within ${radius} mi written to ${outPath}`);
const tally = {};
for (const r of rows) {
  const t = (tally[r.locality] ??= { parcels: 0, quarter_mile: 0, nearest_rail: 0, nearest_bus: 0 });
  t.parcels += 1;
  if (r.near.distance_mi <= 0.25) t.quarter_mile += 1;
  t[`nearest_${r.near.point.kind}`] += 1;
}
console.table(tally);

if (parcelsPath) {
  const text = readFileSync(parcelsPath, "utf8").split(/\r?\n/);
  const headerAt = text.findIndex((l) => l.trim() !== "" && !l.startsWith("#"));
  const cols = text[headerAt].split(",").map((c) => c.trim());
  const [iTmk, iDist] = ["tmk", "transit_distance_mi"].map((c) => cols.indexOf(c));
  if (iTmk < 0 || iDist < 0) {
    console.error(`${parcelsPath}: needs tmk and transit_distance_mi columns`);
    process.exit(1);
  }
  let filled = 0;
  const out = text.map((line, i) => {
    if (i <= headerAt || line.trim() === "" || line.startsWith("#")) return line;
    const cells = line.split(",");
    const hit = byTmk.get(cells[iTmk]);
    // beyond the radius: left as it is; blank reads as "not within"
    if (!hit) return line;
    cells[iDist] = hit.near.distance_mi.toFixed(4);
    filled += 1;
    return cells.join(",");
  });
  const merged = parcelsPath.replace(/\.csv$/, "") + "_tod.csv";
  writeFileSync(merged, out.join("\n"));
  console.log(`${filled} rows given a distance; written to ${merged}`);
}
