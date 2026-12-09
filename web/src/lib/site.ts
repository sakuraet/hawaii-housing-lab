// site.ts — where the dashboard finds its data files and its map tiles.
//
// Both can change without touching the code: the data prefix follows the
// site's base path (empty locally, "/hawaii-housing-lab" on GitHub Pages; see
// next.config.ts), and the basemap can be pointed at another tile provider
// with two environment variables at build time.

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// a map data file in public/data/, which git ignores (see public/data/README.md)
export function dataUrl(file: string): string {
  return `${BASE_PATH}/data/${file}`;
}

// The basemap. The default is OpenFreeMap's Positron style: a plain light-gray
// map drawn from OpenStreetMap data, with no terrain, so the parcel colors
// stand out. OpenFreeMap needs no key or account and allows any use,
// commercial included, with credit to OpenFreeMap, OpenMapTiles and
// OpenStreetMap (https://openfreemap.org); the map is a Produced Work under
// OpenStreetMap's ODbL. Its tiles are vector data, which MapLibre GL draws
// inside the Leaflet map (components/map.tsx).
//
// To use another provider's image tiles instead, set NEXT_PUBLIC_TILE_URL
// (a {z}/{x}/{y} URL) and NEXT_PUBLIC_TILE_ATTRIBUTION at build time (see
// docs/DISCLOSURES.md).
export const BASEMAP = {
  style: "https://tiles.openfreemap.org/styles/positron",
  tileUrl: process.env.NEXT_PUBLIC_TILE_URL || "",
  attribution:
    process.env.NEXT_PUBLIC_TILE_ATTRIBUTION ||
    '<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
};
