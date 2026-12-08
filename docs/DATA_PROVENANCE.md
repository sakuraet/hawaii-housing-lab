# Data Provenance

Every dataset the tool and its analysis use: where it comes from, which version, when it was accessed, its terms, and how it was cleaned. The repository's Apache-2.0 license covers the code only; each dataset keeps its own terms. No raw or built data is committed: `data/` holds only a small made-up sample (`data/sample/`), and the steps below rebuild the rest.

The public parcel and zoning data is downloaded and built by one command, `python scripts/build_data.py` (see [scripts/README.md](../scripts/README.md)). Each download writes a `SOURCE.md` next to its files with the URL, the server's last-modified date and a SHA-256 hash, so a rerun can be checked against the versions recorded here.

# Dataset Inventory

| Dataset | Source | Version / vintage | Access date | License / terms | Category |
| ------- | ------ | ----------------- | ----------- | --------------- | -------- |
| Statewide TMK parcels (`tmk_state`) | Hawaiʻi Statewide GIS Program, Office of Planning and Sustainable Development: [tmk_state.shp.zip](https://files.hawaii.gov/dbedt/op/gis/data/tmk_state.shp.zip) ([map service](https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/25)) | File last modified 2026-06-02; 384,035 features | 2026-11-09 | Free public download. No license is stated; the metadata's use limitation says the boundaries are a visual reference only, not legal or survey accuracy, and attributes are for assessment purposes | Public (State of Hawaiʻi open data) |
| County zoning, City and County of Honolulu (`cty_zoning_oah`) | Hawaiʻi Statewide GIS Program: [cty_zoning_oah.shp.zip](https://files.hawaii.gov/dbedt/op/gis/data/cty_zoning_oah.shp.zip) ([map service](https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/3)), from the City's HOLIS data | File last modified 2023-09-21; 1,965 features | 2026-11-09 | Free public download. No license stated; HOLIS use limitation: not warranted for content or accuracy, not a legal representation | Public (State of Hawaiʻi open data) |
| County zoning, County of Hawaiʻi (`cty_zoning_haw`) | Hawaiʻi Statewide GIS Program: [cty_zoning_haw.shp.zip](https://files.hawaii.gov/dbedt/op/gis/data/cty_zoning_haw.shp.zip) ([map service](https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/2)), from the County Planning Department | File last modified 2023-11-14; 7,721 features | 2026-11-09 | Free public download. No license stated; use limitation: a guide for planning purposes only, not survey accurate | Public (State of Hawaiʻi open data) |
| TIGER/Line 2024 roads, linear water and area water, Hawaiʻi County (`tl_2024_15001_*`) | U.S. Census Bureau: [TIGER2024](https://www2.census.gov/geo/tiger/TIGER2024/) (ROADS, LINEARWATER, AREAWATER) | Files last modified 2025-06-27; 20,592 roads, 1,062 linear water and 166 area water features | 2026-11-13 | U.S. Government work, public domain | Public |
| County zoning, County of Kauaʻi (`cty_zoning_kau`) | Hawaiʻi Statewide GIS Program: [cty_zoning_kau.shp.zip](https://files.hawaii.gov/dbedt/op/gis/data/cty_zoning_kau.shp.zip) ([map service](https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/29)), from the County | File last modified 2023-09-21; 1,953 features | 2026-11-09 | Free public download. No license stated; use limitation: general reference only, accuracy not warranted | Public (State of Hawaiʻi open data) |
| County zoning, County of Maui (`cty_zoning_mau`) | Hawaiʻi Statewide GIS Program: [cty_zoning_mau.shp.zip](https://files.hawaii.gov/dbedt/op/gis/data/cty_zoning_mau.shp.zip) ([map service](https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/33)), from the County Department of Planning | File last modified 2025-09-08; 3,274 features | 2026-11-09 | Free public download. No license stated; use limitation: official locations are verified by the County Department of Planning | Public (State of Hawaiʻi open data) |
| Zoning - Map Height Limit, City and County of Honolulu | City and County of Honolulu, HOLIS: [Zoning_Reg feature service, layer 2](https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/Zoning_Reg/FeatureServer/2) | Data last edited 2026-04-28; 824 features | 2026-11-09 | Public feature service. The item states no license or access terms; HOLIS's use limitation (as above) applies | Public (City and County of Honolulu open data) |
| Oʻahu layers for rebuilding the Oʻahu files (`scripts/build_oahu.py`, being checked against UHERO's) | City and County of Honolulu open data feature services: parcels ([All_Parcels/0](https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/All_Parcels/FeatureServer/0)); zoning, plan areas and State Land Use districts ([Zoning_Reg/0, 6 and 5](https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/Zoning_Reg/FeatureServer)); TOD special districts adopted and proposed, and TOD zoning maps adopted and proposed ([TOD_Special_District_and_Zone_Change/2, 6, 11 and 7](https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/TOD_Special_District_and_Zone_Change/FeatureServer)); TOD plan areas ([TOD_Plan_Boundary/0](https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/TOD_Plan_Boundary/FeatureServer/0)); lot addresses ([LEGDAT_ADDRESS/1](https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/LEGDAT_ADDRESS/FeatureServer/1)) and recorded lot areas ([CadastralTables/11](https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/CadastralTables/FeatureServer/11)), lot rows only. Read by `python scripts/fetch_data.py oahu_*`; each folder's `SOURCE.md` records the layer and download date | Parcels last edited 2026-09-18; 177,392 parcels, 1,952 zoning polygons, 172,070 lot records | 2026-12-07 | Public feature services. The items state no license or access terms; HOLIS's use limitation (as above) applies | Public (City and County of Honolulu open data) |
| Oʻahu corrections (`scripts/inputs/oahu_corrections.csv`) | Written by the team from comparing the rebuild with UHERO's Oʻahu files (`scripts/compare-oahu.mjs`); each row gives its reason | 5 lots | 2026-12-07 | Team-created | Team-created |
| Hawaiʻi County zoning-map amendments (`scripts/inputs/hawaii_map_amendments.csv`) | Transcribed by the team from the Annex to [Hawaiʻi County Code Chapter 25](https://hawaiicounty.gov/our-county/legislative/office-of-the-county-clerk/county-code), Supp. 20 (7-2026) | 41 amendments, effective 2023 to 2026 | 2026-11 | County code: public law | Team-created |
| Height limits by district (`scripts/inputs/zone_heights.csv`) | Compiled by the team from the county codes: Honolulu ROH Chapter 21, Table 21-3.3 ([American Legal Publishing](https://codelibrary.amlegal.com/codes/honolulu/latest/overview)); Hawaiʻi County Code Chapter 25, Supp. 20; Kauaʻi County Code Chapter 8 (eCode360, Oct. 29, 2026); [Maui County Code Title 19](https://library.municode.com/hi/county_of_maui/codes/code_of_ordinances) (version of Sep. 14, 2026). Each row names its section | Codes as of the versions listed | 2026-11-09 | County codes: public law | Team-created |
| Oʻahu program parcel files (`parcels-bill6.json`, `parcels-bill7.json`, `parcels-standard.json`, `parcels-tod.json`, `parcels-h201.json`, `parcel-shapes.json`) | UHERO's Oʻahu parcel work: 9,444 parcels in the apartment, mixed-use and Waikīkī districts, with each program's eligible parcels, heights from the City's zoning map, street addresses from the City's real property assessment records, a planning region and a parking-exemption flag | Built October 2026 | 2026-10-30 | UHERO; supplied for this submission (see [How the Oʻahu files are supplied](#how-the-oʻahu-files-are-supplied)) | Team-created |
| Land sales, 2020–2025: Title Guaranty deed records and county QPub sales records | UHERO's housing database. Only medians by county are used, to set each county's land cost default; see [LAND_COST.md](notes/LAND_COST.md) | 2020–2025 sales | 2026-11 | Title Guaranty: records held by UHERO; QPub: county public records. Not redistributed; no records are in this repository | Third-party |
| County zoning rules, fees and market assumptions (`src/localities/`) | The county codes above, HHFDC income schedules (for example the [2026 Maui County schedule](https://dbedt.hawaii.gov/hhfdc/files/2026/06/2026-HHFDC-Maui-County-Income-Limits_Sales-Price-Guidelines.pdf)) and county fee schedules. Every figure and its source is listed in the county notes: [MAUI.md](notes/MAUI.md), [KAUAI.md](notes/KAUAI.md), [HAWAII_COUNTY.md](notes/HAWAII_COUNTY.md) | Per the notes | 2026-10 to 2026-11 | Public law and agency publications | Team-created |
| Honolulu building permits, Jan 2005 – Jun 2025 (probability of development) | City and County of Honolulu open data, [dataset 4vab-c87q](https://data.honolulu.gov/d/4vab-c87q) | Through June 2025 | 2026-10-21 | City open data | Public |
| Honolulu permits for new buildings of 5+ units, Jan 2012 – Jun 2025 (homes in five years) | The same dataset, [4vab-c87q](https://data.honolulu.gov/d/4vab-c87q), queried by `scripts/fit-pdev-apartments.mjs` through the City's open data API (`newbuilding = 'Y'`, as Patrick Spence's apartment curve); matched by TMK to the tool's Honolulu Baseline parcels to refit his curve for `src/production/pdev.ts`, see [PDEV.md](notes/PDEV.md). Permits from 2012 only decide which lots built in the five years before each tax year | Through June 2025 | 2026-12-02 | Public; saved to `data/` (git ignores it), not redistributed | Public |
| Assessed land and building value by lot, Oʻahu 2016–2026 (homes in five years) | UHERO's Hawaiʻi Housing Database, table `assessments` (the counties' QPub records), read with `scripts/sql/hhdb_lot_assessments.sql`; condominium units added to their lot. Used only to fit the apartment curve on each tax year's values; only the fitted coefficients are in this repository | Tax years 2016–2026 | 2026-12-01 | UHERO; not redistributed, nothing in this repository | Third-party |
| Assessed land and building value by lot, 2026 rolls (homes in five years) | Honolulu: the City's CadastralTables, ASMTPITT (tax year 2026, `services.arcgis.com/tNJpAOha4mODLkXz/.../CadastralTables/FeatureServer/10`); Maui and Hawaiʻi County: the Hawaiʻi Statewide GIS Program's county parcel layers (ParcelsZoning MapServer 30 and 5). Read by `scripts/fetch-assessments.mjs`; each map parcel gets its land plus building value, rounded to $1,000 (`assessed_value`), where land is assessed at $20,000 or more. Kauaʻi publishes none | 2026 | 2026-12-02 | Public records; saved to `data/` (git ignores it) | Public |
| Dwelling units by lot (homes in five years) | Hawaiʻi Statewide GIS Program, HI_Parcels_Bedrooms_Bathrooms_Units (TMKs as of May 2024, from the counties' records), read by `scripts/fetch-dwelling-units.mjs`; each map parcel gets its units (`existing_units`), which a project's units are net of | May 2024 | 2026-12-02 | Public records; saved to `data/` (git ignores it) | Public |
| Honolulu assessed values by parcel, tax years 2017–2026 (probability of development) | UHERO, scraped from the counties' public assessment sites (QPublic and the Real Property Assessment Division). Matches the City's public 2022 roll exactly for 95% of parcels | 2017–2026 | 2026-11-25 | Public records compiled by UHERO; not redistributed, no records in this repository | Third-party |
| Honolulu, Maui and Hawaiʻi County assessment rolls (probability of development) | City and County of Honolulu ArcGIS (2022, ~2023 snapshot, 2026); Maui County GIS (2020, 2024, 2025); Hawaiʻi Statewide GIS ParcelsZoning layers 5 and 9; statewide dwelling-units layer (TMKs as of May 2024) | As listed | 2026-10-21 | Public records | Public |
| 201H project status (probability of development) | Honolulu DPP, [Status Update of Council Approved 201H Projects](https://hnldoc.ehawaii.gov/hnldoc/document-download?id=20117) | Feb 7, 2024 | 2026-10-21 | Public record | Public |
| Slope and hazard zones (probability of development) | Hawaiʻi Statewide GIS Program: USGS 10 m slope image service; Hazards MapServer layers 3–8, 11, 12, 14, 15 | Current | 2026-11-03 | Free public download | Public |
| Construction materials price index, mortgage rate, Honolulu house prices | FRED: WPUSI012011, MORTGAGE30US, ATNHPIUS46520Q | Through 2025 Q2 | 2026-10-22 | Public | Public |
| feasim results by parcel, five scenarios (probability of development, apartment curve) | Team-created: exported by Sakura Takahashi from this repository's engine (`minor-fixes` at 15e0388), Nov. 27, 2026 | One run per scenario | 2026-11-27 | Team-created | Team-created |
| Dwelling units by parcel, 2024 (existing units, for net new units) | Hawaiʻi Statewide GIS, HI_Parcels_Bedrooms_Bathrooms_Units | TMKs as of May 2024 | 2026-10-21 | Public | Public |
| Census building permits and population, Arizona, Oregon and Hawaiʻi counties; Arizona and Oregon parcel records (mainland comparison only) | Census Building Permits Survey; Census population estimates; Maricopa County, Oregon Metro RLIS, Jackson, Lane, Josephine and Klamath county GIS | 2005–2025 | 2026-10-22 | Public | Public |
| Rail Transit - Station Points (Skyline) | Honolulu Authority for Rapid Transportation (HART), [FeatureServer](https://services6.arcgis.com/2cZSk3EXXiOHcbOl/arcgis/rest/services/HART_Transit_Stations_PUBLIC/FeatureServer/0), ArcGIS item `6a86e71531e941d6999091b9e023ccfa` | layer last modified 2020-08-20; 21 stations | 2026-11-10 | No license stated; HART's disclaimer limits warranty and says "visualization purposes only". The 21 coordinates are transcribed into `src/scenarios/transit.ts` | Public |
| Skyline segment opening dates | HART and City DTS announcements; [segment 2 opening](https://www.honolulu.gov/dts/all-aboard-skylines-segment-2-grand-opening-brings-new-stations-better-bus-connections-and-free-rides/); [segment 3 target, HPR](https://www.hawaiipublicradio.org/the-conversation/2025-03-20/honolulu-rail-project-ceo-sets-sights-on-opening-next-segment-in-october) | segment 1 2023-06-30, segment 2 2025-10-16, segment 3 target 2031 | 2026-11-10 | facts from public announcements | Team-created |
| TheBus GTFS (Oʻahu bus and Skyline schedules) | City and County of Honolulu DTS / TheBus, [google_transit.zip](https://www.thebus.org/transitdata/production/google_transit.zip) | feed version 2608_v5, service 2026-08-09 to 2026-12-05 | 2026-11-11 | No license found in the feed or on the download page; to confirm with TheBus | Public |
| Maui Bus GTFS | Maui County Department of Transportation (published by GMV Syncromatics), [mauibus.org/gtfs](https://mauibus.org/gtfs) | service from 2026-09-21 | 2026-11-11 | No license stated; to confirm | Public |
| Kauaʻi Bus GTFS | County of Kauaʻi Transportation Agency (published by GMV Syncromatics), [thekauaibus.com/gtfs](https://thekauaibus.com/gtfs) | service from 2025-12-23 | 2026-11-11 | No license stated; to confirm | Public |
| Hele-On route timetables (Hawaiʻi County) | County of Hawaiʻi Mass Transit Agency, route schedule PDFs from the Hele-On website, saved by hand (22 routes: East, West and North Hawaiʻi) | Effective 2026-02-01 to 2026-10-11 by route | 2026-11-30 | No license stated; to confirm. Peak buses are counted with `scripts/heleon-timetables.py`; the stop that qualifies, with its location from the U.S. Census geocoder, is in `scripts/inputs/heleon_peak_stops.csv`. The PDFs are not redistributed | Team-created |
| Hele-On GTFS (Hawaiʻi County), not used by default | County of Hawaiʻi Mass Transit Agency (published by Transnnovation Inc), [GTFS page](https://www.heleonbus.hawaiicounty.gov/resources/document-library-and-links/general-transit-feed-specifications-gtfs) | 2024 feed, feed_version 20230311; calendar runs to 2025-01-13 | 2026-11-19 | No license stated; to confirm. Older than the 2026 timetables, so used only if passed with `--feed hi-hawaii=<folder>@2024-11-20` (downloaded in a browser; the county link refuses scripted downloads) | Public |
| Neighbor-island transit hubs for the TOD scenario (`NEIGHBOR_ISLAND_HUBS` in `src/scenarios/transit.ts`) | The hubs the State TOD Strategic Plan's project list names as TOD areas: [TOD Council meeting materials, July 17, 2026](https://files.hawaii.gov/dbedt/op/lud/01TODCMTG/20260717/00-TODCouncilMtgMaterials20260717.pdf), Appendix A (projects M-02, M-03, K-17, K-18, H-03 to H-17); the TOD area definition in [Act 159, SLH 2025](https://data.capitol.hawaii.gov/sessions/sessionlaws/Years/SLH2025/SLH2025_Act159.pdf); the working group's status in the [2025 TOD Council annual report](https://files.hawaii.gov/dbedt/op/lud/01TODCMTG/20251121/04-2025TODCouncilAnnualReport_20251100_1.pdf), § 2.6.2. Points from the Maui Bus and Kauaʻi Bus stops and the Census geocoder | Project status as of June 19, 2026 | 2026-12-01 | State publications and public law | Team-created |
| Neighbor-island TOD Pilot Areas (`src/scenarios/tod-areas.ts`) | OPSD, Hawaiʻi TOD Infrastructure Financing and Delivery Strategy for TOD Pilot Areas (HR&A Advisors), [Deliverable 1: Review and Summary of Existing Data](http://files.hawaii.gov/dbedt/op/lud/02PROJ/OPSDTODInfra_2022/1.Deliverable1_20221102_HawaiiTODInfraFin.pdf), § 4.2–4.4 and Figures 3, 5 and 7. The Kaʻahumanu Avenue corridor line follows Maui Bus's route shapes ([mauibus.org/gtfs](https://mauibus.org/gtfs), `shapes.txt`, routes 29 and 35); the Ane Keohokalole Highway line is the highway in the TIGER/Line 2024 roads above; the Līhuʻe Town Core outline is traced from Figure 5 | November 2022 | 2026-12-01 | State publication; the figures are reproduced only as traced shapes | Team-created |

Categories:

- **Public** — nationally available public datasets (e.g., Census/ACS, BLS).
- **State-provided** — datasets supplied by participating states for the challenge.
- **Third-party** — commercial, nonprofit, academic, or online sources.
- **Team-created** — datasets you built or materially modified.

None of the data was supplied by the State for the challenge. The State and county GIS layers are listed as Public because the State and counties publish them for anyone to download.

# Cleaning and Preparation

Trey Gordner gathered the zoning and parcel data and wrote this pipeline.

The steps below are in `scripts/`, in the order `build_data.py` runs them. Git ignores everything they write (`data/`, `out/` and the map files in `web/public/data/`).

1. **Download** (`fetch_data.py`). Fetches the five shapefiles, and pages through the HOLIS height layer (1,000 features a request) as GeoJSON. Records each file's URL, last-modified date and SHA-256 in `SOURCE.md`.
2. **Clean the parcels** (`clean_parcels.py`). Repairs invalid shapes with `shapely.make_valid` (structure method), keeping only polygon parts. Merges rows that share a TMK into one shape, after checking that their attributes are identical. Every changed TMK is logged in `data/gis/parcels/cleaning_log.csv`.
3. **Clean the zoning** (`clean_zoning.py`). Repairs invalid shapes and drops shapes with no geometry (logged). Reprojects to NAD83(HARN) / Hawaii zone 3 (EPSG:3750) where needed. Converts each county's labels to the district names its code uses (for example Kauaʻi's `C-G` is `CG`), and marks labels that aren't zoning districts, such as roads and water. Keeps Maui's community plan area for each district.
4. **Join zoning to parcels** (`join_zoning.py`). Gives each parcel the district covering the largest share of it. A parcel is "zoned" only if that district covers at least 10% of it; the rest (roads, water, unmapped land) are "unzoned". The second-largest district and its share are kept for review. In Hawaiʻi County, the Annex amendments that took effect after the zoning layer (November 8, 2023) replace the layer's district for the TMKs they name; `data/joined/annex_log.csv` records each one. Each Maui parcel also gets the community plan area covering most of it, and each Honolulu parcel the height-map label.
5. **Export the parcel table** (`export_parcels.py`). Writes one row per zoned parcel to `data/parcels_statewide.csv`, leaving out unzoned parcels and 4 Honolulu slivers whose area rounds to 0. Lot area comes from the cleaned shape. Height comes from the first matching row of `zone_heights.csv`:
   - Honolulu takes the City's height-map label covering most of the parcel. A-1 and AMX-1 parcels the map doesn't cover take the code's 30 ft.
   - Areas the codes define on maps that aren't published as GIS layers are approximated by TMK: the City of Hilo as South Hilo (TMK zone 2), and Keauhou and Kahaluʻu Bays as TMK zone 7, section 8.
   - Parcels no row matches get height 0, and the engine uses its default height. The `height_source` column says where each height came from.
6. **Run the engine** (`run-parcels.mjs`). Runs every parcel on current zoning and writes `out/parcel-runs/`.
7. **Export the map files** (`export_map.py`). For the parcels the engine runs, writes each parcel's position (a point inside the lot) and outline, simplified to 1 m, to `web/public/data/parcels-<county>.json` and `parcel-shapes-<county>.json`. On Kauaʻi it keeps only lots that hold 2 or more units. Every residential district there permits multi-family, but density is per acre, so most lots hold one unit, only a single-family home (see the [two-unit filter](notes/KAUAI.md#two-unit-filter)). In Hawaiʻi County it keeps only lots that hold 3 or more units, since the County Code defines multiple-family as three or more units and two as double-family (see the [three-unit filter](notes/HAWAII_COUNTY.md#three-unit-filter)). Maui is filtered at 3 units too, since its code defines a multifamily dwelling as three or more units and two as a duplex (see [MAUI.md](notes/MAUI.md#three-unit-filter)).

## How the Oʻahu files are supplied

The tool's Honolulu view reads UHERO's Oʻahu program files, not the public pipeline's Honolulu output, because the program pathways (Bill 6, Bill 7, TOD, H201) depend on UHERO's eligibility work. These files aren't in the repository. They are supplied with the submission, to be placed in `web/public/data/` (see [web/public/data/README.md](../web/public/data/README.md)).

Two public builds check them. `scripts/build_oahu.py` rebuilds the Baseline and TOD files from the City's open data (below). The public pipeline also writes its own Honolulu files (`parcels-hi-honolulu.json`). They include 9,343 of the 9,444 Oʻahu parcels, and in the parcel table 9,387 of the 9,444 heights match.

### Rebuilding them from public data (being checked)

`scripts/build_oahu.py` rebuilds the three Oʻahu files the tool reads (`parcels-bill6.json`, `parcels-tod.json` and `parcel-shapes.json`) from the City and County of Honolulu's open data layers listed above, into `data/oahu/`. It does not replace UHERO's files yet: `scripts/compare-oahu.mjs` compares the two, and the team will switch once the results agree. The steps, from the repo root, after parts 2b and 2d of [RUNNING.md](RUNNING.md):

1. `python scripts/build_oahu.py` downloads the City's layers it needs (about 10 minutes the first time) and writes `data/oahu/`, with `oahu_parcels.csv` listing every lot it kept and why.
2. `node scripts/add-map-pdev-fields.mjs data/oahu` adds the assessed values and existing units, as for the other counties.
3. `node scripts/compare-oahu.mjs` prints which parcels each set has, how often their fields agree, and the engine's Honolulu results on each, and writes the differences to `out/compare-oahu/`.

The rules follow UHERO's build, worked out from its files: each "in" means at least 25% of the lot's area.

| Field | Rule |
| --- | --- |
| Baseline lots (`parcels-bill6.json`) | In an apartment, apartment mixed-use, business mixed-use or Waikīkī apartment district on the City's current zoning layer; at least 500 sq ft, or 10,000 sq ft in Waikīkī's apartment precincts; in the City's 2026 assessment roll; not a lot the City's records name as a roadway, walkway, landscaping or stream |
| TOD lots (`parcels-tod.json`) | In a district TOD can put housing on (§ 21-9.100-5(b)(5); business and industrial districts first) and in a TOD area: an adopted or the proposed special district, a neighborhood TOD plan area, or within ½ mile of a Skyline station (except industrial lots) |
| `lot_sqft` | The lot's recorded area in the City's records (square feet, or acres × 43,560), or its mapped area where none is recorded |
| `height` | The City's height map, else the district's height (`scripts/inputs/zone_heights.csv`), as for the parcel table |
| `tod_regime` | PD-T in a special district, or anywhere in a station area that has one (Waipahu, Aiea-Pearl City, Hālawa); IPD-T elsewhere |
| `station_area` | The special district's neighborhood plan, else the plan area the lot is in or nearest |
| `tod_precinct` | Core within ¼ mile of a station, measured from the lot's edge; TIZ beyond |
| `tod_map_bonus_height` | PD-T only: the highest height on the TOD zoning map on any part of the lot (its bracketed figure where it has one) |
| `slu_urban` | At least 98% of the lot in the State Land Use urban district |
| `parking_exempt` | In the Primary Urban Center or ʻEwa plan areas, in a special district, or within ½ mile of a station |
| `region` | The development plan area, grouped as south, east, north, central and west |
| `address` | The lot's address in the City's records |

**Corrections.** `scripts/inputs/oahu_corrections.csv` lists the lots UHERO's build reviewed by hand, which the rules above treat differently: one row per lot and file (`bill6` or `tod`), with `include` (and the zone to give it) or `exclude`, and the reason. `build_oahu.py` applies them after the rules; `--no-corrections` builds without them. It holds five lots so far, each a large lot partly in a housing district that UHERO's files count (for example 2-7-018:024, 16% A-2, kept as A-2; and 9-1-017:196, 19% BMX-3, kept as BMX-3 in the TOD file). A lot the City no longer maps can't be added this way.

**How close it is (2026-12-07, with the corrections).** The two sets share 9,421 of UHERO's 9,444 Baseline lots and 2,786 of its 2,810 TOD lots. On the shared lots, zones, heights, parking exemptions, regimes, station areas and precincts agree on 99.7% or more, Baseline lot sizes on 99.9%, TOD map heights on 97.6% and TOD lot sizes on 86.5%. The engine's Honolulu results (the statewide runs' settings) come out 0.5% lower in the Baseline, Parking and Fees scenarios (2,034 homes in five years against 2,044) and 1.9% lower under TOD (4,053 against 4,133); without the corrections, 1.4% and 4.1% lower. The rest of the difference is mostly UHERO's files being older than the City's layers:

- **Lots since subdivided.** Four of UHERO's lots are no longer on the City's parcel layer (for example 9-1-017:234, 3.4 million sq ft in East Kapolei); the rebuild has the lots that replaced them. They make up about 27,000 of the Baseline's maximum units and 52,000 of TOD's.
- **Lots each set has alone.** Besides those, UHERO's files have about 20 small lots under the 25% rule or missing from the 2026 assessment roll, and the rebuild has about 40 lots UHERO's don't (many in Waiawa and Hoʻopili), likely zoned or created after UHERO's build. `out/compare-oahu/only_uhero.csv` and `only_public.csv` list them.
- **Regions.** UHERO's regions don't follow the plan areas exactly in Pearl City and Waipahu; the rebuild's differ on 4% of lots. Regions only label the map.

## Transit stops and distances (TOD scenario)

The transit stops and distances were built by Phillip Lee. The local-centroid option (`scripts/parcel-centroids.py`) and the Hele-On timetable count (`scripts/heleon-timetables.py`) were added later.

These steps are separate from `build_data.py` for now. From the repo root, after `npm run build`:

1. `node scripts/bus-stops.mjs` writes `data/bus_stop_frequency.csv` for the next weekday, adding the hand-counted Hele-On stops in `scripts/inputs/heleon_peak_stops.csv`. The runs reported here used `--date 2026-11-18`; Maui Bus replaced its feed on 2026-12-02 (Kahana Bridge detour), so that date no longer finds Maui service, and a current weekday gives the same five Maui stops.
2. `python scripts/parcel-centroids.py` writes every parcel's centroid to `data/parcel_centroids.csv` from the downloaded parcel layer.
3. `node scripts/transit-distances.mjs --centroids data/parcel_centroids.csv --parcels data/parcels_statewide.csv` writes `data/transit_distances.csv` and the parcel table with `transit_distance_mi` filled in, `data/parcels_statewide_tod.csv`. Without `--centroids` the script queries the State's map service instead, which gives the same parcels but often fails large queries and can take hours.
4. For the all-routes rule, copy the parcel table to `data/parcels_statewide_combined.csv` and run step 3 again with `--bus-rule combined --out data/transit_distances_combined.csv --parcels data/parcels_statewide_combined.csv`.
5. The TOD scenario statewide: copy the parcel table to `data/parcels_statewide_scenario.csv`, run step 3 with `--bus-rule scenario --out data/transit_distances_scenario.csv --parcels data/parcels_statewide_scenario.csv`, then `node scripts/run-parcels.mjs data/parcels_statewide_scenario_tod.csv <out-dir> --scenario tod`. Honolulu runs only the city's TOD rules, on the district parcels in `web/public/data/parcels-tod.json`; the other counties run the benchmark in the State's TOD Pilot Areas and within ½ mile of their transit hub or an all-routes stop (`todScenarioStops` and `TOD_SCENARIO_AREAS`; the Līhuʻe area needs `--centroids`; see [SCENARIO_LAYER.md § 4](notes/SCENARIO_LAYER.md#4-transit-oriented-density)). `--bus-rule hubs` gives the hubs alone. Add `--tod-density act159` for Act 159's FAR 4.0 in place of the benchmark's FAR and density × 2.
6. For testing locally, `node scripts/run-parcels.mjs data/parcels_statewide_tod.csv <out-dir> --scenario tod --honolulu-tod benchmark` puts the benchmark on Oʻahu too, districts included, to compare it with the city's rules; the TOD scenario does not use it there.
7. For the web map, after `build_data.py` has written the map files, rewrite them with the TOD runs from step 5 and the same table run with every scenario stacked (`--scenario tod,parking,fees`, at both TOD densities), so Kauaʻi, Hawaiʻi County and Maui keep lots that reach their minimum (2, 3 and 3 units) only under TOD or a stack of scenarios: `python scripts/export_map.py --also-runs <out-dir>/runs.csv <stack-dir>/runs.csv` (add the `--tod-density act159` runs' `runs.csv` too). Then `node scripts/add-map-transit.mjs` adds each Maui, Hawaiʻi and Kauaʻi parcel's distance to the nearest of its county's transit hub and all-routes stops (`data/transit_distances_scenario.csv`, step 5), which the TOD scenario uses there. Honolulu's map files are not changed.
8. For the homes-in-five-years card: `node scripts/fetch-assessments.mjs` and `node scripts/fetch-dwelling-units.mjs`, then `node scripts/add-map-pdev-fields.mjs` adds each map parcel's assessed value and existing units. Refitting the curve (`node scripts/fit-pdev-apartments.mjs`) also needs the housing database export; see [PDEV.md](notes/PDEV.md#rerunning).

**Hele-On** publishes its 2026 schedules only as PDF timetables (its GTFS feed is from 2024).

How the schedules were obtained: on 2026-11-30 a team member opened each route's schedule on the Hele-On website (County of Hawaiʻi Mass Transit Agency) in a browser and saved the PDF by hand, 22 routes in all. They were sorted into three folders by area: East Hawaiʻi (routes 1, 2, 10, 11, 12, 40, 80, 101–104 and 401–403), North Hawaiʻi (60, 75, 76 and 301) and West Hawaiʻi (90, 201, 202 and 204). The PDFs were saved by hand because the county's site refuses scripted downloads. They give stop names, stop ID numbers and times, but no coordinates. They are kept outside this repository and not redistributed; to recount, save the current PDFs the same way and run `python scripts/heleon-timetables.py <folder>`.

Counting: `scripts/heleon-timetables.py` counts each stop's weekday departures between 7:00 and 8:59 AM from the timetable grids; the intercity routes and Route 204 use other layouts and were added by hand at the hubs. No route runs every 15 minutes. Under the all-routes rule one stop qualifies, Moʻoheau Bus Terminal in Hilo (5 buses from 7 to 8 AM and 4 from 8 to 9 AM, on routes 11 and 101–104). Kona's Loloku Park & Ride falls just short (4 and 3). A terminus's arrival is not counted, as with GTFS `pickup_type` 1.

**Frequent bus stops** (`scripts/bus-stops.mjs`, `src/scenarios/gtfs.ts`):
each GTFS feed is read for one weekday (2026-11-18 in the runs reported in
`docs/notes/SCENARIO_LAYER.md`). Services running that day come from
`calendar.txt` and `calendar_dates.txt`. Only bus routes (`route_type` 3)
count; Skyline, which TheBus's feed also carries, is taken from HART's
station list instead. Departures between 7:00 and 8:59 AM are counted per
stop and route, leaving out stops where boarding is not allowed
(`pickup_type` 1, e.g. a terminal's arrivals). A stop is frequent when one
route runs 4 or more buses in each of the two peak hours (every 15 minutes or
better); the sensitivity rule counts all routes at the stop together.
Only the weekday morning peak is counted, by choice; California's transit
definitions also count the afternoon peak (see [SCENARIO_LAYER.md § 4](notes/SCENARIO_LAYER.md#4-transit-oriented-density)).

**Distance to the nearest major stop** (`scripts/transit-distances.mjs`):
major stops are the Skyline stations open by the horizon date (default
2031-12-31: segments 1–3, 19 stations) and the frequent bus stops. With
`--centroids`, each parcel's centroid comes from the downloaded statewide
parcel layer (`scripts/parcel-centroids.py`); without it, parcels
intersecting a ½-mile radius of any stop are queried from the same layer's
map service in WGS84, 25 stops per query (split in half when the server
fails one). Both give the same 51,200 Oʻahu parcels under the main rule. Each
parcel's point is its outer ring's area centroid; its distance is the great-circle distance to the
nearest major stop in its county. Parcels whose centroid is beyond the
radius are dropped. The distance to the nearest station is kept separately
(`rail_distance_mi`) for Honolulu's own TOD pathway. The two stations past
Civic Center (Kūkuluaeʻo, Kālia) have no date and are excluded unless
`--as-of all`. Segment 3 is counted from 2031-01-01 because HART gives only
a year.

# Known Limitations

- **The zoning layers are older than the codes.** The Honolulu and Kauaʻi layers date from September 2023 and Hawaiʻi County's from November 2023. Rezonings since then aren't reflected, except Hawaiʻi County's, which the Annex amendments add. Maui's layer is from September 2025.
- **The largest-share rule picks one district per parcel.** Split-zoned parcels are modeled entirely in their largest district, and parcels whose largest district covers less than 10% are left out.
- **The parcel lines aren't survey accurate,** so lot areas are approximate.
- **Two height areas are approximated by TMK** (Hilo, and Keauhou–Kahaluʻu; see step 5).
- **Ten Honolulu A-1 heights in the public pipeline differ from the Oʻahu files:**
  - five Punchbowl parcels are mapped at `0'` and get the code's 30 ft;
  - one parcel split between 150 and 350 ft zones gets the larger share's 350 ft;
  - three have no map label and get 30 ft;
  - one is mapped at 40 ft where the Oʻahu file has 30.

  The tool uses the Oʻahu files, so it isn't affected.
- **Neighbor-island parcels have no street address,** because the public layers don't include them; the map shows each parcel's TMK. The pro forma's land cost uses the county's default ([LAND_COST.md](notes/LAND_COST.md)), which the user can change. The homes-in-five-years card uses each lot's 2026 assessed value where published (Honolulu, Maui and Hawaiʻi County; Kauaʻi publishes none) and its existing dwelling units from the State's 2024 layer.
- **The State and county layers carry no explicit license.** They are published for free public download, with use limitations (disclaimers) only.
- **Transit distances and bus frequency (TOD):**
  - Distances are straight-line from a stop's point, not walking distance along streets to an entrance; they understate the walk where the H-1, Nimitz Highway or a large block is in the way.
  - A multi-part parcel uses its first ring's centroid; a large parcel partly inside the radius is left out if its centroid is not.
  - Condominium (CPR) units share their lot's TMK in the parcel layer, so they count as one parcel.
  - Segment 3's 2031 date is a target; a slip moves its six stations outside a 2026–2031 horizon. Run with `--as-of 2026-11-10` for open stations only.
  - Bus frequency is from the published schedule for one weekday, not from observed service; a schedule change after the feed date is not reflected.
  - Hawaiʻi County's frequency is counted from Hele-On's 2026 PDF timetables, not a GTFS feed; the timetables give no stop coordinates, so only the stop that qualifies (Moʻoheau Bus Terminal) is placed, at its street address. The timetables are Monday–Saturday; a weekday-only difference would not show.
  - Stops are directional in GTFS, so a corridor counts its two sides as two stops; each is judged on its own direction's buses.
- **Transit data licenses are still to be confirmed.** No licensed or restricted data is used for the TOD work (Phillip Lee, 2026-11-30): the HART station points, the four bus agencies' schedules and the State GIS parcel layer are all published for free public download. None states a license, though:
  - HART's Skyline station layer has no license, and its disclaimer says "visualization purposes only". Only the 21 station coordinates are used, transcribed into `src/scenarios/transit.ts`.
  - The TheBus, Maui Bus and Kauaʻi Bus GTFS feeds, and Hele-On's PDF timetables, have no license in the files or on their download pages. They are not redistributed; only the stops found frequent, and the distances derived from them, are used.
  - To do: confirm the terms with HART, TheBus (City DTS), Maui County DOT, the Kauaʻi Transportation Agency and the Hawaiʻi County Mass Transit Agency.

# Restricted, Sensitive, or Personal Data

No dataset describes individuals or households.

**Restricted data.** Three inputs are not public, and none is in the repository or needed to run the tool:

- **Land sales (Title Guaranty deed records, held by UHERO):** only county medians are used, written into each county's config as its default land cost.
- **Assessment history, Oʻahu 2016–2026 (UHERO's Hawaiʻi Housing Database):** used only to fit the five-year curve; only the fitted coefficients ship. The same values are public year by year on the counties' assessment sites.
- **UHERO's Oʻahu program files:** supplied with the submission rather than committed; the public rebuild above reproduces the Baseline and TOD files from open data.

- **The parcel layer has no owner names.** The scripts keep only the TMK, the island, the TMK parts, area and zoning.
- **Probability of development.** No owner names or addresses are used or stored. The only owner-related field is whether the parcel has the homeowner property-tax exemption. On Kauaʻi, the owner-name field was used only to drop government-owned parcels. Results are published as curves and island totals, never for individual parcels.
- **The Oʻahu files hold street addresses of properties,** which are public real property records, but no owner names or other personal information.
- **Everything the tool shows is per parcel,** from public land records and public law, so there are no small-cell or re-identification concerns.
