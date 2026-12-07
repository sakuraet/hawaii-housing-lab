"""Build the tool's Oahu parcel files from public data, into data/oahu/.

The Honolulu view reads three files: parcels-bill6.json (the parcels the Baseline, Parking and Fees
scenarios run), parcels-tod.json (the TOD parcels and their district fields) and parcel-shapes.json
(lot outlines). UHERO built the ones the tool ships with; this script rebuilds them from the City and
County of Honolulu's open data layers, following the rules of UHERO's build, so they can be checked
against UHERO's (scripts/compare-oahu.mjs) before they replace them. It writes to data/oahu/, not to
web/public/data/.

Inputs:
  data/gis/oahu_*/                          the City's parcels, zoning, plan areas, State Land Use
                                            districts, TOD special districts, plan areas and zoning maps,
                                            lot addresses and recorded lot areas (fetch_data.py
                                            OAHU_LAYERS; this script downloads any that are missing)
  data/gis/height_honolulu/                 the City's zoning map height limits (build_data.py step 1)
  data/assessed_2026.tsv                    the 2026 assessment rolls (scripts/fetch-assessments.mjs)
  scripts/inputs/zone_heights.csv           each district's height limit (as export_parcels.py)
  src/scenarios/transit.ts                  the Skyline stations

Rules (each "in" means at least MIN_SHARE, 25%, of the lot's area, as in UHERO's build):
  lots            the City's parcels in its 2026 assessment roll, leaving out those its records name as
                  roadways, walkways, landscaping or streams (NOT_A_LOT)
  parcels-bill6   lots in an apartment, apartment mixed-use, business mixed-use or Waikiki apartment
                  district (BASE_ZONES; the one of these covering the most of the lot is its zone), of at
                  least MIN_LOT_SQFT, or WAIKIKI_MIN_LOT_SQFT in Waikiki's apartment precincts
  parcels-tod     lots in a district TOD can put housing on (TOD_ZONES, LUO 21-9.100-5(b)(5); the
                  business and industrial districts first) and in a TOD area: an adopted or the proposed
                  special district, a neighborhood TOD plan area, or, except for industrial lots, within
                  half a mile of a station
  lot_sqft        the lot's recorded area in the City's real property records, or its area on the
                  City's parcel layer where none is recorded
  height          the first number of the City's height map label covering most of the lot, else the
                  district's height from zone_heights.csv (export_parcels.heights)
  lat, lng        a point inside the lot (as export_map.py)
  address         the lot's street address in the City's real property records, in title case
  region          the development plan area covering most of the lot, grouped as REGION
  parking_exempt  LUO 21-6.20(a), no off-street parking: in the Primary Urban Center or Ewa plan areas,
                  in a TOD special district (adopted or proposed), or within half a mile of a station
  tod_regime      "pdt" in a special district or anywhere in a station area that has one
                  (PLANS_WITH_DISTRICTS), "ipdt" elsewhere
  station_area    the special district's neighborhood plan, else the plan area the lot is in or nearest
                  (a key of TOD_PLAN_STANDARDS in the engine)
  tod_precinct    "core" within a quarter mile of a Skyline station, measured from the lot's edge; "tiz"
  slu_urban       at least URBAN_SHARE of the lot in the State Land Use urban district
  tod_map_bonus_height
                  PD-T only: the highest TOD zoning map height on any part of the lot, its bracketed
                  figure where it has one ("60' (150')" is 150 ft); where no TOD zoning map covers the
                  lot, the bracketed figure of the City's height map

Corrections: scripts/inputs/oahu_corrections.csv lists lots the rules above treat differently from UHERO's
files, one row per lot and file (bill6 or tod), each with its reason. "include" puts the lot in that file
with the zone given; "exclude" leaves it out. They are applied after the rules; --no-corrections builds
without them. A lot the City no longer maps (a retired or subdivided TMK) cannot be added.

assessed_value and existing_units are added afterwards, as for the other counties:
  node scripts/add-map-pdev-fields.mjs data/oahu

Outputs, in data/oahu/ (git ignores data/):
  parcels-bill6.json, parcels-tod.json, parcel-shapes.json   the tool's format, 8-digit TMKs
  oahu_parcels.csv                                           every lot kept, with its shares, for review

Usage: python scripts/build_oahu.py [--no-corrections]
       (after build_data.py and node scripts/fetch-assessments.mjs)
"""
import json
import re
import sys
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import CRS, DATA, GIS, INPUTS, ROOT, SQFT_PER_ACRE, polygonal  # noqa: E402
from export_map import outline  # noqa: E402
from export_parcels import heights  # noqa: E402
from fetch_data import OAHU_LAYERS, get_features  # noqa: E402
from join_zoning import areas_by, grid_split  # noqa: E402

OUT = DATA / "oahu"
MIN_SHARE = 0.25
URBAN_SHARE = 0.98          # "entirely" in the urban district, allowing for edge slivers
MIN_LOT_SQFT = 500
SLIVER = 0.01               # a share of a lot too small to count (edge slivers between layers)
# the Waikiki Special District's apartment precincts: lots of at least 10,000 sq ft, as UHERO's files
WAIKIKI_ZONES = ["Apart", "ApartMix"]
WAIKIKI_MIN_LOT_SQFT = 10000
INDUSTRIAL_ZONES = ["I-1", "I-2", "I-3", "IMX-1"]
BUSINESS_ZONES = ["B-1", "B-2", "BMX-3", "BMX-4"] + INDUSTRIAL_ZONES
# lots the City's records name as roads, walkways, landscaping or streams: no building site
NOT_A_LOT = r"(?i)\broadway\b|ped(?:estrian)? access|walkway|landscape|planting|\bstream\b|\(access\)"
SQFT_PER_SQM = 10.763910417
M_PER_MI = 1609.344
SIMPLIFY_M = 1.0

BASE_ZONES = ["A-1", "A-2", "A-3", "AMX-1", "AMX-2", "AMX-3", "BMX-3", "BMX-4", "Apart", "ApartMix"]
# TOD_ELIGIBLE_DISTRICTS in src/calculations/calc-shared.ts
TOD_ZONES = ["A-1", "A-2", "A-3", "AMX-1", "AMX-2", "AMX-3", "B-1", "B-2", "BMX-3", "BMX-4", "Resort",
             "ResCom", "ResMix", "I-1", "I-2", "I-3", "IMX-1"]
REGION = {"PRIMARY URBAN CENTER": "south", "EAST HONOLULU": "south", "KOOLAUPOKO": "east",
          "NORTH SHORE": "north", "KOOLAULOA": "north", "CENTRAL OAHU": "central", "EWA": "west",
          "WAIANAE": "west"}
PARKING_EXEMPT_AREAS = {"PRIMARY URBAN CENTER", "EWA"}
# adopted special districts by neighborhood plan (the layer's neighborhood_area)
NEIGHBORHOOD = {"1": "East Kapolei", "2": "Waipahu", "3": "Aiea-Pearl City", "4": "Halawa"}
# plan areas whose stations have an adopted special district: no IPD-T there (21-9.100-5(b)(6))
PLANS_WITH_DISTRICTS = {"Waipahu", "Aiea-Pearl City", "Halawa"}


def layer(name: str) -> gpd.GeoDataFrame:
    path = GIS / name / f"{name}.geojson"
    if not path.exists():
        get_features(name)
    return gpd.read_file(path)


def polygons(name: str) -> gpd.GeoDataFrame:
    g = layer(name)
    g = g[g.geometry.notna()].to_crs(CRS)
    g["geometry"] = shapely.make_valid(g.geometry.values)
    return grid_split(g.reset_index(drop=True))


def share_in(parcels: gpd.GeoDataFrame, area: np.ndarray, layer_: gpd.GeoDataFrame, key: str) -> pd.DataFrame:
    """Each parcel's largest `key` value and its share of the lot: DataFrame(value, share) by position."""
    a = areas_by(parcels, layer_, key)
    top = a.groupby("pi").head(1).set_index("pi")
    out = pd.DataFrame(index=range(len(parcels)))
    out["value"] = top["value"].reindex(out.index).fillna("").astype(str)
    out["share"] = (top["sqm"] / area[top.index]).reindex(out.index).fillna(0.0)
    return out


def stations() -> tuple[np.ndarray, np.ndarray]:
    """Skyline station points, from src/scenarios/transit.ts, in the parcels' CRS, and their FEIS names."""
    text = (ROOT / "src" / "scenarios" / "transit.ts").read_text(encoding="utf-8")
    rows = re.findall(r'feis_name: "([^"]+)", lat: (\d+\.\d+), lon: (-\d+\.\d+)', text)
    g = gpd.GeoSeries(gpd.points_from_xy([float(x) for _, _, x in rows], [float(y) for _, y, _ in rows]),
                      crs=4326)
    return g.to_crs(CRS).values, np.array([n for n, _, _ in rows])


def title_address(s: str) -> str:
    """'3370 SALT LAKE BLVD' -> '3370 Salt Lake Blvd'; '1ST' stays '1st'."""
    t = " ".join(s.split()).title()
    return re.sub(r"(\d)([A-Z])", lambda m: m.group(1) + m.group(2).lower(), t)


def apply_corrections(p: pd.DataFrame, in_base: pd.Series, in_tod: pd.Series) -> None:
    """Apply scripts/inputs/oahu_corrections.csv: put a lot in or out of a file, with the zone given."""
    fixes = pd.read_csv(INPUTS / "oahu_corrections.csv", dtype=str, keep_default_na=False)
    at = pd.Series(p.index, index=p["tmk"])
    for f in fixes.itertuples():
        if f.file not in ("bill6", "tod") or f.action not in ("include", "exclude"):
            raise ValueError(f"oahu_corrections.csv, {f.tmk}: file must be bill6 or tod, action include or exclude")
        if f.tmk not in at.index:
            print(f"correction {f.tmk}: not in the City's parcels, skipped")
            continue
        i = at[f.tmk]
        (in_base if f.file == "bill6" else in_tod).loc[i] = f.action == "include"
        if f.action == "include" and f.zone_class:
            p.loc[i, "zone_base" if f.file == "bill6" else "zone_tod"] = f.zone_class
        p.loc[i, "corrected"] = (p.loc[i, "corrected"] + f" {f.file}").strip()
    print(f"{len(fixes)} corrections from oahu_corrections.csv")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    for name in OAHU_LAYERS:
        if not (GIS / name / f"{name}.geojson").exists():
            get_features(name)

    # the City's parcels, one row per TMK (a lot drawn in pieces is joined)
    raw = layer("oahu_parcels")
    raw = raw[raw.geometry.notna() & raw["tmk8num"].notna()].to_crs(CRS)
    raw["geometry"] = shapely.make_valid(raw.geometry.values)
    raw["tmk"] = raw["tmk8num"].astype("int64").astype(str).str.zfill(8)
    parcels = raw[["tmk", "geometry"]].dissolve("tmk").reset_index()
    parcels["geometry"] = [polygonal(g) for g in parcels.geometry.values]
    parcels = parcels[~parcels.geometry.is_empty].reset_index(drop=True)
    area = shapely.area(parcels.geometry.values)
    p = pd.DataFrame({"tmk": parcels["tmk"]})
    p["tmk9"] = "1" + p["tmk"]
    # what export_parcels.heights reads: the county, the TMK's zone and section, the island
    p["county"], p["island"], p["cpa"] = "Honolulu", "OAH", ""
    p["zone"], p["section"] = p["tmk"].str[0], p["tmk"].str[1]
    print(f"{len(p):,} Oahu parcels")

    # zoning: each file's district is the one of its own zones covering the most of the lot; the TOD
    # file looks at the business and industrial districts first, as UHERO's did
    zoning = polygons("oahu_zoning")
    zoning["zone_class"] = zoning["zone_class"].fillna("").astype(str).str.strip()
    for key, zones in [("base", BASE_ZONES), ("tod_first", BUSINESS_ZONES), ("tod", TOD_ZONES)]:
        z = share_in(parcels, area, zoning[zoning["zone_class"].isin(zones)], "zone_class")
        p[f"zone_{key}"], p[f"share_{key}"] = z["value"], z["share"]
    first = p["share_tod_first"].ge(MIN_SHARE)
    p["zone_tod"] = p["zone_tod_first"].where(first, p["zone_tod"])
    p["share_tod"] = p["share_tod_first"].where(first, p["share_tod"])

    tod_adopted = polygons("oahu_tod_adopted")
    tod_proposed = polygons("oahu_tod_proposed")
    plans = polygons("oahu_tod_plans")
    plan_areas = polygons("oahu_plan_areas")
    plan_areas["community_name"] = plan_areas["community_name"].fillna("").str.strip()
    plan_areas = plan_areas[plan_areas["community_name"] != ""]
    land_use = polygons("oahu_land_use")
    land_use["lud"] = land_use["lud_code"].astype("Int64").astype(str)

    adopted = share_in(parcels, area, tod_adopted, "neighborhood_area")
    proposed = share_in(parcels, area, tod_proposed, "district_name")
    plan = share_in(parcels, area, plans, "tod_plan")
    # the plan area nearest each lot, for lots near a station but outside every plan boundary
    plan_shapes = plans.dissolve("tod_plan")
    near = np.stack([shapely.distance(parcels.geometry.values, g) for g in plan_shapes.geometry.values], axis=1)
    nearest_plan = plan_shapes.index.values[near.argmin(axis=1)]
    tod_zoning = pd.concat([polygons("oahu_tod_zoning_adopted"), polygons("oahu_tod_zoning_proposed")],
                           ignore_index=True)
    tod_zoning = tod_zoning[tod_zoning["to_map_height"].notna()]
    # the highest TOD zoning map height on any part of the lot (more than SLIVER of it): its bracketed
    # figure ("60' (150')" is 150 ft), or its only one, as in UHERO's files
    tz = areas_by(parcels, tod_zoning, "to_map_height")
    tz = tz[tz["sqm"] > SLIVER * area[tz["pi"].values]]
    label = tz["value"].astype(str).str.extract(r"(\d+)'?(?:\s*\((\d+))?")
    tz["ft"] = pd.to_numeric(label[1].fillna(label[0]), errors="coerce")
    tod_map_ft = tz.groupby("pi")["ft"].max().reindex(range(len(parcels)))
    dp = share_in(parcels, area, plan_areas, "community_name")
    urban = share_in(parcels, area, land_use[land_use["lud"] == "1"], "lud")
    p["adopted_share"], p["neighborhood"] = adopted["share"], adopted["value"]
    p["proposed_share"] = proposed["share"]
    p["plan_share"] = plan["share"]
    p["tod_plan"] = np.where(plan["share"].ge(MIN_SHARE), plan["value"], nearest_plan)
    p["tod_map_ft"] = tod_map_ft.values
    p["plan_area"], p["plan_area_share"] = dp["value"], dp["share"]
    p["urban_share"] = urban["share"]

    heights_layer = gpd.read_file(GIS / "height_honolulu" / "height_honolulu.geojson").to_crs(CRS)
    heights_layer = heights_layer[heights_layer.geometry.notna() & heights_layer["height_label"].notna()]
    heights_layer["height_label"] = heights_layer["height_label"].astype(str).str.strip()
    heights_layer["geometry"] = shapely.make_valid(heights_layer.geometry.values)
    heights_layer = grid_split(heights_layer.reset_index(drop=True))
    p["height_label"] = share_in(parcels, area, heights_layer, "height_label")["value"]

    points = parcels.geometry.representative_point()
    st, st_names = stations()
    # each lot's nearest station, measured from the lot's edge (0 if the station is on the lot)
    d = np.stack([shapely.distance(parcels.geometry.values, s) for s in st], axis=1) / M_PER_MI
    p["station"] = st_names[d.argmin(axis=1)]
    p["station_mi"] = d.min(axis=1).round(3)
    ll = points.to_crs(4326)
    p["lat"], p["lng"] = ll.y.round(6).values, ll.x.round(6).values
    # the lot's recorded area (square feet, or acres where only those are recorded), else its mapped area
    lots = layer("oahu_lot_areas").dropna(subset=["tmk"]).sort_values("taxyr").drop_duplicates("tmk", keep="last")
    recorded = lots["totsqft"].where(lots["totsqft"].fillna(0) > 0, lots["totacres"] * SQFT_PER_ACRE)
    recorded = recorded.where(recorded > 0).set_axis(lots["tmk"])
    p["mapped_sqft"] = np.round(area * SQFT_PER_SQM).astype(int)
    p["lot_sqft"] = p["tmk"].map(recorded).fillna(p["mapped_sqft"]).round().astype(int)

    addresses = layer("oahu_addresses")
    addresses = addresses.dropna(subset=["tmk", "merged_address"]).sort_values("taxyr")
    addr = addresses.drop_duplicates("tmk", keep="last").set_index("tmk")["merged_address"]
    p["address"] = p["tmk"].map(addr).fillna("").map(title_address)
    roll = pd.read_csv(DATA / "assessed_2026.tsv", sep="\t", dtype={"TMK": str}, usecols=["TMK"])
    p["in_roll"] = p["tmk9"].isin(set(roll["TMK"]))
    p["not_a_lot"] = p["address"].str.contains(NOT_A_LOT, regex=True)

    real = p["in_roll"] & ~p["not_a_lot"]
    min_lot = np.where(p["zone_base"].isin(WAIKIKI_ZONES), WAIKIKI_MIN_LOT_SQFT, MIN_LOT_SQFT)
    in_base = p["share_base"].ge(MIN_SHARE) & real & p["lot_sqft"].ge(min_lot)
    in_district = p["adopted_share"].ge(MIN_SHARE) | p["proposed_share"].ge(MIN_SHARE)
    # the TOD areas: the special districts, the neighborhood plan areas, and, as in UHERO's files, lots
    # within half a mile of a station outside them, except industrial ones
    near_station = p["station_mi"].le(0.5) & ~p["zone_tod"].isin(INDUSTRIAL_ZONES)
    in_area = in_district | p["plan_share"].ge(MIN_SHARE) | near_station
    # PD-T in a special district, and, as in UHERO's files, anywhere in a station area that has one
    # (its lots lose IPD-T, 21-9.100-5(b)(6)); IPD-T in the other station areas
    pdt = in_district | p["tod_plan"].isin(PLANS_WITH_DISTRICTS)
    in_tod = p["share_tod"].ge(MIN_SHARE) & real & in_area
    p["corrected"] = ""
    if "--no-corrections" not in sys.argv:
        apply_corrections(p, in_base, in_tod)
    keep = in_base | in_tod
    p, parcels = p[keep].reset_index(drop=True), parcels[keep.values].reset_index(drop=True)
    in_base, in_tod, pdt = in_base[keep].values, in_tod[keep].values, pdt[keep].values
    in_district = in_district[keep].values

    for key in ["base", "tod"]:
        ft, source = heights(p.assign(zone_label=p[f"zone_{key}"]))
        p[f"height_{key}"], p[f"height_source_{key}"] = ft.astype(int), source
    p["region"] = p["plan_area"].map(REGION).fillna("")
    p["parking_exempt"] = (p["plan_area"].isin(PARKING_EXEMPT_AREAS) & p["plan_area_share"].ge(MIN_SHARE)) \
        | in_district | p["station_mi"].le(0.5)
    p["tod_regime"] = np.where(in_tod, np.where(pdt, "pdt", "ipdt"), "")
    p["station_area"] = np.where(
        ~in_tod, "",
        np.where(p["adopted_share"].ge(MIN_SHARE), p["neighborhood"].map(NEIGHBORHOOD).fillna(""),
                 np.where(p["proposed_share"].ge(MIN_SHARE), "East Kapolei", p["tod_plan"])))
    p["tod_precinct"] = np.where(in_tod, np.where(p["station_mi"].le(0.25), "core", "tiz"), "")
    p["slu_urban"] = p["urban_share"].ge(URBAN_SHARE)
    # where no TOD zoning map covers the lot, the bracketed figure of the City's height map
    bonus = p["tod_map_ft"].fillna(pd.to_numeric(p["height_label"].str.extract(r"\((\d+)")[0], errors="coerce"))
    p["tod_map_bonus_height"] = bonus.where(p["tod_regime"].eq("pdt"))

    def row(r, tod: bool) -> dict:
        zone, height = (r.zone_tod, r.height_tod) if tod else (r.zone_base, r.height_base)
        d = {"tmk": r.tmk, **({"address": r.address} if r.address else {}), "zone_class": zone,
             "lot_sqft": int(r.lot_sqft), "height": int(height), "lat": float(r.lat), "lng": float(r.lng),
             **({"region": r.region} if r.region else {})}
        if tod:
            d.update(tod_regime=r.tod_regime, station_area=r.station_area, tod_precinct=r.tod_precinct,
                     slu_urban=bool(r.slu_urban))
            if not np.isnan(r.tod_map_bonus_height):
                d["tod_map_bonus_height"] = int(r.tod_map_bonus_height)
        else:
            d["parking_exempt"] = bool(r.parking_exempt)
        return d

    OUT.mkdir(parents=True, exist_ok=True)
    base_rows = [row(r, False) for r in p[in_base].itertuples()]
    tod_rows = [row(r, True) for r in p[in_tod].itertuples()]
    lines = parcels.geometry.simplify(SIMPLIFY_M, preserve_topology=True).to_crs(4326)
    shapes = [[t, outline(g)] for t, g in zip(p["tmk"], lines.values)]
    for name, data in [("parcels-bill6.json", base_rows), ("parcels-tod.json", tod_rows),
                       ("parcel-shapes.json", shapes)]:
        with open(OUT / name, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        print(f"{name}: {len(data):,} parcels")
    review = p.assign(in_bill6=in_base, in_tod=in_tod)
    review.drop(columns=["county", "cpa"]).to_csv(OUT / "oahu_parcels.csv", index=False, encoding="utf-8")

    print("bill6 zones:", p.loc[in_base, "zone_base"].value_counts().to_dict())
    print("tod zones:", p.loc[in_tod, "zone_tod"].value_counts().to_dict())
    print("tod regimes:", p.loc[in_tod, "tod_regime"].value_counts().to_dict())
    print("tod station areas:", p.loc[in_tod, "station_area"].value_counts().to_dict())
    print("regions:", p.loc[in_base, "region"].value_counts().to_dict())
    print(f"parking exempt: {int(p.loc[in_base, 'parking_exempt'].sum()):,} of {int(in_base.sum()):,}")
    print(f"no address: {int((p['address'] == '').sum()):,}")


if __name__ == "__main__":
    main()
