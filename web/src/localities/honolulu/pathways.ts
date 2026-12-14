// Text the dashboard shows from UHERO's single-lot development calculator:
// each lever's info-tip description, and the TOD tier toggle's options.
// The calculator's other settings (slider ranges, chart points, colors) are
// not used by the dashboard and were removed.

export type ProgramId = "tod" | "bill6";

/** a lever's description by the calculator's factor key, for every pathway */
const SHARED: Record<string, string> = {
  Affordability_Level:
    "Government programs that subsidize housing construction limit the amount that some share of the units can be rented for based on area median income (AMI). TOD and IPD-T/PD-T projects require rental affordable units to be rented to households at 80% AMI and below, and to remain affordable for at least 30 years. Note that actual rents may be lower than the limit. For dollar equivalents, see https://dbedt.hawaii.gov/hhfdc/2026/06/23/honolulu-county-income-rent-sales-price-guidelines-2026/ ",
  Market_AMI:
    "Market rent for new construction. Varies by sub-market from around 80% area median income (efficiency) to 180% AMI (luxury). In 2026, these are equivalent to $2,310 and $5,197 for a 1BR. Building for lower incomes than 80% AMI generally requires government subsidy.",
  Retail_Rent:
    "Rent received from retail space, if included in the project. The Honolulu market ranges from ~$3 per square foot per month on the low end to ~$12 in Waikīkī.",
  Retail_Share:
    "Share of the ground floor given to retail when retail is on, up to the most the zone allows.",
  Parking_Ratio:
    "Stalls per unit. Defaults to 0.95. The Article 6 minimum is 1 stall per 1,000 sqft of dwelling area (0.5 per one-bedroom), plus 1 per 500 sqft of retail, 90% when combined. Parcels in the Primary Urban Center, Ewa or near rail need none. Stalls fill a surface lot first, then the ground floor and podium floors, which count toward height but not FAR.",
  Hard_Cost:
    "The direct, tangible expenses associated with the physical construction of a project, including materials, labor, and equipment. Inflation in materials and shipping costs and competition for scarce construction labor has greatly escalated these costs in Hawaii in recent years. Certain goverment programs also require higher (prevailing) wages.",
  Land_Cost:
    "Price paid for the land, per square foot of lot, used in developer return calculations. The default of $130/sqft is roughly the going market price of land on Oahu.",
  Opex_Ratio:
    "How much it costs to manage the building as a percentage of the estimated income it produces (EGI). In Honolulu, 19–25% is typical for affordable projects with a GET exemption (4.712% burden); 35-40% is more typical of market projects including property tax, or roughly 30-35% before it.",
  Waivable_Fee_Basis:
    "Controls wastewater, building permit, plan review, BWS Water System Facilities Charge and new water meter fees. Affordable units are exempt under ROH §43-10.8 and ROH 18-6.5(i). School impact fees (HRS Ch. 302A) are a state assessment and are not affected.",
  Setbacks:
    "Minimum space between the building and the lot line. Limits the footprint of each floor (assumes a 2:1 lot shape).",
  Permitting_Months:
    "The number of months between a filed application and picking up a building permit. Depends on timely action from both permit staff and project applicants. Assumed to inflate construction costs at a rate of 5.6%/year.",
  Const_Months:
    "The number of months between breaking ground and completing construction. Generally faster for smaller projects. Depends on availability of labor and materials, choice of construction type, and timeliness of inspections.",
  Leaseup_Months:
    "Months between completing construction and stable (90-95%) occupancy. Shifts revenue timing in the cash flow.",
  Hold_Years:
    "How long the developer maintains ownership of a project before selling to new management. If the building appreciates over time, holding longer can pay off more. Large developers with more capacity to manage tenants often hold for longer than small ones.",
  Cap_Rate:
    "The ratio of a property’s net operating income to its current market value. It represents the expected annual return on a real estate investment.",
  Equity:
    "Minimum share of total project cost (land, hard and soft) funded by equity; the rest is the construction loan. This is a floor: the loan is also capped at what the DSCR-sized permanent loan can retire, so when NOI is thin the lender lends less and realized equity rises above the slider. Residual land value is solved on a construction-only loan, since land is the value being solved for. Equity investors receive a share of the profits; lenders receive only interest and principal. A typical capital stack for multifamily rental is 70% debt and 30% equity.",
  Permanent_Rate:
    "Interest rate on the permanent loan. As of mid-2026, these are between 6.75% and 7.5% and depend on creditworthiness.",
  Amortization:
    "Loan amortization period. Commonly 20-25 for private bank loans on market-rate housing, 35-40 for HUD loans on affordable housing.",
  Min_DSCR:
    "The debt-service coverage ratio (DSCR) is a measurement of a company’s cash flow available to pay back its loans. A DSCR of 1 would mean that the project makes exactly enough money to cover its loans if nothing goes wrong. Lenders generally require 1.2, occasionally 1.15 for smaller loans to more reliable projects.",
  Total_Project_Target_Return:
    "Annual cost of capital on the land purchase, the only outlay made at acquisition. The residual land value is carried back to day one at this rate over the full project timeline; build-cost finance and a fixed developer profit margin are charged separately.",
};

/** where a pathway describes a lever its own way */
const BY_PROGRAM: Record<ProgramId, Record<string, string>> = {
  bill6: {},
  tod: {
    Parking_Ratio:
      "Stalls per unit. Defaults to 0.9, though none are required near rail or in TOD districts (§ 21-6.20(a)). Stalls fill a surface lot first, then the ground floor and podium floors, which count toward height but not FAR.",
  },
};

/** a lever's description: the pathway's own text, else the shared one */
export function factorDescription(program: string, key: string): string | undefined {
  return BY_PROGRAM[program as ProgramId]?.[key] ?? SHARED[key];
}

/** the TOD tier toggle's options (Development Standard) */
export const TOD_TIER_OPTIONS: { value: string; label: string }[] = [
  { value: "base", label: "Base" },
  { value: "minor_sd", label: "Minor Permit" },
  { value: "major_sd", label: "Major Permit" },
  { value: "with_benefits", label: "PD-T Approval" },
];
