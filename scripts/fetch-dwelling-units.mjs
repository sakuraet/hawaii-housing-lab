// Downloads the dwelling units on each lot, statewide, for the
// homes-in-five-years card's net new units (src/production/pdev.ts): a
// project adds its units minus the ones already there.
//
// Source: the Hawaiʻi Statewide GIS Program's parcels with bedrooms,
// bathrooms and units (HI_Parcels_Bedrooms_Bathrooms_Units, TMKs as of May
// 2024, the counties' own records), the layer Patrick Spence's apartment
// curve uses (pdev/code/apartments). Public, no key. Only the TMK, county and
// unit count are downloaded, not the shapes.
//
// Output: data/dwelling_units_2024.tsv (TMK, county, units), one row per
// record; a TMK with several records (condominium units) sums them.
//
// Usage (from the repo root):
//   node scripts/fetch-dwelling-units.mjs

import { writeFileSync } from "node:fs";
import { join } from "node:path";

const LAYER =
  "https://services1.arcgis.com/x4h61KaW16vFs7PM/arcgis/rest/services/HI_Parcels_Bedrooms_Bathrooms_Units/FeatureServer/0/query";
const PAGE = 2000;

const rows = ["TMK\tcounty\tunits"];
for (let offset = 0; ; offset += PAGE) {
  const q = new URLSearchParams({
    where: "1=1",
    outFields: "TMK,county,COUNT_Units",
    returnGeometry: "false",
    orderByFields: "OBJECTID",
    resultOffset: String(offset),
    resultRecordCount: String(PAGE),
    f: "json",
  });
  let data;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${LAYER}?${q}`, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
      if (data.error) throw new Error(JSON.stringify(data.error));
      break;
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  for (const { attributes: a } of data.features) rows.push(`${a.TMK}\t${a.county}\t${a.COUNT_Units ?? 0}`);
  if (data.features.length < PAGE && !data.exceededTransferLimit) break;
}
writeFileSync(join("data", "dwelling_units_2024.tsv"), rows.join("\n") + "\n");
console.log(`data/dwelling_units_2024.tsv: ${(rows.length - 1).toLocaleString()} records`);
