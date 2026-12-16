// Transit for the TOD scenario: Skyline stations, frequent bus stops from GTFS, and the scripts that place stops and parcels.
// Each describe block below was a separate test file; its first comment says what it covers.

import { describe, expect, it } from "vitest";
import { distanceMi, isOpen, localityOfTmk, nearestOf, nearestStation, railStops, ringCentroid, SEGMENT_OPENS, SKYLINE_STATIONS, stationsFor, todPrecinct, TOD_CORE_MI, TOD_THRESHOLD_MI, withinTod, NEIGHBOR_ISLAND_HUBS, parcelsNearStops, parseCentroids, todScenarioStops, TOD_SCENARIO_AREAS, type MajorStop } from "../src/scenarios/transit";
import { activeServiceIds, parseCsv, stopFrequencies, stopFrequenciesEitherPeak, type GtfsTables, handCountedStops, STOP_FREQUENCY_COLUMNS } from "../src/scenarios/gtfs";
import { readFileSync } from "node:fs";
// @ts-expect-error: a plain JavaScript script, tested for its exports
import { nearStops, readCsv, withTransit } from "../scripts/add-map-transit.mjs";
import { ANE_KEOHOKALOLE_CORRIDOR, corridorStops, inRing, KAAHUMANU_CORRIDOR, LIHUE_TOWN_CORE } from "../src/scenarios/tod-areas";

describe("transit", () => {
  // Skyline stations and distance to them (src/scenarios/transit.ts): the
  // station table, which stations a horizon counts, distances, precincts and
  // parcel centroids.

  const byName = (name: string) => SKYLINE_STATIONS.find((s) => s.name === name)!;
  // ~0.01° of latitude is 0.69 mi
  const MI_PER_DEG_LAT = 69.09;

  describe("station table", () => {
    it("has the 21 stations, west to east, all on Oʻahu", () => {
      expect(SKYLINE_STATIONS.map((s) => s.id)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
      expect(new Set(SKYLINE_STATIONS.map((s) => s.name)).size).toBe(21);
      for (const s of SKYLINE_STATIONS) {
        expect(s.lat).toBeGreaterThan(21.25);
        expect(s.lat).toBeLessThan(21.72);
        expect(s.lon).toBeGreaterThan(-158.29);
        expect(s.lon).toBeLessThan(-157.64);
      }
      // the line bends (UH West Oʻahu and Makalapa sit a little west of the
      // station before), so only the ends are checked
      expect(SKYLINE_STATIONS[0].feis_name).toBe("East Kapolei");
      expect(SKYLINE_STATIONS[20].feis_name).toBe("Ala Moana Center");
      expect(SKYLINE_STATIONS[20].lon - SKYLINE_STATIONS[0].lon).toBeGreaterThan(0.2);
    });

    it("splits 9 / 4 / 6 / 2 across the segments", () => {
      const count = (seg: unknown) => SKYLINE_STATIONS.filter((s) => s.segment === seg).length;
      expect([count(1), count(2), count(3), count("deferred")]).toEqual([9, 4, 6, 2]);
    });

    it("spaces stations a plausible distance apart", () => {
      for (let i = 1; i < SKYLINE_STATIONS.length; i++) {
        const [a, b] = [SKYLINE_STATIONS[i - 1], SKYLINE_STATIONS[i]];
        const d = distanceMi(a.lat, a.lon, b.lat, b.lon);
        expect(d).toBeGreaterThan(0.3);
        expect(d).toBeLessThan(2.5);
      }
    });
  });

  describe("which stations count", () => {
    it("opens segments on their dates and never the deferred stations", () => {
      expect(isOpen(byName("Kualakaʻi"), "2023-06-30")).toBe(true);
      expect(isOpen(byName("Kualakaʻi"), "2023-06-29")).toBe(false);
      expect(isOpen(byName("Kahauiki"), "2025-10-15")).toBe(false);
      expect(isOpen(byName("Kahauiki"), "2025-10-16")).toBe(true);
      expect(isOpen(byName("Kālia"), "2099-01-01")).toBe(false);
      expect(SEGMENT_OPENS.deferred).toBeNull();
    });

    it("counts 13 stations today, 19 by the end of 2031, all 21 with no date", () => {
      expect(stationsFor({ asOf: "2026-11-10" })).toHaveLength(13);
      expect(stationsFor({ asOf: "2031-12-31" })).toHaveLength(19);
      expect(stationsFor()).toHaveLength(21);
    });
  });

  describe("distance", () => {
    it("is zero at a station and about 69 mi per degree of latitude", () => {
      const s = byName("Kuloloia");
      expect(distanceMi(s.lat, s.lon, s.lat, s.lon)).toBe(0);
      expect(distanceMi(21, -158, 22, -158)).toBeCloseTo(MI_PER_DEG_LAT, 0);
    });

    it("finds the nearest counted station", () => {
      const s = byName("Kuloloia");
      const near = nearestStation(s.lat + 0.002, s.lon, { asOf: "2031-12-31" })!;
      expect(near.station.name).toBe("Kuloloia");
      expect(near.distance_mi).toBeCloseTo(0.002 * MI_PER_DEG_LAT, 2);
    });

    it("skips stations not open yet", () => {
      // at Ala Moana: Kālia is deferred, so the nearest by 2031 is Kaʻākaukukui
      const k = byName("Kālia");
      expect(nearestStation(k.lat, k.lon)!.station.name).toBe("Kālia");
      expect(nearestStation(k.lat, k.lon, { asOf: "2031-12-31" })!.station.name).toBe("Kaʻākaukukui");
      // Downtown today: segment 3 isn't open, so the nearest is far off
      const d = byName("Kuloloia");
      expect(nearestStation(d.lat, d.lon, { asOf: "2026-11-10" })!.distance_mi).toBeGreaterThan(TOD_THRESHOLD_MI);
    });

    it("is null when no station counts", () => {
      expect(nearestStation(21.3, -157.86, { asOf: "2020-01-01" })).toBeNull();
    });
  });

  describe("precincts and the threshold", () => {
    it("puts ¼ mi in core, ½ mi in the TIZ, and beyond in neither", () => {
      expect(todPrecinct(0)).toBe("core");
      expect(todPrecinct(TOD_CORE_MI)).toBe("core");
      expect(todPrecinct(0.3)).toBe("tiz");
      expect(todPrecinct(TOD_THRESHOLD_MI)).toBe("tiz");
      expect(todPrecinct(0.51)).toBeNull();
    });

    it("treats an unknown distance as outside", () => {
      expect(withinTod(0.4)).toBe(true);
      expect(withinTod(0.6)).toBe(false);
      expect(withinTod(0.4, TOD_CORE_MI)).toBe(false);
      expect(withinTod(undefined)).toBe(false);
    });
  });

  describe("major stops", () => {
    it("turns the counted stations into Honolulu rail stops", () => {
      const stops = railStops({ asOf: "2026-11-10" });
      expect(stops).toHaveLength(13);
      expect(stops[0]).toEqual({ kind: "rail", id: "rail-1", name: "Kualakaʻi", lat: 21.34555, lon: -158.05102, locality: "hi-honolulu" });
    });

    it("finds the nearest of rail and bus stops alike", () => {
      const k = byName("Kuloloia");
      const bus = { kind: "bus" as const, id: "thebus-1", name: "King St", lat: k.lat + 0.001, lon: k.lon, locality: "hi-honolulu" };
      const stops = [...railStops({ asOf: "2026-11-10" }), bus];
      expect(nearestOf(k.lat, k.lon, stops)!.point.id).toBe("thebus-1");
      expect(nearestOf(k.lat, k.lon, [])).toBeNull();
    });

    it("reads the county from a state TMK", () => {
      expect(localityOfTmk("191017095")).toBe("hi-honolulu");
      expect(localityOfTmk("238001001")).toBe("hi-maui");
      expect(localityOfTmk("312345678")).toBe("hi-hawaii");
      expect(localityOfTmk("441001001")).toBe("hi-kauai");
      expect(localityOfTmk("91017095")).toBeUndefined();
      expect(localityOfTmk("591017095")).toBeUndefined();
    });
  });

  describe("ringCentroid", () => {
    it("finds a closed square's center either way round", () => {
      const sq = [[-157.86, 21.3], [-157.85, 21.3], [-157.85, 21.31], [-157.86, 21.31], [-157.86, 21.3]];
      for (const ring of [sq, [...sq].reverse()]) {
        const c = ringCentroid(ring);
        expect(c.lon).toBeCloseTo(-157.855, 9);
        expect(c.lat).toBeCloseTo(21.305, 9);
      }
    });

    it("weights by area, not by vertices", () => {
      // an L: a 2x1 bar plus a 1x1 block on its left end; extra vertices on the bar
      const L = [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2], [0, 0]];
      const c = ringCentroid(L);
      expect(c.lon).toBeCloseTo(5 / 6, 9);
      expect(c.lat).toBeCloseTo(5 / 6, 9);
    });

    it("falls back to the vertex mean for a flat ring", () => {
      expect(ringCentroid([[0, 0], [1, 0], [2, 0], [0, 0]])).toEqual({ lon: 0.75, lat: 0 });
    });
  });
});

describe("gtfs", () => {
  // Frequent bus stops from GTFS (src/scenarios/gtfs.ts): reading the tables,
  // which services run on a date, and the peak frequency rules, on a small
  // made-up feed.

  const WED = "2026-11-18";

  describe("parseCsv", () => {
    it("reads a BOM, CRLF, quoted commas and doubled quotes", () => {
      const rows = parseCsv('﻿stop_id,stop_name\r\n1,"Ala Moana Blvd, Mauka"\r\n2,"Say ""Aloha"""\r\n');
      expect(rows).toEqual([
        { stop_id: "1", stop_name: "Ala Moana Blvd, Mauka" },
        { stop_id: "2", stop_name: 'Say "Aloha"' },
      ]);
    });

    it("fills missing trailing cells with blanks", () => {
      expect(parseCsv("a,b,c\n1,2")).toEqual([{ a: "1", b: "2", c: "" }]);
    });
  });

  describe("activeServiceIds", () => {
    const calendar = parseCsv(
      [
        "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date",
        "WK,1,1,1,1,1,0,0,20260101,20261231",
        "SAT,0,0,0,0,0,1,0,20260101,20261231",
        "OLD,1,1,1,1,1,0,0,20250101,20251231",
      ].join("\n")
    );

    it("runs the weekday pattern on a Wednesday, not Saturday's or an expired one", () => {
      expect([...activeServiceIds(calendar, [], WED)]).toEqual(["WK"]);
      expect([...activeServiceIds(calendar, [], "2026-11-21")]).toEqual(["SAT"]);
    });

    it("applies calendar_dates additions and removals", () => {
      const dates = parseCsv(["service_id,date,exception_type", "WK,20261118,2", "HOL,20261118,1"].join("\n"));
      expect([...activeServiceIds(calendar, dates, WED)]).toEqual(["HOL"]);
    });
  });

  // A feed built for the rules:
  //   A  route 1 every 15 min, 7 to 9          frequent on one route
  //   B  routes 1 and 2 each every 30 min      frequent only combined
  //   C  route 1: 4 buses at 7, 3 at 8         not frequent (the quiet hour)
  //   T  route 1's terminal, arrivals only     not counted
  //   R  rail trips only                       not a bus stop
  //   S  route 3, Saturday service only        not running on a Wednesday
  //   N  route 1 at 6 and 9 AM                 outside the peak
  function feed(): GtfsTables {
    const trips: string[] = ["route_id,service_id,trip_id"];
    const times: string[] = ["trip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type"];
    let n = 0;
    const trip = (route: string, service: string, stops: [string, string, string?][]) => {
      const id = `t${++n}`;
      trips.push(`${route},${service},${id}`);
      stops.forEach(([stop, time, pickup], i) => times.push(`${id},${time},${time},${stop},${i + 1},${pickup ?? "0"}`));
    };
    const hhmm = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;

    for (const h of [7, 8])
      for (const m of [0, 15, 30, 45]) trip("R1", "WK", [["A", hhmm(h, m)], ["T", hhmm(h, m + 10), "1"]]);
    for (const h of [7, 8])
      for (const m of [0, 30]) {
        trip("R1", "WK", [["B", hhmm(h, m)]]);
        trip("R2", "WK", [["B", hhmm(h, m + 5)]]);
      }
    for (const m of [0, 15, 30, 45]) trip("R1", "WK", [["C", hhmm(7, m)]]);
    for (const m of [0, 20, 40]) trip("R1", "WK", [["C", hhmm(8, m)]]);
    for (const h of [7, 8]) for (const m of [0, 10, 20, 30, 40, 50]) trip("RL", "WK", [["R", hhmm(h, m)]]);
    for (const h of [7, 8]) for (const m of [0, 15, 30, 45]) trip("R3", "SAT", [["S", hhmm(h, m)]]);
    trip("R1", "WK", [["N", hhmm(6, 50)]]);
    trip("R1", "WK", [["N", hhmm(9, 0)]]);

    return {
      stops: [
        "stop_id,stop_name,stop_lat,stop_lon",
        ...["A", "B", "C", "T", "R", "S", "N"].map((s, i) => `${s},Stop ${s},21.3${i},-157.8${i}`),
      ].join("\n"),
      routes: [
        "route_id,route_short_name,route_long_name,route_type",
        "R1,1,Kalihi,3",
        "R2,2,Waikiki,3",
        "R3,3,Saturday,3",
        "RL,,Skyline,2",
      ].join("\n"),
      trips: trips.join("\n"),
      stop_times: times.join("\n"),
      calendar: [
        "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date",
        "WK,1,1,1,1,1,0,0,20260101,20261231",
        "SAT,0,0,0,0,0,1,0,20260101,20261231",
      ].join("\n"),
    };
  }

  describe("stopFrequencies", () => {
    const byStop = Object.fromEntries(stopFrequencies(feed(), { date: WED }).map((s) => [s.stop_id, s]));

    it("counts only bus stops served in the peak, by boarding", () => {
      expect(Object.keys(byStop).sort()).toEqual(["A", "B", "C"]);
    });

    it("finds a stop one route serves every 15 minutes", () => {
      expect(byStop.A).toMatchObject({
        name: "Stop A",
        best_route: "1",
        route_per_hour: 4,
        combined_per_hour: 4,
        frequent_route: true,
        frequent_combined: true,
      });
      expect(byStop.A.lat).toBeCloseTo(21.3, 6);
    });

    it("lets two half-hourly routes pass only the combined rule", () => {
      expect(byStop.B).toMatchObject({ route_per_hour: 2, combined_per_hour: 4, frequent_route: false, frequent_combined: true });
    });

    it("judges a stop by its quietest peak hour", () => {
      expect(byStop.C).toMatchObject({ route_per_hour: 3, combined_per_hour: 3, frequent_route: false, frequent_combined: false });
    });

    it("follows the peak window and the threshold it is given", () => {
      const wide = Object.fromEntries(stopFrequencies(feed(), { date: WED, peak: [6, 10] }).map((s) => [s.stop_id, s]));
      expect(wide.N.combined_per_hour).toBe(0);
      expect(wide.A.frequent_route).toBe(false); // no buses at 6 or 9
      const lenient = Object.fromEntries(stopFrequencies(feed(), { date: WED, min_per_hour: 3 }).map((s) => [s.stop_id, s]));
      expect(lenient.C.frequent_route).toBe(true);
    });

    // the same feed with an afternoon:
    //   D  routes 1 and 2 each every 30 min, 3 to 6 PM   frequent in the afternoon
    //   E  4 buses at 7 AM and at 3 PM only               one good hour in each: never
    //   A  morning only, as above; also every 15 min 3 to 6 PM on route 1
    function withAfternoon(): GtfsTables {
      const f = feed();
      const trips = [f.trips];
      const times = [f.stop_times];
      let n = 0;
      const add = (route: string, stop: string, h: number, m: number) => {
        const id = `pm${++n}`;
        const t = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
        trips.push(`${route},WK,${id}`);
        times.push(`${id},${t},${t},${stop},1,0`);
      };
      for (const h of [15, 16, 17]) {
        for (const m of [0, 30]) {
          add("R1", "D", h, m);
          add("R2", "D", h, m + 5);
        }
        for (const m of [0, 15, 30, 45]) add("R1", "A", h, m);
      }
      for (const h of [7, 15]) for (const m of [0, 15, 30, 45]) add("R1", "E", h, m);
      return {
        ...f,
        stops: `${f.stops}\nD,Stop D,21.4,-157.9\nE,Stop E,21.5,-157.9`,
        trips: trips.join("\n"),
        stop_times: times.join("\n"),
      };
    }

    describe("either peak", () => {
      const either = Object.fromEntries(stopFrequenciesEitherPeak(withAfternoon(), { date: WED }).map((s) => [s.stop_id, s]));

      it("counts a stop frequent in the afternoon alone, or the morning alone", () => {
        expect(either.D).toMatchObject({ route_per_hour: 2, combined_per_hour: 4, frequent_route: false, frequent_combined: true, combined_peaks: ["15-18"] });
        expect(either.B).toMatchObject({ frequent_combined: true, combined_peaks: ["7-9"] });
        expect(either.A.combined_peaks).toEqual(["7-9", "15-18"]);
      });

      it("never mixes hours across the two peaks", () => {
        expect(either.E).toMatchObject({ frequent_route: false, frequent_combined: false, combined_peaks: [] });
        expect(either.C.frequent_combined).toBe(false);
      });

      it("only adds stops to the morning rule, and equals it with one peak", () => {
        const morning = stopFrequencies(withAfternoon(), { date: WED });
        for (const s of morning.filter((m) => m.frequent_combined)) expect(either[s.stop_id].frequent_combined).toBe(true);
        const one = stopFrequenciesEitherPeak(withAfternoon(), { date: WED, peaks: [[7, 9]] });
        expect(one.map(({ combined_peaks: _, ...s }) => s)).toEqual(morning);
      });
    });

    it("runs Saturday service on a Saturday", () => {
      const sat = stopFrequencies(feed(), { date: "2026-11-21" });
      expect(sat.map((s) => s.stop_id)).toEqual(["S"]);
      expect(sat[0].frequent_route).toBe(true);
    });
  });
});

describe("transit-scripts", () => {
  // The steps that place transit stops and parcels for the TOD scenario without
  // the State's map service or a GTFS feed: parcel centroids from a local file
  // (scripts/transit-distances.mjs --centroids), stops counted by hand from
  // timetables (scripts/bus-stops.mjs --extra) and the neighbor-island map
  // files (scripts/add-map-transit.mjs).


  // a stop in Hilo and one in Kahului; parcels at set distances from them
  const HILO: MajorStop = { kind: "bus", id: "heleon-100", name: "Mo'oheau Bus Terminal", lat: 19.7238, lon: -155.0848, locality: "hi-hawaii" };
  const KAHULUI: MajorStop = { kind: "bus", id: "mauibus-1", name: "Kahului Transit Center", lat: 20.8893, lon: -156.4729, locality: "hi-maui" };
  // about `mi` miles north of a stop (1° of latitude is about 69.1 miles)
  const north = (s: MajorStop, mi: number) => ({ lat: s.lat + mi / 69.1, lon: s.lon });

  describe("parcel centroids from a local file (--centroids)", () => {
    it("reads tmk, lat and lon rows, skipping blank lines", () => {
      const text = "tmk,lat,lon\r\n323016004,19.7300000,-155.0900000\r\n\r\n221005001,20.8900000,-156.4700000\r\n";
      expect(parseCentroids(text)).toEqual([
        { tmk: "323016004", lat: 19.73, lon: -155.09 },
        { tmk: "221005001", lat: 20.89, lon: -156.47 },
      ]);
    });

    it("keeps a parcel within ½ mile of a stop in its own county, with that stop", () => {
      const near = parcelsNearStops(
        [
          { tmk: "300000001", ...north(HILO, 0.3) }, // Hawaiʻi County, near Hilo's stop
          { tmk: "300000002", ...north(HILO, 0.7) }, // too far
          { tmk: "200000001", ...north(HILO, 0.1) }, // a Maui TMK: Hilo's stop is not its county's
          { tmk: "200000002", ...north(KAHULUI, 0.2) },
        ],
        [HILO, KAHULUI]
      );
      expect([...near.keys()].sort()).toEqual(["200000002", "300000001"]);
      const hilo = near.get("300000001")!;
      expect(hilo.locality).toBe("hi-hawaii");
      expect(hilo.near.point.id).toBe("heleon-100");
      expect(hilo.near.distance_mi).toBeCloseTo(0.3, 2);
      expect(hilo.station).toBeNull(); // stations are Honolulu's only
    });

    it("finds Honolulu's nearest station too, and follows the radius it is given", () => {
      const stops = railStops({ asOf: "2031-12-31" });
      const s = stops[0];
      const p = { tmk: "100000001", ...north(s as MajorStop, 0.2) };
      expect(parcelsNearStops([p], stops).get("100000001")?.station?.distance_mi).toBeCloseTo(0.2, 2);
      expect(parcelsNearStops([p], stops, { radius_mi: 0.1 }).size).toBe(0);
    });

    it("gives the same distance as the centroid of a parcel's ring", () => {
      // a 100 m square north of the stop, as the map service returns it
      const d = 0.0009;
      const ring = [[HILO.lon, HILO.lat + 0.004], [HILO.lon + d, HILO.lat + 0.004], [HILO.lon + d, HILO.lat + 0.004 + d], [HILO.lon, HILO.lat + 0.004 + d], [HILO.lon, HILO.lat + 0.004]];
      const c = ringCentroid(ring);
      const near = parcelsNearStops([{ tmk: "300000003", ...c }], [HILO]).get("300000003")!;
      expect(near.near.distance_mi).toBeCloseTo(distanceMi(c.lat, c.lon, HILO.lat, HILO.lon), 9);
    });
  });

  describe("stops counted by hand from timetables (--extra)", () => {
    it("the Hele-On file has the stop table's columns and Hilo's terminal", () => {
      const rows = handCountedStops(readFileSync("scripts/inputs/heleon_peak_stops.csv", "utf8"));
      expect(rows).toHaveLength(1);
      expect(Object.keys(rows[0])).toEqual([...STOP_FREQUENCY_COLUMNS]);
      expect(rows[0]).toMatchObject({ locality: "hi-hawaii", stop_id: "100", frequent_route: "false", frequent_combined: "true", combined_peaks: "7-9" });
    });

    it("drops extra columns and keeps quoted commas", () => {
      const head = [...STOP_FREQUENCY_COLUMNS, "source"].join(",");
      const row = 'x-1,x,hi-hawaii,1,"Stop, Hilo",19.7,-155.1,11,1,4,false,true,7-9,2026-11-18,"notes, with commas"';
      expect(handCountedStops(`${head}\n${row}\n`)[0]).toMatchObject({ name: "Stop, Hilo", schedule_date: "2026-11-18" });
      expect(handCountedStops(`${head}\n${row}\n`)[0]).not.toHaveProperty("source");
    });

    it("refuses a file missing a column", () => {
      expect(() => handCountedStops("id,name\nx,y\n")).toThrow(/missing columns: agency/);
    });
  });

  describe("the neighbor-island map files (add-map-transit.mjs)", () => {
    const distances = readCsv(
      [
        "tmk,locality,lat,lon,transit_distance_mi,stop_kind,stop_id,stop_name",
        "323016004,hi-hawaii,19.73,-155.09,0.31249,bus,heleon-100,Mo'oheau Bus Terminal (329 Kamehameha Ave)",
        '221005001,hi-maui,20.89,-156.47,0.6,bus,mauibus-1,"Kahului Transit Center, Bay 2"',
        "111001001,hi-honolulu,21.3,-157.9,0.1,rail,rail-1,Kualakai",
      ].join("\n")
    );

    it("takes neighbor-island parcels within ½ mile, never Honolulu's", () => {
      const near = nearStops(distances);
      expect([...near.entries()]).toEqual([["323016004", [0.312, "Mo'oheau Bus Terminal (329 Kamehameha Ave)"]]]);
      expect(nearStops(distances, 1).get("221005001")).toEqual([0.6, "Kahului Transit Center, Bay 2"]);
    });

    it("sets the distance and hub on rows within reach and clears stale ones", () => {
      const rows = [
        { tmk: "323016004", zone_class: "RM-1" },
        { tmk: "323016005", zone_class: "RM-1", transit_distance_mi: 0.2, transit_stop: "old" },
      ];
      const { rows: out, hits } = withTransit(rows, nearStops(distances));
      expect(hits).toBe(1);
      expect(out[0]).toEqual({ tmk: "323016004", zone_class: "RM-1", transit_distance_mi: 0.312, transit_stop: "Mo'oheau Bus Terminal (329 Kamehameha Ave)" });
      expect(out[1]).toEqual({ tmk: "323016005", zone_class: "RM-1" });
    });
  });

  describe("the neighbor islands' transit hubs (Act 159 TOD areas)", () => {
    it("one open hub per neighbor-island county, none in Honolulu", () => {
      const counties = NEIGHBOR_ISLAND_HUBS.map((h) => h.locality).sort();
      expect(counties).toEqual(["hi-hawaii", "hi-kauai", "hi-maui"]);
    });

    it("each sits in its county's town: Kahului, Līhuʻe and Hilo", () => {
      const at = Object.fromEntries(NEIGHBOR_ISLAND_HUBS.map((h) => [h.id, h]));
      // within a mile of each town's center
      expect(distanceMi(at["hub-kahului"].lat, at["hub-kahului"].lon, 20.8893, -156.4729)).toBeLessThan(1);
      expect(distanceMi(at["hub-lihue"].lat, at["hub-lihue"].lon, 21.9789, -159.3711)).toBeLessThan(1);
      expect(distanceMi(at["hub-hilo"].lat, at["hub-hilo"].lon, 19.7241, -155.0868)).toBeLessThan(1);
    });

    it("reach only their own county's parcels", () => {
      const hilo = NEIGHBOR_ISLAND_HUBS.find((h) => h.id === "hub-hilo")!;
      const near = parcelsNearStops(
        [
          { tmk: "300000001", lat: hilo.lat + 0.003, lon: hilo.lon },
          { tmk: "100000001", lat: hilo.lat + 0.003, lon: hilo.lon }, // a Honolulu TMK
        ],
        NEIGHBOR_ISLAND_HUBS
      );
      expect([...near.keys()]).toEqual(["300000001"]);
      expect(near.get("300000001")!.near.point.id).toBe("hub-hilo");
    });
  });

  describe("the TOD scenario's neighbor-island stops: hubs and all-routes stops", () => {
    const frequency = [
      { id: "mauibus-1", name: "Pi'ilani Village", lat: "20.75", lon: "-156.45", locality: "hi-maui", frequent_combined: "true" },
      { id: "mauibus-2", name: "Quiet stop", lat: "20.8", lon: "-156.4", locality: "hi-maui", frequent_combined: "false" },
      { id: "thebus-1", name: "Kapiolani", lat: "21.29", lon: "-157.84", locality: "hi-honolulu", frequent_combined: "true" },
    ];

    it("are every hub, the neighbor-island all-routes stops and the corridor, never Honolulu's", () => {
      const ids = [...new Set(todScenarioStops(frequency).map((s) => s.id))];
      expect(ids).toEqual([...NEIGHBOR_ISLAND_HUBS.map((h) => h.id), "mauibus-1", "pilot-kaahumanu", "pilot-ane-keohokalole"]);
    });

    it("give a parcel the nearer of a hub and an all-routes stop", () => {
      // without the Kaʻahumanu corridor, which runs past the Kahului hub
      const stops = todScenarioStops(frequency).filter((s) => !s.id.startsWith("pilot-"));
      const near = parcelsNearStops(
        [
          { tmk: "200000001", lat: 20.7505, lon: -156.45 }, // by Piʻilani Village
          { tmk: "200000002", lat: 20.8885, lon: -156.4714 }, // by the Kahului hub
        ],
        stops
      );
      expect(near.get("200000001")!.near.point.id).toBe("mauibus-1");
      expect(near.get("200000002")!.near.point.id).toBe("hub-kahului");
    });
  });

  describe("the neighbor islands' TOD Pilot Areas (OPSD study, 2022)", () => {
    it("the Kaʻahumanu Avenue corridor runs about 2.5 miles, Wailuku to Kahului", () => {
      let mi = 0;
      for (let i = 1; i < KAAHUMANU_CORRIDOR.length; i++) {
        const [a, b] = [KAAHUMANU_CORRIDOR[i - 1], KAAHUMANU_CORRIDOR[i]];
        mi += distanceMi(a[0], a[1], b[0], b[1]);
      }
      expect(mi).toBeGreaterThan(2.4);
      expect(mi).toBeLessThan(2.7);
    });

    it("Ane Keohokalole Highway runs about 2.9 miles, Palani Road to Hina Lani Street", () => {
      let mi = 0;
      for (let i = 1; i < ANE_KEOHOKALOLE_CORRIDOR.length; i++) {
        const [a, b] = [ANE_KEOHOKALOLE_CORRIDOR[i - 1], ANE_KEOHOKALOLE_CORRIDOR[i]];
        mi += distanceMi(a[0], a[1], b[0], b[1]);
      }
      expect(mi).toBeGreaterThan(2.8);
      expect(mi).toBeLessThan(3.1);
      // a parcel by Kealakehe High School, mid-corridor, is in, under Hawaiʻi County
      const mid = ANE_KEOHOKALOLE_CORRIDOR[8];
      const hit = parcelsNearStops([{ tmk: "300000010", lat: mid[0], lon: mid[1] + 0.004 }], corridorStops()).get("300000010")!;
      expect(hit.near.point.id).toBe("pilot-ane-keohokalole");
      expect(hit.locality).toBe("hi-hawaii");
    });

    it("its points are close enough together to stand for the line", () => {
      const pts = corridorStops();
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].id !== pts[i - 1].id) continue; // the next corridor starts
        expect(distanceMi(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon)).toBeLessThan(0.025);
      }
    });

    it("a parcel ½ mile north of the avenue is in, one a mile north is not", () => {
      const mid = KAAHUMANU_CORRIDOR[6]; // on Kaʻahumanu Avenue
      const near = parcelsNearStops(
        [
          { tmk: "200000001", lat: mid[0] + 0.45 / 69.05, lon: mid[1] },
          { tmk: "200000002", lat: mid[0] + 1 / 69.05, lon: mid[1] },
        ],
        corridorStops()
      );
      expect([...near.keys()]).toEqual(["200000001"]);
      expect(near.get("200000001")!.near.point.id).toBe("pilot-kaahumanu");
    });

    it("the Līhuʻe Town Core outline holds about the study's 195 acres", () => {
      // shoelace area in square miles, then acres
      const r = LIHUE_TOWN_CORE.ring;
      const lat0 = r[0][0];
      const x = (lon: number) => lon * 69.17 * Math.cos((lat0 * Math.PI) / 180);
      const y = (lat: number) => lat * 69.05;
      let a = 0;
      for (let i = 0; i < r.length - 1; i++) a += x(r[i][1]) * y(r[i + 1][0]) - x(r[i + 1][1]) * y(r[i][0]);
      const acres = (Math.abs(a) / 2) * 640;
      expect(acres).toBeGreaterThan(175);
      expect(acres).toBeLessThan(215);
    });

    it("a parcel inside the Town Core is in the area at distance 0, even with no stop near", () => {
      const eiwa = NEIGHBOR_ISLAND_HUBS.find((h) => h.id === "hub-lihue")!;
      expect(inRing(eiwa.lat, eiwa.lon, LIHUE_TOWN_CORE.ring)).toBe(true);
      // the north arm along Kūhiō Highway, past ½ mile from the transit center
      const north = { tmk: "400000001", lat: 21.984, lon: -159.3666 };
      expect(distanceMi(north.lat, north.lon, eiwa.lat, eiwa.lon)).toBeGreaterThan(0.5);
      const hit = parcelsNearStops([north], [], { areas: TOD_SCENARIO_AREAS }).get("400000001")!;
      expect(hit.near.distance_mi).toBe(0);
      expect(hit.near.point.id).toBe("pilot-lihue");
      // a Maui TMK at the same spot is not in Kauaʻi's area
      expect(parcelsNearStops([{ ...north, tmk: "200000009" }], [], { areas: TOD_SCENARIO_AREAS }).size).toBe(0);
    });
  });
});
