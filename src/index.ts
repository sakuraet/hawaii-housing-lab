// feasim-challenge — public entry point.
// Everything the package offers is exported from this file, and nothing else
// is part of its API.
// The model comes from UHERO's @uhero/feasim package (see NOTICE).

// the model: pathway pro formas, inputs/outputs types, defaults, zone helpers
export * from "./calculations";

// constants and helpers the gauge and calculator use directly
export {
  DEFAULT_TARGET_RETURN,
  exitCapRate,
  GRANT,
  zoneName,
  type SoftCostBreakdown,
} from "./calculations/calc-shared";

// TOD rules (§ 21-9.100-5, -8, -10): eligibility, PD-T / IPD-T FAR and height,
// station area plan ceilings, the IMX-1 unit cap; and the open-space bonus
// (§ 21-3.120-2(c)), which Standard, Before Ord. 26-7 and 201H also apply
export {
  baseFar,
  calcFarPdt,
  calcFarTod,
  IMX1_PDT_MAX_UNITS,
  lotAfterOpenSpace,
  OPEN_SPACE_FAR_CEILING,
  openSpaceBonus,
  openSpaceBonusOver,
  openSpaceRatio,
  zoneHeightCap,
  MAX_GROUND_LOBBY_SQFT,
  minNonresidentialSqft,
  NONRESIDENTIAL_REQUIRED_ZONES,
  nonresidentialRequired,
  residentialUse,
  TOD_ELIGIBLE_DISTRICTS,
  TOD_MAX_FAR,
  TOD_MAX_HEIGHT_FT,
  TOD_MIN_LOT_SQFT,
  TOD_PLAN_STANDARDS,
  todEligible,
  todHeightLimit,
  todHeightPdt,
  todPlanCeiling,
  todUseZone,
  type ResidentialUse,
  type TodPermitRoute,
  type TodPlanStandards,
} from "./calculations/calc-shared";

// BWS water charges: Water System Facilities Charge (WSFC) and new meter cost
export {
  BATHS_BY_UNIT_TYPE,
  calcWaterFees,
  COMMON_AREA_FU,
  FIRE_METER_CHARGE,
  fireMeterSize,
  FU_PER_UNIT,
  livingStories,
  mixFixtureUnits,
  WSFC_MIN_FU,
  WSFC_PER_FU,
  WSFC_WAIVER_UNIT_CAP,
  wsfcCategory,
} from "./calculations/calc-shared";

// selling costs: the 3.5% disposition cost plus the conveyance tax (HRS § 247-2)
export { CONVEYANCE_TAX, conveyanceTax, sellingCosts } from "./calculations/calc-shared";

// parking (surface lot, ground floor, podium) and height step-backs; the
// Article 6 minimums (§ 21-6.20), joint use, loading (§ 21-6.110) and bicycle
// parking (§ 21-6.40); the TOD special district front strip (§ 21-9.100-8(c))
export {
  article6Parking,
  BICYCLE_PARKING,
  bicycleRequired,
  bicycleSpaces,
  calcBicycleParkingCost,
  calcParkingIncome,
  DEFAULT_RETAIL_SHARE,
  floorPlates,
  frontStripSqft,
  legalParkingRatio,
  LOADING,
  loadingSpaces,
  loadingSqft,
  PARKING,
  PARKING_MINIMUM,
  PDT_FRONT_NO_PARKING_FT,
  podiumEnvelope,
  roundHalfUp,
  stepBackOf,
  yardFootprint,
  zoneStepBack,
  type StepBack,
} from "./calculations/calc-shared";

// real parcels: pathway envelope rules and default assumptions
export * from "./parcels";

// feasibility classifier applied to a model output
export * from "./feasibility";

// the statewide parcel table the scenarios run on, and running it
export * from "./scenarios/parcels";
export * from "./scenarios/run";
// the baseline and the three benchmark scenarios
export * from "./scenarios/scenarios";

// major transit stops (Skyline stations) and distance to them, for TOD
export * from "./scenarios/transit";
export * from "./scenarios/gtfs";
// the benchmark TOD rule near major stops
export * from "./scenarios/tod";
// the neighbor islands' TOD Pilot Areas
export * from "./scenarios/tod-areas";

// expected homes in five years (probability of development, pdev/)
export * from "./production/pdev";

// matching parcel data's zone names to a county's config
export { zoneKey } from "./core/zoning";
