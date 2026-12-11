// =========================================================
// CONSTANTS
// Shared constants, types, and helper functions used by all program calculators.
// =========================================================

import type { ConveyanceTaxBracket, Locality, StateRules } from "../core/locality";
import { evaluateSchedule } from "../core/schedule";
import { zoneAssumptions, zoneCoverage, zoneFar, zoneRules } from "../core/zoning";
import { honolulu } from "../localities/hi/honolulu";

// the official district name for a zone code, where the locality's config
// gives one (Honolulu: the Waikiki precincts); otherwise the code itself
export function zoneName(zone_class: string, loc: Locality = honolulu): string {
  return loc.rules.zones[zone_class]?.name ?? zone_class;
}

// whether the zone permits ground-floor retail: it has a commercial share
export function permitsGroundFloorRetail(
  zone_class: string,
  loc: Locality = honolulu
): boolean {
  return commercialFracByZone(zone_class, loc) > 0;
}

// ground floor commercial fraction of lot area, by zone (Honolulu: ROH Table
// 21-3.3), from the locality's zoning config; 0 where none is permitted
export function commercialFracByZone(
  zone_class: string,
  loc: Locality = honolulu
): number {
  return zoneRules(loc, zone_class)?.commercial_coverage ?? 0;
}

// § 21-5.50-1(c): housing in B-1 and B-2 needs nonresidential space, either
// (A) "above": all housing on the floors above at least one nonresidential
// use, with a ground-floor lobby of up to 1,500 sqft; or (B)
// "min_floor_area": a minimum nonresidential floor area, housing anywhere
// Honolulu's districts with the rule, from its zoning config (each zone's
// housing_needs_nonresidential); no other county's code has it
export const NONRESIDENTIAL_REQUIRED_ZONES: string[] = Object.entries(honolulu.rules.zones).flatMap(
  ([zone, rules]) => (rules.housing_needs_nonresidential ? [zone] : [])
);
export const MAX_GROUND_LOBBY_SQFT = 1500;
export type BusinessHousing = "above" | "min_floor_area";

/** § 21-5.50-1(c)(1)(B): nonresidential floor area a B-1 or B-2 lot must build.
 *  The law leaves exactly 7 acres undefined; it takes the larger tier. */
export function minNonresidentialSqft(lot_sqft: number): number {
  const acres = lot_sqft / 43560;
  if (acres <= 3) return 0.2 * lot_sqft;
  return Math.max(acres < 7 ? 10000 : 40000, 0.05 * lot_sqft);
}

/** whether § 21-5.50-1(c) applies. An approved IPD-T project takes BMX-3 uses,
 *  which have no such rule (§ 21-9.100-5(d)(1)). */
export function nonresidentialRequired(
  zone_class: string,
  bmx3_uses = false,
  loc: Locality = honolulu
): boolean {
  return (zoneRules(loc, zone_class)?.housing_needs_nonresidential ?? false) && !bmx3_uses;
}

/** Retail inputs to podiumEnvelope: what the Use Mix toggle asks for, and in
 *  B-1 and B-2 what § 21-5.50-1(c) requires whether or not it is on. */
export function retailProgram(
  i: Pick<
    SliderInputs,
    | "include_retail"
    | "retail_share"
    | "bmx3_uses"
    | "business_housing"
  > & {
    zone_class: string;
    lot_sqft: number;
    // the district whose commercial share applies, if not the lot's own
    use_zone?: string;
    // whose zoning applies; Honolulu by default
    loc?: Locality;
  }
) {
  const loc = i.loc ?? honolulu;
  const required = nonresidentialRequired(i.zone_class, i.bmx3_uses, loc);
  const share = i.retail_share ?? DEFAULT_RETAIL_SHARE;
  // a 0% share asks for no retail, so only what the law requires is built
  const on = (i.include_retail ?? false) && share > 0;
  // "auto" is settled in calcSingle; a pathway run directly takes (A)
  const by_area = required && i.business_housing === "min_floor_area";
  const above = required && !by_area;
  const has_retail = on || required;
  const zone_cap =
    commercialFracByZone(i.use_zone ?? i.zone_class, loc) * i.lot_sqft;
  return {
    has_retail,
    retail_cap: has_retail ? zone_cap : 0,
    // the retail share lever when retail is on. (A) sets no size for its
    // nonresidential use, so without the lever it takes the default share
    retail_share: on ? share : above ? DEFAULT_RETAIL_SHARE : 0,
    retail_min: by_area ? minNonresidentialSqft(i.lot_sqft) : 0,
    housing_above: above,
  };
}

// PARK DEDICATION CONSTANTS
// Honolulu's park dedication land requirement (ROH 22-7.5), read from its
// config (rules.fees.park_dedication)
export const PARK_SQFT_PER_UNIT = honolulu.rules.fees.park_dedication.sqft_per_unit;
export const PARK_FLOOR_AREA_FRACTION =
  honolulu.rules.fees.park_dedication.floor_area_fraction;
// park dedication minimum land area = lesser of so many sqft per unit and a
// share of floor area (Honolulu: 110 sqft, 10%), not counting any exempt
// units (Maui: the first 3)
export function calcParkArea(
  max_units: number,
  buildable_sqft: number,
  loc: Locality = honolulu
): number {
  const park = loc.rules.fees.park_dedication;
  const counted_units = Math.max(0, max_units - (park.exempt_units ?? 0));
  return Math.min(
    park.sqft_per_unit * counted_units,
    park.floor_area_fraction * buildable_sqft
  );
}
// construction management fee
export const CONSTRUCTION_MGMT_RATE = 0.03;

// retail construction cost premium over residential rate
export const RETAIL_PREMIUM = 15;

// 80% efficiency factor for building
export const EFFICIENCY = 0.8;

// unit mix presets: each maps a mix key to component types + weights (must sum to 1) no longer UNIT_SIZE function
export const UNIT_MIX: Record<string, { type: string; weight: number }[]> = {
  studio_100: [{ type: "studio", weight: 1.0 }],
  studio75_1br25: [
    { type: "studio", weight: 0.75 },
    { type: "one_bb", weight: 0.25 },
  ],
  studio50_1br50: [
    { type: "studio", weight: 0.5 },
    { type: "one_bb", weight: 0.5 },
  ],
  studio25_1br75: [
    { type: "studio", weight: 0.25 },
    { type: "one_bb", weight: 0.75 },
  ],
  one_bb_100: [{ type: "one_bb", weight: 1.0 }],
  one_br50_2br50: [
    { type: "one_bb", weight: 0.5 },
    { type: "two_bb", weight: 0.5 },
  ],
  two_bb_100: [{ type: "two_bb", weight: 1.0 }],
  third_each: [
    { type: "studio", weight: 1 / 3 },
    { type: "one_bb", weight: 1 / 3 },
    { type: "two_bb", weight: 1 / 3 },
  ],
};

// blended average unit size for a mix key (sqft)
export function mixUnitSize(mix_key: string): number {
  const mix = UNIT_MIX[mix_key] ?? UNIT_MIX["one_bb_100"];
  return mix.reduce((sum, m) => sum + (UNIT_SIZE[m.type] ?? 500) * m.weight, 0);
}

// blended rent for a mix key (weighted avg of each component's rentByAmi)
export function mixRentByAmi(
  ami: string | number,
  mix_key: string,
  loc: Locality = honolulu
): number {
  const mix = UNIT_MIX[mix_key] ?? UNIT_MIX["one_bb_100"];
  return Math.floor(
    mix.reduce((sum, m) => sum + rentByAmi(ami, m.type, loc) * m.weight, 0)
  );
}

/** affordable units a project of this size must set aside under the
 *  locality's inclusionary rule (Maui: 25% of the market-rate units, rounded
 *  up, for 10 or more units); 0 where there is none. With W required units
 *  out of N, W is the least whole number with W >= share x (N - W). */
export function requiredAffordableUnits(units: number, loc: Locality = honolulu): number {
  const rule = loc.rules.inclusionary;
  if (!rule || units < rule.min_units) return 0;
  const s = rule.share_of_market;
  return Math.min(units, Math.ceil((s * units) / (1 + s) - 1e-9));
}

/** monthly rent of a required affordable unit: the average of the rents at
 *  each AMI cap the rule spreads its units over (Maui: 80, 100, 120) */
export function inclusionaryRent(mix_key: string, loc: Locality): number {
  const amis = loc.rules.inclusionary?.rent_ami ?? [];
  if (amis.length === 0) return 0;
  return amis.reduce((sum, ami) => sum + mixRentByAmi(ami, mix_key, loc), 0) / amis.length;
}

// unit sizes by type (sqft)
export const UNIT_SIZE: Record<string, number> = {
  studio: 300,
  one_bb: 500,
  two_bb: 700,
  three_bb: 900,
  four_bb: 1200,
};

// map unit type for rent functions
const RENT_HOUSEHOLD: Record<string, number[]> = {
  studio: [1],
  one_bb: [1, 2],
  two_bb: [3],
  three_bb: [4, 5],
  four_bb: [6],
};

// affordable rent = a share of household income, utilities included (HHFDC:
// 30%), from the state rules
export const AFFORDABLE_RENT_INCOME_SHARE = honolulu.state.affordable_rent_income_share;

// monthly rent at an AMI level, from the locality's income limits
export function rentByAmi(
  ami: string | number,
  unit_type: string,
  loc: Locality = honolulu
): number {
  const limits = loc.rules.income_limits;
  const raw = Number(String(ami).replace("ami_", ""));
  const pct = Number.isFinite(raw) ? raw : 50;
  // exact bracket if published; otherwise scale the 50% row (it's linear)
  const row = limits[pct] ?? limits[50].map((v) => (v * pct) / 50);
  const sizes = RENT_HOUSEHOLD[unit_type] ?? RENT_HOUSEHOLD[DEFAULT_UNIT_TYPE];
  const income = sizes.reduce((sum, p) => sum + row[p - 1], 0) / sizes.length;
  // HHFDC publishes these floored, not rounded
  return Math.floor((income * loc.state.affordable_rent_income_share) / 12);
}

// default unit type
export const DEFAULT_UNIT_TYPE = "one_bb";

// vacancy rates: Honolulu's retail (default) and residential (rental), read
// from its config (assumptions.market.vacancy); home is unused
const honoluluMarket = honolulu.assumptions.market;
export const VACANCY = {
  default: honoluluMarket.vacancy.retail,
  rental: honoluluMarket.vacancy.residential,
  home: 0.01,
};

// admin income
export const INCOME = {
  application_fee: 50,
  lease_renewal: 200,
};

// operating expense rates
export const EXPENSES = {
  property_mgmt_rate: 0.15,
  property_insurance_unit: 1000,
  liability_insurance_unit: 150,
  monitor_unit: 60,
  // opex as % of EGI, excludes property tax (modeled separately in hold loop)
  opex_ratio: 0.2,
};

// timing assumptions
export const TIMING = {
  stabilization: 3,
  absorption_units_per_month: 20,
  monthly_sale_cap: 20,
  target_occupancy: 0.9,
};

// finance assumptions
export const FINANCING = {
  loan_fee: 0.0075,
  construction_rate: 0.08,
  contingency: 1.1,
  cost_carried: 0.1,
  equity: 0.1,
  // Honolulu's, from its config: AMI growth escalates AMI-capped rents and
  // sale prices to lease-up/sale; cost inflation escalates hard cost to the
  // construction midpoint; the property tax rate is a county rule
  ami_escalation: honoluluMarket.ami_escalation,
  cost_inflation: honoluluMarket.cost_inflation,
  // 3.5% disposition cost on the sale price, charged with the conveyance tax;
  // below Hawaiʻi studies' 4-5.5%, which include the conveyance tax
  disposition_cost: 0.035,
  rpt_residential: honolulu.rules.property_tax_rate,
};

// the conveyance tax schedule, paid by the seller: a state rule (Hawaiʻi:
// HRS § 247-2), read from the state's config
export const CONVEYANCE_TAX: ConveyanceTaxBracket[] = honolulu.state.conveyance_tax;

/** conveyance tax on a sale: the bracket's rate (per $100) on the whole
 *  price. A whole rental building is neither a condo nor a single-family
 *  home, so it takes the general schedule */
export function conveyanceTax(
  price: number,
  schedule: "general" | "condo_sfr" = "general",
  state: StateRules = honolulu.state
): number {
  if (!(price > 0)) return 0;
  const bracket = state.conveyance_tax.find((b) => b.below == null || price < b.below)!;
  return (price * bracket[schedule]) / 100;
}

/** selling costs on a sale: the 3.5% disposition cost plus the conveyance tax */
export function sellingCosts(price: number, state: StateRules = honolulu.state): number {
  return price * FINANCING.disposition_cost + conveyanceTax(price, "general", state);
}

// hold strategy assumptions
export const HOLD = {
  amort_years: 30,
  // Honolulu's growth rates, from its config: hold-period rent growth for all
  // units, operating expenses on their own series rather than as a fixed
  // share of EGI, and the property-tax escalation
  annual_rent_growth: honoluluMarket.annual_rent_growth,
  annual_opex_growth: honoluluMarket.annual_opex_growth,
  annual_assessment_growth: honoluluMarket.annual_assessment_growth,
  // a building's market rents fall behind new buildings' as it ages: 0.5%/yr
  // off rent growth is about a 0.7%/yr noi decline (egi is ~1.45x noi), what
  // bokhari & geltner's land-scarce coastal metros (la, sd, seattle, sf, nyc,
  // boston) show for new buildings: about 0.8%/yr, 92% of it from income.
  // their national 1.38%/yr would be a 1% drag. affordable rents follow ami,
  // not age. The same in every county
  age_rent_drag: 0.005,
  // exit cap widens 7.5 bps per year held, up to 75 bps (cbre's typical
  // going-in to exit spread is 50-60 bps). The same in every county
  exit_cap_spread_per_year: 0.00075,
  exit_cap_spread_max: 0.0075,
  tax_exemption_years: 15,
};

/** egi in a hold year (0 = the stabilized year): affordable rent grows with
 *  ami; market rent, parking and retail grow at rent growth less the age drag.
 *  `rent_growth` is the county's own (Honolulu's by default) */
export function holdEgi(
  egi: number,
  affordable_egi: number,
  years: number,
  rent_growth: number = HOLD.annual_rent_growth
): number {
  const afd = Math.min(Math.max(0, affordable_egi), egi);
  return (
    afd * (1 + rent_growth) ** years +
    (egi - afd) * (1 + rent_growth - HOLD.age_rent_drag) ** years
  );
}

/** cap rate at sale after a hold: the entry cap plus the spread for the years held */
export function exitCapRate(entry_cap: number, hold_years: number): number {
  const spread = Math.min(
    HOLD.exit_cap_spread_max,
    HOLD.exit_cap_spread_per_year * Math.max(0, hold_years)
  );
  return entry_cap + spread;
}

// Honolulu's market cap rate, the same for every zone, from its config
export const DEFAULT_CAP_RATE = honoluluMarket.cap_rate;

// required return-on-cost spread over cap rate (150 bps)
export const DEFAULT_TARGET_SPREAD = 0.015;

// land carry rate: annual cost of capital on the land purchase
export const DEFAULT_TARGET_RETURN = 0.115;

// developer profit as a margin on total project cost (dev cost + finance)
export const DEFAULT_PROFIT_MARGIN = 0.15;

// slider override if provided, else the locality's market cap rate
export function resolveCapRate(
  override?: number,
  loc: Locality = honolulu
): number {
  if (override != null && override > 0) return override;
  return loc.assumptions.market.cap_rate;
}

// retail cap rate spread above residential cap rate
export const RETAIL_CAP_SPREAD = 0.015;

// parking: the default stalls per dwelling unit (TOD), and Honolulu's stall
// sizes, costs and rent, read from its config (assumptions.market.parking)
export const PARKING = {
  stalls_per_unit: 0.9,
  ...honoluluMarket.parking,
};

// ground-floor retail share of the floor plate
export const DEFAULT_RETAIL_SHARE = 0.1;

// Honolulu's minimum off-street parking (§ 21-6.20, Table 21-6.1) and joint
// use (§ 21-6.30(g), Table 21-6.2), for pathways that must provide parking.
// Read from its config (rules.parking); the functions below take a locality.
export const PARKING_MINIMUM = {
  // Honolulu's minimum is by floor area, so this is always set
  residential_sqft_per_stall: honolulu.rules.parking.residential_sqft_per_stall as number,
  retail_sqft_per_stall: honolulu.rules.parking.retail_sqft_per_stall,
  joint_use: honolulu.rules.parking.joint_use,
};

// Honolulu's off-street loading (§ 21-6.110) and space sizes (§ 21-6.130),
// read from its config (rules.loading)
export const LOADING = {
  min_lot_sqft: honolulu.rules.loading.min_lot_sqft,
  small_sqft: honolulu.rules.loading.small_space_sqft,
  large_sqft: honolulu.rules.loading.large_space_sqft,
};

// § 21-6.20(b)(1), § 21-6.110(b)(3): a fraction of 0.5 or more rounds up
export function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5 + 1e-9);
}

/** legal minimum stalls per unit: 1 per so many sqft of private dwelling
 *  area (Honolulu: 1,000), a flat number per unit where the locality sets
 *  one (Kauaʻi: 2), or a number for each unit type averaged over the mix
 *  (Maui: by bedrooms); exempt parcels (§ 21-6.20(a)) pass `parking_exempt`
 *  instead */
export function legalParkingRatio(
  unit_type: string,
  loc: Locality = honolulu
): number {
  const { residential_stalls_per_unit, residential_sqft_per_stall, residential_stalls_by_type } =
    loc.rules.parking;
  if (residential_stalls_per_unit != null) return residential_stalls_per_unit;
  if (residential_stalls_by_type != null) {
    const mix = UNIT_MIX[unit_type] ?? UNIT_MIX["one_bb_100"];
    return mix.reduce((sum, m) => {
      const stalls = residential_stalls_by_type[m.type];
      if (stalls == null) {
        throw new Error(`${loc.name} (${loc.id}): no parking minimum for unit type "${m.type}"`);
      }
      return sum + stalls * m.weight;
    }, 0);
  }
  if (residential_sqft_per_stall == null) {
    throw new Error(`${loc.name} (${loc.id}): no residential parking minimum`);
  }
  return mixUnitSize(unit_type) / residential_sqft_per_stall;
}

/** loading spaces for multifamily (by units) and retail (by floor area),
 *  with the joint-use rate when both need one (Honolulu: Table 21-6.5) */
export function loadingSpaces(
  units: number,
  retail_sqft: number,
  joint_use = 1,
  loc: Locality = honolulu
): number {
  const multifamily = evaluateSchedule(loc.rules.loading.multifamily_spaces, units);
  const retail = evaluateSchedule(loc.rules.loading.retail_spaces, retail_sqft);
  const joint = multifamily > 0 && retail > 0 ? joint_use : 1;
  return roundHalfUp(joint * (multifamily + retail));
}

/** ground area the loading spaces take, sqft: one small space, or a third
 *  of them large when more than one is required (Honolulu: § 21-6.130(a)) */
export function loadingSqft(spaces: number, loc: Locality = honolulu): number {
  const { small_space_sqft, large_space_sqft } = loc.rules.loading;
  if (spaces <= 0) return 0;
  if (spaces === 1) return small_space_sqft;
  const large = roundHalfUp(spaces / 3);
  return large * large_space_sqft + (spaces - large) * small_space_sqft;
}

/** Article 6 inputs to podiumEnvelope for a pathway that must provide
 *  parking: retail stalls, the joint-use rate and loading. An exempt lot
 *  (§ 21-6.20(a)) needs no stalls but still needs loading (§ 21-6.110).
 *  Bicycle parking follows the zone where one is given (Maui requires none);
 *  without a zone it is required, as in the original model. */
export function article6Parking(
  lot_sqft: number,
  parking_exempt = false,
  loc: Locality = honolulu,
  zone_class?: string
) {
  return {
    retail_stalls_per_sqft: parking_exempt
      ? 0
      : 1 / loc.rules.parking.retail_sqft_per_stall,
    joint_use: loc.rules.parking.joint_use,
    loading: lot_sqft > loc.rules.loading.min_lot_sqft,
    bicycle: zone_class == null ? true : bicycleRequired(zone_class, loc),
  };
}

// bicycle parking: installed cost per space, the same everywhere
// (GoodLockers, Nov 2025): a U-rack for short-term, a locker for long-term
const BICYCLE_COST_PER_SPACE = { short_term: 225, long_term: 1250 };

// Honolulu's bicycle parking (§ 21-6.40, Table 21-6.3), read from its config
// (rules.bicycle), with the installed costs above
export const BICYCLE_PARKING = {
  short_term: {
    ...honolulu.rules.bicycle.short_term,
    cost_per_space: BICYCLE_COST_PER_SPACE.short_term,
  },
  long_term: {
    ...honolulu.rules.bicycle.long_term,
    cost_per_space: BICYCLE_COST_PER_SPACE.long_term,
  },
  sqft_per_space: honolulu.rules.bicycle.sqft_per_space,
};

/** whether the zone requires bicycle parking (Honolulu: § 21-6.40(a), every
 *  district but industrial); a zone the config does not list requires it */
export function bicycleRequired(
  zone_class: string,
  loc: Locality = honolulu
): boolean {
  return zoneRules(loc, zone_class)?.bicycle_required ?? true;
}

/** short- and long-term spaces for the housing and the retail, with a
 *  fraction of 0.5 or more rounded up (Honolulu: Table 21-6.3, § 21-6.40(b)) */
export function bicycleSpaces(
  units: number,
  retail_sqft: number,
  retail_stalls: number,
  loc: Locality = honolulu
): { short_term: number; long_term: number } {
  const st = loc.rules.bicycle.short_term;
  const lt = loc.rules.bicycle.long_term;
  const up = (x: number) => Math.ceil(x - 1e-9);
  const retail = retail_sqft > 0;
  const short_retail = retail
    ? Math.max(
        up(retail_sqft / st.retail_sqft_per_space),
        up(retail_stalls / st.stalls_per_space)
      )
    : 0;
  const long_retail = retail
    ? Math.max(
        retail_sqft / lt.retail_sqft_per_space,
        up(retail_stalls / lt.stalls_per_space)
      )
    : 0;
  return {
    short_term: roundHalfUp(units / st.units_per_space + short_retail),
    long_term: roundHalfUp(units / lt.units_per_space + long_retail),
  };
}

// Honolulu's flat fees, read from its config (rules.fees). The school impact
// fee (HRS Ch. 302A) is a state assessment, so the city's waivable-fee toggle
// does not reach it; it is $0 for now instead of $1,836. The TOD zoning
// application fee belongs to the TOD pathway, which only Honolulu has.
const honoluluFees = honolulu.rules.fees;
export const FEES = {
  environment: { ...honoluluFees.environmental },
  administrative: { temp_occupancy_cert: honoluluFees.temp_occupancy_cert },
  park_dedication: { ...honoluluFees.park_dedication.application_fee },
  impact: { per_dwelling: honoluluFees.school_impact_per_unit },
  civil: {
    escp: honoluluFees.escp,
    installation_trench: honoluluFees.installation_trench,
    service_connection: honoluluFees.service_connection,
  },
  zoning: { tod_application: 15000 },
  wastewater_charge_per_esdu: honoluluFees.wastewater.charge_per_esdu,
};

// =========================================================
// BWS WATER CHARGES (one-time soft costs, paid at building permit)
// =========================================================

// Honolulu's Board of Water Supply charges, read from its config
// (rules.water); the functions below take a locality.
// Water System Facilities Charge, $/fixture unit; flat, never escalated.
// Multi-family rates only (single-family is not used).
export const WSFC_PER_FU = {
  // up to 3 living stories
  multi_low_rise: honolulu.rules.water.wsfc_per_fu.low_rise,
  // higher than 3 living stories
  multi_high_rise: honolulu.rules.water.wsfc_per_fu.high_rise,
};

// per application
export const WSFC_MIN_FU = honolulu.rules.water.min_fu;
// affordable-unit waiver cap, applied per project (BWS's is 500/yr islandwide)
export const WSFC_WAIVER_UNIT_CAP = honolulu.rules.water.waiver_unit_cap;

// fixture units per dwelling unit, low-flow; no dishwasher or hose bibb,
// in-unit washer
export const FU_PER_UNIT = {
  bath_1: 7.5,
  bath_1_5: 9.8,
  bath_2: 11.4,
} as const;

// baths assumed for each unit type
export const BATHS_BY_UNIT_TYPE: Record<string, keyof typeof FU_PER_UNIT> = {
  studio: "bath_1",
  one_bb: "bath_1",
  two_bb: "bath_1_5",
  three_bb: "bath_2",
  four_bb: "bath_2",
};

// matches BWS's worked examples
export const COMMON_AREA_FU = 0;

// new meter cost: fire service connection charge by meter size (inches)
export const FIRE_METER_CHARGE: Record<string, number> = {
  ...honolulu.rules.water.fire_meter_charge,
};

// which WSFC rate applies: low-rise up to the locality's story limit
// (Honolulu: 3 living stories), high-rise above
export function wsfcCategory(
  living_stories: number,
  loc: Locality = honolulu
): "multi_low_rise" | "multi_high_rise" {
  return living_stories <= loc.rules.water.low_rise_max_stories
    ? "multi_low_rise"
    : "multi_high_rise";
}

// blended fixture units per dwelling unit for a mix key; the locality's
// demand units instead where its water charge is by projected use (Maui)
export function mixFixtureUnits(mix_key: string, loc: Locality = honolulu): number {
  const mix = UNIT_MIX[mix_key] ?? UNIT_MIX["one_bb_100"];
  const demand = loc.rules.water.demand_per_unit;
  return mix.reduce(
    (sum, m) =>
      sum +
      (demand
        ? demand[m.type] ?? demand.one_bb
        : FU_PER_UNIT[BATHS_BY_UNIT_TYPE[m.type] ?? "bath_1"]) *
        m.weight,
    0
  );
}

// assumed fire meter size by residential stories
export function fireMeterSize(living_stories: number): string {
  if (living_stories <= 3) return "4";
  if (living_stories <= 6) return "6";
  return "8";
}

// residential stories built: residential floor area over the floor plate
export function livingStories(
  gross_residential_sqft: number,
  coverage_cap: number,
  setback_cap: number,
  floors: number
): number {
  const plate = Math.min(coverage_cap, setback_cap) / Math.max(floors, 1);
  if (plate <= 0 || gross_residential_sqft <= 0) return 0;
  return Math.ceil(gross_residential_sqft / plate - 1e-9);
}

// WSFC and new meter cost on the units the Impact Fees toggle doesn't waive
export function calcWaterFees(i: {
  max_units: number;
  water_chargeable_units: number;
  living_stories: number;
  fu_per_unit: number;
  // whose water charges apply; Honolulu by default
  loc?: Locality;
}): { wsfc: number; water_meter: number; total_fu: number } {
  if (i.max_units <= 0) return { wsfc: 0, water_meter: 0, total_fu: 0 };
  const water = (i.loc ?? honolulu).rules.water;
  const rate =
    wsfcCategory(i.living_stories, i.loc) === "multi_low_rise"
      ? water.wsfc_per_fu.low_rise
      : water.wsfc_per_fu.high_rise;
  const total_fu = Math.max(
    i.max_units * i.fu_per_unit + COMMON_AREA_FU,
    water.min_fu
  );
  const waived_units = i.max_units - i.water_chargeable_units;
  // WSFC is waived on the fixture units of the waived units
  const wsfc =
    i.water_chargeable_units > 0
      ? (total_fu - waived_units * i.fu_per_unit) * rate
      : 0;
  // the meter waiver is the waived units' share of all units
  const meter_gross = water.fire_meter_charge[fireMeterSize(i.living_stories)];
  const water_meter = (meter_gross * i.water_chargeable_units) / i.max_units;
  return { wsfc, water_meter, total_fu };
}

// =========================================================
// INCOME LIMITS
// =========================================================
// 2026 HHFDC Honolulu County income limits by AMI % and family size (median
// $133,400), read from Honolulu's config (rules.income_limits)
export const INCOME_LIMITS: Record<number, number[]> = honolulu.rules.income_limits;

// =========================================================
// TYPES
// =========================================================

// "current" is current zoning in any county; in Honolulu it is bill6
export type ProgramId = "tod" | "bill6" | "current";

export interface SliderInputs {
  program: ProgramId;
  /** whose rules apply, a locality id such as "hi-maui"; Honolulu if unset */
  locality?: string;
  lot_sqft?: number;
  height_limit?: number;
  floor_height?: number;
  zone_class?: string;
  rental_split?: number;
  sale_split?: number;
  market_price?: number;
  target_return?: number;
  profit_margin?: number;
  affordable_ami?: string;
  /** § 21-3.120-2(b) open-space FAR bonus on offer, in FAR, included in
   *  max_far. It costs lot_sqft over the district's ratio (openSpaceRatio) of
   *  ground per 1.0 FAR, so it is both an uplift and a land cost; calcSingle
   *  takes it only if it raises the residual land value. */
  open_space_bonus?: number;
  /** FAR without the open-space bonus, for that comparison. Defaults to
   *  max_far - open_space_bonus. */
  far_without_bonus?: number;
  /** "on" or "off" builds with or without the bonus; "auto" (the default)
   *  lets the model choose */
  open_space_bonus_mode?: OpenSpaceBonusMode;
  market_ami?: string;
  construction_rate?: number;
  equity?: number;
  land_cost?: number;
  permanent_rate?: number;
  hold_years?: number;
  amort_years?: number;
  leaseup_months?: number;
  min_dscr?: number;
  include_retail?: boolean;
  // § 21-5.50-1(c), B-1 and B-2: which option the project takes. "auto" (the
  // default) keeps the better of the two
  business_housing?: "auto" | BusinessHousing;
  // an approved IPD-T project, which takes BMX-3 uses (§ 21-9.100-5(d)(1))
  bmx3_uses?: boolean;
  retail_rent?: number;
  // ground-floor retail as a share of the floor plate
  retail_share?: number;
  // parking stalls per dwelling unit
  parking_ratio?: number;
  // multiplies the parking ratio, the county minimum or the one set (the
  // parking scenario: 0.5 halves the requirement). Default 1
  parking_scale?: number;
  // § 21-6.20(a): no off-street parking required (Primary Urban Center and
  // Ewa plan areas, within 0.5 miles of rail, TOD special districts)
  parking_exempt?: boolean;
  // § 21-9.100-8(c)(1): no ground-floor parking within this many feet of
  // the front lot line (TOD special districts)
  front_no_parking_ft?: number;
  // a legal cap on dwelling units (TOD: IMX-1 under PD-T)
  max_units?: number;
  // a cap on stories in place of the zone's (current zoning: Kauaʻi CN 2,
  // R districts 4); Infinity = none (the TOD benchmark sets its own height)
  max_stories?: number;
  // height step-back; off unless stepback_trigger_ft is set
  stepback_trigger_ft?: number;
  stepback_above_ft?: number;
  stepback_ft_per_10ft?: number;
  mortgage?: number;
  park?: "exempt" | "in_lieu";
  permitting_months?: number;
  const_months?: number;
  unit_type?: string;
  impact_fee?: number;
  cap_rate?: number;
  target_spread?: number;
  setback?: number;
  opex_ratio?: number;
  hard_cost_per_sqft?: number;
  max_far?: number;
  waivable_fee_basis?: FeeBasis;
  // multiplies every fee in the soft costs (the fee scenario: 0.5 halves
  // them); construction management is not a fee and is not scaled. Default 1
  fee_scale?: number;
  // the challenge's benchmark: every fee together comes to this much per
  // unit ($50,000), in place of the county's schedules; each fee line keeps
  // its share of the county's total. fee_scale then applies to it. Unset:
  // the county's schedules
  fee_per_unit?: number;
}

export interface ParcelOutput {
  tmk: string;
  zone_class: string;
  lot_sqft: number;
  // effective height limit the envelope was built to
  height_limit: number;
  // open-space FAR bonus taken; 0 when the project does better without it
  open_space_bonus?: number;
  // B-1 and B-2: the § 21-5.50-1(c) option the project takes
  business_housing?: BusinessHousing;
  buildable_sqft: number;
  net_residential_sqft: number;
  net_commercial_sqft: number;
  max_units: number;
  parking_stalls: number;
  // § 21-6.110 loading spaces, in the parking area
  loading_spaces?: number;
  // § 21-6.40 bicycle parking spaces, short- and long-term
  bicycle_spaces?: number;
  bicycle_short_term?: number;
  bicycle_long_term?: number;
  // where the stalls go: a surface lot, the ground floor, or podium floors
  surface_stalls?: number;
  ground_floor_stalls?: number;
  podium_stalls?: number;
  // parking levels above the ground floor
  podium_levels: number;
  // storeys actually built, parking included, and their height in ft; can be
  // under height_limit when FAR or the unit count stops the building first
  built_floors: number;
  built_height: number;
  parking_sqft: number;
  // share of the building's gross area used for parking
  parking_share: number;
  affordable_units: number;
  afd_rent_units: number;
  mkt_rent_units: number;
  afd_sale_units: number;
  mkt_sale_units: number;
  hard_cost: number;
  soft_cost: number;
  // soft_cost by line item (fees, permits, water charges, construction
  // management); absent when nothing is built
  soft_cost_breakdown?: SoftCostBreakdown;
  dev_cost: number;
  total_financing_cost: number;
  // financing cost of the construction-only loan that RLV is computed on;
  // total_financing_cost above is the deal loan, sized with land in the base
  rlv_financing_cost: number;
  pre_construction_subsidy: number;
  equity_amount: number;
  loan_balance_at_stab: number;
  permitting_months: number;
  const_months: number;
  leaseup_months: number;
  sales_months: number;
  total_carry_months: number;
  total_months: number;
  project_years: number;
  pri: number;
  pgi: number;
  residential_egi: number;
  retail_pgi: number;
  retail_egi: number;
  egi: number;
  gross_sales: number;
  afd_sales: number;
  mkt_sales: number;
  residential_opex: number;
  retail_opex: number;
  operating_expenses: number;
  property_tax: number;
  noi: number;
  cap_rate: number;
  gdv: number;
  dev_strategy: "dev_flip" | "hold";
  dev_hold_years: number;
  dev_post_grant: number;
  dev_land_cost: number;
  dev_total_dev_cost: number;
  // capital subsidy netted out of the ROC basis (grants that fund the build)
  dev_capital_subsidy: number;
  dev_net_dev_cost: number;
  dev_levered_irr: number;
  dev_equity_multiple: number;
  dev_profit: number;
  dev_roc: number;
  dev_equity_invested: number;
  dev_equity_out: number;
  dev_gdv: number;
  dev_selling_costs: number;
  dev_loan_payoff: number;
  dev_perm_principal: number | null;
  dev_perm_rate: number | null;
  dev_annual_debt_svc: number | null;
  dev_dscr: number | null;
  // equity share of the amount financed after the construction loan is sized
  // to the DSCR (the slider is a floor)
  dev_equity_pct_realized: number;
  dev_dscr_binds: boolean;
  dev_is_bankable: boolean | null;
  dev_cash_on_cash: number | null;
  dev_entry_cap: number | null;
  dev_exit_cap: number | null;
  dev_yr1_prop_tax: number | null;
  dev_investment_spread: number;
  dev_target_roc: number;
  dev_is_feasible: boolean;
  total_predev_cost: number;
  construction_equity: number;
  rlv_selling_costs: number;
  // grants discounted to the land purchase at the target return
  rlv_grants_pv: number;
  // (1 + target return) ^ years to stabilization
  rlv_land_carry: number;
  rlv_profit: number;
  rlv_project_cost: number;
  rlv: number;
  rlv_sqft: number;
  dev_roi: number;
}

// soft cost waiver types
export type FeeBasis = "all_units" | "market_units" | "none";

export type OpenSpaceBonusMode = "auto" | "on" | "off";

// soft cost inputs (shared across all pathways)
export type SoftCostInputs = {
  hard_cost: number;
  lot_sqft: number;
  max_units: number;
  affordable_units: number;
  excavation_depth: number;
  park: "exempt" | "in_lieu" | "none";
  park_area: number;
  land_cost_per_sqft: number;
  waivable_fee_basis: FeeBasis;
  // school impact fees don't include in waivable_fee_basis as it's a state fee not city
  impact_fee_per_unit: number;
  // every fee line times this; default 1 (see SliderInputs.fee_scale)
  fee_scale?: number;
  // all fees per unit, in place of the schedules (see SliderInputs.fee_per_unit)
  fee_per_unit?: number;
  zoning_application_fee?: number;
  special_district_fee?: number;
  // BWS water charges
  living_stories: number;
  fu_per_unit: number;
  // whose fee schedules and water charges apply; Honolulu by default
  loc?: Locality;
};

// soft cost line items (shared across all pathways)
export type SoftCostBreakdown = {
  environmental: number;
  building_permit: number;
  plan_review: number;
  wastewater: number;
  wsfc: number;
  water_meter: number;
  temp_occupancy: number;
  park_dedication: number;
  escp: number;
  utilities: number;
  grubbing: number;
  stockpiling: number;
  grading: number;
  impact: number;
  construction_mgmt: number;
  zoning_application: number;
  special_district: number;
  total: number;
};

// =========================================================
// HELPER FUNCTIONS
// =========================================================

// ── Transit permits — see the model documentation ────────────────────────

// § 21-9.100-5(b)(5)
export const TOD_ELIGIBLE_DISTRICTS = [
  "A-1", "A-2", "A-3",
  "AMX-1", "AMX-2", "AMX-3",
  "B-1", "B-2",
  "BMX-3", "BMX-4",
  "Resort", "ResCom", "ResMix",
  "I-1", "I-2", "I-3",
  "IMX-1",
];

// § 21-9.100-5(b)(3), single-lot floor
export const TOD_MIN_LOT_SQFT = 20000;

// § 21-9.100-5(e)
export const TOD_MAX_FAR = 7.5;
export const TOD_MAX_HEIGHT_FT = 450;

/** whether the IPD-T bonuses are available at all */
export function todEligible(zone_class: string, lot_sqft: number): boolean {
  return (
    TOD_ELIGIBLE_DISTRICTS.includes(zone_class) && lot_sqft >= TOD_MIN_LOT_SQFT
  );
}

// § 21-9.100-5(d)(1). Use-driven only; the envelope keeps the real district.
export function todUseZone(zone_class: string): string {
  return zone_class === "BMX-4" ? "BMX-4" : "BMX-3";
}

// § 21-9.100-5(e)(1). DOUBLE_AFTER_BONUS orders it 2 x (base + bonus).
// § 21-9.100-5(e)(1)(C): FAR doubles after the open-space bonus in these only
const DOUBLE_AFTER_BONUS = ["B-2", "BMX-3", "BMX-4", "IMX-1"];

// § 21-3.120-2(c) ceilings; the bonus is the gap from base FAR. Honolulu's,
// read from its zoning config (each zone's open_space_far_ceiling).
export const OPEN_SPACE_FAR_CEILING: Record<string, number> = Object.fromEntries(
  Object.entries(honolulu.rules.zones).flatMap(([zone, rules]) =>
    rules.open_space_far_ceiling == null ? [] : [[zone, rules.open_space_far_ceiling]]
  )
);

/**
 * Base FAR for TOD: the current (Ord. 26-7) figure in the Table 21-3.3
 * apartment districts, the Standard FAR for the rest. The locality's zoning
 * config holds it as the `tod` pathway's FAR.
 */
export function baseFar(
  zone_class: string,
  lot_sqft = 0,
  loc: Locality = honolulu
): number {
  return zoneFar(loc, zone_class, "tod", lot_sqft);
}

/** largest open-space bonus the district allows, in FAR */
export function openSpaceBonus(
  zone_class: string,
  loc: Locality = honolulu
): number {
  return openSpaceBonusOver(zone_class, baseFar(zone_class, 0, loc), loc);
}

/** open-space bonus on top of a pathway's own FAR, up to the district ceiling */
export function openSpaceBonusOver(
  zone_class: string,
  far: number,
  loc: Locality = honolulu
): number {
  const ceiling = zoneRules(loc, zone_class)?.open_space_far_ceiling;
  return ceiling == null ? 0 : Math.max(0, ceiling - far);
}

/** floor area earned per sq ft of public open space in the district (5
 *  where its zoning config sets none) */
export function openSpaceRatio(
  zone_class?: string,
  loc: Locality = honolulu
): number {
  return (zone_class && zoneRules(loc, zone_class)?.open_space_floor_per_sqft) || 5;
}

/** lot left for the building once the bonus's public open space is set aside */
export function lotAfterOpenSpace(
  lot_sqft: number,
  bonus = 0,
  zone_class?: string,
  loc: Locality = honolulu
): number {
  return lot_sqft - Math.min(lot_sqft, (bonus * lot_sqft) / openSpaceRatio(zone_class, loc));
}

/** the zoned height the district's own rules allow on this lot (the starting
 *  height; levers can still set another). Honolulu's BMX-4 is the only
 *  district with such a rule: above 350 ft needs a 35,000 sq ft project */
export function zoneHeightCap(
  zone_class: string,
  lot_sqft: number,
  height: number,
  loc: Locality = honolulu
): number {
  const tall = zoneRules(loc, zone_class)?.tall_height;
  return tall && lot_sqft < tall.min_lot_sqft ? Math.min(height, tall.above_ft) : height;
}

export function calcFarTod(
  zone_class: string,
  lot_sqft: number,
  // defaults to the district ceiling; 0 = no public open space provided
  density_bonus?: number,
  plan_far?: number
): number {
  if (!todEligible(zone_class, lot_sqft)) {
    return baseFar(zone_class, lot_sqft);
  }
  const base = baseFar(zone_class, lot_sqft);
  const bonus = density_bonus ?? openSpaceBonus(zone_class);
  const doubled = DOUBLE_AFTER_BONUS.includes(zone_class)
    ? 2 * (base + bonus)
    : 2 * base + bonus;
  const capped = Math.min(doubled, TOD_MAX_FAR);
  return plan_far != null && plan_far > capped ? plan_far : capped;
}

// § 21-9.100-8(a)(1)(A). B-1, BMX-4 and resort are absent from the ladder.
export type TodPermitRoute = "base" | "minor_sd" | "major_sd" | "pdt";

const PDT_SCALED = ["A-1", "A-2", "A-3", "AMX-1", "AMX-2", "AMX-3", "I-1", "I-2", "I-3", "IMX-1"];

export function calcFarPdt(
  zone_class: string,
  lot_sqft: number,
  route: TodPermitRoute = "pdt"
): number {
  const base = baseFar(zone_class, lot_sqft);
  if (route === "base") return base;
  if (zone_class === "BMX-3" || zone_class === "B-2") {
    return route === "pdt" ? 7.0 : 3.5;
  }
  if (PDT_SCALED.includes(zone_class)) {
    return route === "pdt" ? 2.0 * base : 1.2 * base;
  }
  // B-1, BMX-4, resort: no uplift path
  return base;
}

// § 21-9.100-8(a)(1)(D): every route goes up to the map's parenthetical bonus
// height where one is shown; PD-T approval reaches the parenthetical, or the
// major permit height where the map shows none.
export function todHeightPdt(
  base_height: number,
  route: TodPermitRoute = "pdt",
  map_bonus_height?: number
): number {
  const major = Math.min(base_height + 120, 3 * base_height);
  const capped = (height: number) =>
    Math.max(
      base_height,
      map_bonus_height != null ? Math.min(height, map_bonus_height) : height
    );
  switch (route) {
    case "base":
      return base_height;
    case "minor_sd":
      return capped(Math.min(base_height + 60, 2 * base_height));
    case "major_sd":
      return capped(major);
    case "pdt":
      return Math.max(base_height, map_bonus_height ?? major);
  }
}

// Table 21-5.1 bars multi-unit dwelling in industrial districts; IPD-T lifts
// that via the BMX-3 use import (§ 21-9.100-5(d)(1)). Under PD-T only IMX-1
// may have dwellings: up to 10 per zoning lot above the ground floor, with a
// special district permit (§ 21-9.100-7(c)).
const INDUSTRIAL = ["I-1", "I-2", "I-3", "IMX-1"];
export const IMX1_PDT_MAX_UNITS = 10;

export type ResidentialUse = "permitted" | "discretionary" | "not_permitted";

export function residentialUse(
  zone_class: string,
  regime: "pdt" | "ipdt"
): ResidentialUse {
  if (!INDUSTRIAL.includes(zone_class)) return "permitted";
  if (regime === "ipdt") return "permitted"; // BMX-3 uses imported
  return zone_class === "IMX-1" ? "discretionary" : "not_permitted";
}

// Community-benefit ceilings by precinct. A null falls back to the
// § 21-9.100-5(e)(1)(A) formula, correct where a plan is silent.
export interface TodPlanStandards {
  /** core TOD Precinct, <= 1/4 mile */
  core_max_far: number | null;

  core_max_height: number | null;
  /** TIZ Precinct, 1/4 to 1/2 mile */
  tiz_max_far: number | null;
  tiz_max_height: number | null;
  /** figures came from the quarter-mile proxy, not the plan's own polygons */
  approximate?: boolean;
  source: string;
}

export const TOD_PLAN_STANDARDS: Record<string, TodPlanStandards> = {
  // Figs. 5-3 / 5-4, quarter-mile proxy
  "Ala Moana": {
    core_max_far: 10.0,
    core_max_height: 400,
    tiz_max_far: 7.0,
    tiz_max_height: 350,
    approximate: true,
    source:
      "Ala Moana Neighborhood TOD Plan Figs. 5-3 / 5-4, quarter-mile proxy; corroborated by Res. 20-174 (KCR 10.0/400ft), 17-175 (9.95/400ft), 17-221 (9.215/400ft), 20-315 (7.0/400ft)",
  },
  // Figs. 2-6 / 2-7, same proxy.
  Downtown: {
    core_max_far: 7.5,
    core_max_height: 400,
    tiz_max_far: 4.5,
    tiz_max_height: 250,
    approximate: true,
    source: "Downtown Neighborhood TOD Plan Figs. 2-6 / 2-7, quarter-mile proxy",
  },
  // Maps published but not yet read; parcels stay not_modeled.
  // Fig. 2-7. FAR map not transcribed.
  Kalihi: { core_max_far: null, core_max_height: 200, tiz_max_far: null, tiz_max_height: 150, approximate: true, source: "Kalihi Neighborhood TOD Plan Fig. 2-7, quarter-mile proxy" },
  // no plan height map published; base height governs
  Airport: { core_max_far: null, core_max_height: null, tiz_max_far: null, tiz_max_height: null, source: "no plan height map published; base height governs" },
  // heights come per parcel from TOD_Zoning - Proposed
  "East Kapolei": { core_max_far: null, core_max_height: null, tiz_max_far: null, tiz_max_height: null, source: "per-parcel heights from TOD_Zoning - Proposed" },
  // PD-T: the § 21-9.100-8 ladders apply instead
  Waipahu: { core_max_far: null, core_max_height: null, tiz_max_far: null, tiz_max_height: null, source: "PD-T; see § 21-9.100-8(a)(1)" },
  "Aiea-Pearl City": { core_max_far: null, core_max_height: null, tiz_max_far: null, tiz_max_height: null, source: "PD-T; see § 21-9.100-8(a)(1)" },
  Halawa: { core_max_far: null, core_max_height: null, tiz_max_far: null, tiz_max_height: null, source: "PD-T; see § 21-9.100-8(a)(1)" },
};

/** nulls where the plan is silent or untranscribed */
export function todPlanCeiling(
  station_area: string | null,
  precinct: "core" | "tiz"
): { far: number | null; height: number | null; approximate: boolean } {
  const std = station_area ? TOD_PLAN_STANDARDS[station_area] : undefined;
  if (!std) return { far: null, height: null, approximate: false };
  const approximate = std.approximate === true;
  return precinct === "core"
    ? { far: std.core_max_far, height: std.core_max_height, approximate }
    : { far: std.tiz_max_far, height: std.tiz_max_height, approximate };
}

// § 21-9.100-5(e)(2): where there is no draft neighborhood TOD plan, height may
// be up to twice the underlying limit or 450 ft, whichever is lower. Where a
// draft or approved plan exists its maximum governs, except that an existing
// higher limit prevails.
export function todHeightLimit(
  zone_class: string,
  lot_sqft: number,
  base_height: number,
  plan_height?: number
): number {
  if (!todEligible(zone_class, lot_sqft)) return base_height;
  if (plan_height != null) return Math.max(plan_height, base_height);
  return Math.max(base_height, Math.min(2 * base_height, TOD_MAX_HEIGHT_FT));
}

// FAR under current zoning, Ord. 26-7 (the bill6 pathway).
// Ord. 26-7 changed the apartment districts only; business districts keep
// Table 21-3.4. Honolulu's figures are flat, so its lot size does not
// matter; another county's can change with lot size (Maui A-1).
export function calcFarBill6(
  zone_class: string,
  loc: Locality = honolulu,
  lot_sqft = 0
): number {
  return zoneFar(loc, zone_class, "bill6", lot_sqft);
}

// maximum lot coverage of the TOD base: the zone's flat figure, read from the
// locality's zoning config (the `tod` pathway's coverage)
export function lotCoverage(
  zone_class: string,
  loc: Locality = honolulu
): number {
  return zoneCoverage(loc, zone_class, "tod", 0);
}

// maximum lot coverage under current zoning (Ord. 26-7 replaced the
// apartment tiers with a flat 60%); by lot size where a county's is not flat
export function lotCoverageBill6(
  zone_class: string,
  loc: Locality = honolulu,
  lot_sqft = 0
): number {
  return zoneCoverage(loc, zone_class, "bill6", lot_sqft);
}

// share of the lot a special district keeps as open space, by FAR (Honolulu:
// the Waikiki precincts, 35% below FAR 1.5, 50% at 1.5+); 0 elsewhere
export function waikikiOpenSpaceFrac(
  zone_class: string,
  far: number,
  loc: Locality = honolulu
): number {
  const open_space = zoneRules(loc, zone_class)?.open_space;
  return open_space ? evaluateSchedule(open_space, far) : 0;
}

// lot coverage & open space don't stack, so the effective coverage is the minimum of the two
export function envelopeCoverage(
  zone_class: string,
  far: number,
  coverage: number,
  loc: Locality = honolulu
): number {
  return Math.min(coverage, 1 - waikikiOpenSpaceFrac(zone_class, far, loc));
}

// default timing in months, all pathways: Honolulu's, from its config
// (assumptions.timing). The bill6 pathway reads the parcel's county instead.
export const DEFAULT_PERMITTING_MONTHS = honolulu.assumptions.timing.permitting_months;
export const DEFAULT_CONST_MONTHS = honolulu.assumptions.timing.construction_months;

// setback-limited footprint (sqft), assuming a 2:1 depth:width lot
export function setbackFootprint(
  lot_sqft: number,
  setback: number,
  ratio = 2
): number {
  const width = Math.sqrt(lot_sqft / ratio);
  const depth = ratio * width;
  const usable_width = Math.max(0, width - 2 * setback);
  const usable_depth = Math.max(0, depth - 2 * setback);
  return usable_width * usable_depth;
}

// footprint with separate yards, on the same 2:1 lot fronting its short side
export function yardFootprint(
  lot_sqft: number,
  front: number,
  rear: number,
  side: number,
  ratio = 2
): number {
  const width = Math.sqrt(lot_sqft / ratio);
  const depth = ratio * width;
  return Math.max(0, width - 2 * side) * Math.max(0, depth - front - rear);
}

// § 21-9.100-8(c)(1): no at-grade or ground-floor parking within this many
// feet of the front lot line in a TOD special district
export const PDT_FRONT_NO_PARKING_FT = 40;

// ground inside the yards within `depth` ft of the front lot line, on the
// same 2:1 lot fronting its short side
export function frontStripSqft(
  lot_sqft: number,
  setback: number,
  depth: number,
  ratio = 2
): number {
  const width = Math.sqrt(lot_sqft / ratio);
  return Math.max(0, width - 2 * setback) * Math.max(0, depth - setback);
}

// excavation depth (ft) by zone class, from the locality's zone assumptions
export function excavationDepthByZone(
  zone_class: string,
  loc: Locality = honolulu
): number {
  return zoneAssumptions(loc, zone_class).excavation_depth_ft;
}

// building permit fee, by construction value (Honolulu: ROH 18-7.5, Table
// 18-A), from the locality's fee schedule
export function buildingPermitFee(
  total_valuation: number,
  loc: Locality = honolulu
): number {
  return evaluateSchedule(loc.rules.fees.building_permit, total_valuation);
}

// plan review fee, by building permit fee (Honolulu: 10%, $200 to $25,000)
export function planReviewFee(
  original_permit_fee: number,
  loc: Locality = honolulu
): number {
  return evaluateSchedule(loc.rules.fees.plan_review, original_permit_fee);
}

// special district processing fee
export function specialDistrictFee(lot_sqft: number): number {
  const acres = lot_sqft / 43560;
  const decimal_part = acres - Math.floor(acres);
  const acres_rounded =
    decimal_part >= 0.45 ? Math.ceil(acres) : Math.floor(acres);
  const fee = 800 + 300 * acres_rounded;
  return Math.min(fee, 15000);
}

// special district total application fee
export function specialDistrictTotal(lot_sqft: number): number {
  return 400 + specialDistrictFee(lot_sqft);
}

// wastewater system facility charge: chargeable units x ESDU per unit (by
// project size) x the charge per ESDU (Honolulu: ROH 43-10.3)
export function wastewaterFee(
  total_units: number,
  chargeable_units: number = total_units,
  loc: Locality = honolulu
): number {
  const ww = loc.rules.fees.wastewater;
  const esdu_per_unit = evaluateSchedule(ww.esdu_per_unit, total_units);
  return chargeable_units * esdu_per_unit * ww.charge_per_esdu;
}

// site permits (Honolulu: ROH 18A-2.4), from the locality's fee schedules:
// grubbing by lot area, grading and stockpiling by cubic yards
export function grubbingPermit(sqft: number, loc: Locality = honolulu): number {
  return evaluateSchedule(loc.rules.fees.grubbing, sqft);
}

export function gradingPermit(
  cubic_yards: number,
  loc: Locality = honolulu
): number {
  return evaluateSchedule(loc.rules.fees.grading, cubic_yards);
}

export function stockpilingPermit(
  cubic_yards: number,
  loc: Locality = honolulu
): number {
  return evaluateSchedule(loc.rules.fees.stockpiling, cubic_yards);
}

// height step-back ("wedding cake"), side and rear yards unless front is set
export type StepBack = {
  trigger_ft: number;
  above_ft: number;
  ft_per_10ft: number;
  front?: boolean;
};

// height step-back by zone (Honolulu: § 21-3.80-1(c), § 21-3.90-1(c), Ord.
// 17-55, § 21-3.100-1(c), § 21-9.80-5(c)), from the locality's zoning config;
// undefined where the zone has none. A copy, so callers can't change the config.
export function zoneStepBack(
  zone_class: string,
  loc: Locality = honolulu
): StepBack | undefined {
  const step_back = zoneRules(loc, zone_class)?.step_back;
  return step_back ? { ...step_back } : undefined;
}

// the sliders' step-back if set, otherwise the zone's own
export function stepBackOf(
  s: SliderInputs,
  zone_default?: StepBack
): StepBack | undefined {
  if (s.stepback_trigger_ft == null) return zone_default;
  return {
    trigger_ft: s.stepback_trigger_ft,
    above_ft: s.stepback_above_ft ?? 40,
    ft_per_10ft: s.stepback_ft_per_10ft ?? 1,
  };
}

// floor plate of each storey, ground first. `yards` replaces the uniform
// `setback` where the zone sets its own front, rear and side yards
export function floorPlates(i: {
  floors: number;
  floor_height: number;
  height_limit: number;
  lot_sqft: number;
  coverage_plate: number;
  setback: number;
  stepback?: StepBack;
  yards?: { front: number; rear: number; side: number };
}): number[] {
  const yards = i.yards ?? { front: i.setback, rear: i.setback, side: i.setback };
  const plates: number[] = [];
  for (let k = 1; k <= i.floors; k++) {
    let extra = 0;
    if (i.stepback && i.height_limit > i.stepback.trigger_ft) {
      const above = k * i.floor_height - i.stepback.above_ft;
      if (above > 0)
        extra = Math.ceil(above / 10 - 1e-9) * i.stepback.ft_per_10ft;
    }
    plates.push(
      Math.max(
        0,
        Math.min(
          i.coverage_plate,
          yardFootprint(
            i.lot_sqft,
            yards.front + (i.stepback?.front ? extra : 0),
            yards.rear + extra,
            yards.side + extra
          )
        )
      )
    );
  }
  return plates;
}

// smallest footprint that fits `area` within each storey's plate
function slimFootprint(plates: number[], area: number): number {
  const fits = (f: number) =>
    plates.reduce((sum, p) => sum + Math.min(f, p), 0) >= area - 1e-6;
  let lo = 0;
  let hi = plates[0] ?? 0;
  if (!fits(hi)) return hi;
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

// one podiumEnvelope layout, with loading and bicycle parking sized for at
// most `sizing_units` units
function podiumLayout(i: {
  plates: number[];
  far_cap: number;
  // most ground-floor retail the zone allows (sqft); 0 for none
  retail_cap: number;
  retail_share: number;
  // nonresidential floor area that must be built (§ 21-5.50-1(c)(1)(B)), on the
  // ground floor; a ground floor too small for it builds no housing
  retail_min?: number;
  // no housing on the ground floor but a lobby (§ 21-5.50-1(c)(1)(A))
  housing_above?: boolean;
  unit_size: number;
  parking_ratio: number;
  // stalls required per sqft of ground-floor retail (Table 21-6.1); 0 for none
  retail_stalls_per_sqft?: number;
  // Table 21-6.2 rate when housing and retail share stalls and loading. It
  // reduces required stalls only
  joint_use?: number;
  // parking_ratio is the legal minimum, so its stalls take that rate too; a
  // ratio the user sets is built as given
  legal_ratio?: boolean;
  // § 21-6.110: reserve ground for the required loading spaces
  loading?: boolean;
  // § 21-6.40: reserve ground for the required bicycle parking
  bicycle?: boolean;
  // ground-floor area along the front where no stalls or loading may go
  // (§ 21-9.100-8(c)); the building's frontage holds retail, lobby or housing
  front_strip_sqft?: number;
  // a legal cap on units (lot area per unit in other counties, IMX-1 under PD-T)
  max_units?: number;
  // a cap on the unit count; only the floor area those units need is built
  unit_cap?: number;
  // whose loading, bicycle parking and parking cost figures apply; Honolulu
  // by default
  loc?: Locality;
},
  // units the loading and bicycle parking are sized for (see podiumEnvelope)
  sizing_units = Infinity
) {
  const loc = i.loc ?? honolulu;
  const park = loc.assumptions.market.parking;
  const plates = i.plates;
  const floors = plates.length;
  const ground = plates[0] ?? 0;
  const retail_sqft = Math.max(
    0,
    Math.min(
      Math.max(i.retail_cap, i.retail_min ?? 0),
      Math.max(i.retail_share * ground, i.retail_min ?? 0),
      i.far_cap,
      ground
    )
  );
  // no housing at all where the required nonresidential space doesn't fit
  const housing_above = i.housing_above ?? false;
  const no_housing =
    retail_sqft < (i.retail_min ?? 0) - 1e-6 ||
    (housing_above && retail_sqft <= 0);
  const retail_stalls = retail_sqft * (i.retail_stalls_per_sqft ?? 0);
  const parking = i.parking_ratio > 0 || retail_stalls > 0;
  // housing and retail share the required stalls (Table 21-6.2)
  const joint =
    i.parking_ratio > 0 && retail_stalls > 0 ? (i.joint_use ?? 1) : 1;
  // a fraction of 0.5 or more rounds up, or any fraction where the
  // locality says so (Hawaiʻi County, § 25-4-52(a))
  const round = loc.rules.parking.round_up ? (x: number) => Math.ceil(x - 1e-9) : roundHalfUp;
  const housing_joint = i.legal_ratio ? joint : 1;
  const stallsFor = (units: number) =>
    round(housing_joint * i.parking_ratio * units + joint * retail_stalls);
  // most units whose stalls fit `capacity`; stallsFor rises with units
  const unitsFor = (capacity: number) => {
    if (stallsFor(0) > capacity) return 0;
    if (i.parking_ratio <= 0) return Infinity;
    let lo = 0;
    let hi = 1;
    while (stallsFor(hi) <= capacity) hi *= 2;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (stallsFor(mid) <= capacity) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const above = new Array<number>(floors + 1).fill(0);
  for (let j = floors - 1; j >= 0; j--) above[j] = above[j + 1] + plates[j];
  if (no_housing) above.fill(0);
  // the first storey housing may use, and the ground-floor retail that shares
  // its storeys
  const first_housing = housing_above ? Math.min(1, floors) : 0;
  const beside_retail = housing_above ? 0 : retail_sqft;
  const housingRoom = () =>
    Math.max(
      0,
      Math.min(i.far_cap - retail_sqft, above[first_housing] - beside_retail)
    );
  // a unit-count cap limits the floor area, so only those units are built
  if (i.unit_cap != null)
    i = {
      ...i,
      far_cap: Math.min(
        i.far_cap,
        retail_sqft + (i.unit_cap * i.unit_size) / EFFICIENCY + 1e-6
      ),
    };
  const stallsOn = (sqft: number) => Math.floor(sqft / park.stall_sqft);
  // storeys needed to hold `sqft`, filling from the first
  const storeysFor = (storeys: number[], sqft: number) => {
    let count = 0;
    for (
      let j = 0, filled = 0;
      j < storeys.length && filled < sqft - 1e-9;
      j++
    ) {
      filled += storeys[j];
      count++;
    }
    return count;
  };

  // loading spaces, sized for the most units the envelope holds
  const most_units = Math.min(
    Math.floor(
      (housingRoom() * EFFICIENCY) / i.unit_size
    ),
    i.max_units ?? Infinity,
    sizing_units
  );
  const loading_spaces = i.loading
    ? loadingSpaces(most_units, retail_sqft, i.joint_use ?? 1, loc)
    : 0;
  // § 21-6.40: bicycle parking, sized the same way
  const bicycle = i.bicycle
    ? bicycleSpaces(most_units, retail_sqft, retail_stalls, loc)
    : { short_term: 0, long_term: 0 };
  // loading and bicycle parking take ground in the parking area
  const loading_sqft =
    loadingSqft(loading_spaces, loc) +
    (bicycle.short_term + bicycle.long_term) * loc.rules.bicycle.sqft_per_space;
  // the front strip keeps parking and loading behind the building's frontage
  const front_strip = Math.min(ground, i.front_strip_sqft ?? 0);

  // surface lot first: if every stall fits on the ground plate a slimmer
  // building leaves open, no parking is built into the building
  if (parking) {
    const residential_sqft = housingRoom();
    const units = Math.min(
      Math.floor((residential_sqft * EFFICIENCY) / i.unit_size),
      i.max_units ?? Infinity
    );
    const stalls = stallsFor(units);
    // (A) puts the retail and a lobby on the ground floor, the housing above
    const in_storeys = residential_sqft + beside_retail;
    const ground_lobby = housing_above
      ? Math.min(MAX_GROUND_LOBBY_SQFT, Math.max(0, ground - retail_sqft))
      : 0;
    const footprint = Math.max(
      slimFootprint(plates.slice(first_housing), in_storeys),
      housing_above ? retail_sqft + ground_lobby : 0
    );
    // the building fronts the street; open ground in the strip stays unpaved
    const open = Math.max(0, ground - Math.max(footprint, front_strip));
    if (
      stalls <= Math.floor((open - loading_sqft) / park.surface_stall_sqft)
    ) {
      const parking_sqft = stalls * park.surface_stall_sqft + loading_sqft;
      // the building only slims as far as the lot needs
      const built = Math.max(
        footprint,
        Math.min(ground - parking_sqft, in_storeys)
      );
      const gross_sqft =
        residential_sqft + retail_sqft + ground_lobby + parking_sqft;
      let living_stories = 0;
      for (
        let j = first_housing, filled = 0;
        j < floors && filled < residential_sqft - 1e-9;
        j++
      ) {
        filled += Math.min(built, plates[j]);
        living_stories++;
      }
      return {
        residential_sqft,
        retail_sqft,
        lobby_sqft: ground_lobby,
        units,
        stalls,
        surface_stalls: stalls,
        ground_floor_stalls: 0,
        podium_stalls: 0,
        loading_spaces,
        bicycle_short_term: bicycle.short_term,
        bicycle_long_term: bicycle.long_term,
        podium_levels: 0,
        built_floors:
          first_housing +
          storeysFor(
            plates.slice(first_housing).map((plate) => Math.min(built, plate)),
            in_storeys
          ),
        parking_sqft,
        parking_cost: parking_sqft * park.surface_cost_per_sqft,
        parking_share: gross_sqft > 0 ? parking_sqft / gross_sqft : 0,
        living_stories,
        sized_units: most_units,
      };
    }
  }

  const firstResidential = (podium_levels: number) =>
    parking ? Math.min(floors, 1 + podium_levels) : first_housing;
  const residentialAt = (podium_levels: number) => {
    const by_height = parking
      ? above[firstResidential(podium_levels)]
      : housing_above
        ? above[first_housing]
        : above[0] - retail_sqft - loading_sqft;
    const residential_sqft = Math.max(
      0,
      Math.min(i.far_cap - retail_sqft, by_height)
    );
    const by_area = Math.floor((residential_sqft * EFFICIENCY) / i.unit_size);
    const units = Math.min(by_area, i.max_units ?? Infinity);
    return { residential_sqft, units };
  };

  // without a podium, the ground floor left after its stalls is housing when
  // a unit fits there
  const ground_stalls = parking
    ? stallsOn(
        Math.max(0, ground - loading_sqft - Math.max(retail_sqft, front_strip))
      )
    : 0;
  const groundLeft = (stalls: number) =>
    Math.max(
      0,
      ground - retail_sqft - loading_sqft - stalls * park.stall_sqft
    );
  const groundHousing = (stalls: number) =>
    !housing_above &&
    !no_housing &&
    groundLeft(stalls) >= i.unit_size / EFFICIENCY
      ? groundLeft(stalls)
      : 0;
  const fit = (sqft: number) =>
    Math.min(
      Math.floor((sqft * EFFICIENCY) / i.unit_size),
      i.max_units ?? Infinity
    );

  // units at a podium height: the fewer of what the floors hold and what
  // the stalls allow, settled since stalls take ground-floor housing
  const optionAt = (podium_levels: number, capacity: number) => {
    const room = (stalls: number) =>
      Math.max(
        0,
        Math.min(
          i.far_cap - retail_sqft,
          above[firstResidential(podium_levels)] +
            (podium_levels === 0 ? groundHousing(stalls) : 0)
        )
      );
    const by_stalls = unitsFor(capacity);
    // the most units whose stalls leave room for them; more units need more
    // stalls and so leave less room, so the test only fails above the answer
    const fits = (u: number) => fit(room(stallsFor(u))) >= u;
    let lo = 0;
    let hi = Math.min(fit(room(0)), by_stalls);
    if (fits(hi)) lo = hi;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    const units = lo;
    const sqft = room(stallsFor(units));
    const by_area = fit(sqft);
    return {
      units,
      // build only the floor area the parked units need
      residential_sqft:
        units < by_area
          ? Math.min(sqft, (units * i.unit_size) / EFFICIENCY)
          : sqft,
      stall_bound: units < by_area,
    };
  };

  // keep the podium that yields the most units
  let podium_levels = 0;
  let res = residentialAt(0);
  if (parking) {
    let capacity = ground_stalls;
    let best = -1;
    for (let k = 0; k < Math.max(1, floors); k++) {
      if (k > 0) capacity += stallsOn(plates[k]);
      const option = optionAt(k, capacity);
      if (option.units > best) {
        best = option.units;
        podium_levels = k;
        res = option;
      }
      // once stalls stop limiting units, a taller podium only loses floors
      if (!option.stall_bound) break;
    }
  }
  const stalls = stallsFor(res.units);
  const ground_housing =
    parking && podium_levels === 0 ? groundHousing(stalls) : 0;

  const ground_parking_sqft =
    Math.min(stalls, ground_stalls) * park.stall_sqft;
  // podium floors are built whole, however full the top one is
  const podium_sqft = parking
    ? above[Math.min(1, floors)] - above[firstResidential(podium_levels)]
    : 0;
  // ground floor too small for a unit: lobby, loading, circulation. Under (A)
  // the lobby stops at 1,500 sqft and the rest of the ground is left open
  const lobby_sqft =
    housing_above || (parking && ground_housing === 0)
      ? Math.min(
          housing_above ? MAX_GROUND_LOBBY_SQFT : Infinity,
          Math.max(0, ground - retail_sqft - loading_sqft - ground_parking_sqft)
        )
      : 0;
  const parking_sqft = ground_parking_sqft + podium_sqft + loading_sqft;
  const gross_sqft =
    res.residential_sqft + retail_sqft + lobby_sqft + parking_sqft;

  const storeys = [
    ...(ground_housing > 0 ? [ground_housing] : []),
    ...plates.slice(firstResidential(podium_levels)),
  ];
  let living_stories = 0;
  for (
    let j = 0, filled = 0;
    j < storeys.length && filled < res.residential_sqft - 1e-9;
    j++
  ) {
    filled += storeys[j];
    living_stories++;
  }

  // with parking: the ground floor, the podium, then the housing above them
  const built_floors = !parking
    ? housing_above
      ? first_housing +
        storeysFor(plates.slice(first_housing), res.residential_sqft)
      : storeysFor(plates, res.residential_sqft + retail_sqft + loading_sqft)
    : res.units === 0 && retail_sqft === 0
      ? 0
      : 1 +
        podium_levels +
        storeysFor(
          plates.slice(firstResidential(podium_levels)),
          res.residential_sqft - ground_housing
        );

  return {
    residential_sqft: res.residential_sqft,
    retail_sqft,
    lobby_sqft,
    units: res.units,
    stalls,
    surface_stalls: 0,
    ground_floor_stalls: Math.min(stalls, ground_stalls),
    podium_stalls: stalls - Math.min(stalls, ground_stalls),
    loading_spaces,
    bicycle_short_term: bicycle.short_term,
    bicycle_long_term: bicycle.long_term,
    podium_levels,
    built_floors,
    parking_sqft,
    parking_cost: parking_sqft * park.cost_per_sqft,
    parking_share: gross_sqft > 0 ? parking_sqft / gross_sqft : 0,
    living_stories,
    sized_units: most_units,
  };
}

// building envelope with surface or podium parking; parking counts toward
// height, not FAR. Loading (§ 21-6.110) and bicycle parking (§ 21-6.40) are
// sized for the units built, not the most the envelope could hold, so a
// limit that doesn't bind can't change the building. Takes the smallest
// sizing that covers the units built, unless sizing for the most builds more.
export function podiumEnvelope(
  i: Parameters<typeof podiumLayout>[0]
): Omit<ReturnType<typeof podiumLayout>, "sized_units"> {
  const strip = ({ sized_units: _, ...out }: ReturnType<typeof podiumLayout>) => out;
  const first = podiumLayout(i);
  if (!(i.loading || i.bicycle) || first.units >= first.sized_units)
    return strip(first);
  // units built mostly fall as the sizing rises, so "covers what it builds"
  // holds from some sizing up: find the smallest. Floors and podium levels
  // are whole, so the fall isn't strictly monotonic; the comparison below
  // keeps the result from ever building fewer units than `first`.
  let best = first;
  let lo = first.units;
  let hi = first.sized_units;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const layout = podiumLayout(i, mid);
    if (layout.units <= mid) {
      best = layout;
      hi = mid;
    } else lo = mid + 1;
  }
  return strip(best.units >= first.units ? best : first);
}

// parking: calculate annual parking income
export function calcParkingIncome(
  stalls: number,
  loc: Locality = honolulu
): number {
  return stalls * loc.assumptions.market.parking.monthly_rent_per_stall * 12;
}

// bicycle parking: racks and lockers (their floor area is in the envelope)
export function calcBicycleParkingCost(
  short_term: number,
  long_term: number
): number {
  return (
    short_term * BICYCLE_COST_PER_SPACE.short_term +
    long_term * BICYCLE_COST_PER_SPACE.long_term
  );
}

// solve for IRR given a cash flow (monthly)
export function solveIRR(cashflows: number[], isMonthly: boolean): number {
  const hasPositive = cashflows.some((cf) => cf > 0);
  const hasNegative = cashflows.some((cf) => cf < 0);
  if (!hasPositive || !hasNegative) return NaN;

  // only the sign of npv matters for bisection. below 0% the discount factor
  // exceeds 1 and npv overflows on long holds (20^279 at -95%/month), so take
  // the future value there instead: same sign, every factor under 1
  const n = cashflows.length;
  const f = (r: number) => {
    let acc = 0;
    if (r < 0) {
      for (let t = 0; t < n; t++) acc = acc * (1 + r) + cashflows[t];
    } else {
      const d = 1 / (1 + r);
      for (let t = n - 1; t >= 0; t--) acc = acc * d + cashflows[t];
    }
    return acc;
  };

  let lo = -0.95;
  let hi = isMonthly ? 1.0 : 10.0;
  let fLo = f(lo);
  const fHi = f(hi);

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi)) return NaN;
  if (fLo === 0) return annualize(lo, isMonthly);
  if (fHi === 0) return annualize(hi, isMonthly);
  if (fLo * fHi > 0) return NaN;

  for (let i = 0; i < 200 && (hi - lo) / 2 >= 1e-12; i++) {
    const mid = (lo + hi) / 2;
    const fMid = f(mid);
    if (!Number.isFinite(fMid)) return NaN;
    if (fMid === 0) return annualize(mid, isMonthly);
    if (fLo * fMid < 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return annualize((lo + hi) / 2, isMonthly);
}

// a monthly rate as an annual one
function annualize(r: number, isMonthly: boolean): number {
  return isMonthly ? Math.pow(1 + r, 12) - 1 : r;
}

// =========================================================
// SHARED PIPELINE FUNCTIONS
// =========================================================

// construction soft costs
export function calcSoftCosts(i: SoftCostInputs): SoftCostBreakdown {
  const loc = i.loc ?? honolulu;
  const fees = loc.rules.fees;
  const market_units = Math.max(0, i.max_units - i.affordable_units);

  // units charged for the three waivable city fees.
  const chargeable_units =
    i.waivable_fee_basis === "none"
      ? 0
      : i.waivable_fee_basis === "market_units"
        ? market_units
        : i.max_units;

  // the same toggle sets the BWS water charges, with the waiver capped per project
  const water_chargeable_units =
    i.waivable_fee_basis === "none"
      ? 0
      : i.waivable_fee_basis === "market_units"
        ? i.max_units - Math.min(i.affordable_units, loc.rules.water.waiver_unit_cap)
        : i.max_units;
  const water = calcWaterFees({
    max_units: i.max_units,
    water_chargeable_units,
    living_stories: i.living_stories,
    fu_per_unit: i.fu_per_unit,
    loc,
  });

  // permit and plan review scale with construction value per unit.
  const per_unit_cost = i.hard_cost / Math.max(i.max_units, 1);
  const permit_fee = buildingPermitFee(per_unit_cost, loc);
  const plan_fee = planReviewFee(permit_fee, loc);

  const cubic_yards = (i.lot_sqft * i.excavation_depth) / 27;

  // exempt = application fee only; in_lieu = application fee + FMV of park land
  const park_fee = fees.park_dedication.application_fee;
  const park_dedication =
    i.park === "none"
      ? 0
      : i.park === "exempt"
        ? park_fee.exempt
        : park_fee.in_lieu + i.park_area * i.land_cost_per_sqft;

  const b = {
    environmental: fees.environmental.ea + fees.environmental.eis,
    building_permit: chargeable_units * permit_fee,
    plan_review: chargeable_units * plan_fee,
    wastewater: wastewaterFee(i.max_units, chargeable_units, loc),
    wsfc: water.wsfc,
    water_meter: water.water_meter,
    temp_occupancy: fees.temp_occupancy_cert,
    park_dedication,
    escp: fees.escp,
    utilities: (fees.installation_trench + fees.service_connection) * i.max_units,
    grubbing: grubbingPermit(i.lot_sqft, loc),
    stockpiling: stockpilingPermit(cubic_yards, loc),
    grading: gradingPermit(cubic_yards, loc),
    impact: i.impact_fee_per_unit * i.max_units,
    construction_mgmt: i.hard_cost * CONSTRUCTION_MGMT_RATE,
    zoning_application: i.zoning_application_fee ?? 0,
    special_district: i.special_district_fee ?? 0,
  };

  // the fee scenario: every line but construction management is a fee
  const feeKeys = (Object.keys(b) as (keyof typeof b)[]).filter(
    (k) => k !== "construction_mgmt"
  );
  // the benchmark: the fees total fee_per_unit for every unit, spread over
  // the lines in the county's proportions (all on the building permit if the
  // county charges none); fee_scale then applies
  const scale = i.fee_scale ?? 1;
  if (i.fee_per_unit != null) {
    const target = i.fee_per_unit * i.max_units * scale;
    const modeled = feeKeys.reduce((s, k) => s + b[k], 0);
    for (const k of feeKeys) b[k] = modeled > 0 ? (b[k] * target) / modeled : 0;
    if (modeled <= 0) b.building_permit = target;
  } else if (scale !== 1) {
    for (const k of feeKeys) b[k] *= scale;
  }

  return { ...b, total: Object.values(b).reduce((s, v) => s + v, 0) };
}

// pre-development equity, monthly equity outflows during permitting
export function calcPredevEquity(
  construct_cost: number,
  permitting_months: number,
  equity_amount: number
): {
  monthly_predev_spend: number;
  total_predev_cost: number;
  construction_equity: number;
} {
  const monthly_predev_spend = (construct_cost * FINANCING.cost_carried) / 12;
  const total_predev_cost = monthly_predev_spend * permitting_months;
  // equity left for closing once predev is funded; never negative, the loan
  // funds anything past the developer's equity (see equityFirstDraws)
  const construction_equity = Math.max(0, equity_amount - total_predev_cost);

  return {
    monthly_predev_spend,
    total_predev_cost,
    construction_equity,
  };
}

// equity-first draw schedule for a dev flip
export function equityFirstDraws(
  equity_amount: number,
  land_cost: number,
  monthly_predev_spend: number,
  permitting_months: number
): number[] {
  const draws: number[] = new Array(permitting_months + 1).fill(0);
  let remaining = Math.max(0, equity_amount);
  const take = (amount: number) => {
    const d = Math.min(amount, remaining);
    remaining -= d;
    return d;
  };
  draws[0] -= take(land_cost);
  for (let m = 0; m < permitting_months; m++) {
    draws[m] -= take(monthly_predev_spend);
  }
  // whatever is left is the construction equity at close
  draws[permitting_months] -= remaining;
  return draws;
}

// cumulative share of the construction loan drawn by progress point x (0-1)
export function drawCurve(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return 3 * t * t - 2 * t * t * t;
}

// construction interest on an S-curve draw schedule to distribute the cashflow realistically
export function calcConstructionInterest(
  loan_principal: number,
  const_months: number,
  annual_rate: number
): { total_interest: number; final_principal: number } {
  // no construction period: the loan is drawn with no time to accrue
  if (const_months <= 0)
    return { total_interest: 0, final_principal: loan_principal };

  const monthly_rate = (1 + annual_rate) ** (1 / 12) - 1;
  let running_principal = 0;
  let total_interest = 0;
  let drawn_share = 0;

  for (let month = 1; month <= const_months; month++) {
    // draws are non-negative at any term & sum to the loan principal
    const share = drawCurve(month / const_months);
    const draw_amount = (share - drawn_share) * loan_principal;
    drawn_share = share;

    const interest = monthly_rate * (draw_amount + running_principal);
    total_interest += interest;
    running_principal += draw_amount + interest;
  }

  return { total_interest, final_principal: running_principal };
}

// lease-up & sales carry
export function calcLeaseupCarry(
  principal: number,
  rental_units: number,
  sale_units: number,
  annual_rate: number,
  leaseup_override?: number
): {
  leaseup_months: number;
  sales_months: number;
  total_carry_months: number;
  carry_interest: number;
  final_principal: number;
} {
  let leaseup_months = 0;
  if (leaseup_override != null && leaseup_override > 0) {
    leaseup_months = leaseup_override; // ← user slider wins
  } else if (rental_units > 0) {
    // note: "else if" now
    const target_units = Math.ceil(rental_units * TIMING.target_occupancy);
    leaseup_months =
      Math.ceil(target_units / TIMING.absorption_units_per_month) +
      TIMING.stabilization;
  }

  const sales_months =
    sale_units > 0 ? Math.ceil(sale_units / TIMING.monthly_sale_cap) : 0;

  let total_carry_months = Math.max(leaseup_months, sales_months);
  if (total_carry_months === 0) {
    total_carry_months = TIMING.stabilization;
  }

  const monthly_rate = (1 + annual_rate) ** (1 / 12) - 1;
  let running_principal = principal;
  let carry_interest = 0;

  for (let month = 1; month <= total_carry_months; month++) {
    const interest = monthly_rate * running_principal;
    carry_interest += interest;
    running_principal += interest;
  }

  return {
    leaseup_months,
    sales_months,
    total_carry_months,
    carry_interest,
    final_principal: running_principal,
  };
}

// developer RLV, maximum supportable land price (static residual)
export function calcDevRLV(
  gdv: number,
  dev_cost: number,
  total_financing_cost: number,
  // grant cash by month; empty for none (no pathway in the tool has grants)
  grant_flows: number[],
  lot_sqft: number,
  total_months: number,
  land_rate: number = DEFAULT_TARGET_RETURN,
  profit_margin: number = DEFAULT_PROFIT_MARGIN,
  state: StateRules = honolulu.state
): {
  selling_costs: number;
  grants_pv: number;
  profit: number;
  project_cost: number;
  land_carry: number;
  rlv: number;
  rlv_sqft: number;
} {
  // disposition cost and conveyance tax on the stabilized sale
  const selling_costs = sellingCosts(gdv, state);

  const project_cost = dev_cost + total_financing_cost;
  const profit = project_cost * profit_margin;

  const residual = gdv - selling_costs - project_cost - profit;

  // land carry: only the land is paid at t=0
  const land_carry = (1 + land_rate) ** (total_months / 12);
  // grants discounted from the month each is paid
  const grants_pv = grant_flows.reduce(
    (sum, g, m) => sum + g / (1 + land_rate) ** (m / 12),
    0
  );
  const rlv = residual / land_carry + grants_pv;
  const rlv_sqft = rlv / lot_sqft;

  return {
    selling_costs: Math.round(selling_costs),
    grants_pv: Math.round(grants_pv),
    profit: Math.round(profit),
    project_cost: Math.round(project_cost),
    land_carry,
    rlv: Math.round(rlv),
    rlv_sqft: Math.round(rlv_sqft * 100) / 100,
  };
}

// stabilized-year property tax (NOI is an after-tax figure)
// programs with exemptions (TOD) pay tax on land only while the exemption runs
export function calcPropertyTax(
  land_value: number,
  improvement_value: number,
  exempt_improvements: boolean = false,
  loc: Locality = honolulu
): number {
  const assessed = exempt_improvements
    ? land_value
    : land_value + improvement_value;
  return assessed * loc.rules.property_tax_rate;
}

// split a whole building tax bill across the residential and retail NOI lines
export function allocatePropertyTax(
  prop_tax: number,
  residential_egi: number,
  retail_egi: number
): { residential_tax: number; retail_tax: number } {
  const total = residential_egi + retail_egi;
  if (total <= 0) return { residential_tax: prop_tax, retail_tax: 0 };
  const retail_tax = (prop_tax * retail_egi) / total;
  return { residential_tax: prop_tax - retail_tax, retail_tax };
}

// permanent loan
// annual debt service per $1 borrowed at the permanent rate and amortization
export function calcAnnualLoanConstant(
  permanent_rate: number,
  amort_years: number
): number {
  const monthly_r = permanent_rate / 12;
  const n_pmts = amort_years * 12;
  if (n_pmts <= 0) return 0;
  if (monthly_r <= 0) return 1 / amort_years;
  return (
    (12 * (monthly_r * Math.pow(1 + monthly_r, n_pmts))) /
    (Math.pow(1 + monthly_r, n_pmts) - 1)
  );
}

// DSCR-implied take-out: the largest permanent loan whose annual debt service
// stabilized NOI covers at min_dscr
export function calcDscrMaxLoan(
  noi: number,
  permanent_rate: number,
  amort_years: number,
  min_dscr: number
): number {
  const annual_constant = calcAnnualLoanConstant(permanent_rate, amort_years);
  return noi > 0 && annual_constant > 0
    ? noi / (min_dscr * annual_constant)
    : 0;
}

// Construction-loan sizing:
// two loans, one for each framework the card reports
// loan A (RLV basis): sized on construction cost only
// loan B (deal basis): sized on construction cost plus land
// where the DSCR binds the two coincide; they differ only when LTC is binding
export function sizeConstructionLoan(
  amount_to_finance: number,
  equity_floor: number,
  ltc_stabilized_balance: number,
  take_out: number | null
): {
  loan_principal: number;
  equity_amount: number;
  equity_pct_realized: number;
  dscr_binds: boolean;
} {
  const ltc_principal = amount_to_finance * (1 - equity_floor);
  const balance_per_dollar =
    ltc_principal > 0 ? ltc_stabilized_balance / ltc_principal : 0;
  const take_out_principal =
    take_out == null || balance_per_dollar <= 0
      ? Infinity
      : take_out / balance_per_dollar;
  const dscr_binds = take_out_principal < ltc_principal;
  const loan_principal = Math.max(
    0,
    Math.min(ltc_principal, take_out_principal)
  );
  const equity_amount = Math.max(0, amount_to_finance - loan_principal);
  return {
    loan_principal,
    equity_amount,
    equity_pct_realized:
      amount_to_finance > 0 ? equity_amount / amount_to_finance : equity_floor,
    dscr_binds,
  };
}

export function calcPermanentLoan(
  loan_balance: number,
  noi: number,
  permanent_rate: number,
  hold_years: number,
  amort_years: number = HOLD.amort_years,
  min_dscr: number = 1.2
): {
  perm_principal: number;
  monthly_pmt: number;
  annual_debt_svc: number;
  dscr: number;
  is_bankable: boolean;
  remaining_bal: number;
  equity_gap: number;
} {
  const monthly_r = permanent_rate / 12;
  const n_pmts = amort_years * 12;

  // annual debt service per $1 of loan
  const annual_constant = calcAnnualLoanConstant(permanent_rate, amort_years);

  // DSCR constrained max loan
  const dscr_max_loan = calcDscrMaxLoan(
    noi,
    permanent_rate,
    amort_years,
    min_dscr
  );

  // actual permanent loan is the smaller of remins vs dscr constrained max loan
  const sized_loan = Math.max(0, Math.min(loan_balance, dscr_max_loan));

  // developer must fund with additional equity at refinance if short of $$
  const equity_gap = Math.max(0, loan_balance - sized_loan);

  const monthly_pmt = sized_loan * (annual_constant / 12);
  const annual_debt_svc = sized_loan * annual_constant;
  const dscr = annual_debt_svc > 0 ? noi / annual_debt_svc : Infinity;

  const pmts_made = hold_years * 12;
  const remaining_bal =
    sized_loan *
    ((Math.pow(1 + monthly_r, n_pmts) - Math.pow(1 + monthly_r, pmts_made)) /
      (Math.pow(1 + monthly_r, n_pmts) - 1));

  return {
    perm_principal: Math.round(sized_loan),
    monthly_pmt: Math.round(monthly_pmt),
    annual_debt_svc: Math.round(annual_debt_svc),
    dscr: Math.round(dscr * 1000) / 1000,
    // a DSCR-sized loan is set to exactly min_dscr, so the recomputed DSCR
    // is different by the 8~9th decimal place, so use a small tolerance
    is_bankable: dscr >= min_dscr - 1e-9,
    remaining_bal: Math.round(remaining_bal),
    equity_gap: Math.round(equity_gap),
  };
}

// zero output helper
export function zeroOutput(
  tmk: string,
  zone_class: string,
  lot_sqft: number,
  height_limit = 0
): ParcelOutput {
  return {
    tmk,
    zone_class,
    lot_sqft,
    height_limit,
    buildable_sqft: 0,
    net_residential_sqft: 0,
    net_commercial_sqft: 0,
    max_units: 0,
    parking_stalls: 0,
    podium_levels: 0,
    built_floors: 0,
    built_height: 0,
    parking_sqft: 0,
    parking_share: 0,
    affordable_units: 0,
    afd_rent_units: 0,
    mkt_rent_units: 0,
    afd_sale_units: 0,
    mkt_sale_units: 0,
    hard_cost: 0,
    soft_cost: 0,
    dev_cost: 0,
    total_financing_cost: 0,
    rlv_financing_cost: 0,
    pre_construction_subsidy: 0,
    equity_amount: 0,
    loan_balance_at_stab: 0,
    permitting_months: 0,
    const_months: 0,
    leaseup_months: 0,
    sales_months: 0,
    total_carry_months: 0,
    total_months: 0,
    project_years: 0,
    pri: 0,
    pgi: 0,
    residential_egi: 0,
    retail_pgi: 0,
    retail_egi: 0,
    egi: 0,
    gross_sales: 0,
    afd_sales: 0,
    mkt_sales: 0,
    residential_opex: 0,
    retail_opex: 0,
    operating_expenses: 0,
    property_tax: 0,
    noi: 0,
    cap_rate: 0,
    gdv: 0,
    dev_strategy: "dev_flip",
    dev_hold_years: 0,
    dev_post_grant: 0,
    dev_land_cost: 0,
    dev_total_dev_cost: 0,
    dev_capital_subsidy: 0,
    dev_net_dev_cost: 0,
    dev_levered_irr: 0,
    dev_equity_multiple: 0,
    dev_profit: 0,
    dev_roc: 0,
    dev_equity_invested: 0,
    dev_equity_out: 0,
    dev_gdv: 0,
    dev_selling_costs: 0,
    dev_loan_payoff: 0,
    dev_perm_principal: null,
    dev_perm_rate: null,
    dev_annual_debt_svc: null,
    dev_dscr: null,
    dev_equity_pct_realized: 0,
    dev_dscr_binds: false,
    dev_is_bankable: null,
    dev_cash_on_cash: null,
    dev_entry_cap: null,
    dev_exit_cap: null,
    dev_yr1_prop_tax: null,
    dev_investment_spread: 0,
    dev_target_roc: 0,
    dev_is_feasible: false,
    total_predev_cost: 0,
    construction_equity: 0,
    rlv_selling_costs: 0,
    rlv_grants_pv: 0,
    rlv_land_carry: 1,
    rlv_profit: 0,
    rlv_project_cost: 0,
    rlv: 0,
    rlv_sqft: 0,
    dev_roi: 0,
  };
}
