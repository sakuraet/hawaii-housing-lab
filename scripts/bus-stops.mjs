// Weekday-peak frequency of every bus stop in Hawaiʻi's GTFS feeds, for the
// transit-oriented density scenario's frequent bus stops. Reads each county's
// feed, counts departures per stop and route in the peak
// (src/scenarios/gtfs.ts) and writes one row per stop served in it. On the
// neighbor islands a stop counts if it passes in either weekday peak, the
// morning (7:00-8:59) or the afternoon (3:00-5:59 PM). Oʻahu, whose stops the
// TOD scenario does not use, stays on the morning peak.
//
// Usage (from the repo root, after npm run build):
//   node scripts/bus-stops.mjs [--date 2026-11-18] [--peak 7-9,15-18] [--out <csv>]
//        [--feed <locality>=<url or zip path>] ... [--extra <csv>]
//
// --date  a weekday inside every feed's service period; default the next
//         Wednesday. Avoid holidays: the feeds run a Sunday schedule then.
// --peak  peak hours as start-end, for every county: one peak, or several
//         separated by commas, of which a stop must pass one. Default 7-9
//         on Oʻahu and 7-9,15-18 elsewhere. --peak 7-9 gives the
//         morning-only rule used before December 16, 2026.
// --feed  replaces or adds a feed: a URL, a zip, or a folder of the unzipped
//         .txt files, optionally with its own weekday after "@" for a feed
//         whose schedule ends before --date, e.g.
//           --feed "hi-hawaii=~/Downloads/heleon-gtfs@2024-11-20"
//         Hele-On (Hawaiʻi County) has no URL a script can fetch: its county
//         link refuses automated downloads (2026-11-11), so it is left out
//         unless downloaded in a browser and given this way. Its published
//         GTFS is from 2024; the 2026 schedules are PDF timetables only.
// --extra  stops counted by hand from timetables, in this file's columns
//         (plus a source column), added to the output. Default
//         scripts/inputs/heleon_peak_stops.csv (Hele-On's 2026 PDFs, counted
//         with scripts/heleon-timetables.py) unless a hi-hawaii feed is given;
//         "none" adds nothing.
// --out   default data/bus_stop_frequency.csv (git ignores data/).
//
// Columns: schedule_date = the weekday that feed was read for;
// frequent_route = one route alone runs 4+ buses in every peak hour
// (every 15 minutes or better), the main rule; frequent_combined = all routes
// at the stop together do, the rule the TOD scenario uses on the neighbor
// islands; combined_peaks = the peaks in which they do, e.g. 7-9+15-18. Buses
// per hour are those of the stop's better peak.

import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";

import { AFTERNOON_PEAK, handCountedStops, MORNING_PEAK, peakLabel, STOP_FREQUENCY_COLUMNS, stopFrequenciesEitherPeak } from "../dist/index.js";

// agency key, county, published feed URL (Mobility Database / the agency)
const FEEDS = [
  { agency: "thebus", locality: "hi-honolulu", source: "https://www.thebus.org/transitdata/production/google_transit.zip" },
  { agency: "mauibus", locality: "hi-maui", source: "https://mauibus.org/gtfs" },
  { agency: "kauaibus", locality: "hi-kauai", source: "https://thekauaibus.com/gtfs" },
];

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const nextWednesday = () => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((3 - d.getUTCDay() + 7) % 7 || 7));
  return d.toISOString().slice(0, 10);
};
const date = flag("date") ?? nextWednesday();
const peakFlag = flag("peak");
const peaksGiven = peakFlag?.split(",").map((p) => p.split("-").map(Number));
/** the peaks a county's stops are judged on */
const peaksFor = (locality) =>
  peaksGiven ?? (locality === "hi-honolulu" ? [MORNING_PEAK] : [MORNING_PEAK, AFTERNOON_PEAK]);
const outPath = flag("out") ?? join("data", "bus_stop_frequency.csv");
const extraFlag = flag("extra");
args.forEach((a, i) => {
  if (a !== "--feed") return;
  const [locality, spec = ""] = (args[i + 1] ?? "").split(/=(.*)/s);
  const at = spec.match(/^(.*)@(\d{4}-\d{2}-\d{2})$/);
  const source = (at ? at[1] : spec).replace(/^~(?=\/)/, homedir());
  const feedDate = at?.[2];
  const known = FEEDS.find((f) => f.locality === locality);
  if (known) Object.assign(known, { source, date: feedDate });
  else FEEDS.push({ agency: locality === "hi-hawaii" ? "heleon" : locality.replace(/^hi-/, ""), locality, source, date: feedDate });
});
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (peaksGiven ?? []).some((p) => p.length !== 2 || !(p[0] < p[1]))) {
  console.error("usage: node scripts/bus-stops.mjs [--date YYYY-MM-DD] [--peak 7-9[,15-18]] [--out csv] [--feed locality=url|path]");
  process.exit(1);
}

/** the files of a zip archive, by name, as text. Stored and deflated
 *  entries only, no zip64: enough for GTFS feeds */
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad zip directory");
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const skip = nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen).split("/").pop();
    if (size === 0xffffffff || local === 0xffffffff) throw new Error("zip64 is not supported");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    if (name.endsWith(".txt")) {
      if (method === 0) files[name] = raw.toString("utf8");
      else if (method === 8) files[name] = inflateRawSync(raw).toString("utf8");
      else throw new Error(`${name}: compression method ${method} is not supported`);
    }
    p += 46 + skip;
  }
  return files;
}

/** a feed's .txt files by name: from a URL, a zip, or an unzipped folder */
async function feedFiles(source) {
  if (!/^https?:/.test(source) && statSync(source).isDirectory()) {
    const files = {};
    for (const name of readdirSync(source)) if (name.endsWith(".txt")) files[name] = readFileSync(join(source, name), "utf8");
    return files;
  }
  return unzip(await load(source));
}

async function load(source) {
  if (!/^https?:/.test(source)) return readFileSync(source);
  const res = await fetch(source);
  if (!res.ok) throw new Error(`${source}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const quote = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
const header = STOP_FREQUENCY_COLUMNS;
const lines = [header.join(",")];
console.log(`weekday ${date}`);

for (const feed of FEEDS) {
  const files = await feedFiles(feed.source);
  const feedDate = feed.date ?? date;
  const info = files["feed_info.txt"]?.split(/\r?\n/)[1] ?? "";
  const peaks = peaksFor(feed.locality);
  const stops = stopFrequenciesEitherPeak(
    {
      stops: files["stops.txt"],
      routes: files["routes.txt"],
      trips: files["trips.txt"],
      stop_times: files["stop_times.txt"],
      calendar: files["calendar.txt"],
      calendar_dates: files["calendar_dates.txt"],
    },
    { date: feedDate, peaks }
  );
  if (stops.length === 0) console.warn(`  ${feed.agency}: no trips on ${feedDate}; is it in the feed's period? feed_info: ${info}`);
  for (const s of stops)
    lines.push(
      [
        `${feed.agency}-${s.stop_id}`, feed.agency, feed.locality, s.stop_id, s.name,
        s.lat.toFixed(6), s.lon.toFixed(6), s.best_route, s.route_per_hour, s.combined_per_hour,
        s.frequent_route, s.frequent_combined, s.combined_peaks.join("+"), feedDate,
      ].map(quote).join(",")
    );
  const route = stops.filter((s) => s.frequent_route).length;
  const combined = stops.filter((s) => s.frequent_combined).length;
  console.log(`  ${feed.agency} (${feed.locality}, ${feedDate}, peak ${peaks.map(peakLabel).join(" or ")}): ${stops.length} stops in the peak, ${route} frequent on one route, ${combined} on all routes`);
}

// stops counted by hand from PDF timetables (Hele-On), where no current GTFS
// feed is published; a county given a feed above keeps the feed's stops
const extraPath =
  extraFlag === "none"
    ? undefined
    : extraFlag ?? (FEEDS.some((f) => f.locality === "hi-hawaii") ? undefined : join("scripts", "inputs", "heleon_peak_stops.csv"));
if (extraPath) {
  const rows = handCountedStops(readFileSync(extraPath, "utf8"));
  for (const row of rows) lines.push(header.map((c) => quote(row[c])).join(","));
  console.log(`  ${rows.length} hand-counted stops added from ${extraPath}`);
}

writeFileSync(outPath, lines.join("\n") + "\n");
console.log(`${lines.length - 1} stops written to ${outPath}`);
