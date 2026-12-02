// Skyline stations and distance to them (src/scenarios/transit.ts): the
// station table, which stations a horizon counts, distances, precincts and
// parcel centroids.

import { describe, expect, it } from "vitest";

import {
  distanceMi,
  isOpen,
  localityOfTmk,
  nearestOf,
  nearestStation,
  railStops,
  ringCentroid,
  SEGMENT_OPENS,
  SKYLINE_STATIONS,
  stationsFor,
  todPrecinct,
  TOD_CORE_MI,
  TOD_THRESHOLD_MI,
  withinTod,
} from "../src/scenarios/transit";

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
