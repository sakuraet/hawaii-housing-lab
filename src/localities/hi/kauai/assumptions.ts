// County of Kauaʻi: estimates we chose (not law). Where no Kauaʻi figure has
// been found, the value is Honolulu's, marked "Honolulu's" below, so the
// model runs; each is a choice to revisit (see docs/appendices/county-kauai.md). AMI
// growth and hold-period rent growth are the county's own.

import type {
  LeverDefaults,
  MarketAssumptions,
  TimingAssumptions,
  ZoneAssumptions,
} from "../../../core/locality";

// permitting and construction months, every zone; a slider setting
// overrides them. Honolulu's
export const timing: TimingAssumptions = {
  permitting_months: 18,
  construction_months: 12,
};

// excavation depth (ft); assumed, not from the code. Honolulu's default for
// every zone: the districts are set by units per acre, not FAR, so
// Honolulu's depths by FAR don't map onto them
export const default_zone: ZoneAssumptions = { excavation_depth_ft: 4 };

export const zones: Record<string, ZoneAssumptions> = {};

// Kauaʻi's land cost lever default (Honolulu's: $170), $ per sqft of lot.
// Team estimate (Nov. 2026), set after looking at Title Guaranty and QPub
// land sales; see docs/appendices/pro-forma-details.md, Land cost defaults
export const lever_defaults: LeverDefaults = {
  land_cost: 50,
  source:
    "team estimate (Nov. 2026); Median land sale price per sqft in the county's multi-family, resort and business zones, 2020–2025: Title Guaranty $42.69 (24 sales), QPub $79.97 (34) (sales of $10,000 or more on lots of 1,000 sqft or more, UHERO's housing database)",
};

export const market: MarketAssumptions = {
  // Honolulu's
  cap_rate: 0.051,
  vacancy: { residential: 0.074, retail: 0.126 },
  // Honolulu's (RLB Honolulu construction cost escalation)
  cost_inflation: 1.056,
  // 3.6%/yr: HHFDC Kauaʻi County 100% AMI for 4 people, $86,500 (2013) to
  // $132,900 (2025)
  ami_escalation: 1.036,
  // affordable rent caps track the income limits (3.6%/yr, as above); market
  // rent growth has not been checked
  annual_rent_growth: 0.036,
  // Honolulu's
  annual_opex_growth: 0.035,
  annual_assessment_growth: 0.02,
  // Honolulu's (Ulupono 2020; RLB Q2 2026 Honolulu parking cost)
  parking: {
    stall_sqft: 330,
    cost_per_sqft: 190,
    surface_stall_sqft: 360,
    surface_cost_per_sqft: 30,
    monthly_rent_per_stall: 100,
  },
  source:
    "HHFDC 2013 and 2025 Kauaʻi County income schedules (AMI growth); otherwise Honolulu's assumptions.ts, pending county figures",
};
