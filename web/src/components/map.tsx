"use client";

import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LEVEL_COLOR, overallLevel, type ParcelOutput } from "feasim-challenge";
import {
  circleMarker,
  control,
  divIcon,
  latLngBounds,
  layerGroup,
  map as leafletMap,
  marker,
  point,
  CircleMarker as LeafletCircleMarker,
  polygon,
  tileLayer,
  tooltip,
  type LatLngBounds,
  type LatLngTuple,
  type Map as LeafletMap,
  type Polygon as LeafletPolygon,
  type PathOptions,
  type PointTuple,
} from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import { createPortal } from "react-dom";

import type { ParcelRow } from "@/lib/parcels";
import { BASEMAP, dataUrl } from "@/lib/site";

// MapLibre looks for its worker next to its own script, which the bundler
// moves; point it at the copy the build emits
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

interface ParcelMapItem {
  parcel: ParcelRow;
  result: ParcelOutput;
  /** housing is not permitted here at the chosen tier */
  notApplicable?: boolean;
  /** the TOD scenario's rules reach this parcel: a Honolulu TOD district,
   *  or near a transit hub in the other counties */
  tod?: boolean;
}

interface Props {
  parcels: ParcelMapItem[];
  /** The active program's parcel rows; a new array means a new pathway. */
  rows: ParcelRow[];
  /** Parcels to frame when a pathway loads: its main region's. */
  focusRows: ParcelRow[];
  /** a parcel to zoom to, after `focusRows` (back from its full page) */
  centerParcel?: ParcelRow | null;
  /** [south-west, north-east] corners to frame when `focusRows` is empty */
  area?: [[number, number], [number, number]];
  /** the lot outlines' file in public/data/ */
  outlinesFile?: string;
  selectedParcelId: string | null;
  onSelectParcel: (parcelId: string) => void;
}

// Dot colour comes from the shared classifier, so a dot can never disagree
// with the parcel card or the scenario chips.

export const NOT_APPLICABLE_COLOR = "#f97316";
// the edge of a parcel the TOD scenario reaches (brand 700)
export const TOD_EDGE_COLOR = "#1D667F";

function feasibilityColor(
  result: ParcelOutput,
  notApplicable?: boolean
): string {
  if (notApplicable) return NOT_APPLICABLE_COLOR;
  if (result.max_units <= 0) return "#94a3b8";
  return LEVEL_COLOR[overallLevel(result)];
}

function getRadius(units: number): number {
  if (units <= 0) return 3;
  return Math.min(12, 3 + Math.sqrt(units) * 0.6);
}

// ── Clusters, dots and lot outlines ───────────────────────────────────────
// Below CLUSTER_ZOOM nearby parcels are grouped into one circle each; from
// it to OUTLINE_ZOOM every parcel is a dot; from OUTLINE_ZOOM up, the
// parcel's actual lot outline.
//
// Each set lives in its own pane, which Leaflet gives its own <canvas>.
// Crossing the threshold only hides one pane and shows the other: no layers
// are added or removed, so zooming in and out stays instant.
const CLUSTER_ZOOM = 14;
const OUTLINE_ZOOM = 15;
const DOT_PANE = "parcel-dots";
const CLUSTER_PANE = "parcel-clusters";
// parcels within this many screen pixels of a cluster's first parcel join it
const CLUSTER_RADIUS_PX = 60;

// phones (below the dashboard's sm breakpoint), where the map fills the
// screen and the cards sit over its top and bottom edges
const isNarrow = () => window.innerWidth < 640;
const OUTLINE_PANE = "parcel-outlines";

// Leaflet multi-polygon
type Outline = LatLngTuple[][][];

// one download per file, shared by every zoom-in that wants it
const outlinesPromises = new Map<string, Promise<Map<string, Outline>>>();
function loadOutlines(file: string): Promise<Map<string, Outline>> {
  let promise = outlinesPromises.get(file);
  if (!promise) {
    // served from public/data/, which git ignores (see public/data/README.md)
    promise = fetch(dataUrl(file))
      .then((res) => {
        if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
        return res.json() as Promise<[string, Outline][]>;
      })
      .then((rows) => new Map(rows))
      .catch((err) => {
        // let the next zoom-in retry rather than caching the failure
        outlinesPromises.delete(file);
        throw err;
      });
    outlinesPromises.set(file, promise);
  }
  return promise;
}

// same colours for dots and lots; dots get a slightly heavier edge. A TOD
// parcel gets a dark teal edge; the selected parcel's stays darker
function parcelStyle(
  color: string,
  selected: boolean,
  weight: number,
  tod = false
): PathOptions {
  return {
    color: selected ? "#111827" : tod ? TOD_EDGE_COLOR : "#ffffff",
    fillColor: color,
    fillOpacity: selected ? 0.85 : 0.55,
    weight: selected || tod ? 2 : weight,
    opacity: selected || tod ? 1 : 0.8,
  };
}

type ParcelLayer = LeafletPolygon | LeafletCircleMarker;

// ── Component ─────────────────────────────────────────────────────────────
// Plain Leaflet: the map is made once for its container, and the pieces
// below add their layers to it and remove them when they unmount.

export function ParcelMap({
  parcels,
  rows,
  focusRows,
  centerParcel = null,
  area,
  outlinesFile = "parcel-shapes.json",
  selectedParcelId,
  onSelectParcel,
}: Props) {
  const [map, setMap] = useState<LeafletMap | null>(null);

  // the Leaflet map, made when its container mounts and removed with it
  const attach = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const m = leafletMap(el, {
      center: [21.295, -157.835],
      zoom: 13,
      scrollWheelZoom: true,
      zoomControl: false,
      // draw the ~10k dots on one <canvas> rather than as 10k SVG paths
      preferCanvas: true,
    });
    // OpenFreeMap's light-gray Positron style by default, drawn by MapLibre
    // GL (no API key), or a provider's image tiles if the build sets
    // NEXT_PUBLIC_TILE_URL; see lib/site.ts
    if (BASEMAP.tileUrl) {
      tileLayer(BASEMAP.tileUrl, {
        attribution: BASEMAP.attribution,
        maxZoom: BASEMAP.maxZoom,
      }).addTo(m);
    } else {
      maplibreGL({
        style: BASEMAP.style,
        attributionControl: { customAttribution: BASEMAP.attribution },
      }).addTo(m);
    }
    // top left is the one corner the dashboard's cards leave free: the
    // summary and parcel card take the right, the legend the bottom left,
    // and on phones the summary bar starts clear of this corner
    control.zoom({ position: "topleft" }).addTo(m);
    m.createPane(DOT_PANE);
    m.createPane(OUTLINE_PANE);
    // over the dots and outlines, so a cluster takes the click
    m.createPane(CLUSTER_PANE).style.zIndex = "450";
    setMap(m);
    return () => {
      m.remove();
      setMap(null);
    };
  }, []);

  // One hover tooltip for the whole map, on the parcel under the pointer,
  // instead of one bound to every marker. A click only selects the parcel;
  // its details are in the parcel card beside the map.
  const [hovered, setHovered] = useState<string | null>(null);

  // phones have no hover, and a tap would leave the tooltip stuck open
  const handleHover = useCallback((tmk: string | null) => {
    if (isNarrow()) return;
    setHovered(tmk);
  }, []);

  // the map's zoom, which decides clusters, dots or outlines
  const [zoom, setZoom] = useState<number | null>(null);
  useEffect(() => {
    if (!map) return;
    const onZoom = () => setZoom(map.getZoom());
    onZoom();
    map.on("zoomend", onZoom);
    return () => {
      map.off("zoomend", onZoom);
    };
  }, [map]);
  const clustered = zoom != null && zoom < CLUSTER_ZOOM;

  const hoveredItem = useMemo(
    () =>
      hovered == null
        ? null
        : (parcels.find((item) => item.parcel.tmk === hovered) ?? null),
    [parcels, hovered]
  );

  return (
    <>
      <div ref={attach} className="z-0 h-full w-full" />
      {map && (
        <>
          <FlyToArea map={map} rows={focusRows} area={area} />
          <ZoomToParcel map={map} parcel={centerParcel} />
          <FitContainer map={map} />
          <ParcelDots
            map={map}
            parcels={parcels}
            rows={rows}
            selectedParcelId={selectedParcelId}
            onSelect={onSelectParcel}
            onHover={handleHover}
          />
          <ParcelClusters
            map={map}
            parcels={parcels}
            rows={rows}
            zoom={clustered ? Math.floor(zoom!) : null}
          />
          <ParcelOutlines
            key={outlinesFile}
            file={outlinesFile}
            clustered={clustered}
            map={map}
            parcels={parcels}
            rows={rows}
            selectedParcelId={selectedParcelId}
            onSelect={onSelectParcel}
            onHover={handleHover}
          />
          {hoveredItem && (
            <ParcelTooltip
              key={hoveredItem.parcel.tmk}
              map={map}
              item={hoveredItem}
            />
          )}
        </>
      )}
    </>
  );
}

// ── Parcel layers ─────────────────────────────────────────────────────────
// Dots and lot outlines are both one Leaflet layer per parcel of the current
// pathway, grouped and added to the map together

interface LayerProps {
  map: LeafletMap;
  parcels: ParcelMapItem[];
  rows: ParcelRow[];
  selectedParcelId: string | null;
  onSelect: (tmk: string) => void;
  onHover: (tmk: string | null) => void;
}

// adds the layers to the map with click and hover handlers, and takes them
// off again when the layers change or the map goes
function useParcelLayers(
  map: LeafletMap,
  layers: Map<string, ParcelLayer> | null,
  onSelect: (tmk: string) => void,
  onHover: (tmk: string | null) => void
) {
  // Latest handlers for the layer events, which are bound once per layer
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onHoverRef.current = onHover;
  }, [onSelect, onHover]);

  useEffect(() => {
    if (!layers) return;
    for (const [tmk, layer] of layers) {
      layer.on("click", () => onSelectRef.current(tmk));
      layer.on("mouseover", () => onHoverRef.current(tmk));
      layer.on("mouseout", () => onHoverRef.current(null));
    }
    const group = layerGroup([...layers.values()]).addTo(map);
    return () => {
      group.remove();
      for (const layer of layers.values())
        layer.off("click mouseover mouseout");
    };
  }, [map, layers]);
}

// colours and sizes each layer from its parcel's result
function useParcelStyles(
  layers: Map<string, ParcelLayer> | null,
  parcels: ParcelMapItem[],
  selectedParcelId: string | null,
  weight: number
) {
  // Style key last applied to each layer, so an unchanged parcel is skipped
  const applied = useRef(new WeakMap<object, string>());
  useEffect(() => {
    if (!layers) return;
    for (const { parcel, result, notApplicable, tod } of parcels) {
      const layer = layers.get(parcel.tmk);
      if (!layer) continue;
      const color = feasibilityColor(result, notApplicable);
      const selected = parcel.tmk === selectedParcelId;
      const radius = getRadius(result.max_units);
      const key = `${color}|${selected}|${radius}|${!!tod}`;
      if (applied.current.get(layer) === key) continue;
      applied.current.set(layer, key);

      layer.setStyle(parcelStyle(color, selected, weight, tod));
      if (layer instanceof LeafletCircleMarker) layer.setRadius(radius);
      // draw the selected parcel's dark edge over its neighbours'
      if (selected) layer.bringToFront();
    }
  }, [layers, parcels, selectedParcelId, weight]);
}

function ParcelDots({
  map,
  parcels,
  rows,
  selectedParcelId,
  onSelect,
  onHover,
}: LayerProps) {
  const layers = useMemo(() => {
    const out = new Map<string, ParcelLayer>();
    for (const row of rows)
      out.set(row.tmk, circleMarker([row.lat, row.lng], { pane: DOT_PANE }));
    return out;
  }, [rows]);
  useParcelLayers(map, layers, onSelect, onHover);
  useParcelStyles(layers, parcels, selectedParcelId, 0.6);
  return null;
}

function ParcelOutlines({
  file,
  map,
  parcels,
  rows,
  selectedParcelId,
  onSelect,
  onHover,
  clustered,
}: LayerProps & { file: string; clustered: boolean }) {
  const [zoom, setZoom] = useState(() => map.getZoom());
  useEffect(() => {
    const onZoom = () => setZoom(map.getZoom());
    map.on("zoomend", onZoom);
    return () => {
      map.off("zoomend", onZoom);
    };
  }, [map]);
  const wantOutlines = zoom >= OUTLINE_ZOOM;

  const [outlines, setOutlines] = useState<Map<string, Outline> | null>(null);
  useEffect(() => {
    if (!wantOutlines || outlines) return;
    let live = true;
    loadOutlines(file)
      .then((loaded) => {
        if (live) setOutlines(loaded);
      })
      // dots stay up meanwhile; the next zoom-in retries
      .catch((err) => console.error("Failed to load parcel outlines", err));
    return () => {
      live = false;
    };
  }, [wantOutlines, outlines, file]);

  // Outlines only replace the dots once they have arrived
  const showOutlines = wantOutlines && outlines != null;

  // a lot without an outline is drawn as a dot in the outline pane
  const layers = useMemo(() => {
    if (!outlines) return null;
    const out = new Map<string, ParcelLayer>();
    for (const row of rows) {
      const outline = outlines.get(row.tmk);
      out.set(
        row.tmk,
        outline
          ? polygon(outline, { pane: OUTLINE_PANE })
          : circleMarker([row.lat, row.lng], { pane: OUTLINE_PANE })
      );
    }
    return out;
  }, [outlines, rows]);
  useParcelLayers(map, layers, onSelect, onHover);
  useParcelStyles(layers, parcels, selectedParcelId, 0.5);

  // Show one pane, hide the others; all are made with the map
  useEffect(() => {
    const dots = map.getPane(DOT_PANE);
    const lots = map.getPane(OUTLINE_PANE);
    const groups = map.getPane(CLUSTER_PANE);
    if (dots) dots.style.display = showOutlines || clustered ? "none" : "";
    if (lots) lots.style.display = showOutlines ? "" : "none";
    if (groups) groups.style.display = clustered ? "" : "none";
  }, [map, showOutlines, clustered, layers]);

  return null;
}

// ── Clusters ──────────────────────────────────────────────────────────────
// Zoomed out, parcels near each other on screen become one circle: its
// number is how many parcels it holds, its colour the feasibility level
// holding most of their potential units, its size grows with the count.
// A click zooms to its parcels. Which parcels group together depends only
// on the zoom; the colours follow the levers.

interface Cluster {
  lat: number;
  lng: number;
  tmks: string[];
  bounds: LatLngBounds;
}

// Greedy grouping on screen pixels at one zoom: each parcel not yet taken
// starts a cluster and takes every parcel within CLUSTER_RADIUS_PX of it,
// found through a grid of cells that size
function clusterRows(map: LeafletMap, rows: ParcelRow[], zoom: number): Cluster[] {
  const r = CLUSTER_RADIUS_PX;
  const pts = rows.map((row) => map.project([row.lat, row.lng], zoom));
  const grid = new Map<string, number[]>();
  pts.forEach((p, i) => {
    const key = `${Math.floor(p.x / r)},${Math.floor(p.y / r)}`;
    const cell = grid.get(key);
    if (cell) cell.push(i);
    else grid.set(key, [i]);
  });
  const taken = new Uint8Array(rows.length);
  const out: Cluster[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (taken[i]) continue;
    const cx = Math.floor(pts[i].x / r);
    const cy = Math.floor(pts[i].y / r);
    const members: number[] = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const j of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
          if (taken[j] || pts[i].distanceTo(pts[j]) > r) continue;
          taken[j] = 1;
          members.push(j);
        }
    const lat = members.reduce((a, j) => a + rows[j].lat, 0) / members.length;
    const lng = members.reduce((a, j) => a + rows[j].lng, 0) / members.length;
    out.push({
      lat,
      lng,
      tmks: members.map((j) => rows[j].tmk),
      bounds: latLngBounds(members.map((j) => [rows[j].lat, rows[j].lng] as LatLngTuple)),
    });
  }
  return out;
}

function clusterSize(count: number): number {
  return Math.round(Math.min(56, 22 + Math.sqrt(count) * 1.4));
}

function ParcelClusters({
  map,
  parcels,
  rows,
  zoom,
}: {
  map: LeafletMap;
  parcels: ParcelMapItem[];
  rows: ParcelRow[];
  /** the whole zoom level to group at; null when zoomed in past clusters */
  zoom: number | null;
}) {
  // groups per zoom level, kept until the pathway's parcels change
  const cache = useMemo(() => new Map<number, Cluster[]>(), [rows]);
  const clusters = useMemo(() => {
    if (zoom == null) return null;
    let found = cache.get(zoom);
    if (!found) {
      found = clusterRows(map, rows, zoom);
      cache.set(zoom, found);
    }
    return found;
  }, [map, rows, zoom, cache]);

  const byTmk = useMemo(
    () => new Map(parcels.map((item) => [item.parcel.tmk, item])),
    [parcels]
  );

  useEffect(() => {
    if (!clusters) return;
    const markers = clusters.map((c) => {
      // the colour holding most of the cluster's potential units
      const unitsByColor = new Map<string, number>();
      let units = 0;
      let strong = 0;
      let tod = 0;
      for (const tmk of c.tmks) {
        const item = byTmk.get(tmk);
        if (!item) continue;
        if (item.tod) tod += 1;
        const color = feasibilityColor(item.result, item.notApplicable);
        const u = Math.max(item.result.max_units, 0);
        units += u;
        if (!item.notApplicable && u > 0 && overallLevel(item.result) === "strong") strong += u;
        unitsByColor.set(color, (unitsByColor.get(color) ?? 0) + u);
      }
      const color =
        [...unitsByColor.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#94a3b8";
      const size = clusterSize(c.tmks.length);
      const m = marker([c.lat, c.lng], {
        pane: CLUSTER_PANE,
        icon: divIcon({
          className: "",
          iconSize: [size, size],
          html: `<div style="width:${size}px;height:${size}px;background:${color};opacity:0.85;border:${tod > 0 ? `3px solid ${TOD_EDGE_COLOR}` : "2px solid #fff"};border-radius:9999px;box-shadow:0 1px 4px rgba(15,23,42,0.3);display:flex;align-items:center;justify-content:center;color:#fff;font:600 11px/1 system-ui,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,0.35)">${c.tmks.length.toLocaleString()}</div>`,
        }),
      });
      const share = units > 0 ? Math.round((strong / units) * 100) : 0;
      m.bindTooltip(
        `${c.tmks.length.toLocaleString()} parcels · ${units.toLocaleString()} potential units · ${share}% of units pencil${tod > 0 ? ` · ${tod.toLocaleString()} TOD` : ""}`,
        { direction: "top", offset: [0, -size / 2] }
      );
      // zoom to its parcels, at least two levels in, up to where dots show
      m.on("click", () => {
        const pad = cardPadding();
        const fit = map.getBoundsZoom(c.bounds, false, point(
          pad.paddingTopLeft[0] + pad.paddingBottomRight[0],
          pad.paddingTopLeft[1] + pad.paddingBottomRight[1]
        ));
        const z = Math.min(CLUSTER_ZOOM, Math.max(map.getZoom() + 2, fit));
        map.flyTo(c.bounds.getCenter(), z, { duration: 0.6 });
      });
      return m;
    });
    const group = layerGroup(markers).addTo(map);
    return () => {
      group.remove();
    };
  }, [map, clusters, byTmk]);

  return null;
}

// Leaflet only re-measures on a window resize; the dashboard's side panels
// open and close without one, so watch the container itself
function FitContainer({ map }: { map: LeafletMap }) {
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      // it can fire once more after the map is removed (a data switch)
      try {
        map.invalidateSize();
      } catch {
        // the map is gone; the new one has its own observer
      }
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

// keep the parcels clear of the cards over the map
function cardPadding() {
  return isNarrow()
    ? {
        paddingTopLeft: [24, 130] as PointTuple,
        paddingBottomRight: [24, 110] as PointTuple,
      }
    : {
        paddingTopLeft: [40, 40] as PointTuple,
        paddingBottomRight: [380, 40] as PointTuple,
      };
}

// zoom to one parcel, rendered after FlyToArea
function ZoomToParcel({
  map,
  parcel,
}: {
  map: LeafletMap;
  parcel: ParcelRow | null;
}) {
  useEffect(() => {
    if (!parcel) return;
    const point: LatLngTuple = [parcel.lat, parcel.lng];
    map.fitBounds(latLngBounds([point, point]), {
      ...cardPadding(),
      maxZoom: OUTLINE_ZOOM + 1,
    });
  }, [map, parcel]);
  return null;
}

// Frame the region holding most of the pathway's parcels whenever a pathway
// loads, or the county's islands when it has no parcels. Fly there if the
// map was already framed somewhere else.
function FlyToArea({
  map,
  rows,
  area,
}: {
  map: LeafletMap;
  rows: ParcelRow[];
  area?: [[number, number], [number, number]];
}) {
  const framed = useRef<LatLngBounds | null>(null);

  useEffect(() => {
    if (rows.length === 0 && !area) return;
    const bounds =
      rows.length > 0
        ? latLngBounds(rows.map((p) => [p.lat, p.lng] as LatLngTuple))
        : latLngBounds(area!);
    if (framed.current?.equals(bounds)) return;
    const padding = cardPadding();
    if (framed.current) map.flyToBounds(bounds, { ...padding, duration: 1 });
    else map.fitBounds(bounds, padding);
    framed.current = bounds;
  }, [map, rows, area]);

  return null;
}

// the hover preview: parcel number and street address; the details are in
// the parcel card a click opens. Opened on the map directly, with its
// content rendered into it
function ParcelTooltip({
  map,
  item: { parcel },
}: {
  map: LeafletMap;
  item: ParcelMapItem;
}) {
  const [content] = useState(() => document.createElement("div"));
  useEffect(() => {
    const tip = tooltip({
      direction: "top",
      offset: [0, -8],
      // the old click popup's box: padding, rounded corners and soft shadow
      className:
        "!rounded-xl !border-0 !py-[13px] !pl-5 !pr-6 !shadow-[0_3px_14px_rgba(0,0,0,0.4)]",
    })
      .setLatLng([parcel.lat, parcel.lng])
      .setContent(content);
    map.openTooltip(tip);
    return () => {
      map.closeTooltip(tip);
    };
  }, [map, content, parcel.lat, parcel.lng]);

  return createPortal(
    <div className="text-sm">
      <div className="font-semibold">{parcel.tmk}</div>
      {parcel.address && <div>{parcel.address}</div>}
    </div>,
    content
  );
}
