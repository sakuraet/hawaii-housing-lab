"""Download the public GIS layers the parcel table is built from, into data/gis/<name>/.

Each layer is the Hawaii Statewide GIS Program's shapefile zip and its metadata PDF
(https://files.hawaii.gov/dbedt/op/gis/data/), the same data the State's ParcelsZoning map service
serves. Each folder gets a SOURCE.md recording the file, its last-modified date, the download date,
the zip's SHA-256, the feature count and the fields.

  parcels           statewide tax map key (TMK) parcels
  zoning_honolulu   City and County of Honolulu zoning
  zoning_hawaii     County of Hawaii zoning
  zoning_kauai      County of Kauai zoning
  zoning_maui       County of Maui zoning
  height_honolulu   City and County of Honolulu zoning map height limits, from the City's open data
                    (HOLIS) feature service rather than the State's files
  tiger_hawaii      Census Bureau TIGER/Line 2024 roads, linear water and area water for Hawaii County
                    (public domain), for its parking exemptions (parking_exempt.py)

The Oahu layers below are read only by build_oahu.py, which downloads them itself; they are not part of
the default download. All are the City and County of Honolulu's open data feature services:

  oahu_parcels      tax map parcels (the City's current layer; the State's copy is older)
  oahu_zoning       zoning districts (the City's current layer; the State's copy is from 2023)
  oahu_plan_areas   development and sustainable communities plan areas
  oahu_land_use     State Land Use districts, as the City publishes them
  oahu_tod_adopted  TOD special districts adopted by ordinance
  oahu_tod_proposed the proposed TOD special district (East Kapolei)
  oahu_tod_plans    the neighborhood TOD plan areas
  oahu_tod_zoning_adopted, oahu_tod_zoning_proposed
                    the TOD zoning maps (zone changes and map heights) adopted with the special districts,
                    and proposed for East Kapolei
  oahu_addresses    each lot's street address from the real property records (no shapes)
  oahu_lot_areas    each lot's recorded area from the real property records (no shapes)

Usage: python scripts/fetch_data.py [name ...]   (default: every layer except the Oahu ones)
"""
import hashlib
import json
import sys
import urllib.parse
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

import geopandas as gpd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import GIS  # noqa: E402

BASE = "https://files.hawaii.gov/dbedt/op/gis/data/"
SERVICE = "https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/"
SHP_PARTS = {".shp", ".shx", ".dbf", ".prj", ".cpg", ".sbn", ".sbx", ".xml"}

# feature services read page by page into one GeoJSON file: name: (layer url, fields, title[, where])
HNL = "https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/"
FEATURE_LAYERS = {
    "height_honolulu": (
        f"{HNL}Zoning_Reg/FeatureServer/2",
        "height_label,height_label_source",
        "Zoning - Map Height Limit, City and County of Honolulu",
    ),
}
# read by build_oahu.py only, so not in the default download
OAHU_LAYERS = {
    "oahu_parcels": (f"{HNL}All_Parcels/FeatureServer/0", "tmk8num,type,street_parcel",
                     "Parcels, City and County of Honolulu"),
    "oahu_zoning": (f"{HNL}Zoning_Reg/FeatureServer/0", "zone_class",
                    "Zoning, City and County of Honolulu"),
    "oahu_plan_areas": (f"{HNL}Zoning_Reg/FeatureServer/6", "community_name",
                        "Sustainable Communities Plans (development plan areas), City and County of Honolulu"),
    "oahu_land_use": (f"{HNL}Zoning_Reg/FeatureServer/5", "lud_code",
                      "State Land Use Districts, City and County of Honolulu (1 Urban, 2 Rural, "
                      "3 Agricultural, 4 Conservation)"),
    "oahu_tod_adopted": (f"{HNL}TOD_Special_District_and_Zone_Change/FeatureServer/2",
                         "district_name,neighborhood_area,ord_num",
                         "TOD Special District - Adopted, City and County of Honolulu"),
    "oahu_tod_proposed": (f"{HNL}TOD_Special_District_and_Zone_Change/FeatureServer/6",
                          "district_name,neighborhood_area",
                          "TOD Special District - Proposed, City and County of Honolulu"),
    "oahu_tod_plans": (f"{HNL}TOD_Plan_Boundary/FeatureServer/0", "tod_plan,tod_plan_status",
                       "TOD Plan Boundary, City and County of Honolulu"),
    "oahu_tod_zoning_adopted": (f"{HNL}TOD_Special_District_and_Zone_Change/FeatureServer/11",
                                "to_zoning,to_map_height,neighborhood_area,ord_num",
                                "TOD Zoning - Adopted (the TOD zoning map), City and County of Honolulu"),
    "oahu_tod_zoning_proposed": (f"{HNL}TOD_Special_District_and_Zone_Change/FeatureServer/7",
                                 "to_zoning,to_map_height,neighborhood_area",
                                 "TOD Zoning - Proposed (East Kapolei), City and County of Honolulu"),
    "oahu_addresses": (f"{HNL}LEGDAT_ADDRESS/FeatureServer/1", "tmk,merged_address,taxyr",
                       "LEGDAT_ADDRESS, City and County of Honolulu real property records (lot rows only)",
                       "suffix='0000'"),
    "oahu_lot_areas": (f"{HNL}CadastralTables/FeatureServer/11", "tmk,taxyr,totsqft,totacres",
                       "LEGDAT (CadastralTables), City and County of Honolulu real property records: each "
                       "lot's recorded area (lot rows only)", "suffix='0000'"),
}
PAGE = 1000

# Census Bureau TIGER/Line files, kept as zips: name: (base url, file paths, title)
TIGER_LAYERS = {
    "tiger_hawaii": (
        "https://www2.census.gov/geo/tiger/TIGER2024/",
        ["ROADS/tl_2024_15001_roads.zip", "LINEARWATER/tl_2024_15001_linearwater.zip",
         "AREAWATER/tl_2024_15001_areawater.zip"],
        "TIGER/Line 2024, Hawaii County (FIPS 15001): roads, linear water, area water",
    ),
}

# name: (file stem, map service layer id, title)
LAYERS = {
    "parcels": ("tmk_state", 25, "Statewide TMK parcels"),
    "zoning_honolulu": ("cty_zoning_oah", 3, "County Zoning - City and County of Honolulu"),
    "zoning_hawaii": ("cty_zoning_haw", 2, "County Zoning - County of Hawaii"),
    "zoning_kauai": ("cty_zoning_kau", 29, "County Zoning - County of Kauai"),
    "zoning_maui": ("cty_zoning_mau", 33, "County Zoning - County of Maui"),
}


def fetch(url: str, dest: Path) -> str:
    """Save url to dest; return its Last-Modified header."""
    req = urllib.request.Request(url, headers={"User-Agent": "feasim-data-scripts"})
    with urllib.request.urlopen(req) as r:
        dest.write_bytes(r.read())
        return r.headers.get("Last-Modified", "")


def get(name: str) -> None:
    stem, layer, title = LAYERS[name]
    out = GIS / name
    out.mkdir(parents=True, exist_ok=True)
    zpath = out / f"{stem}.shp.zip"
    modified = fetch(f"{BASE}{stem}.shp.zip", zpath)
    fetch(f"{BASE}{stem}.pdf", out / f"{stem}.pdf")
    sha = hashlib.sha256(zpath.read_bytes()).hexdigest()
    with zipfile.ZipFile(zpath) as z:
        for info in z.infolist():
            p = Path(info.filename)
            # only flat shapefile parts, never paths that climb out of the folder
            if info.is_dir() or p.is_absolute() or ".." in p.parts or p.suffix.lower() not in SHP_PARTS:
                continue
            (out / p.name).write_bytes(z.read(info))
    zpath.unlink()
    shp = out / f"{stem}.shp"
    g = gpd.read_file(shp)
    fields = ", ".join(f"`{c}`" for c in g.columns if c != "geometry")
    (out / "SOURCE.md").write_text(
        f"# {title}\n\n"
        f"- File: {BASE}{stem}.shp.zip (last-modified {modified}), downloaded {date.today().isoformat()}\n"
        f"- Zip SHA-256: {sha}\n"
        f"- Map service layer: {SERVICE}{layer}\n"
        f"- Metadata: {stem}.pdf\n"
        f"- Shapefile: {shp.name}; {len(g):,} features; CRS {g.crs.to_string() if g.crs else 'unknown'}\n"
        f"- Fields: {fields}\n", encoding="utf-8")
    print(f"{name}: {len(g):,} features")


def get_features(name: str) -> None:
    """A feature service layer, every feature (or those its `where` picks), as GeoJSON in WGS 84."""
    url, fields, title, *rest = {**FEATURE_LAYERS, **OAHU_LAYERS}[name]
    where = rest[0] if rest else "1=1"
    out = GIS / name
    out.mkdir(parents=True, exist_ok=True)
    features, offset = [], 0
    while True:
        query = urllib.parse.urlencode({"where": where, "outFields": fields, "f": "geojson",
                                        "orderByFields": "objectid",
                                        "resultOffset": offset, "resultRecordCount": PAGE})
        req = urllib.request.Request(f"{url}/query?{query}", headers={"User-Agent": "feasim-data-scripts"})
        with urllib.request.urlopen(req) as r:
            page = json.load(r)
        features += page.get("features", [])
        if len(page.get("features", [])) < PAGE:
            break
        offset += PAGE
    path = out / f"{name}.geojson"
    path.write_text(json.dumps({"type": "FeatureCollection", "features": features}), encoding="utf-8")
    sha = hashlib.sha256(path.read_bytes()).hexdigest()
    (out / "SOURCE.md").write_text(
        f"# {title}\n\n"
        f"- Feature service layer: {url}\n"
        f"- Fields: {fields}" + (f"; only where {where}" if where != "1=1" else "")
        + f"; downloaded {date.today().isoformat()} as GeoJSON (WGS 84)\n"
        f"- File: {path.name}; {len(features):,} features; SHA-256 {sha}\n", encoding="utf-8")
    print(f"{name}: {len(features):,} features")


def get_tiger(name: str) -> None:
    """TIGER/Line zips, read in place (zip://)."""
    base, files, title = TIGER_LAYERS[name]
    out = GIS / name
    out.mkdir(parents=True, exist_ok=True)
    lines = [f"# {title}", "", f"- Source: {base} (U.S. Census Bureau; public domain), downloaded {date.today().isoformat()}"]
    for f in files:
        path = out / Path(f).name
        modified = fetch(base + f, path)
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        n = len(gpd.read_file(f"zip://{path}"))
        lines.append(f"- {f} (last-modified {modified}): {n:,} features; SHA-256 {sha}")
        print(f"{name}: {path.name}, {n:,} features")
    (out / "SOURCE.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    every = list(LAYERS) + list(FEATURE_LAYERS) + list(TIGER_LAYERS)
    names = sys.argv[1:] or every
    known = every + list(OAHU_LAYERS)
    unknown = [n for n in names if n not in known]
    if unknown:
        sys.exit(f"unknown layer {unknown}; choose from {known}")
    for n in names:
        if n in FEATURE_LAYERS or n in OAHU_LAYERS:
            get_features(n)
        elif n in TIGER_LAYERS:
            get_tiger(n)
        else:
            get(n)


if __name__ == "__main__":
    main()
