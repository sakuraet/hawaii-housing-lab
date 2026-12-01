"""Every parcel's centroid in WGS84 from the local statewide parcel layer, for
scripts/transit-distances.mjs --centroids, in place of querying the State's
parcel map service (which often fails the large queries the script sends).

The layer is the one scripts/fetch_data.py downloads and cleans
(data/gis/parcels/parcels_clean.gpkg, EPSG:3750); the map service serves the
same parcels. A parcel's point is its first polygon's outer-ring centroid,
by the shoelace formula of ringCentroid (src/scenarios/transit.ts), computed
on the ring's longitudes and latitudes as the script does on the service's.

Usage (from the repo root):
    python scripts/parcel-centroids.py [--gpkg data/gis/parcels/parcels_clean.gpkg]
        [--out data/parcel_centroids.csv]

Needs shapely and pyproj.
"""

import argparse
import csv
import sqlite3

import numpy as np
import shapely
from pyproj import Transformer

# GeoPackage geometry header: 8 bytes, then an envelope sized by flag bits 1-3
ENVELOPE_BYTES = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}


def ring_centroid(lonlat):
    """(lat, lon) of a closed ring, as ringCentroid in src/scenarios/transit.ts"""
    x0, y0 = lonlat[0]
    x = lonlat[:, 0] - x0
    y = lonlat[:, 1] - y0
    xi, yi, xj, yj = x[:-1], y[:-1], x[1:], y[1:]
    cross = xi * yj - xj * yi
    a = cross.sum()
    if abs(a) < 1e-18:
        return lonlat[:, 1].mean(), lonlat[:, 0].mean()
    return y0 + ((yi + yj) * cross).sum() / (3 * a), x0 + ((xi + xj) * cross).sum() / (3 * a)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gpkg", default="data/gis/parcels/parcels_clean.gpkg")
    ap.add_argument("--out", default="data/parcel_centroids.csv")
    args = ap.parse_args()

    con = sqlite3.connect(args.gpkg)
    (srs,) = con.execute("select srs_id from gpkg_geometry_columns where table_name = 'parcels'").fetchone()
    to_wgs84 = Transformer.from_crs(srs, 4326, always_xy=True)
    n = 0
    with open(args.out, "w", newline="", encoding="utf8") as f:
        w = csv.writer(f)
        w.writerow(["tmk", "lat", "lon"])
        for tmk, blob in con.execute("select TMK_txt, geom from parcels"):
            if tmk is None or blob is None:
                continue
            g = shapely.from_wkb(bytes(blob[8 + ENVELOPE_BYTES[(blob[3] >> 1) & 7]:]))
            if g.is_empty:
                continue
            poly = g.geoms[0] if g.geom_type == "MultiPolygon" else g
            if poly.geom_type != "Polygon":
                continue
            xs, ys = np.asarray(poly.exterior.coords).T[:2]
            lon, lat = to_wgs84.transform(xs, ys)
            clat, clon = ring_centroid(np.column_stack([lon, lat]))
            w.writerow([tmk, f"{clat:.7f}", f"{clon:.7f}"])
            n += 1
    print(f"{n} parcel centroids written to {args.out}")


if __name__ == "__main__":
    main()
