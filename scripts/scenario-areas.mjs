// Runs every combination of the TOD, parking and fee scenarios (all eight,
// counting the baseline) on a parcel table, and totals expected homes
// finished in five years (src/production/pdev.ts) by county and by area.
// It is the source of the combination, stacking and neighborhood figures in
// docs/POLICY_SCENARIO_COMPARISON.md.
//
// Usage (from the repo root, after npm run build):
//   node scripts/scenario-areas.mjs <parcels.csv> [out-dir]
//     [--fee-source county|benchmark] [--tod-density benchmark|act159]
//     [--parking-ratio 0.5] [--tod-districts web/public/data/parcels-tod.json]
//     [--slope 3.645]
//
// The parcel table is the one scripts/run-parcels.mjs reads (PARCEL_COLUMNS,
// with transit_distance_mi filled by scripts/transit-distances.mjs
// --bus-rule scenario for the neighbor islands' TOD). Parking is the tool's
// Parking scenario unless --parking-ratio is given, which instead sets the
// stalls per unit built on every parcel (the lever the comparison uses to test
// how much the parking assumption matters). --slope replaces the slope of the
// probability-of-development curve (PDEV.slope in src/production/pdev.ts), the
// comparison's test of how much the results depend on how strongly building
// responds to profit.
//
// Areas are groups of tax map zones and sections, named for the neighborhoods
// they cover (areaOf below); they follow tax map lines, not neighborhood board
// boundaries. Parcels below the county's multi-family minimum are left out, as
// on the map.
//
// Writes, to out-dir (default out/scenario-areas, which git ignores):
//   counties.csv  combination x county: expected finished homes, low, high
//   areas.csv     combination x county x area: expected finished homes

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { PDEV, expectedHomes, multifamilyMinUnits, parseParcelCsv, runParcels, todBenchmarkRule } from "../dist/index.js";
import { MIN_ASSESSED_LAND } from "./add-map-pdev-fields.mjs";

const args = process.argv.slice(2);
const take = (flag, fallback) => {
  const at = args.indexOf(flag);
  return at >= 0 ? args.splice(at, 2)[1] : fallback;
};
const fee_source = take("--fee-source", "county");
const tod_density = take("--tod-density", "benchmark");
const parkingRatioArg = take("--parking-ratio", undefined);
const parking_ratio = parkingRatioArg === undefined ? undefined : Number(parkingRatioArg);
const slopeArg = take("--slope", undefined);
const pdev = slopeArg === undefined ? PDEV : { ...PDEV, slope: Number(slopeArg) };
const districtsPath = take("--tod-districts", join("web", "public", "data", "parcels-tod.json"));
const [input, outDir = join("out", "scenario-areas")] = args;
if (!input || !["county", "benchmark"].includes(fee_source) || !["benchmark", "act159"].includes(tod_density) || (parking_ratio !== undefined && !(parking_ratio >= 0)) || !(pdev.slope > 0)) {
  console.error(
    "usage: node scripts/scenario-areas.mjs <parcels.csv> [out-dir] [--fee-source county|benchmark] [--tod-density benchmark|act159] [--parking-ratio n] [--tod-districts path] [--slope n]"
  );
  process.exit(1);
}

const { parcels, problems } = parseParcelCsv(readFileSync(input, "utf8"));
if (problems.length) console.warn(`${problems.length} rows left out by the parser`);

// Honolulu's TOD special district parcels (as in scripts/run-parcels.mjs)
let tod_districts;
if (existsSync(districtsPath)) {
  tod_districts = new Map(
    JSON.parse(readFileSync(districtsPath, "utf8"))
      .filter((r) => r.tod_regime)
      .map((r) => [
        String(r.tmk).length === 8 ? `1${r.tmk}` : String(r.tmk),
        {
          // the file's zoning and lot size are the team's cleaned values, newer
          // than the statewide table's on some lots
          zone_class: r.zone_class,
          lot_sqft: r.lot_sqft,
          tod_regime: r.tod_regime,
          station_area: r.station_area,
          tod_precinct: r.tod_precinct,
          slu_urban: r.slu_urban,
          tod_map_bonus_height: r.tod_map_bonus_height,
        },
      ])
  );
} else console.warn(`${districtsPath} not found: Honolulu TOD matches the baseline`);

/** the area a parcel is counted in, from its TMK (county, zone, section) */
function areaOf(tmk) {
  const county = tmk[0];
  const z = tmk[1];
  const zs = `${tmk[1]}-${tmk[2]}`;
  if (county === "1") {
    const bySection = {
      "9-1": "ʻEwa–Kapolei", "9-2": "ʻEwa–Kapolei", "9-4": "Waipahu", "9-5": "Mililani–Wahiawā",
      "9-6": "Pearl City", "9-7": "Pearl City", "9-8": "ʻAiea–Hālawa", "9-9": "ʻAiea–Hālawa",
      "1-1": "Airport–Salt Lake", "1-2": "Kalihi", "1-3": "Kalihi", "1-4": "Kalihi",
      "1-5": "Iwilei–Kapālama", "1-6": "Iwilei–Kapālama", "1-7": "Chinatown–Liliha",
      "2-1": "Downtown", "2-2": "Nuʻuanu–Punchbowl", "2-3": "Ala Moana–Kakaʻako", "2-4": "Makiki", "2-5": "Makiki",
      "2-6": "Waikīkī", "2-7": "McCully–Mōʻiliʻili", "2-8": "McCully–Mōʻiliʻili", "2-9": "Mānoa", "3-9": "Hawaiʻi Kai",
    };
    if (bySection[zs]) return bySection[zs];
    return { 3: "Kaimukī–Kāhala", 4: "Windward", 5: "North Shore", 6: "North Shore", 7: "Mililani–Wahiawā", 8: "Waiʻanae Coast" }[z] ?? "Other Oʻahu";
  }
  if (county === "3") return { 7: "Kona", 2: "Hilo", 6: "South Kohala–Waimea", 1: "Puna" }[z] ?? "Rest of Hawaiʻi Island";
  if (county === "4") return { 3: "Līhuʻe", 4: "Kapaʻa", 2: "Kōloa–Poʻipū", 1: "Waimea–Kekaha", 5: "Hanalei–Princeville" }[z] ?? "Other Kauaʻi";
  if (county === "2") {
    if (z === "5") return "Molokaʻi";
    if (zs === "4-9") return "Lānaʻi";
    if (zs === "4-4") return "Kāʻanapali";
    if (z === "4" && "123".includes(tmk[2])) return "Nāpili–Kapalua";
    if (z === "4") return "Lahaina";
    if (zs === "3-9" || zs === "2-1") return "South Maui";
    if (z === "3") return "Kahului–Wailuku";
    if (z === "2") return "Upcountry–Pāʻia";
    if (z === "1") return "Hāna";
  }
  return "Other";
}

const LEVERS = ["tod", "parking", "fees"];
const combos = [];
for (let mask = 0; mask < 8; mask++) combos.push(LEVERS.filter((_, i) => mask & (1 << i)));

// As in the tool's statewide results (docs/appendices/homes-in-five-years.md), the engine runs on
// the county's default land cost; the assessed land and building values enter
// only the profit ratio (assessed_value below)
const engineParcels = parcels.map(({ land_value, building_value, ...rest }) => rest);

const counties = new Map();
const areas = new Map();
for (const combo of combos) {
  const label = combo.length ? combo.join("+") : "baseline";
  // a parking ratio replaces the Parking scenario with the stalls-per-unit lever
  const scenarios = combo.filter((s) => !(s === "parking" && parking_ratio !== undefined));
  const levers = combo.includes("parking") && parking_ratio !== undefined ? { parking_ratio } : undefined;
  const runs = runParcels(engineParcels, {
    scenario: scenarios.length ? scenarios : "baseline",
    levers,
    fee_source,
    tod_benchmark: todBenchmarkRule({}),
    tod_districts,
    tod_density,
  });
  runs.forEach((run, i) => {
    const p = parcels[i];
    const o = run.output;
    if (!o || !(o.max_units >= multifamilyMinUnits(p.locality))) return;
    // as on the map (scripts/add-map-pdev-fields.mjs): land assessed under
    // MIN_ASSESSED_LAND is government or nominal, and the county's land cost stands in
    const assessed_value = p.land_value >= MIN_ASSESSED_LAND ? p.land_value + (p.building_value ?? 0) : undefined;
    const e = expectedHomes([{ output: o, locality: p.locality, tmk: p.tmk, assessed_value, existing_units: p.existing_units }], pdev);
    const ck = `${label}|${p.locality}`;
    const c = counties.get(ck) ?? { combo: label, locality: p.locality, homes: 0, low: 0, high: 0 };
    c.homes += e.homes;
    c.low += e.low;
    c.high += e.high;
    counties.set(ck, c);
    const area = areaOf(p.tmk);
    const ak = `${label}|${p.locality}|${area}`;
    const a = areas.get(ak) ?? { combo: label, locality: p.locality, area, homes: 0 };
    a.homes += e.homes;
    areas.set(ak, a);
  });
  console.log(label, [...counties.values()].filter((c) => c.combo === label).map((c) => `${c.locality} ${Math.round(c.homes)}`).join(", "));
}

mkdirSync(outDir, { recursive: true });
const r1 = (v) => v.toFixed(1);
writeFileSync(
  join(outDir, "counties.csv"),
  ["combo,locality,homes,low,high", ...[...counties.values()].map((c) => [c.combo, c.locality, r1(c.homes), r1(c.low), r1(c.high)].join(","))].join("\n") + "\n"
);
writeFileSync(
  join(outDir, "areas.csv"),
  ["combo,locality,area,homes", ...[...areas.values()].map((a) => [a.combo, a.locality, a.area, r1(a.homes)].join(","))].join("\n") + "\n"
);
console.log(`wrote ${join(outDir, "counties.csv")} and areas.csv`);
