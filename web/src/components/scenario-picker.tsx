"use client";

import { Building2, Car, Landmark, TrainFront } from "lucide-react";
import type { ReactNode } from "react";
import type { ScenarioId } from "feasim-challenge";

// what each card says in a few words; the full descriptions show under the
// cards for the checked ones
const CARD: Record<ScenarioId, { icon: ReactNode; short: string }> = {
  baseline: { icon: <Building2 className="size-4" aria-hidden />, short: "Today's rules" },
  tod: { icon: <TrainFront className="size-4" aria-hidden />, short: "More near transit" },
  parking: { icon: <Car className="size-4" aria-hidden />, short: "0.9 stalls per unit" },
  fees: { icon: <Landmark className="size-4" aria-hidden />, short: "Fees cut 50%" },
};

interface Props {
  scenarios: readonly { id: ScenarioId; label: string }[];
  /** the policy scenarios checked; none is the baseline */
  value: readonly ScenarioId[];
  onChange: (ids: ScenarioId[]) => void;
  /** scenarios not defined in this county yet, which run the baseline */
  unavailable?: ReadonlySet<ScenarioId>;
  /** the checked scenarios' descriptions and notes */
  note?: string;
}

// The scenarios as cards, so they read as the policy choice and look nothing
// like the county tabs above them. TOD, Parking and Developer Fees change
// different things, so any of them can be on at once and they stack;
// Baseline is all of them off, and clicking it clears the others
export function ScenarioPicker({ scenarios, value, onChange, unavailable, note }: Props) {
  const on = new Set(value);
  const toggle = (id: ScenarioId) => {
    if (id === "baseline") return onChange([]);
    const next = new Set(on);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    // in the cards' order, so the stack reads the same however it was picked
    onChange(scenarios.map((s) => s.id).filter((s) => next.has(s)));
  };
  return (
    <div data-tour="scenario-selector">
      <p className="mb-2 flex items-baseline justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        <span>Scenarios</span>
        <span className="normal-case tracking-normal text-slate-400">
          Pick one or more to stack them
        </span>
      </p>
      <div role="group" aria-label="Scenarios" className="grid grid-cols-2 gap-2">
        {scenarios.map((s) => {
          const active = s.id === "baseline" ? on.size === 0 : on.has(s.id);
          const off = unavailable?.has(s.id);
          return (
            <button
              key={s.id}
              type="button"
              role={s.id === "baseline" ? "button" : "checkbox"}
              {...(s.id === "baseline"
                ? { "aria-pressed": active }
                : { "aria-checked": active })}
              onClick={() => toggle(s.id)}
              className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                active
                  ? "border-brand bg-brand-50 ring-1 ring-brand"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span
                className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md ${
                  active ? "bg-brand text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {CARD[s.id].icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-xs font-semibold ${active ? "text-brand-900" : "text-slate-800"}`}>
                  {s.label}
                </span>
                <span className="block text-[11px] leading-snug text-slate-500">
                  {off ? "Runs the baseline here" : CARD[s.id].short}
                </span>
              </span>
              {/* on or off, in the space beside the card's name */}
              <span
                aria-hidden
                className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  active ? "border-brand" : "border-slate-300"
                }`}
              >
                {active && <span className="size-2 rounded-full bg-brand" />}
              </span>
            </button>
          );
        })}
      </div>
      {note && <p className="mt-2 text-xs leading-relaxed text-slate-600">{note}</p>}
    </div>
  );
}
