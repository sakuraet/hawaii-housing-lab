"use client";

import { LOCK_COLOR } from "@/lib/theme";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import dynamic from "next/dynamic";
import {
  benchmarkEligible,
  calcParcel,
  COUNTY_PERMITS_2020_24,
  expectedHomes,
  hasScenario,
  overallLevel,
  pathwayEnvelope,
  rlvRatio,
  SCENARIO_PARKING_RATIO,
  SCENARIO_TOD_TIER,
  scenarioIds,
  scenarioOf,
  stackLabel,
  todBenchmarkLevers,
  type Envelope,
  type SliderInputs,
  type TodDensity,
  type TodTier,
} from "feasim-challenge";
import {
  ChevronLeft,
  Map as MapIcon,
  PanelLeft,
  PanelRight,
  SlidersHorizontal,
  X,
} from "lucide-react";

import InlineLoaderSimple from "@/components/ui/loading-inline-tag";

import type { ParcelRow, Region } from "@/lib/parcels";
import type { ProgramId } from "feasim-challenge";
import { runGauge, type ParcelResult } from "@/lib/run-parcels";
import { ControlPanel } from "@/components/control-panel";
import { MapLegend } from "@/components/legend";
import { ParcelInfoOverlay } from "@/components/parcel-card";
import { ProjectSummaryView } from "@/components/project-summary-view";
import {
  countyOf,
  DEFAULT_COUNTY,
  type CountyId,
} from "@/localities/counties";
import { ScenarioSummaryOverlay } from "@/components/summary";
import {
  dataKeyFor,
  prefetchAllParcels,
  useParcels,
} from "@/lib/load-parcels";
import {
  defaultsFor,
  derivedLevers,
  useLevers,
} from "@/lib/levers";
import {
  maxFarFor,
  parcelLevers,
  pathwayOf,
  rebaseLevers,
  type GaugeInputs,
} from "@/localities/honolulu/pathway-defaults";
import type { BreakdownRow } from "@/components/summary";

const ParcelMap = dynamic(
  () => import("@/components/map").then((m) => m.ParcelMap),
  { ssr: false }
);

const NO_PARCELS: ParcelRow[] = [];

// ── Parcel Region ──────────────────────────────────────────────────
// The summary header names the region holding most of a pathway's parcels
const REGION_NAME: Record<Region, string> = {
  south: "South Oʻahu",
  east: "East Oʻahu",
  north: "North Oʻahu",
  central: "Central Oʻahu",
  west: "West Oʻahu",
};

/** The region holding the most of these parcels, with its parcels. */
// Oʻahu's parcels are grouped by region, the other counties' by island
const areaOf = (row: ParcelRow): string | undefined => row.region ?? row.island;
const areaName = (area: string) => REGION_NAME[area as Region] ?? area;

function mainRegion(rows: ParcelRow[]): {
  region: string | null;
  rows: ParcelRow[];
} {
  const byRegion = new Map<string, ParcelRow[]>();
  for (const row of rows) {
    const area = areaOf(row);
    if (area === undefined) continue;
    const group = byRegion.get(area);
    if (group) group.push(row);
    else byRegion.set(area, [row]);
  }
  let main: { region: string | null; rows: ParcelRow[] } = {
    region: null,
    rows: NO_PARCELS,
  };
  for (const [region, group] of byRegion) {
    if (group.length > main.rows.length) main = { region, rows: group };
  }
  return main;
}

// ── Runs over every parcel ─────────────────────────────────────────────────
// Honolulu runs the chosen pathway; every other county runs its own current
// zoning (the engine's "current" pathway with the county's locality), as the
// parcel runner does
const isHonolulu = (county: CountyId) => county === "hi-honolulu";
const pathwayFor = (program: string, county: CountyId): ProgramId =>
  isHonolulu(county) ? pathwayOf(program) : "current";

// the levers that differ from the county's baseline: the other counties run
// on their own defaults, so only the checked scenarios' levers (parking,
// fees) and the user's moved levers carry over
function movedLevers(sliders: GaugeInputs, county: CountyId): GaugeInputs {
  const defaults = defaultsFor([], county);
  const moved = { program: "current" } as GaugeInputs;
  for (const key of Object.keys(sliders) as (keyof GaugeInputs)[]) {
    if (key === "program" || key === "scenarios") continue;
    if (JSON.stringify(sliders[key]) !== JSON.stringify(defaults[key]))
      moved[key] = sliders[key] as never;
  }
  return moved;
}

// The TOD scenario: Honolulu's TOD rules reach only parcels in a TOD special
// district (PD-T or IPD-T); every other parcel keeps its Baseline result
const inTodDistrict = (parcel: ParcelRow) => Boolean(parcel.tod_regime);

// The TOD scenario in the other counties: the benchmark TOD rule
// (src/scenarios/tod.ts) within ½ mile of the county's transit hub or a bus
// stop where all routes together run every 15 minutes at peak
// (todScenarioStops; scripts/add-map-transit.mjs); every other parcel keeps
// its Baseline result
const nearHub = (parcel: ParcelRow) =>
  benchmarkEligible(parcel.transit_distance_mi);

// a parcel's levers under current zoning in another county; with TOD checked
// near a hub, the benchmark's height, FAR, unit cap and parking (its density
// as the TOD Density option says: FAR and density × 2, or Act 159's FAR
// 4.0), with the height and FAR levers' changes applied to them and a parking
// ratio the user or the Parking scenario set kept
function currentLevers(
  row: ParcelRow,
  s: GaugeInputs,
  county: CountyId,
  density: TodDensity = "benchmark"
): SliderInputs {
  const moved = movedLevers(s, county);
  const levers = parcelLevers("current", row, moved);
  if (!hasScenario(s.scenarios, "tod") || !nearHub(row)) return levers;
  const b = todBenchmarkLevers("current", { ...row, locality: county }, undefined, density);
  const { height_delta = 0, far_delta = 0 } = moved;
  return {
    ...levers,
    ...b,
    // a ratio the user set wins; the Parking scenario's 0.9 only where it is
    // lower than the benchmark's
    ...(moved.parking_ratio !== undefined && {
      parking_ratio:
        hasScenario(s.scenarios, "parking") &&
        moved.parking_ratio === SCENARIO_PARKING_RATIO &&
        b.parking_ratio !== undefined
          ? Math.min(moved.parking_ratio, b.parking_ratio)
          : moved.parking_ratio,
    }),
    ...(b.height_limit !== undefined &&
      height_delta !== 0 && {
        height_limit: Math.max(0, b.height_limit + height_delta),
      }),
    ...(b.max_far !== undefined &&
      far_delta !== 0 && { max_far: Math.max(0, b.max_far + far_delta) }),
  };
}

// Honolulu outside a TOD district: the levers as if TOD were unchecked. A
// lever still at the TOD stack's default goes back to the stack's without
// TOD (parking 0.9 to 0.95, 10 ft floors to the Standard pathway's); the
// other checked scenarios' levers (the parking and fee cuts) and a lever
// the user moved stay
function outsideTodLevers(s: GaugeInputs): GaugeInputs {
  return rebaseLevers(
    s,
    scenarioIds(s.scenarios).filter((id) => id !== "tod")
  );
}

// one pathway's results for every parcel cached (run-parcels.ts)
function runPathway(
  program: string,
  parcels: ParcelRow[],
  sliders: GaugeInputs,
  tierPdt: TodTier,
  tierIpdt: TodTier,
  county: CountyId,
  /** other counties' TOD scenario: how density rises near a hub */
  todDensity: TodDensity = "benchmark",
  /** the parcels' data file, for the cache, when it isn't the program's own
   *  (the Baseline run on the TOD scenario's parcels) */
  dataKey = dataKeyFor(program, county)
): ParcelResult[] {
  if (parcels.length === 0) return [];
  if (!isHonolulu(county)) {
    const calc = (parcel: ParcelRow, s: GaugeInputs) => {
      const row = { ...parcel, locality: county };
      return calcParcel("current", row, currentLevers(row, s, county, todDensity));
    };
    return runGauge(`${dataKey}|${todDensity}`, parcels, sliders, calc);
  }
  const pathway = pathwayOf(program);
  const calc = (parcel: ParcelRow, s: GaugeInputs) => {
    if (pathway === "tod" && !inTodDistrict(parcel)) {
      const levers = outsideTodLevers(s);
      return calcParcel(
        pathwayOf(levers.program),
        parcel,
        parcelLevers(pathwayOf(levers.program), parcel, levers)
      );
    }
    const opts =
      pathway === "tod"
        ? { tier: parcel.tod_regime === "pdt" ? tierPdt : tierIpdt }
        : {};
    return calcParcel(
      pathway,
      parcel,
      parcelLevers(pathway, parcel, s, opts),
      opts
    );
  };
  return runGauge(
    `${dataKey}${program === "tod" ? `|${tierPdt}|${tierIpdt}` : ""}`,
    parcels,
    sliders,
    calc
  );
}

// the pathway the TOD rules follow: Honolulu's choice, "current" elsewhere
const programIn = (program: string, county: CountyId) =>
  isHonolulu(county) ? program : "current";

// TOD only: each parcel's envelope status at its regime's tier
function todStatusOf(
  program: string,
  results: ParcelResult[],
  tierPdt: TodTier,
  tierIpdt: TodTier
): Map<string, Envelope["status"]> {
  const out = new Map<string, Envelope["status"]>();
  if (program !== "tod") return out;
  for (const { parcel } of results) {
    // outside a TOD district the parcel runs the Baseline
    if (!inTodDistrict(parcel)) continue;
    const tier = parcel.tod_regime === "pdt" ? tierPdt : tierIpdt;
    out.set(parcel.tmk, pathwayEnvelope("tod", parcel, { tier }).status);
  }
  return out;
}

// scenario card's figures for one run
function summarize(
  results: ParcelResult[],
  todStatus: Map<string, Envelope["status"]>,
  county: CountyId
) {
  // "not modeled" and "not applicable" are not infeasible: keep them out of
  // the denominator
  const modeled = results.filter((item) => {
    const status = todStatus.get(item.parcel.tmk);
    return status !== "not_modeled" && status !== "not_applicable";
  });
  const valid = modeled.filter(
    (item) => isFinite(item.result.max_units) && item.result.max_units > 0
  );

  // homes expected in five years: each parcel's chance of being built
  // (src/production/pdev.ts) times its net new units, the finished share
  const expected = expectedHomes(
    valid.map((item) => ({
      output: item.result,
      locality: county,
      tmk: item.parcel.tmk,
      assessed_value: item.parcel.assessed_value,
      existing_units: item.parcel.existing_units,
    }))
  );

  const n = valid.length;
  if (n === 0) {
    return {
      expected,
      totalUnits: 0,
      totalAffordableUnits: 0,
      strongUnits: 0,
      avgRoc: null,
      avgTargetRoc: null,
      avgRlvRatio: null,
      avgEquityMultiple: null,
      avgLeveredIrr: null,
      pctStrong: null,
      pctMarginal: null,
      pctPoor: null,
    };
  }

  let totalUnits = 0;
  let totalAffordable = 0;
  let strongUnits = 0;
  let sumRoc = 0;
  let sumTargetRoc = 0;
  let sumRlvRatio = 0;
  let nRlv = 0;
  let sumEqMult = 0;
  // a project whose cash flows never turn positive has no IRR: leave it out
  let sumIrr = 0;
  let nIrr = 0;
  let countStrong = 0;
  let countMarginal = 0;
  let countPoor = 0;

  for (const { result: r } of valid) {
    totalUnits += r.max_units;
    totalAffordable += r.affordable_units;
    sumRoc += r.dev_roc;
    sumTargetRoc += r.dev_target_roc;
    sumEqMult += r.dev_equity_multiple;
    if (isFinite(r.dev_levered_irr)) {
      sumIrr += r.dev_levered_irr;
      nIrr++;
    }

    const ratio = rlvRatio(r);
    if (ratio != null) {
      sumRlvRatio += ratio;
      nRlv++;
    }

    // same classifier the map dots and the parcel card use; a parcel's units
    // pencil when it rates Strong
    const level = overallLevel(r);
    if (level === "strong") {
      countStrong++;
      strongUnits += r.max_units;
    } else if (level === "marginal") countMarginal++;
    else countPoor++;
  }

  return {
    expected,
    totalUnits,
    totalAffordableUnits: totalAffordable,
    strongUnits,
    avgRoc: sumRoc / n,
    avgTargetRoc: sumTargetRoc / n,
    avgRlvRatio: nRlv > 0 ? sumRlvRatio / nRlv : null,
    avgEquityMultiple: sumEqMult / n,
    avgLeveredIrr: nIrr > 0 ? sumIrr / nIrr : null,
    pctStrong: countStrong / n,
    pctMarginal: countMarginal / n,
    pctPoor: countPoor / n,
  };
}

// ── Component ──────────────────────────────────────────────────────────────
export function PolicyGaugeDashboard() {
  // the county on the map; its parcels are the only ones run
  const [county, setCounty] = useState<CountyId>(DEFAULT_COUNTY);

  // opens on Standard, which is the bill6 pathway (see PROGRAMS in control-panel)
  const {
    inputs,
    modified,
    setFactor,
    handleInputsChange,
    handleReset,
    changeCounty,
    lockCount,
  } = useLevers(undefined, county);
  // the levers take the new county's defaults (Maui's land cost and unit mix)
  const selectCounty = (next: CountyId) => {
    setCounty(next);
    changeCounty(next);
  };

  // The map and summary follow a deferred copy of the inputs: the control
  // panel repaints with the new value immediately, and the ~10k-parcel rerun
  // happens in a lower-priority render instead of blocking it. The county is
  // deferred with them: a county switch also resets the levers to the new
  // county's defaults, and a map run on the new county with the old county's
  // levers (another scenario's program on Honolulu's files) would show wrong
  // numbers until the rerun lands
  const live = useMemo(() => ({ inputs, county }), [inputs, county]);
  const deferred = useDeferredValue(live);
  const mapInputs = deferred.inputs;
  const mapCounty = deferred.county;

  const loadedParcels = useParcels(mapInputs.program, mapCounty);
  const activeParcels = useMemo(
    () =>
      loadedParcels
        ? loadedParcels.filter(
            (row) => (row.locality ?? "hi-honolulu") === mapCounty
          )
        : NO_PARCELS,
    [loadedParcels, mapCounty]
  );
  const parcelsLoading = loadedParcels === null;

  // once the first pathway is on screen, warm the other pathways' chunks so
  // switching doesn't wait on the network
  useEffect(() => {
    if (!parcelsLoading) void prefetchAllParcels();
  }, [parcelsLoading]);

  // PD-T and IPD-T parcels each take their own tier, starting at the TOD
  // scenario's (full approval)
  const [todTierPdt, setTodTierPdt] = useState<TodTier>(SCENARIO_TOD_TIER);
  const [todTierIpdt, setTodTierIpdt] = useState<TodTier>(SCENARIO_TOD_TIER);
  // the other counties' TOD scenario: the team's benchmark (FAR and density
  // × 2) or Act 159's FAR 4.0
  const [todDensity, setTodDensity] = useState<TodDensity>("benchmark");

  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  // Whether the user has clicked a parcel since this pathway loaded. Until
  // they do, the header names the pathway's main region; after, the clicked
  // parcel's.
  const [userPicked, setUserPicked] = useState(false);

  // the selected parcel's project details, in a slide-out panel
  const [projectSummaryOpen, setProjectSummaryOpen] = useState(false);
  // the map area, which the project details open inside
  const [mapArea, setMapArea] = useState<HTMLElement | null>(null);
  // the legend shrinks to one short row when the panels leave the map narrow
  // (e.g. an iPad in landscape), not only on phones
  const [mapNarrow, setMapNarrow] = useState(false);
  useEffect(() => {
    if (!mapArea) return;
    const observer = new ResizeObserver(([entry]) => {
      setMapNarrow(entry.contentRect.width < 760);
    });
    observer.observe(mapArea);
    return () => observer.disconnect();
  }, [mapArea]);
  // Below lg the map fills the screen: the levers slide in from the left and
  // the parcel card only opens on a tapped parcel. Neither applies on desktop,
  // where both are always shown.
  const [leversOpen, setLeversOpen] = useState(false);
  const [parcelCardOpen, setParcelCardOpen] = useState(false);
  // the summary bar's breakdown, folded away when a parcel card opens so the
  // two don't stack over the map
  const [summaryOpen, setSummaryOpen] = useState(false);
  // desktop: either side panel can be put away
  const [showLevers, setShowLevers] = useState(true);
  const [showResults, setShowResults] = useState(true);

  // region holding most of this pathway's parcels
  const mainArea = useMemo(() => mainRegion(activeParcels), [activeParcels]);

  // Reset selection when program switches (or its data arrives), to a parcel
  // in the region the map is about to fly to. Not derivable state (the user
  // can also select parcels), so it is reset while rendering when the area
  // changes, rather than in an effect
  const [selectionArea, setSelectionArea] = useState<typeof mainArea | null>(
    null
  );
  if (selectionArea !== mainArea) {
    setSelectionArea(mainArea);
    setSelectedParcelId(mainArea.rows[0]?.tmk ?? null);
    setUserPicked(false);
    setParcelCardOpen(false);
  }

  const handleSelectParcel = useCallback((tmk: string) => {
    setSelectedParcelId(tmk);
    setUserPicked(true);
    setParcelCardOpen(true);
    setSummaryOpen(false);
  }, []);

  // the tour starts on the map, with nothing else open over it
  const handleTourStart = useCallback(() => {
    setLeversOpen(false);
    setSummaryOpen(false);
    // the tour points at both panels
    setShowLevers(true);
    setShowResults(true);
  }, []);

  // Escape closes the levers drawer on small screens
  useEffect(() => {
    if (!leversOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLeversOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leversOpen]);

  // Run gauge calc for every parcel on slider change (cached — see run-gauge.ts)
  const parcelResults = useMemo(
    () =>
      runPathway(
        mapInputs.program,
        activeParcels,
        mapInputs,
        todTierPdt,
        todTierIpdt,
        mapCounty,
        todDensity
      ),
    [activeParcels, mapInputs, todTierPdt, todTierIpdt, mapCounty, todDensity]
  );

  // TOD only: each parcel's envelope status at its regime's tier
  const todStatus = useMemo(
    () =>
      todStatusOf(
        programIn(mapInputs.program, mapCounty),
        parcelResults,
        todTierPdt,
        todTierIpdt
      ),
    [parcelResults, mapInputs.program, todTierPdt, todTierIpdt, mapCounty]
  );

  // with TOD on, the parcels its rules reach get an edge on the map: in
  // Honolulu its TOD districts, elsewhere those near a transit hub
  const todOn = isHonolulu(mapCounty)
    ? programIn(mapInputs.program, mapCounty) === "tod"
    : hasScenario(mapInputs.scenarios, "tod");
  const mapParcels = useMemo(
    () =>
      parcelResults.map((item) => ({
        ...item,
        notApplicable: todStatus.get(item.parcel.tmk) === "not_applicable",
        tod:
          todOn &&
          (isHonolulu(mapCounty)
            ? inTodDistrict(item.parcel)
            : nearHub(item.parcel)),
      })),
    [parcelResults, todStatus, todOn, mapCounty]
  );

  const selectedParcel = useMemo(() => {
    return (
      parcelResults.find((item) => item.parcel.tmk === selectedParcelId) ??
      parcelResults[0] ??
      null
    );
  }, [parcelResults, selectedParcelId]);

  // the height, FAR and open-space bonus the pathway gives the selected parcel
  const selectedEnvelope = useMemo(() => {
    if (!selectedParcel) return null;
    const parcel = selectedParcel.parcel;
    // other counties' TOD scenario near a hub: the benchmark's limits
    if (!isHonolulu(mapCounty)) {
      const row = { ...parcel, locality: mapCounty };
      const env = pathwayEnvelope("current", row);
      if (!hasScenario(mapInputs.scenarios, "tod") || !nearHub(parcel)) return env;
      const b = todBenchmarkLevers("current", row, undefined, todDensity);
      // Act 159 lifts the unit cap (Infinity): FAR 4.0 sets the size
      const uncapped: Envelope = { ...env };
      delete uncapped.max_units;
      return {
        ...(b.max_units === Infinity ? uncapped : env),
        height_limit: b.height_limit ?? env.height_limit,
        max_far: b.max_far ?? env.max_far,
        ...(b.max_units !== undefined &&
          Number.isFinite(b.max_units) && { max_units: b.max_units }),
      };
    }
    const pathway = pathwayFor(mapInputs.program, mapCounty);
    return pathwayEnvelope(
      pathway === "tod" && !inTodDistrict(parcel) ? "bill6" : pathway,
      isHonolulu(mapCounty) ? parcel : { ...parcel, locality: mapCounty },
      mapInputs.program === "tod" && isHonolulu(mapCounty)
        ? { tier: parcel.tod_regime === "pdt" ? todTierPdt : todTierIpdt }
        : {}
    );
  }, [
    selectedParcel,
    mapInputs.program,
    mapInputs.scenarios,
    todTierPdt,
    todTierIpdt,
    mapCounty,
    todDensity,
  ]);


  // levers that follow the selected parcel until moved
  const derived = useMemo(
    () =>
      derivedLevers(
        mapInputs,
        selectedParcel
          ? { row: selectedParcel.parcel, result: selectedParcel.result }
          : null,
        mapCounty
      ),
    [mapInputs, selectedParcel, mapCounty]
  );

  // ── Aggregate financial metrics across all valid parcels ────────────────
  const summary = useMemo(
    () => summarize(parcelResults, todStatus, mapCounty),
    [parcelResults, todStatus, mapCounty]
  );

  // the Baseline scenario on the same parcels, every lever at its default:
  // what the summary card's unit changes are measured against, so each
  // scenario shows its change from today's rules
  const baseline = useMemo(() => {
    // on the same fee basis as the scenario, so the fee cut is all that differs
    const defaults = {
      ...defaultsFor([], mapCounty),
      fee_source: mapInputs.fee_source,
    };
    const results = runPathway(
      defaults.program,
      activeParcels,
      defaults,
      "base",
      "base",
      mapCounty,
      "benchmark",
      // the cache key says whose parcels these are (the TOD scenario's
      // include parcels the Baseline file doesn't)
      `${dataKeyFor(mapInputs.program, mapCounty)}|baseline|${mapInputs.fee_source}`
    );
    return summarize(
      results,
      todStatusOf(programIn(defaults.program, mapCounty), results, "base", "base"),
      mapCounty
    );
  }, [activeParcels, mapInputs.program, mapInputs.fee_source, mapCounty]);

  // The summary's change from Baseline in parts, when it has more than one:
  // what the user's own levers add on today's rules, what each checked
  // scenario adds alone on top of them, and what they add together beyond
  // the sum of each alone (the interaction: e.g. TOD's bigger buildings and
  // Parking's fewer stalls). The parts add up to the card's change. Each
  // part is a run of every parcel, so this runs only for a stack, or a
  // scenario with moved levers
  const breakdown = useMemo((): BreakdownRow[] | undefined => {
    const stack = scenarioIds(mapInputs.scenarios);
    if (stack.length === 0) return undefined;
    // today's rules with the user's levers, on the fee basis the baseline
    // uses too
    const leversOnly = rebaseLevers(mapInputs, [], mapCounty);
    const base = { ...defaultsFor([], mapCounty), fee_source: mapInputs.fee_source };
    const keys = new Set([...Object.keys(leversOnly), ...Object.keys(base)]) as Set<
      keyof GaugeInputs
    >;
    const moved = [...keys].some(
      (k) => JSON.stringify(leversOnly[k]) !== JSON.stringify(base[k])
    );
    if (stack.length === 1 && !moved) return undefined;
    // the parcels are the loaded pathway's file (the TOD file includes
    // parcels the Baseline file doesn't); the inputs say how they run
    const dataKey = `${dataKeyFor(mapInputs.program, mapCounty)}|part`;
    const runAs = (s: GaugeInputs) => {
      const results = runPathway(
        s.program,
        activeParcels,
        s,
        todTierPdt,
        todTierIpdt,
        mapCounty,
        todDensity,
        dataKey
      );
      return summarize(
        results,
        todStatusOf(programIn(s.program, mapCounty), results, todTierPdt, todTierIpdt),
        mapCounty
      );
    };
    type Summary = ReturnType<typeof summarize>;
    const change = (a: Summary, b: Summary) => ({
      units: a.totalUnits - b.totalUnits,
      strong: a.strongUnits - b.strongUnits,
      homes: Math.round(a.expected.homes) - Math.round(b.expected.homes),
    });
    const start = moved ? runAs(leversOnly) : baseline;
    const rows: BreakdownRow[] = [];
    if (moved) rows.push({ label: "Your levers", ...change(start, baseline) });
    for (const id of stack) {
      const alone =
        stack.length === 1
          ? summary
          : runAs(rebaseLevers(mapInputs, [id], mapCounty));
      rows.push({ label: `${scenarioOf(id).label} alone`, ...change(alone, start) });
    }
    // one scenario is measured on top of the levers, so it has no
    // interaction row (it would always be 0)
    if (stack.length === 1) return rows;
    const total = change(summary, baseline);
    const sum = (k: "units" | "strong" | "homes") =>
      rows.reduce((acc, r) => acc + r[k], 0);
    rows.push({
      label: "Together",
      units: total.units - sum("units"),
      strong: total.strong - sum("strong"),
      homes: total.homes - sum("homes"),
      interaction: true,
    });
    return rows;
  }, [
    mapInputs,
    activeParcels,
    todTierPdt,
    todTierIpdt,
    mapCounty,
    todDensity,
    summary,
    baseline,
  ]);

  // TOD only: the selected parcel's regime for its card, and whether housing
  // is not applicable there at its tier
  const todLabel = useMemo(() => {
    // other counties: the bus hub that brings the benchmark rule
    if (
      !isHonolulu(mapCounty) &&
      hasScenario(mapInputs.scenarios, "tod") &&
      selectedParcel &&
      nearHub(selectedParcel.parcel)
    ) {
      const { transit_stop, transit_distance_mi } = selectedParcel.parcel;
      const where =
        transit_distance_mi === 0
          ? `in ${transit_stop ?? "a TOD area"}`
          : `${transit_distance_mi} mi from ${transit_stop ?? "a bus hub"}`;
      return `TOD${todDensity === "act159" ? " (FAR 4.0)" : ""}: ${where}`;
    }
    if (programIn(mapInputs.program, mapCounty) !== "tod" || !selectedParcel)
      return undefined;
    const regime = selectedParcel.parcel.tod_regime;
    if (!regime) return undefined;
    const name = regime === "pdt" ? "PD-T" : "IPD-T";
    return todStatus.get(selectedParcel.parcel.tmk) === "not_applicable"
      ? `${name}: Not Applicable`
      : name;
  }, [mapInputs.program, mapInputs.scenarios, selectedParcel, todStatus, mapCounty, todDensity]);

  // parking set below the legal minimum (stalls times the requirement
  // share) needs a variance, except with the Parking scenario checked, which
  // halves the minimums
  const parkingWarning =
    !hasScenario(mapInputs.scenarios, "parking") &&
    derived.parking_ratio !== undefined &&
    (mapInputs.parking_ratio ?? derived.parking_ratio) * (mapInputs.parking_scale ?? 1) <
      derived.parking_ratio - 1e-9
      ? "Parking below legal minimum"
      : undefined;

  // The header names a place
  const areaRegion =
    userPicked && selectedParcel
      ? areaOf(selectedParcel.parcel)
      : mainArea.region;
  const areaTitle = areaRegion ? areaName(areaRegion) : countyOf(mapCounty).label;

  const titledSummary = useMemo(
    () => ({
      ...summary,
      title: areaTitle,
      unitsDelta: summary.totalUnits - baseline.totalUnits,
      strongUnitsDelta: summary.strongUnits - baseline.strongUnits,
      expectedHomes: Math.round(summary.expected.homes),
      expectedLow: Math.round(summary.expected.low),
      expectedHigh: Math.round(summary.expected.high),
      expectedDelta:
        Math.round(summary.expected.homes) - Math.round(baseline.expected.homes),
      countyPermits: COUNTY_PERMITS_2020_24[mapCounty],
      stack: stackLabel(mapInputs.scenarios),
      breakdown,
    }),
    [summary, baseline, areaTitle, mapCounty, mapInputs.scenarios, breakdown]
  );

  const parcelCard = (compact: boolean) =>
    selectedParcel && (
      <ParcelInfoOverlay
        // a newly tapped parcel opens with its breakdown folded again
        key={compact ? selectedParcel.parcel.tmk : undefined}
        parcelId={selectedParcel.parcel.tmk}
        address={selectedParcel.parcel.address}
        result={selectedParcel.result}
        todLabel={todLabel}
        todWarning={todLabel?.endsWith("Not Applicable")}
        warning={parkingWarning}
        compact={compact}
        onOpenSummary={() => setProjectSummaryOpen(true)}
      />
    );
  const mobileCardOpen = !!selectedParcel && parcelCardOpen;
  const mapOnly = !showLevers && !showResults;

  return (
    // one row pinned to the screen height: the levers wrapper below can't
    // take overflow-hidden (its tab hangs off the edge), so without this the
    // row would grow to the full height of the lever list
    // desktop: putting the levers away shrinks their column to nothing,
    // with the panel pinned to the column's right edge so it slides out left
    // at the same pace as the drawer on smaller screens
    <div
      className={`relative grid h-full grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden lg:transition-[grid-template-columns] lg:duration-300 lg:ease-out ${
        showLevers
          ? "lg:grid-cols-[464px_minmax(0,1fr)]"
          : "lg:grid-cols-[0px_minmax(0,1fr)]"
      }`}
    >
      {/* Levers: a column on desktop, a drawer over the map below lg */}
      <div
        className={`z-[1000] transition-transform duration-300 ease-out max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:w-[min(420px,calc(100vw-3rem))] max-lg:shadow-2xl max-lg:shadow-slate-900/20 lg:relative lg:flex lg:min-w-0 lg:translate-x-0 lg:justify-end lg:overflow-hidden ${
          leversOpen ? "translate-x-0" : "max-lg:-translate-x-full"
        }`}
      >
        <aside
          id="policy-levers"
          className={`relative h-full overflow-hidden border-r border-slate-200 shadow-sm shadow-slate-900/5 transition-[visibility] duration-300 lg:w-[464px] lg:shrink-0 ${
            showLevers ? "" : "lg:invisible"
          }`}
        >
          <ControlPanel
            inputs={inputs}
            onChange={handleInputsChange}
            onFactorChange={setFactor}
            modified={modified}
            defaults={defaultsFor(inputs.scenarios, county)}
            derived={derived}
            onReset={handleReset}
            todTierPdt={todTierPdt}
            onTodTierPdtChange={setTodTierPdt}
            todTierIpdt={todTierIpdt}
            onTodTierIpdtChange={setTodTierIpdt}
            todDensity={todDensity}
            onTodDensityChange={setTodDensity}
            onTourStart={handleTourStart}
            county={county}
            onCountyChange={selectCounty}
            countyNote={
              !parcelsLoading && activeParcels.length === 0
                ? "No parcel data for this county yet."
                : undefined
            }
          />
        </aside>

        {/* the tab rides on the drawer's edge, so it is in reach open or shut */}
        <button
          type="button"
          data-tour="levers-toggle"
          onClick={() => setLeversOpen((open) => !open)}
          aria-expanded={leversOpen}
          aria-controls="policy-levers"
          aria-label={leversOpen ? "Hide policy levers" : "Show policy levers"}
          className="absolute left-full top-1/2 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-r-xl bg-brand px-2 py-3 text-white shadow-lg shadow-slate-900/20 transition-colors active:bg-brand-600 lg:hidden"
        >
          {leversOpen ? (
            <ChevronLeft className="size-4" aria-hidden />
          ) : (
            <SlidersHorizontal className="size-4" aria-hidden />
          )}
          <span className="text-[11px] font-semibold [writing-mode:vertical-rl]">
            Levers
          </span>
          {lockCount > 0 && (
            <span
              className="flex size-4 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ backgroundColor: LOCK_COLOR }}
              title={`${lockCount} locked`}
            >
              {lockCount}
            </span>
          )}
        </button>
      </div>

      <section
        ref={setMapArea}
        data-tour="map"
        className="relative isolate min-w-0 bg-slate-100"
      >
        <ParcelMap
          parcels={mapParcels}
          rows={activeParcels}
          focusRows={mainArea.rows}
          area={countyOf(county).bounds}
          outlinesFile={
            isHonolulu(mapCounty)
              ? "parcel-shapes.json"
              : `parcel-shapes-${mapCounty}.json`
          }
          selectedParcelId={selectedParcelId}
          onSelectParcel={handleSelectParcel}
        />

        {/* desktop: show or hide the side panels; right of the zoom buttons */}
        <div
          role="group"
          aria-label="Panels"
          data-tour="panel-toggles"
          className="absolute left-14 top-2.5 z-[500] hidden overflow-hidden rounded-lg border border-slate-300 bg-white/90 text-[11px] font-semibold text-slate-600 shadow-sm backdrop-blur lg:flex"
        >
          <PanelToggle
            pressed={showLevers}
            onClick={() => setShowLevers((v) => !v)}
            icon={<PanelLeft className="size-3.5" aria-hidden />}
            label="Levers"
          />
          <PanelToggle
            pressed={showResults}
            onClick={() => setShowResults((v) => !v)}
            icon={<PanelRight className="size-3.5" aria-hidden />}
            label="Summary"
          />
          <PanelToggle
            pressed={mapOnly}
            onClick={() => {
              setShowLevers(mapOnly);
              setShowResults(mapOnly);
            }}
            icon={<MapIcon className="size-3.5" aria-hidden />}
            label="Map only"
          />
        </div>
        {/* a fresh node for every parcel the user picks, which the tour's map
            step watches for (the cards themselves stay mounted on desktop) */}
        {userPicked && (
          <span key={selectedParcelId} hidden data-parcel-picked />
        )}

        {parcelsLoading && (
          <div className="pointer-events-none absolute left-1/2 top-5 z-[500] -translate-x-1/2">
            <InlineLoaderSimple
              text="Loading parcels..."
              className="backdrop-blur"
            />
          </div>
        )}

        <div className="pointer-events-none absolute inset-0">
          {/* phones: a summary bar across the top, clear of the levers tab.
              From sm up (half a desktop screen, tablets): the full summary
              and parcel card in a right-hand column; the Levers/Summary
              toggles only exist on desktop. Each place tags its own copy
              for the tour. */}
          {/* desktop: putting the summary away slides it out right, the
              mirror of the levers */}
          <div
            className={`pointer-events-auto absolute left-12 right-3 top-3 z-[500] flex max-h-[calc(100%-1.5rem)] flex-col gap-3 overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] sm:left-auto sm:w-[320px] md:w-[340px] lg:right-5 lg:top-5 lg:max-h-[calc(100%-2.5rem)] lg:transition-[transform,visibility] lg:duration-300 lg:ease-out [&::-webkit-scrollbar]:hidden ${
              showResults
                ? ""
                : "lg:invisible lg:translate-x-[calc(100%+1.25rem)]"
            }`}
          >
            <div data-tour="summary" className="sm:hidden">
              <ScenarioSummaryOverlay
                summary={titledSummary}
                compact
                expanded={summaryOpen}
                onExpandedChange={setSummaryOpen}
              />
            </div>
            <div data-tour="summary" className="hidden sm:block">
              <ScenarioSummaryOverlay summary={titledSummary} />
            </div>
            {selectedParcel && (
              <div data-tour="parcel-card" className="hidden sm:block">
                {parcelCard(false)}
              </div>
            )}
          </div>

          {/* phones: the parcel card opens over the legend for a tapped
              parcel, and can be put away. Kept on the page while shut (and
              the legend while covered), so the tour's step count holds.
              Clear of the map's attribution line, like the legend. */}
          <div
            data-tour="parcel-card"
            className={`pointer-events-auto absolute bottom-6 left-12 right-3 z-[510] flex max-h-[60%] flex-col transition-[transform,opacity,visibility] duration-300 ease-out sm:hidden ${
              mobileCardOpen ? "" : "invisible translate-y-6 opacity-0"
            }`}
          >
            {selectedParcel && (
              <>
                <button
                  type="button"
                  onClick={() => setParcelCardOpen(false)}
                  className="mb-1.5 flex items-center gap-1 self-end rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-sm backdrop-blur"
                >
                  <X className="size-3" aria-hidden />
                  Close
                </button>
                <div className="min-h-0 overflow-y-auto overscroll-contain rounded-2xl">
                  {parcelCard(true)}
                </div>
              </>
            )}
          </div>

          <div
            data-tour="legend"
            // phones: above the map's attribution line, which runs under it
            className={`pointer-events-auto absolute bottom-6 left-3 z-[500] transition-[opacity,visibility] duration-300 ease-out sm:bottom-3 lg:bottom-5 lg:left-5 ${
              mobileCardOpen ? "max-sm:invisible max-sm:opacity-0" : ""
            }`}
          >
            <MapLegend
              showNotApplicable={programIn(mapInputs.program, mapCounty) === "tod"}
              showTod={todOn}
              compact={mapNarrow}
            />
          </div>
        </div>

        {selectedParcel && (
          <ProjectSummaryView
            open={projectSummaryOpen}
            onOpenChange={setProjectSummaryOpen}
            container={mapArea}
            parcelId={selectedParcel.parcel.tmk}
            address={selectedParcel.parcel.address}
            result={selectedParcel.result}
            offeredBonus={selectedEnvelope?.open_space_bonus ?? 0}
            zonedHeight={selectedParcel.parcel.height}
            maxFar={
              selectedEnvelope
                ? maxFarFor(
                    selectedEnvelope,
                    mapInputs.far_delta,
                    mapInputs.open_space_bonus_mode
                  )
                : undefined
            }
            todLabel={todLabel}
            todWarning={todLabel?.endsWith("Not Applicable")}
            warning={parkingWarning}
          />
        )}
      </section>
    </div>
  );
}

// one of the map's panel buttons; pressed while its panel is shown
function PanelToggle({
  pressed,
  onClick,
  icon,
  label,
}: {
  pressed: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`flex items-center gap-1.5 border-l border-slate-300 px-2.5 py-1.5 transition-colors first:border-l-0 ${
        pressed
          ? "bg-brand text-white"
          : "hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
