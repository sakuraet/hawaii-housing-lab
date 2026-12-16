// Major transit stops for the transit-oriented density scenario: Oʻahu's
// Skyline rail stations, when each opens, and a parcel's distance to the
// nearest station open by a given date. See docs/MODEL_AND_ASSUMPTIONS.md,
// "Transit-oriented density".
//
// Station points: HART, "Rail Transit - Station Points"
// (services6.arcgis.com/2cZSk3EXXiOHcbOl/.../HART_Transit_Stations_PUBLIC/FeatureServer/0),
// read 2026-11-10, WGS84, rounded to 5 decimals (about 1 m). Opening dates:
// segment 1 opened 2023-06-30 and segment 2 on 2025-10-16; segment 3 is HART's
// 2031 target; the last two stations have no date. See docs/DATA_PROVENANCE.md.

import { corridorStops, inRing, TOD_PILOT_AREAS, type TodAreaPolygon } from "./tod-areas";

/** construction segments. "deferred": past Civic Center, no date set */
export type SkylineSegment = 1 | 2 | 3 | "deferred";

export interface RailStation {
  /** HART's station ID, 1 = west end */
  id: number;
  /** official Hawaiian name */
  name: string;
  /** the layer's station_name_FEIS, without "Station": the Final EIS name
   *  that TOD plans and older data use */
  feis_name: string;
  lat: number;
  lon: number;
  segment: SkylineSegment;
}

/** opening date by segment, ISO; null = no date set */
export const SEGMENT_OPENS: Record<SkylineSegment, string | null> = {
  1: "2023-06-30",
  2: "2025-10-16",
  3: "2031-01-01", // HART's target year only; no month published
  deferred: null,
};

export const SKYLINE_STATIONS: readonly RailStation[] = [
  { id: 1, name: "Kualakaʻi", feis_name: "East Kapolei", lat: 21.34555, lon: -158.05102, segment: 1 },
  { id: 2, name: "Keoneʻae", feis_name: "UH West O’ahu", lat: 21.35851, lon: -158.05121, segment: 1 },
  { id: 3, name: "Honouliuli", feis_name: "Hoʻopili", lat: 21.36693, lon: -158.04528, segment: 1 },
  { id: 4, name: "Hōʻaeʻae", feis_name: "West Loch", lat: 21.37816, lon: -158.02269, segment: 1 },
  { id: 5, name: "Pouhala", feis_name: "Waipahu Transit Center", lat: 21.38407, lon: -158.00384, segment: 1 },
  { id: 6, name: "Hālaulani", feis_name: "Leeward Community College", lat: 21.39431, lon: -157.98563, segment: 1 },
  { id: 7, name: "Waiawa", feis_name: "Pearl Highlands", lat: 21.39665, lon: -157.97992, segment: 1 },
  { id: 8, name: "Kalauao", feis_name: "Kalauao", lat: 21.38386, lon: -157.94712, segment: 1 },
  { id: 9, name: "Hālawa", feis_name: "Hālawa", lat: 21.37106, lon: -157.93384, segment: 1 },
  { id: 10, name: "Makalapa", feis_name: "Pearl Harbor Naval Base", lat: 21.35202, lon: -157.93538, segment: 2 },
  { id: 11, name: "Lelepaua", feis_name: "Honolulu International Airport", lat: 21.33376, lon: -157.92097, segment: 2 },
  { id: 12, name: "Āhua", feis_name: "Lagoon Drive", lat: 21.33276, lon: -157.9014, segment: 2 },
  { id: 13, name: "Kahauiki", feis_name: "Middle Street Transit Center", lat: 21.33273, lon: -157.88883, segment: 2 },
  { id: 14, name: "Mokauea", feis_name: "Kalihi", lat: 21.32844, lon: -157.88133, segment: 3 },
  { id: 15, name: "Niuhelewai", feis_name: "Kapalama", lat: 21.32181, lon: -157.87254, segment: 3 },
  { id: 16, name: "Kūwili", feis_name: "Iwilei", lat: 21.31765, lon: -157.86643, segment: 3 },
  { id: 17, name: "Hōlau", feis_name: "Chinatown", lat: 21.3125, lon: -157.86513, segment: 3 },
  { id: 18, name: "Kuloloia", feis_name: "Downtown", lat: 21.30652, lon: -157.86333, segment: 3 },
  { id: 19, name: "Kaʻākaukukui", feis_name: "Civic Center", lat: 21.30124, lon: -157.85929, segment: 3 },
  { id: 20, name: "Kūkuluaeʻo", feis_name: "Kaka'ako", lat: 21.2966, lon: -157.85468, segment: "deferred" },
  { id: 21, name: "Kālia", feis_name: "Ala Moana Center", lat: 21.29326, lon: -157.84531, segment: "deferred" },
];

/** ½ mile: the usual walkshed, and the outer edge of Honolulu's TIZ precinct */
export const TOD_THRESHOLD_MI = 0.5;
/** ¼ mile: the sensitivity case, and Honolulu's core TOD precinct */
export const TOD_CORE_MI = 0.25;

const EARTH_RADIUS_MI = 3958.7613;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** great-circle distance, miles. Within 0.1% of a projected distance at
 *  Oʻahu's scale, far below parcel-centroid error */
export function distanceMi(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** open on `asOf` (ISO date). A deferred station is never open */
export function isOpen(station: RailStation, asOf: string): boolean {
  const opens = SEGMENT_OPENS[station.segment];
  return opens !== null && opens <= asOf;
}

export interface StationOpts {
  /** count only stations open on this ISO date, e.g. the end of the
   *  five-year horizon; omit to count every station, deferred included */
  asOf?: string;
  stations?: readonly RailStation[];
}

/** stations the scenario counts */
export function stationsFor(opts: StationOpts = {}): RailStation[] {
  const all = opts.stations ?? SKYLINE_STATIONS;
  return opts.asOf === undefined ? [...all] : all.filter((s) => isOpen(s, opts.asOf as string));
}

/** the nearest of some points to a point; null when there are none */
export function nearestOf<T extends { lat: number; lon: number }>(
  lat: number,
  lon: number,
  points: readonly T[]
): { point: T; distance_mi: number } | null {
  let best: { point: T; distance_mi: number } | null = null;
  for (const point of points) {
    const distance_mi = distanceMi(lat, lon, point.lat, point.lon);
    if (!best || distance_mi < best.distance_mi) best = { point, distance_mi };
  }
  return best;
}

export interface NearestStation {
  station: RailStation;
  distance_mi: number;
}

/** the nearest counted station to a point; null when none is counted */
export function nearestStation(lat: number, lon: number, opts: StationOpts = {}): NearestStation | null {
  const near = nearestOf(lat, lon, stationsFor(opts));
  return near && { station: near.point, distance_mi: near.distance_mi };
}

/** A major transit stop of either kind: a Skyline station, or a bus stop
 *  served every 15 minutes or better at peak (src/scenarios/gtfs.ts). */
export interface MajorStop {
  kind: "rail" | "bus";
  /** "rail-<HART id>", or "<agency>-<GTFS stop_id>" */
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** the county whose parcels it serves, a locality id */
  locality: string;
}

/** the Skyline stations counted by `opts`, as major stops */
export function railStops(opts: StationOpts = {}): MajorStop[] {
  return stationsFor(opts).map((s) => ({
    kind: "rail",
    id: `rail-${s.id}`,
    name: s.name,
    lat: s.lat,
    lon: s.lon,
    locality: "hi-honolulu",
  }));
}

/** the county of a 9-digit state TMK: its first digit */
export const TMK_COUNTY: Record<string, string> = {
  "1": "hi-honolulu",
  "2": "hi-maui",
  "3": "hi-hawaii",
  "4": "hi-kauai",
};

export function localityOfTmk(tmk: string): string | undefined {
  return /^\d{9}$/.test(tmk) ? TMK_COUNTY[tmk[0]] : undefined;
}

/** Honolulu's TOD precincts: "core" <= ¼ mi, "tiz" ¼ to ½ mi, else null */
export function todPrecinct(distance_mi: number): "core" | "tiz" | null {
  if (distance_mi <= TOD_CORE_MI) return "core";
  if (distance_mi <= TOD_THRESHOLD_MI) return "tiz";
  return null;
}

/** inside the TOD threshold; a parcel with no known distance is not */
export function withinTod(distance_mi: number | undefined, threshold_mi = TOD_THRESHOLD_MI): boolean {
  return distance_mi !== undefined && distance_mi <= threshold_mi;
}

/** Centroid of a polygon's outer ring, [lon, lat] pairs as ArcGIS and GeoJSON
 *  give them. Planar: fine for parcel-sized rings. Falls back to the vertex
 *  mean for a degenerate ring */
export function ringCentroid(ring: readonly (readonly number[])[]): { lat: number; lon: number } {
  // shift to the first vertex so the shoelace sums keep their precision
  const [x0, y0] = ring[0];
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const xi = ring[i][0] - x0;
    const yi = ring[i][1] - y0;
    const xj = ring[i + 1][0] - x0;
    const yj = ring[i + 1][1] - y0;
    const cross = xi * yj - xj * yi;
    a += cross;
    cx += (xi + xj) * cross;
    cy += (yi + yj) * cross;
  }
  if (Math.abs(a) < 1e-18) {
    const n = ring.length;
    return {
      lon: ring.reduce((s, p) => s + p[0], 0) / n,
      lat: ring.reduce((s, p) => s + p[1], 0) / n,
    };
  }
  return { lon: x0 + cx / (3 * a), lat: y0 + cy / (3 * a) };
}

/** a parcel's point, as scripts/parcel-centroids.py writes it */
export interface ParcelPoint {
  tmk: string;
  lat: number;
  lon: number;
}

/** parcel points from a tmk,lat,lon table (data/parcel_centroids.csv) */
export function parseCentroids(text: string): ParcelPoint[] {
  const points: ParcelPoint[] = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const [tmk, lat, lon] = line.split(",");
    points.push({ tmk, lat: Number(lat), lon: Number(lon) });
  }
  return points;
}

/** a parcel within reach of a major stop: the nearest one in its county, and
 *  in Honolulu the nearest counted station */
export interface ParcelNearStop extends ParcelPoint {
  locality: string;
  near: { point: MajorStop; distance_mi: number };
  station: NearestStation | null;
}

/** Each parcel whose point is within `radius_mi` of a major stop in its own
 *  county (from its TMK), with that stop; or, with `areas`, inside one of its
 *  county's TOD area polygons, at distance 0 with the area as its stop. A
 *  parcel listed twice keeps its first entry. As
 *  scripts/transit-distances.mjs does with the parcels the State's map
 *  service returns, or with --centroids */
export function parcelsNearStops(
  points: Iterable<ParcelPoint>,
  stops: readonly MajorStop[],
  opts: { radius_mi?: number; asOf?: string; areas?: readonly TodAreaPolygon[] } = {}
): Map<string, ParcelNearStop> {
  const radius = opts.radius_mi ?? TOD_THRESHOLD_MI;
  const byLocality = new Map<string, MajorStop[]>();
  for (const s of stops) byLocality.set(s.locality, [...(byLocality.get(s.locality) ?? []), s]);
  const out = new Map<string, ParcelNearStop>();
  for (const p of points) {
    const locality = localityOfTmk(p.tmk);
    if (!locality || out.has(p.tmk)) continue;
    const area = opts.areas?.find((a) => a.locality === locality && inRing(p.lat, p.lon, a.ring));
    const list = byLocality.get(locality);
    const near = area
      ? { point: areaStop(area), distance_mi: 0 }
      : list && nearestOf(p.lat, p.lon, list);
    if (!near || near.distance_mi > radius) continue;
    const station = locality === "hi-honolulu" ? nearestStation(p.lat, p.lon, { asOf: opts.asOf }) : null;
    out.set(p.tmk, { ...p, locality, near, station });
  }
  return out;
}

/** The neighbor islands' transit hubs, for their TOD scenario. Act 159
 *  (SLH 2025; HRS § 226-63(d)) defines a county-designated TOD area as one a
 *  county designates by ordinance, plan or resolution, "that generally
 *  consists of lands within a one-half-mile radius of a transit hub or
 *  transit station". No county has delineated one yet (the TOD Council's
 *  working group was drafting them in 2026), so the scenario takes ½ mile
 *  around the hubs that are open today and that the State TOD Strategic
 *  Plan's project list names as TOD areas (TOD Council materials, July 17,
 *  2026, Appendix A). Planned hubs with no site yet (Kona, Keaʻau, Pāhoa) are
 *  left out. Each point is the hub's bus stop in the agency's schedule data. */
export const NEIGHBOR_ISLAND_HUBS: readonly MajorStop[] = [
  // Central Maui Transit Hub, opened November 2024 (State plan M-03); Maui
  // Bus stop 9499130 "Kahului Transit Center"
  { kind: "bus", id: "hub-kahului", name: "Central Maui Transit Hub (Kahului)", lat: 20.888282, lon: -156.471418, locality: "hi-maui" },
  // Līhuʻe Town TOD Infill area and its Eiwa Street transit center (State
  // plan K-17, K-18); the Kauaʻi Bus Eiwa Street stops
  { kind: "bus", id: "hub-lihue", name: "Eiwa Street Transit Center (Līhuʻe)", lat: 21.975851, lon: -159.367741, locality: "hi-kauai" },
  // Hilo: Hele-On's main hub, by the State plan's Hilo TOD projects (H-03 to
  // H-17); located at its street address (U.S. Census geocoder)
  { kind: "bus", id: "hub-hilo", name: "Mo'oheau Bus Terminal (Hilo)", lat: 19.723846, lon: -155.084822, locality: "hi-hawaii" },
];

/** The TOD scenario's stops on the neighbor islands: each county's transit
 *  hub (NEIGHBOR_ISLAND_HUBS, the Act 159 TOD areas) and the bus stops where
 *  all routes together run every 15 minutes through the morning peak or the
 *  afternoon peak (the all-routes rule, either peak; frequent_combined in
 *  scripts/bus-stops.mjs's table). A parcel within ½ mile
 *  of either gets the benchmark rule. Honolulu's stops are left out: its TOD
 *  scenario runs only the city's own TOD districts */
export function todScenarioStops(frequency: readonly Record<string, string>[]): MajorStop[] {
  const allRoutes: MajorStop[] = frequency
    .filter((r) => r.locality !== "hi-honolulu" && r.frequent_combined === "true")
    .map((r) => ({ kind: "bus", id: r.id, name: r.name, lat: Number(r.lat), lon: Number(r.lon), locality: r.locality }));
  // and the corridor TOD Pilot Areas (Kaʻahumanu Avenue, Ane Keohokalole
  // Highway), ½ mile from their lines (src/scenarios/tod-areas.ts); the
  // polygon areas (TOD_PILOT_AREAS) go to
  // parcelsNearStops as `areas`
  return [...NEIGHBOR_ISLAND_HUBS, ...allRoutes, ...corridorStops()];
}

/** the TOD scenario's polygon areas on the neighbor islands (the Līhuʻe Town
 *  Core TOD Pilot Area), for parcelsNearStops' `areas` */
export const TOD_SCENARIO_AREAS: readonly TodAreaPolygon[] = TOD_PILOT_AREAS;

/** an area as the stop a parcel inside it is matched to: its name, at the
 *  mean of its outline's points */
function areaStop(area: TodAreaPolygon): MajorStop {
  const n = area.ring.length;
  return {
    kind: "bus",
    id: area.id,
    name: area.name,
    lat: area.ring.reduce((s, p) => s + p[0], 0) / n,
    lon: area.ring.reduce((s, p) => s + p[1], 0) / n,
    locality: area.locality,
  };
}
