# Appendix B: Reference tables

Lookup tables and worked examples behind the [Model & Assumptions Overview](../MODEL_AND_ASSUMPTIONS.md). The overview explains the method; this appendix only holds the detail it cites. Every value is Honolulu's unless it says otherwise.

## Contents

1. [Loading and bicycle parking](#loading-and-bicycle-parking)
2. [BWS water charges](#bws-water-charges)
3. [Conveyance tax](#conveyance-tax)
4. [Chapter 29 affordable housing requirement](#chapter-29-affordable-housing-requirement)
5. [TOD heights](#tod-heights)
6. [TOD parcels](#tod-parcels)
7. [TOD sources](#tod-sources)

## Loading and bicycle parking

### Loading spaces (§ 21-6.110, Table 21-6.5)

| Use | Size | Spaces |
| --- | --- | --- |
| Multifamily | 20 to 150 units | 1 |
| Multifamily | 151 to 300 units | 2 |
| Multifamily | Each additional 200 units or major fraction | +1 |
| Retail | 2,000 to 10,000 sq ft | 1 |
| Retail | 10,001 to 20,000 / 20,001 to 40,000 / 40,001 to 60,000 sq ft | 2 / 3 / 4 |
| Retail | Each additional 50,000 sq ft or major fraction | +1 |

Lots over 7,500 sq ft reserve ground for these spaces, with the same 90% joint-use rate and half-up rounding (§ 21-6.110(b)(3)). One space is 19 ft by 8 ft 6 in (161.5 sq ft); when more than one is required, a third of them (rounded half up) are 35 ft by 12 ft (420 sq ft) (§ 21-6.130(a)). Loading takes ground area in the parking area and is costed as parking: surface rate on a surface lot, structured rate inside the building. The count is sized for the units actually built, so it never falls short of the code minimum for them. Loading and bicycle space take ground, and less of it leaves room for more units, so the model searches for the smallest sizing that still covers every unit built, and never builds fewer units than sizing for the most units the lot could hold would. An earlier version sized both for the most units the height and FAR could hold, before parking took any floor area; raising a limit that didn't bind could then reserve more ground, push parking into another podium level and make the same building worse (a 45,085 sq ft, 60 ft B-2 lot went from 215 units at FAR 4.0 to 214 at FAR 5.0, with $7.8 million more hard cost). Results report it as `loading_spaces`.

### Bicycle parking (§ 21-6.40, Table 21-6.3)

Bicycle parking is required in the apartment, AMX, business, BMX, resort and Waikiki districts (§ 21-6.40(a)). The § 21-6.20(a) parking exemption covers car parking only, so exempt parcels still provide bicycle parking.

| Use | Short-term | Long-term |
| --- | --- | --- |
| Residential | 1 per 10 units | 1 per 2 units |
| Commercial (ground-floor retail) | 1 per 2,000 sq ft or portion, or 1 per 10 vehicle spaces or portion, whichever is greater | 1 per 12,000 sq ft, or 1 per 30 vehicle spaces or portion, whichever is greater |

- **Vehicle spaces:** in the commercial rate are the retail's own car stalls (1 per 500 sq ft, before the joint-use reduction; none on exempt parcels).
- **Rounding:** "or portion" rounds up; the total for each type rounds a fraction of 0.5 or more up (§ 21-6.40(b)).
- **Space size:** 2 ft × 6 ft plus the 5 ft clear zone on the 2 ft access side, 22 sq ft per space (§ 21-6.40(d)(1)). The area is set aside in the parking area with the loading spaces and costed as parking.
- **Count basis:** like loading, the count is sized for the units actually built (see Loading spaces), so it meets the code minimum for them and can run slightly above it.

***Example:*** 40 one-bedroom units over 2,000 sq ft of retail need 5 short-term and 21 long-term spaces, 572 sq ft and $27,375 of racks and lockers.

## BWS water charges

The Housing Policy Simulator includes two one-time Board of Water Supply (BWS) charges. Both are soft costs inside total development cost, and both are paid at building permit submission:

- **Water System Facilities Charge (WSFC):** a capacity charge levied per fixture unit (FU).
- **New meter cost:** the one-time fire service connection charge, set by fire meter size.

Both apply in every pathway, and both are controlled by the Impact Fees toggle, the same way as the wastewater, building permit and plan review fees.

### 1. Water System Facilities Charge

```math
\text{WSFC} = (\text{project fixture units} - \text{fixture units of waived units}) \times \text{rate per fixture unit}
```

#### Rate
The rate depends on the number of residential stories built. BWS has two multi-family brackets and no mid-rise bracket:

| Per fixture unit (minimum 20 FU) | Resource development | Transmission | Daily storage | Total |
| --- | --- | --- | --- | --- |
| Single-family residential | $80.04 | $37.87 | $67.42 | $185.33 |
| Multi-family, low rise (3 stories or fewer) | $117.14 | $55.46 | $98.67 | $271.27 |
| Multi-family, high rise (4 stories or more) | $88.14 | $41.73 | $74.25 | $204.12 |

***Note:*** BWS charges at least 20 fixture units per application. This only binds on very small projects (two units or fewer).

### 2. Fixture units per dwelling unit

Fixture units come from the BWS Fixture Unit Computation Worksheet. The model uses the low-flow column because BWS staff confirmed that all new fixtures are low-flow. BWS staff also confirmed it sets no maximum number of fixture units per dwelling unit, so the charge scales linearly with the fixtures. The regular-flow column applies only to existing fixtures on a retrofit or segregation, never to new construction, and the two columns diverge most on the fixtures that dominate a dwelling unit:

| Fixture | Regular | Low flow |
| --- | --- | --- |
| Lavatory (bathroom sink) | 1.0 | 0.6 |
| W.C. tank (toilet) | 3.0 | 1.7 |
| Tub/shower combo or shower only | 2.0 | 1.6 |
| Kitchen sink | 2.0 | 1.6 |
| Dishwasher | 1.5 | 1.5 |
| Washing machine | 2.0 | 2.0 |
| Hose bibb | 2.5 | 2.5 |


| Building block | Fixtures | FU |
| --- | --- | --- |
| Full bath | Toilet 1.7 + lavatory 0.6 + tub/shower 1.6 | 3.9 |
| Half bath | Toilet 1.7 + lavatory 0.6 | 2.3 |
| Kitchen | Kitchen sink 1.6 | 1.6 |
| Laundry | Washing machine 2.0 | 2.0 |

| Unit type | Baths assumed | FU per unit |
| --- | --- | --- |
| Studio | 1 | 7.5 |
| 1BR | 1 | 7.5 |
| 2BR | 1.5 | 9.8 |
| 3BR / 4BR | 2 | 11.4 |

Only fixtures count, not bedrooms. A unit mix (for example 50% 1BR / 50% 2BR) uses the weighted average of its unit types.

| Unit type | FU | Low-rise charge per unit | High-rise charge per unit |
| --- | --- | --- | --- |
| 1 bath | 7.5 | $2,034.53 | $1,530.90 |
| 1.5 bath | 9.8 | $2,658.45 | $2,000.38 |
| 2 bath | 11.4 | $3,092.48 | $2,326.97 |

#### Validation against BWS's own examples
BWS's 2021 WSFC proposed-changes pamphlet gives 138 FU for 10 low-rise units, 414 for 30, 516 for 40 high-rise units and 1,290 for 100. Both per-unit figures reconcile to the worksheet exactly, which checks the worksheet values and the method:

- Low-rise 13.8 FU = 1.5 baths (6.2) + kitchen sink 1.6 + dishwasher 1.5 + washer 2.0 + hose bibb 2.5
- High-rise 12.9 FU = 2 baths (7.8) + kitchen sink 1.6 + dishwasher 1.5 + washer 2.0, no hose bibb

The totals are exact multiples of the per-unit figures, so BWS's examples carry no common-area allowance, which is why the model sets common-area fixtures to zero. The model's fixture set is lighter than BWS's (see [Assumptions and known deviations](#assumptions-and-known-deviations)).

### 3. Residential stories

Both the WSFC rate and the fire meter size depend on the stories the project actually builds, not the number of floors the height limit allows:

```math
\text{residential stories} = \left\lceil \frac{\text{gross residential floor area}}{\text{floor plate}} \right\rceil
```

The floor plate is the smaller of the lot coverage footprint and the setback footprint. Ground-floor retail area is excluded. When FAR is the binding limit, the building has fewer stories than the height limit allows, and that can move it from the high-rise to the low-rise bracket.

### 4. New meter cost (fire service connection)

BWS charges a one-time fire service connection fee based on fire meter size (BWS Fire Protection Rates). Fire-only services carry no fixture units and are exempt from WSFC, so this charge is the entire cost of the fire connection. Meter size is assumed from residential stories:

| Residential stories | Fire meter size (assumed) | Charge |
| --- | --- | --- |
| 1–3 | 4" | $5,600 |
| 4–6 | 6" | $12,100 |
| 7 and above | 8" | $21,100 |

The BWS table also has rows for smaller meters, from 5/8" ($500) to 2" ($1,700), and no 3" row. It is a single undated column, so it does not step by year. A sprinklered building also needs a domestic service, whose installation charge BWS does not publish (see What is not modeled).

### 5. Waivers and the Impact Fees toggle

BWS may waive WSFC and new meter charges for affordable or homeless dwelling units certified by the appropriate City and County of Honolulu agency. The waiver is a BWS Board policy (September 2018), not a City ordinance. It is keyed to unit certification rather than to a pathway, so it can reach TOD (PD-T/IPD-T) and Chapter 29 affordable units alike.

| Toggle setting | WSFC | New meter cost |
| --- | --- | --- |
| Market Units Only | Charged on market units; affordable units are waived, up to 500 units per project | Charged on the market units' share of all units |
| All | Charged on every unit | Charged in full |
| Exempt | Waived on every unit | Waived |

#### Why the two charges are waived differently

The two charges are waived on different bases, because BWS's [rate schedule](https://www.boardofwatersupply.com/customer-service/water-rates/rate-schedule-fy-2024-to-fy-2029/) words them differently:

- **WSFC:** "Waiver of the Water System Facilities Charge will apply only to fixture units associated with the certified dwelling units." The model subtracts the waived units' fixture units from the project total and charges the rest.
- **New meter cost:** "The amount of the meter waiver shall be calculated as a percentage of the number of certified dwelling units" to all dwelling units in the project. The model charges the meter in proportion to the units that are not waived.

The wording follows what each charge pays for. WSFC is priced per fixture unit, and every fixture unit belongs to a particular dwelling unit or to a common area, so BWS can waive exactly the fixtures that serve the certified units. A meter serves the whole building and can't be split by unit, so the only way to waive part of it is by share.

```math
\text{WSFC} = (\text{total FU} - \text{waived units} \times \text{FU per unit}) \times \text{rate}
```

```math
\text{meter cost} = \text{meter charge} \times \frac{\text{chargeable units}}{\text{total units}}
```

***Example:*** a 100-unit one-bedroom building (7.5 FU per unit) with 25 certified units and a 6" fire meter ($12,100). WSFC is charged on 750 − 25 × 7.5 = 562.5 FU. The meter is charged at 75%, or $9,075.

Two consequences follow from the WSFC wording:

- **Fixtures not tied to a unit stay charged.** Common-area fixtures and the 20 FU minimum belong to no certified unit, so they are never waived. Common-area fixtures are set to zero in the model (see What is not modeled), so in practice this matters only for the minimum on very small projects. Under the Exempt setting nothing is charged.
- **Every unit has the same fixture units.** The model uses one FU per unit figure for the whole mix (see Fixture units per dwelling unit), so a waived unit removes the same fixture units whatever its type.

The waiver covers the facilities charge and meter cost only. The monthly customer and quantity charges have no waiver, so a waived project pays nothing up front but the full water bill for the life of the building. The model assumes the meter waiver reaches the fire meter, since that is the only meter charge BWS publishes; if it covers only the domestic meter, the difference is about $121 per unit on a 100-unit building with a 6" fire meter.

### 6. No cost escalation

WSFC has been flat for over a decade, so neither charge is escalated. The model's construction cost inflation applies to hard costs only.

### Worked examples

| Example | Fixture units | WSFC | Fire meter | Total |
| --- | --- | --- | --- | --- |
| 1. 40 one-bedroom units, 5 residential stories, toggle All | 40 × 7.5 = 300 FU | 300 × $204.12 = $61,236 | 6": $12,100 | $73,336 ($1,833 per unit) |
| 2. Same project, 10 affordable units, Market Units Only | 300 − 10 × 7.5 = 225 FU | 225 × $204.12 = $45,927 | $12,100 × 30/40 = $9,075 | $55,002 |
| 3. 8 two-bedroom units, 3 residential stories, toggle All | 8 × 9.8 = 78.4 FU | 78.4 × $271.27 = $21,267.57 | 4": $5,600 | $26,867.57 |
| 4. 100 two-bath units, high-rise, toggle All | 100 × 11.4 = 1,140 FU | 1,140 × $204.12 = $232,697 | 6": $12,100 | $244,797 ($2,448 per unit) |

### What is not modeled

- **Monthly customer and quantity charges:** Operating expenses are calibrated from comparable properties, so these monthly charges are already inside them. Modeling them separately would double-count.
- **Domestic water meter installation charge:** BWS sets this annually and does not publish it, so it is excluded.
- **The islandwide 500-unit annual pool:** BWS's affordable waiver is limited to 500 dwelling units per fiscal year (July 1 to June 30) across all projects islandwide, and BWS testified that the year's allocation had already been used up. The model instead applies the 500 units as a cap per project and assumes the project secures an allocation.
- **Deferral when the pool is exhausted:** Once the allocation is gone, BWS may defer WSFC and installation fees until the meter is installed (BWS Rules §§ 1-102, 2-202) instead of waiving them. A deferral is worth only the carrying-cost savings. It is not modeled.
- **Waiver sunset (June 30, 2029):** The model has no permit submission date, so the waiver is always treated as available.
- **Single-family WSFC rate ($185.33 per FU):** Not used; every project is priced at the multi-family rates, including projects in industrial districts, because every pathway produces multi-family housing.
- **Common-area fixtures:** Lobby restrooms, janitor sinks and amenity areas are set to zero, matching BWS's worked examples. A real permit application lists every fixture, so a high-rise with common-area restrooms would pay more.
- **Adaptive reuse and conversions:** These pay WSFC only on new fixture units added. The model covers new construction only.

### Assumptions and known deviations

- The fixture set is lighter than BWS's own typical unit, which leaves out the dishwasher and hose bibb. This is a deliberate choice for deep-affordable product, so the model's WSFC is a lower-end estimate:

|  | BWS published | Model | Difference |
| --- | --- | --- | --- |
| Low-rise, 1.5 bath | 13.8 FU | 9.8 FU | −4.0 FU (−$1,085 per unit) |
| High-rise, 2 bath | 12.9 FU | 11.4 FU | −1.5 FU (−$306 per unit) |

- Fire meter size is assumed by story count, not taken from a fire protection engineer's sizing.
- Baths per unit type are assumed (studio and 1BR: 1 bath; 2BR: 1.5 baths; 3BR and above: 2 baths).
- The 500-unit waiver cap is applied per project, not islandwide, and the project is assumed to receive its allocation.

## Conveyance tax

The seller pays Hawaii's conveyance tax on every transfer of real property (HRS § 247-1; [Form P-64A](https://files.hawaii.gov/tax/forms/current/p64ains.pdf)). It is charged on the full price, including any mortgage the buyer takes over (§ 247-2). The bracket's rate applies to the whole price, not marginally, so a $9.9 million sale pays $89,100 and a $10 million sale pays $100,000.

| Sale price | General (§ 247-2(1)) | Condo or single-family home, buyer ineligible for a home exemption (§ 247-2(2)) |
| --- | --- | --- |
| Under $600,000 | 0.10% | 0.15% |
| $600,000 to under $1 million | 0.20% | 0.25% |
| $1 million to under $2 million | 0.30% | 0.40% |
| $2 million to under $4 million | 0.50% | 0.60% |
| $4 million to under $6 million | 0.70% | 0.85% |
| $6 million to under $10 million | 0.90% | 1.10% |
| $10 million or more | 1.00% | 1.25% |

The rates were last changed by Act 59 (2009).

The higher schedule applies only to "the sale of a condominium or single family residence for which the purchaser is ineligible for a county homeowner's exemption on property tax" (§ 247-2(2)). A buyer who will live in the unit as their primary home is eligible ([Honolulu home exemption](https://realproperty.honolulu.gov/tax-relief-and-forms/exemptions/home-exemption/)); an investor or landlord is not.

A condominium is a form of ownership, not a type of building. Under [HRS § 514B-3](https://www.capitol.hawaii.gov/hrscurrent/Vol12_Ch0501-0588/HRS0514B/HRS_0514B-0003.htm), real estate is a condominium only if portions are "designated for separate ownership" and the common elements are "vested in the unit owners". A rental building with one owner has no separately owned units, so it is not a condominium, whatever its zoning, and always takes the general schedule. Selling it whole costs more: a $30 million building pays $300,000, while the same value sold as 100 condo units to investors pays $450 each, or $45,000.

In the model, every sale is a whole rental building, so every pathway uses the general schedule. The tax's rounding to $0.10 and its $1 minimum are not modeled. Source: [HRS Chapter 247](https://data.capitol.hawaii.gov/sessions/session2017/HRS-Chapter-PDF's/HRS_0247.pdf).

## Chapter 29 affordable housing requirement

Honolulu's pathways build no affordable units: the model is rental only, and the Chapter 29 requirement is triggered by for-sale development (§ 29-1.3). The table is kept for reference.

**Table 29-1.4: affordable housing requirement, as a percentage of the total number of dwelling units in the principal project** (requirements in effect from April 3, 2018):

| Principal project location | For sale or rental | On-site production | Off-site production | Conveyance of land |
| --- | --- | --- | --- | --- |
| IPD-T projects, PD-T projects, or TOD special district projects seeking bonus height or density, or both | For sale | 30% / 20% / 10% | 30–35% / 20–25% / 10–15% | Conveyance of land |
| Same | For rental | 15% |  |  |
| All other areas | For sale | 15% / 10% / 5% | 15–20% / 10–15% / 5–10% | Conveyance of land |

## TOD heights

PD-T heights come from the TOD zoning map's parenthetical (bonus) height; IPD-T heights come from the station plan where we have its figures, otherwise from doubling. No tier ever drops below the zoned height.

**BMX-4 above 350 ft.** The zoned height starts at 350 ft at most on lots under 35,000 sq ft, as in the other pathways (§ 21-3.120-1(a)(1)). 63 parcels, all IPD-T, are zoned higher; at Base, and where a lot can't be approved, they take 350 ft. IPD-T Approval goes to the station plan's height from there (§ 21-9.100-5(e)(2)), or keeps 350 ft where that is higher: whether § 21-3.120-1 also limits an approved project is not settled, and the model assumes it does not. No result changes at default settings, since FAR stops these buildings first (the tallest is 330 ft).

**PD-T parenthetical heights.** 588 parcels carry one (`tod_map_bonus_height`). Minor and major permit heights are capped at it. PD-T Approval reaches it. Where a PD-T parcel has none (80 parcels, mostly in Waipahu), the two tools read the law differently:

| Tool | PD-T Approval height with no parenthetical | Why |
| --- | --- | --- |
| Citywide View (strict) | Zoned height | § 21-9.100-10(c)(2): height may not exceed the parenthetical, and there is none |
| Project View (generous) | The major permit height | The Project View has no zoning map, so it cannot know whether a lot has a parenthetical |

**East Kapolei** parentheticals come from the proposed TOD zoning map, not an adopted one.

**IPD-T station plan ceilings** (§ 21-9.100-5(e)). Core is within a quarter mile of the station, TIZ a quarter to a half mile; the split is a quarter-mile distance proxy, not the plans' own precinct maps.

| Station area | Core FAR | Core height | TIZ FAR | TIZ height | Source |
| --- | --- | --- | --- | --- | --- |
| Ala Moana | 10.0 | 400 ft | 7.0 | 350 ft | Ala Moana Neighborhood TOD Plan Figs. 5-3, 5-4 |
| Downtown | 7.5 | 400 ft | 4.5 | 250 ft | Downtown Neighborhood TOD Plan Figs. 2-6, 2-7 |
| Kalihi | formula | 200 ft | formula | 150 ft | Kalihi Neighborhood TOD Plan Fig. 2-7 |
| Airport, East Kapolei (IPD-T parcels) | formula | 2 × zoned, at most 450 ft | formula | 2 × zoned, at most 450 ft | Plan figures exist only as PDFs and are not transcribed |

A plan FAR replaces the formula only where it is higher. Because Airport and East Kapolei have draft plans, § 21-9.100-5(e)(2)(B) would cap their heights at the plan figures; the model's doubled heights there are upper bounds.

## TOD parcels

The Citywide View's TOD parcel set holds 2,810 parcels, 668 PD-T and 2,142 IPD-T; 1,158 are industrial and 1,046 meet the 20,000 sq ft minimum.

| Station area | Regime | Parcels | Industrial | With parenthetical | 20,000 sq ft or more |
| --- | --- | --- | --- | --- | --- |
| Kalihi | IPD-T | 829 | 645 | 0 | 173 |
| Downtown | IPD-T | 525 | 107 | 0 | 164 |
| Ala Moana | IPD-T | 484 | 0 | 0 | 107 |
| Waipahu | PD-T | 422 | 94 | 373 | 162 |
| Airport | IPD-T | 296 | 295 | 0 | 248 |
| Aiea-Pearl City | PD-T | 165 | 8 | 142 | 110 |
| East Kapolei | PD-T | 60 | 2 | 60 | 59 |
| Halawa | PD-T | 21 | 0 | 13 | 17 |
| East Kapolei | IPD-T | 8 | 7 | 0 | 6 |

**Fields:** `tmk`, `address`, `zone_class`, `lot_sqft`, `height` (zoned), `lat`, `lng`, `region`, `tod_regime`, `station_area`, `tod_precinct` (core or TIZ), `slu_urban`, and `tod_map_bonus_height` where the TOD zoning map shows a parenthetical.

**Sources.** Apartment and business parcels come from the Citywide View's zoning extracts, with lot size from HHDB. The 1,158 industrial parcels (862 IMX-1, 287 I-2, 9 I-3) were added from the county zoning layers: parcels overlapping a TOD boundary by at least 25%, heights from the Zoning Map Height Limit layer, and lot size from GIS polygon area rather than HHDB. Lot outlines are in `parcel-shapes.json`.

**Edits made by hand:**

- 49 parcels in Waipahu, Aiea-Pearl City and Halawa tagged IPD-T were changed to PD-T: everything in an adopted district is PD-T.
- 69 East Kapolei parcels with a parenthetical height were changed to PD-T (60 remain after the road removals below); those without one stay IPD-T.
- Road parcels were removed in two rounds, 8 and then 31, from every pathway's data and the lot outlines. 25 of them were in the TOD set: 91017167, 91017188, 91018033, 91018034, 91018041, 91018050, 91018051, 96003039, 94014006, 97023021, 12013016, 15021022, 15021001, 15020012, 15020011, 15039010, 15021046, 91017182, 91017183, 91017191, 91017192, 91018052, 23034036, 23032048 and 23038011.

## TOD sources

- [§ 21-9.100-8, TOD general requirements and development standards (amlegal)](https://codelibrary.amlegal.com/codes/honolulu/latest/honolulu/0-0-0-22465)
- § 21-9.100-5 (IPD-T) and § 21-9.100-10 (PD-T), ROH Chapter 21, as amended through Ord. 25-2
- [Bill 2 (2020), CD1, FD2: off-street parking and loading, § 21-6.20(a)](https://hnldoc.ehawaii.gov/hnldoc/document-download?id=8998)
- [Ordinance 26-7 (Bill 6, 2026): apartment and AMX development standards](https://hnldoc.ehawaii.gov/hnldoc/document-download?id=27706)
- [Bill 49 (2022): TOD special district amendments](https://hnldoc.ehawaii.gov/hnldoc/document-download?id=14866)
- Ala Moana Neighborhood TOD Plan, Figs. 5-3 and 5-4; Downtown Neighborhood TOD Plan, Figs. 2-6 and 2-7; Kalihi Neighborhood TOD Plan, Fig. 2-7
- City and County of Honolulu zoning, Zoning Map Height Limit and TOD Zoning (adopted and proposed) GIS layers; HHDB parcel land area
