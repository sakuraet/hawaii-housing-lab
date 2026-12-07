"use client";

import { useState } from "react";

/** one part of the change from Baseline: the user's levers, a scenario
 *  alone, or (interaction) what the stack adds beyond the sum of each alone */
export interface BreakdownRow {
  label: string;
  units: number;
  strong: number;
  homes: number;
  interaction?: boolean;
}

interface SummaryOverlayProps {
  summary: {
    title: string;
    totalUnits: number;
    totalAffordableUnits: number;
    strongUnits: number;
    unitsDelta: number;
    strongUnitsDelta: number;
    /** homes expected to be finished in five years (src/production/pdev.ts),
     *  with the low and high market range and the change from Baseline */
    expectedHomes: number;
    expectedLow: number;
    expectedHigh: number;
    expectedDelta: number;
    /** the county's homes permitted in five years (2020-24), all types and
     *  in buildings of 5+ units, for context */
    countyPermits?: { all: number; five_plus: number };
    /** the scenarios checked, e.g. "TOD + Parking" */
    stack?: string;
    /** the change from Baseline in parts, which add up to it; only for a
     *  stack of scenarios, or one with moved levers */
    breakdown?: BreakdownRow[];
    avgRoc: number | null;
    avgTargetRoc: number | null;
    avgRlvRatio: number | null;
    avgEquityMultiple: number | null;
    avgLeveredIrr: number | null;
    pctStrong: number | null;
    pctMarginal: number | null;
    pctPoor: number | null;
  };
  /**
   * Small screens: a one-line bar of the region, unit total and level shares
   * that opens to the breakdown. The full card otherwise.
   */
  compact?: boolean;
  /** open state, when the parent folds it (e.g. as a parcel is tapped) */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

// a count to two significant figures, for context figures
function roundTo(v: number) {
  if (v < 100) return Math.round(v);
  const p = 10 ** (Math.floor(Math.log10(v)) - 1);
  return Math.round(v / p) * p;
}

function pct(v: number | null, decimals = 1) {
  if (v == null || !isFinite(v)) return "—";
  return `${(v * 100).toFixed(decimals)}%`;
}

function fmt(v: number | null, decimals = 2, suffix = "") {
  if (v == null || !isFinite(v)) return "—";
  return `${v.toFixed(decimals)}${suffix}`;
}

function feasibilityColor(v: number | null) {
  if (v == null) return "text-neutral-600";
  if (v >= 0.5) return "text-emerald-600";
  if (v >= 0.25) return "text-amber-500";
  return "text-rose-500";
}

export function ScenarioSummaryOverlay({
  summary,
  compact = false,
  expanded: expandedProp,
  onExpandedChange,
}: SummaryOverlayProps) {
  const [expandedOwn, setExpandedOwn] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const expanded = expandedProp ?? expandedOwn;
  const setExpanded = (next: boolean) => {
    setExpandedOwn(next);
    onExpandedChange?.(next);
  };

  if (compact) {
    return (
      <div className="rounded-2xl border border-white/60 bg-white/70 text-slate-900 shadow-sm backdrop-blur-xl backdrop-saturate-150">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="flex w-full items-center gap-3 px-3 py-2 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold tracking-tight">
              {summary.title}
              {summary.stack && (
                <span className="ml-1.5 text-xs font-normal text-slate-500">
                  {summary.stack}
                </span>
              )}
            </div>
            {/* the desktop card's two counts, each with its change */}
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-xs tabular-nums text-slate-500">
              <span>
                <span className="font-semibold text-slate-900">
                  {summary.totalUnits.toLocaleString()}
                </span>{" "}
                max potential units <Delta value={summary.unitsDelta} short />
              </span>
              <span>
                <span className="font-semibold text-slate-900">
                  {summary.strongUnits.toLocaleString()}
                </span>{" "}
                units pencil <Delta value={summary.strongUnitsDelta} short />
              </span>
              <span>
                <span className="font-semibold text-slate-900">
                  {summary.expectedHomes.toLocaleString()}
                </span>{" "}
                apartment homes in 5 yrs <Delta value={summary.expectedDelta} short />
              </span>
            </div>
            {summary.pctStrong != null && (
              <div className="mt-0.5 flex gap-2 text-[11px] font-medium tabular-nums">
                <span className="text-emerald-700">
                  {pct(summary.pctStrong, 0)} strong
                </span>
                <span className="text-amber-700">
                  {pct(summary.pctMarginal, 0)} marginal
                </span>
                <span className="text-rose-700">
                  {pct(summary.pctPoor, 0)} below
                </span>
              </div>
            )}
          </div>
          <Chevron open={expanded} />
        </button>
        {expanded && (
          <div className="border-t border-slate-200/70 px-3 pb-2">
            {summary.breakdown && <ChangeParts rows={summary.breakdown} />}
            <UnitSplit
              affordable={summary.totalAffordableUnits}
              market={summary.totalUnits - summary.totalAffordableUnits}
            />
            <Breakdown summary={summary} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="z-10 rounded-2xl border border-white/60 bg-white/60 p-4 text-slate-900 backdrop-blur-xl backdrop-saturate-150">
      {/* Header */}
      <div className="text-lg font-semibold tracking-tight text-slate-900">
        {summary.title}
      </div>
      {summary.stack && (
        <div className="text-xs text-slate-500">{summary.stack}</div>
      )}

      {/* Max potential units; the other two counts fold under it in the
          same format */}
      <Metric
        value={summary.totalUnits}
        label="max potential units"
        delta={summary.unitsDelta}
      />

      <button
        type="button"
        onClick={() => setMoreOpen(!moreOpen)}
        aria-expanded={moreOpen}
        className="mt-2 flex w-full items-center justify-between rounded-lg px-1 py-1.5 text-[11px] font-medium text-slate-600 transition hover:text-slate-900"
      >
        <span>{moreOpen ? "Hide" : "Show"} units that pencil and homes in 5 years</span>
        <Chevron open={moreOpen} />
      </button>

      {moreOpen && (
        <div className="space-y-3 border-t border-slate-200/70 pt-3">
          {/* Units that pencil: on parcels rated Strong */}
          <Metric
            value={summary.strongUnits}
            label="units pencil"
            delta={summary.strongUnitsDelta}
          />
          {/* Homes expected in five years: each parcel's chance of being
              built times its units (probability of development) */}
          <div title="Expected apartment homes (buildings of 5+ units) finished in five years: each parcel's chance of being built, from how profitable the project is and what stands on the lot today, times the homes a project there builds. The curve follows Patrick Spence's probability-of-development method, fitted on Honolulu's apartment permits 2017-2025; other counties match their Census apartment permits. Single-family homes are not counted. The range is weak to strong market conditions.">
            <Metric
              value={summary.expectedHomes}
              label="apartment homes in 5 years"
              delta={summary.expectedDelta}
            />
            <div className="mt-1 text-[11px] leading-snug text-slate-500">
              Range {summary.expectedLow.toLocaleString()} to{" "}
              {summary.expectedHigh.toLocaleString()} with market conditions.
              {summary.countyPermits && (
                <>
                  {" "}Today the county permits about{" "}
                  {roundTo(summary.countyPermits.all).toLocaleString()} homes
                  in 5 years,{" "}
                  {roundTo(summary.countyPermits.five_plus).toLocaleString()}{" "}
                  of them in apartment buildings (Census, 2020–24).
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* the change from Baseline, scenario by scenario */}
      {summary.breakdown && <ChangeParts rows={summary.breakdown} />}

      {/* Feasibility distribution pills */}
      {summary.pctStrong != null && (
        <div className="mt-3 flex flex-wrap gap-2 whitespace-nowrap">
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            {pct(summary.pctStrong, 0)} strong
          </span>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
            {pct(summary.pctMarginal, 0)} marginal
          </span>
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
            {pct(summary.pctPoor, 0)} below target
          </span>
        </div>
      )}

      {/* Expand toggle */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="mt-3 flex w-full items-center justify-between rounded-lg px-1 py-1.5 text-[11px] font-medium text-slate-600 transition hover:text-slate-900"
      >
        <span>
          {expanded ? "Hide scenario breakdown" : "Show scenario breakdown"}
        </span>
        <Chevron open={expanded} />
      </button>

      {/* Affordable vs. market units, then the metrics table */}
      {expanded && (
        <>
          <UnitSplit
            affordable={summary.totalAffordableUnits}
            market={summary.totalUnits - summary.totalAffordableUnits}
          />
          <Breakdown summary={summary} />
        </>
      )}
    </div>
  );
}

// The change from Baseline in parts: the user's levers, each checked
// scenario alone, and what they add together beyond the sum of each alone.
// The rows add up to the card's change
function ChangeParts({ rows }: { rows: BreakdownRow[] }) {
  const signed = (v: number) => {
    const r = Math.round(v);
    return r > 0 ? `+${r.toLocaleString()}` : r < 0 ? `−${Math.abs(r).toLocaleString()}` : "0";
  };
  const tone = (v: number) =>
    Math.round(v) > 0
      ? "text-emerald-700"
      : Math.round(v) < 0
        ? "text-rose-700"
        : "text-slate-500";
  return (
    <table
      className="mt-3 w-full text-[11px]"
      title="Each scenario alone is measured with your levers. Together is what the scenarios add when stacked beyond the sum of each alone: TOD's bigger buildings, for example, need fewer stalls with Parking checked. The rows add up to the change from Baseline."
    >
      <caption className="mb-1 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        Change from Baseline, by part
      </caption>
      <thead>
        <tr className="text-right text-[10px] text-slate-500">
          <th className="pb-1 text-left font-medium" />
          <th className="pb-1 font-medium">Units</th>
          <th className="pb-1 font-medium">Pencil</th>
          <th className="pb-1 font-medium">Homes 5 yrs</th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((r) => (
          <tr
            key={r.label}
            className={`border-t border-slate-200/70 ${r.interaction ? "italic" : ""}`}
          >
            <td className="py-1 text-slate-600">{r.label}</td>
            <td className={`py-1 text-right font-medium ${tone(r.units)}`}>{signed(r.units)}</td>
            <td className={`py-1 text-right font-medium ${tone(r.strong)}`}>{signed(r.strong)}</td>
            <td className={`py-1 text-right font-medium ${tone(r.homes)}`}>{signed(r.homes)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Breakdown({ summary }: Pick<SummaryOverlayProps, "summary">) {
  return (
    <table className="mt-3 w-full text-xs">
      <thead>
        <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500">
          <th className="pb-2 font-medium">Metric</th>
          <th className="pb-2 text-right font-medium">Avg (all parcels)</th>
          <th className="pb-2 text-right font-medium">Target</th>
        </tr>
      </thead>
      <tbody className="tabular-nums text-slate-700">
        {/* Return on cost and RLV are what the feasibility call is based
                on, so they lead the breakdown — same order as the calculator's
                viability panel. */}
        <tr className="border-t border-slate-200/70">
          <td className="py-2 text-slate-500">Return on Cost</td>
          <td
            className={`py-2 text-right font-medium ${
              summary.avgRoc != null &&
              summary.avgTargetRoc != null &&
              summary.avgRoc >= summary.avgTargetRoc
                ? "text-emerald-600"
                : summary.avgRoc != null &&
                    summary.avgTargetRoc != null &&
                    summary.avgRoc >= summary.avgTargetRoc - 0.01
                  ? "text-amber-500"
                  : "text-rose-500"
            }`}
          >
            {pct(summary.avgRoc, 2)}
          </td>
          <td className="py-2 text-right text-neutral-600">
            {summary.avgTargetRoc != null
              ? `≥ ${pct(summary.avgTargetRoc, 2)}`
              : "—"}
          </td>
        </tr>
        <tr className="border-t border-slate-200/70">
          <td className="py-2 text-slate-500">RLV vs. Land Price</td>
          <td
            className={`py-2 text-right font-medium ${
              summary.avgRlvRatio != null && summary.avgRlvRatio >= 1.1
                ? "text-emerald-600"
                : summary.avgRlvRatio != null && summary.avgRlvRatio >= 0.9
                  ? "text-amber-500"
                  : "text-rose-500"
            }`}
          >
            {summary.avgRlvRatio != null
              ? `${(summary.avgRlvRatio * 100).toFixed(0)}%`
              : "—"}
          </td>
          <td className="py-2 text-right text-neutral-600">≥ 110%</td>
        </tr>
        <tr className="border-t border-slate-200/70">
          <td className="py-2 text-slate-500">Equity Multiple</td>
          <td
            className={`py-2 text-right font-medium ${
              summary.avgEquityMultiple != null &&
              summary.avgEquityMultiple >= 2.5
                ? "text-emerald-600"
                : summary.avgEquityMultiple != null &&
                    summary.avgEquityMultiple >= 2.0
                  ? "text-amber-500"
                  : "text-rose-500"
            }`}
          >
            {summary.avgEquityMultiple != null
              ? `${fmt(summary.avgEquityMultiple, 2)}×`
              : "—"}
          </td>
          <td className="py-2 text-right text-neutral-600">≥ 2.5×</td>
        </tr>
        {/* same thresholds as the parcel card (irrLevel in feasim-challenge) */}
        <tr className="border-t border-slate-200/70">
          <td className="py-2 text-slate-500">Levered IRR</td>
          <td
            className={`py-2 text-right font-medium ${
              summary.avgLeveredIrr != null && summary.avgLeveredIrr >= 0.12
                ? "text-emerald-600"
                : summary.avgLeveredIrr != null && summary.avgLeveredIrr >= 0.08
                  ? "text-amber-500"
                  : "text-rose-500"
            }`}
          >
            {pct(summary.avgLeveredIrr)}
          </td>
          <td className="py-2 text-right text-neutral-600">≥ 12%</td>
        </tr>
      </tbody>
    </table>
  );
}

// a unit count's change from the pathway's defaults; shown at zero too, so the
// card says what the number is measured against before any lever moves
function Delta({
  value,
  inline = false,
  short = false,
}: {
  value: number;
  inline?: boolean;
  /** just the change, inside a line of text (the summary bar) */
  short?: boolean;
}) {
  const rounded = Math.round(value);
  const tone =
    rounded > 0
      ? "text-emerald-600"
      : rounded < 0
        ? "text-rose-600"
        : "text-slate-500";
  const label =
    rounded > 0
      ? `▲ +${rounded.toLocaleString()}`
      : rounded < 0
        ? `▼ −${Math.abs(rounded).toLocaleString()}`
        : "±0";
  if (short) return <span className={`font-semibold ${tone}`}>{label}</span>;
  return (
    <div className={`${inline ? "" : "mt-0.5"} text-xs ${tone}`}>
      <span className="font-semibold tabular-nums">{label}</span>{" "}
      <span className="text-slate-500">vs. Baseline</span>
    </div>
  );
}

// one count on the card: the number, what it counts, and its change from
// Baseline, the same for each
function Metric({
  value,
  label,
  delta,
}: {
  value: number;
  label: string;
  delta: number;
}) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <div className="text-2xl font-bold tabular-nums text-slate-900">
          {value.toLocaleString()}
        </div>
        <div className="text-xs text-slate-500">{label}</div>
      </div>
      <Delta value={delta} />
    </div>
  );
}

// affordable and market units as a split bar; affordable takes the brand color
export function UnitSplit({
  affordable,
  market,
}: {
  affordable: number;
  market: number;
}) {
  const total = affordable + market;
  const share = total > 0 ? affordable / total : 0;
  return (
    <div className="mt-2">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-slate-300">
        <div className="bg-brand" style={{ width: `${share * 100}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand" />
          <span className="font-semibold tabular-nums text-slate-900">
            {affordable.toLocaleString()}
          </span>
          affordable ({pct(share, 0)})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-300" />
          <span className="font-semibold tabular-nums text-slate-900">
            {market.toLocaleString()}
          </span>
          market
        </span>
      </div>
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 4.5 L6 7.5 L9 4.5" />
    </svg>
  );
}
