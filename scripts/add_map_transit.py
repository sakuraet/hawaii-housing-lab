"""Add each parcel's distance to the nearest major transit stop to the
neighbor-island map files, for the tool's TOD scenario.

In the tool, Honolulu's TOD scenario runs the city's own TOD rules in its TOD
special districts, so its map files are left as they are. Maui, Hawaiʻi and
Kauaʻi have no such rules; there the TOD scenario applies the benchmark TOD
rule (src/scenarios/tod.ts) within ½ mile of a major stop. No neighbor-island
bus route runs every 15 minutes, so the stops are those where all routes
together do (the all-routes rule), from scripts/transit-distances.mjs
--bus-rule combined.

Input:  data/transit_distances_combined.csv      (transit-distances.mjs)
        web/public/data/parcels-<county>.json    (export_map.py)
Output: the same map files, each row within reach given transit_distance_mi
        and transit_stop (the stop's name); other rows have neither.

Usage (from the repo root, after export_map.py and the distance step):
    python scripts/add_map_transit.py [--distances data/transit_distances_combined.csv]
"""

import argparse
import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import MAP_DATA  # noqa: E402

COUNTIES = ["hi-maui", "hi-hawaii", "hi-kauai"]
RADIUS_MI = 0.5


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--distances", default="data/transit_distances_combined.csv")
    args = ap.parse_args()

    near = {}
    with open(args.distances, encoding="utf8") as f:
        for r in csv.DictReader(f):
            d = float(r["transit_distance_mi"])
            if r["locality"] in COUNTIES and d <= RADIUS_MI:
                near[r["tmk"]] = (round(d, 3), r["stop_name"])

    for county in COUNTIES:
        path = MAP_DATA / f"parcels-{county}.json"
        rows = json.loads(path.read_text(encoding="utf8"))
        hits = 0
        for row in rows:
            row.pop("transit_distance_mi", None)
            row.pop("transit_stop", None)
            hit = near.get(row["tmk"])
            if hit:
                row["transit_distance_mi"], row["transit_stop"] = hit
                hits += 1
        path.write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        print(f"{path.name}: {hits:,} of {len(rows):,} parcels within {RADIUS_MI} mi of a major stop")


if __name__ == "__main__":
    main()
