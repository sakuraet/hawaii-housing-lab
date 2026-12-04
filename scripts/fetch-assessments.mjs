// Downloads each lot's assessed land and building value, 2026 roll, from the
// counties' public records, for the homes-in-five-years card's profit ratio
// (src/production/pdev.ts; scripts/add-map-pdev-fields.mjs). Public, no key;
// no shapes are downloaded.
//
//   Honolulu       the City's CadastralTables, ASMTPITT (tax year 2026), the
//                  table Patrick Spence's p-dev work uses; condominium units
//                  of one lot are added together
//   Maui, Hawaiʻi  the Hawaiʻi Statewide GIS Program's county parcel layers
//                  (ParcelsZoning MapServer 30 and 5), which carry the
//                  counties' current values
//   Kauaʻi         publishes no assessed values
//
// Output: data/assessed_2026.tsv (TMK as 9 digits, land, building).
//
// Usage (from the repo root):
//   node scripts/fetch-assessments.mjs

import { writeFileSync } from "node:fs";
import { join } from "node:path";

const SOURCES = [
  {
    county: "Honolulu",
    url: "https://services.arcgis.com/tNJpAOha4mODLkXz/arcgis/rest/services/CadastralTables/FeatureServer/10/query",
    where: "taxyr = 2026",
    fields: "objectid,tmk,landvalue,buildingvalue",
    page: 2000,
    row: (a) => [`1${a.tmk}`, a.landvalue, a.buildingvalue],
  },
  {
    county: "Maui",
    url: "https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/30/query",
    where: "1=1",
    fields: "objectid,tmk,landvalue,bldgvalue",
    page: 1000,
    row: (a) => [String(a.tmk), a.landvalue, a.bldgvalue],
  },
  {
    county: "Hawaiʻi",
    url: "https://geodata.hawaii.gov/arcgis/rest/services/ParcelsZoning/MapServer/5/query",
    where: "1=1",
    fields: "objectid,tmk,landvalue,bldgvalue",
    page: 1000,
    row: (a) => [String(a.tmk), a.landvalue, a.bldgvalue],
  },
];

async function getJson(url, tries = 4) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(JSON.stringify(data.error));
      return data;
    } catch (e) {
      if (attempt >= tries) throw e;
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
}

/** the records with object IDs in (from, to]; a range the server keeps
 *  failing on is split in half until the records it cannot return are found,
 *  which are counted and skipped */
async function fetchRange(s, from, to, skipped) {
  const q = new URLSearchParams({
    where: `(${s.where}) AND objectid > ${from} AND objectid <= ${to}`,
    outFields: s.fields,
    returnGeometry: "false",
    f: "json",
  });
  try {
    return (await getJson(`${s.url}?${q}`, to - from > 1 ? 2 : 3)).features;
  } catch (e) {
    if (to - from <= 1) {
      skipped.push(to);
      return [];
    }
    const mid = from + Math.floor((to - from) / 2);
    return [...(await fetchRange(s, from, mid, skipped)), ...(await fetchRange(s, mid, to, skipped))];
  }
}

const totals = new Map(); // 9-digit TMK -> [land, building]
for (const s of SOURCES) {
  let n = 0;
  const skipped = [];
  // pages by object ID range: the State's map server fails offset paging
  const stats = new URLSearchParams({
    where: s.where,
    outStatistics: JSON.stringify([{ statisticType: "max", onStatisticField: "objectid", outStatisticFieldName: "m" }]),
    f: "json",
  });
  const maxId = Object.values((await getJson(`${s.url}?${stats}`)).features[0].attributes)[0];
  for (let from = 0; from < maxId; from += s.page) {
    for (const { attributes } of await fetchRange(s, from, from + s.page, skipped)) {
      const [tmk, land, bldg] = s.row(attributes);
      if (!/^\d{9}$/.test(tmk)) continue;
      const t = totals.get(tmk) ?? [0, 0];
      totals.set(tmk, [t[0] + (Number(land) || 0), t[1] + (Number(bldg) || 0)]);
      n++;
    }
  }
  console.log(`${s.county}: ${n.toLocaleString()} records${skipped.length ? `; the server could not return ${skipped.length} (object IDs ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? ", ..." : ""})` : ""}`);
}
const lines = ["TMK\tland\tbuilding", ...[...totals].map(([t, [l, b]]) => `${t}\t${l}\t${b}`)];
writeFileSync(join("data", "assessed_2026.tsv"), lines.join("\n") + "\n");
console.log(`data/assessed_2026.tsv: ${totals.size.toLocaleString()} lots`);
