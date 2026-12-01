// Frequent bus stops from GTFS (src/scenarios/gtfs.ts): reading the tables,
// which services run on a date, and the peak frequency rules, on a small
// made-up feed.

import { describe, expect, it } from "vitest";

import { activeServiceIds, parseCsv, stopFrequencies, type GtfsTables } from "../src/scenarios/gtfs";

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

  it("runs Saturday service on a Saturday", () => {
    const sat = stopFrequencies(feed(), { date: "2026-11-21" });
    expect(sat.map((s) => s.stop_id)).toEqual(["S"]);
    expect(sat[0].frequent_route).toBe(true);
  });
});
