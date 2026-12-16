// Adds each parcel's distance to the nearest major transit stop to the
// neighbor-island map files, for the tool's TOD scenario.
//
// In the tool, Honolulu's TOD scenario runs the city's own TOD rules in its
// TOD special districts, so its map files are left as they are. Maui, Hawaiʻi
// and Kauaʻi have no such rules; there the TOD scenario applies the benchmark
// TOD rule (src/scenarios/tod.ts) within ½ mile of either a transit hub (the
// county TOD areas of Act 159, 2025: the hubs the State TOD Strategic Plan
// names, NEIGHBOR_ISLAND_HUBS) or a bus stop where all routes together run
// every 15 minutes in either weekday peak (the all-routes rule): todScenarioStops in
// src/scenarios/transit.ts, from transit-distances.mjs --bus-rule scenario.
//
// Usage (from the repo root, after build_data.py and the distance step):
//   node scripts/add-map-transit.mjs [--distances data/transit_distances_scenario.csv]
//
// Input:  the distance table (transit-distances.mjs) and
//         web/public/data/parcels-<county>.json (export_map.py)
// Output: the same map files, each row within reach given
//         transit_distance_mi and transit_stop (the stop's name); other rows
//         have neither. Running it again replaces both.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const COUNTIES = ["hi-maui", "hi-hawaii", "hi-kauai"];
export const RADIUS_MI = 0.5;

/** rows of a CSV with a header, as objects; quoted fields may hold commas */
export function readCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const split = (line) => {
    const cells = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted && ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = !quoted;
      else if (ch === "," && !quoted) {
        cells.push(cell);
        cell = "";
      } else cell += ch;
    }
    cells.push(cell);
    return cells;
  };
  const [head, ...rows] = lines.map(split);
  return rows.map((cells) => Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""])));
}

/** the parcels within reach in the neighbor-island counties, by TMK:
 *  [distance in miles, rounded to 0.001, and the stop's name] */
export function nearStops(distances, radius = RADIUS_MI) {
  const near = new Map();
  for (const r of distances) {
    const d = Number(r.transit_distance_mi);
    if (COUNTIES.includes(r.locality) && d <= radius) near.set(r.tmk, [Math.round(d * 1000) / 1000, r.stop_name]);
  }
  return near;
}

/** map rows with transit_distance_mi and transit_stop set where within reach,
 *  and removed elsewhere; the count within reach */
export function withTransit(rows, near) {
  let hits = 0;
  const out = rows.map((row) => {
    const { transit_distance_mi: _d, transit_stop: _s, ...rest } = row;
    const hit = near.get(row.tmk);
    if (!hit) return rest;
    hits++;
    return { ...rest, transit_distance_mi: hit[0], transit_stop: hit[1] };
  });
  return { rows: out, hits };
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf("--distances");
  const distancesPath = at >= 0 ? args[at + 1] : join("data", "transit_distances_scenario.csv");
  const near = nearStops(readCsv(readFileSync(distancesPath, "utf8")));
  for (const county of COUNTIES) {
    const path = join("web", "public", "data", `parcels-${county}.json`);
    const { rows, hits } = withTransit(JSON.parse(readFileSync(path, "utf8")), near);
    writeFileSync(path, JSON.stringify(rows));
    console.log(`parcels-${county}.json: ${hits.toLocaleString()} of ${rows.length.toLocaleString()} parcels within ${RADIUS_MI} mi of a major stop`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
