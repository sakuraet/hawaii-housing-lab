// Frequent bus stops from a GTFS schedule, for the transit-oriented density
// scenario's "major transit stop": a bus stop served every 15 minutes or
// better at a weekday peak. On the neighbor islands either peak counts, the
// morning or the afternoon (stopFrequenciesEitherPeak). See
// docs/MODEL_AND_ASSUMPTIONS.md, "Transit-oriented density".
//
// GTFS (General Transit Feed Specification) is the zip of CSV tables every
// agency publishes its schedule in. This reads the tables as text, so it runs
// in Node or the browser; scripts/bus-stops.mjs downloads and unzips the feeds.

/** A GTFS table as rows of column -> value. Handles a BOM, CRLF and quoted
 *  fields (with "" for a quote inside one). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows = csvRows(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cells) => {
    const row: Record<string, string> = {};
    header.forEach((h, i) => (row[h] = (cells[i] ?? "").trim()));
    return row;
  });
}

function csvRows(text: string): string[][] {
  const out: string[][] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line === "") continue;
    // most GTFS lines have no quotes: split them fast
    if (!line.includes('"')) {
      out.push(line.split(","));
      continue;
    }
    const cells: string[] = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") {
        cells.push(cell);
        cell = "";
      } else cell += ch;
    }
    cells.push(cell);
    out.push(cells);
  }
  return out;
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** service_ids running on an ISO date: calendar.txt's weekly patterns, then
 *  calendar_dates.txt's additions (1) and removals (2) */
export function activeServiceIds(
  calendar: Record<string, string>[],
  calendarDates: Record<string, string>[],
  date: string
): Set<string> {
  const ymd = date.replaceAll("-", "");
  const weekday = WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
  const on = new Set<string>();
  for (const c of calendar)
    if (c[weekday] === "1" && c.start_date <= ymd && ymd <= c.end_date) on.add(c.service_id);
  for (const c of calendarDates) {
    if (c.date !== ymd) continue;
    if (c.exception_type === "1") on.add(c.service_id);
    else if (c.exception_type === "2") on.delete(c.service_id);
  }
  return on;
}

/** "HH:MM:SS" (hours may pass 24) to seconds; NaN when blank */
function seconds(t: string): number {
  const [h, m, s] = t.split(":").map(Number);
  return h * 3600 + m * 60 + (s || 0);
}

export interface GtfsTables {
  stops: string;
  routes: string;
  trips: string;
  stop_times: string;
  calendar?: string;
  calendar_dates?: string;
}

export interface FrequencyOpts {
  /** a weekday in the feed's service period, ISO */
  date: string;
  /** peak hours, [start, end) in whole hours; default 7 to 9 AM */
  peak?: [number, number];
  /** buses an hour, in every peak hour, for "every 15 minutes"; default 4 */
  min_per_hour?: number;
}

/** the weekday peaks, [start, end) in whole hours: 7:00-8:59 AM and
 *  3:00-5:59 PM */
export const MORNING_PEAK: [number, number] = [7, 9];
export const AFTERNOON_PEAK: [number, number] = [15, 18];

/** a peak as scripts/bus-stops.mjs writes it: "7-9" */
export const peakLabel = ([from, to]: readonly [number, number]): string => `${from}-${to}`;

export interface StopFrequency {
  stop_id: string;
  name: string;
  lat: number;
  lon: number;
  /** departures, all bus routes together, in the quietest peak hour */
  combined_per_hour: number;
  /** the route with the most departures in its quietest peak hour */
  best_route: string;
  /** that route's departures in its quietest peak hour */
  route_per_hour: number;
  /** one route alone meets min_per_hour in every peak hour: the main rule */
  frequent_route: boolean;
  /** all routes together meet it: the sensitivity rule */
  frequent_combined: boolean;
}

/** Every stop served by a bus in the peak, with its frequency. Counts only
 *  bus routes (route_type 3: rail is handled from HART's station list),
 *  departures where boarding is allowed (not pickup_type 1, so a terminal's
 *  arrivals don't count), and trips running on `date`. */
export function stopFrequencies(feed: GtfsTables, opts: FrequencyOpts): StopFrequency[] {
  const [from, to] = opts.peak ?? MORNING_PEAK;
  const min = opts.min_per_hour ?? 4;
  const hours = Array.from({ length: to - from }, (_, i) => from + i);

  const on = activeServiceIds(
    parseCsv(feed.calendar ?? ""),
    parseCsv(feed.calendar_dates ?? ""),
    opts.date
  );
  const bus = new Map<string, string>();
  for (const r of parseCsv(feed.routes))
    if (r.route_type === "3") bus.set(r.route_id, r.route_short_name || r.route_long_name || r.route_id);
  const tripRoute = new Map<string, string>();
  for (const t of parseCsv(feed.trips))
    if (on.has(t.service_id) && bus.has(t.route_id)) tripRoute.set(t.trip_id, t.route_id);

  // stop -> route -> hour -> departures
  const counts = new Map<string, Map<string, number[]>>();
  const rows = csvRows(feed.stop_times.charCodeAt(0) === 0xfeff ? feed.stop_times.slice(1) : feed.stop_times);
  const head = rows[0].map((h) => h.trim());
  const [iTrip, iStop, iDep, iArr, iPick] = ["trip_id", "stop_id", "departure_time", "arrival_time", "pickup_type"].map(
    (c) => head.indexOf(c)
  );
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const route = tripRoute.get(row[iTrip]);
    if (route === undefined) continue;
    if (iPick >= 0 && row[iPick]?.trim() === "1") continue;
    const time = (row[iDep] || (iArr >= 0 ? row[iArr] : "") || "").trim();
    if (time === "") continue;
    const hour = Math.floor(seconds(time) / 3600);
    if (hour < from || hour >= to) continue;
    const stop = row[iStop].trim();
    let byRoute = counts.get(stop);
    if (!byRoute) counts.set(stop, (byRoute = new Map()));
    let perHour = byRoute.get(route);
    if (!perHour) byRoute.set(route, (perHour = hours.map(() => 0)));
    perHour[hour - from] += 1;
  }

  const stops = new Map(parseCsv(feed.stops).map((s) => [s.stop_id, s]));
  const out: StopFrequency[] = [];
  for (const [stop_id, byRoute] of counts) {
    const s = stops.get(stop_id);
    if (!s) continue;
    const combined = hours.map((_, h) => [...byRoute.values()].reduce((sum, ph) => sum + ph[h], 0));
    let best_route = "";
    let route_per_hour = -1;
    for (const [route, ph] of byRoute) {
      const quietest = Math.min(...ph);
      if (quietest > route_per_hour) {
        route_per_hour = quietest;
        best_route = bus.get(route) ?? route;
      }
    }
    const combined_per_hour = Math.min(...combined);
    out.push({
      stop_id,
      name: s.stop_name,
      lat: Number(s.stop_lat),
      lon: Number(s.stop_lon),
      combined_per_hour,
      best_route,
      route_per_hour,
      frequent_route: route_per_hour >= min,
      frequent_combined: combined_per_hour >= min,
    });
  }
  return out.sort((a, b) => a.stop_id.localeCompare(b.stop_id));
}

export interface EitherPeakFrequency extends StopFrequency {
  /** the peaks in which the stop meets the all-routes rule, e.g.
   *  ["7-9", "15-18"]; empty when it meets it in none */
  combined_peaks: string[];
}

/** Every stop served by a bus in any of the peaks. A stop is frequent when it
 *  meets the test in every hour of at least one peak; hours are never mixed
 *  across peaks, so a stop busy for one hour in each does not pass. Its
 *  buses per hour are those of its better peak, for each rule. With one peak,
 *  the same as stopFrequencies */
export function stopFrequenciesEitherPeak(
  feed: GtfsTables,
  opts: Omit<FrequencyOpts, "peak"> & { peaks?: readonly [number, number][] }
): EitherPeakFrequency[] {
  const { peaks = [MORNING_PEAK, AFTERNOON_PEAK], ...rest } = opts;
  const out = new Map<string, EitherPeakFrequency>();
  for (const peak of peaks)
    for (const s of stopFrequencies(feed, { ...rest, peak })) {
      const passes = s.frequent_combined ? [peakLabel(peak)] : [];
      const seen = out.get(s.stop_id);
      if (!seen) {
        out.set(s.stop_id, { ...s, combined_peaks: passes });
        continue;
      }
      seen.combined_per_hour = Math.max(seen.combined_per_hour, s.combined_per_hour);
      if (s.route_per_hour > seen.route_per_hour) {
        seen.route_per_hour = s.route_per_hour;
        seen.best_route = s.best_route;
      }
      seen.frequent_route ||= s.frequent_route;
      seen.frequent_combined ||= s.frequent_combined;
      seen.combined_peaks.push(...passes);
    }
  return [...out.values()].sort((a, b) => a.stop_id.localeCompare(b.stop_id));
}

/** the columns of the frequent-stop table scripts/bus-stops.mjs writes */
export const STOP_FREQUENCY_COLUMNS = [
  "id", "agency", "locality", "stop_id", "name", "lat", "lon",
  "best_route", "route_per_hour", "combined_per_hour", "frequent_route", "frequent_combined",
  "combined_peaks", "schedule_date",
] as const;

/** Stops counted by hand from timetables (scripts/inputs/heleon_peak_stops.csv),
 *  as rows of the frequent-stop table, in its columns; other columns (the
 *  source) are dropped. Throws when a column is missing */
export function handCountedStops(text: string): Record<string, string>[] {
  const rows = parseCsv(text);
  const cols = rows.length ? Object.keys(rows[0]) : text.split(/\r?\n/)[0].split(",");
  const missing = STOP_FREQUENCY_COLUMNS.filter((c) => !cols.includes(c));
  if (missing.length) throw new Error(`missing columns: ${missing.join(", ")}`);
  return rows.map((r) => Object.fromEntries(STOP_FREQUENCY_COLUMNS.map((c) => [c, r[c]])));
}
