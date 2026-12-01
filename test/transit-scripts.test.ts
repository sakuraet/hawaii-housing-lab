// The steps that place transit stops and parcels for the TOD scenario without
// the State's map service or a GTFS feed: parcel centroids from a local file
// (scripts/transit-distances.mjs --centroids), stops counted by hand from
// timetables (scripts/bus-stops.mjs --extra) and the neighbor-island map
// files (scripts/add-map-transit.mjs).

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { handCountedStops, STOP_FREQUENCY_COLUMNS } from "../src/scenarios/gtfs";
import {
  distanceMi,
  NEIGHBOR_ISLAND_HUBS,
  parcelsNearStops,
  parseCentroids,
  railStops,
  ringCentroid,
  todScenarioStops,
  type MajorStop,
} from "../src/scenarios/transit";
// @ts-expect-error: a plain JavaScript script, tested for its exports
import { nearStops, readCsv, withTransit } from "../scripts/add-map-transit.mjs";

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
    expect(rows[0]).toMatchObject({ locality: "hi-hawaii", stop_id: "100", frequent_route: "false", frequent_combined: "true" });
  });

  it("drops extra columns and keeps quoted commas", () => {
    const head = [...STOP_FREQUENCY_COLUMNS, "source"].join(",");
    const row = 'x-1,x,hi-hawaii,1,"Stop, Hilo",19.7,-155.1,11,1,4,false,true,2026-11-18,"notes, with commas"';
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

  it("are every hub plus the neighbor-island all-routes stops, never Honolulu's", () => {
    const ids = todScenarioStops(frequency).map((s) => s.id);
    expect(ids).toEqual([...NEIGHBOR_ISLAND_HUBS.map((h) => h.id), "mauibus-1"]);
  });

  it("give a parcel the nearer of a hub and an all-routes stop", () => {
    const stops = todScenarioStops(frequency);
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
