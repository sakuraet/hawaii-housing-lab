# Appendix D: Pro forma details

Detail behind section 1 of the [Model & Assumptions Overview](../MODEL_AND_ASSUMPTIONS.md#1-the-pro-forma) that the overview doesn't repeat: Honolulu's rule-by-rule readings, the extra tables and examples, and what was checked or changed along the way. Values are Honolulu's. "Project View" is UHERO's single-lot calculator (`calcSingle` here) and "Citywide View" is the map tool.

## Parcel set and lever notes

***Citywide View parcels:*** lots under 500 sq ft are left out of every pathway's parcel set but TOD's, because a lot that small can't hold a feasible project under any pathway (the smallest lot left is 500 sq ft). The B-1 and B-2 parcels follow the same rule. The TOD set still holds 47 such lots, which build nothing at any tier.
***Note:*** with `parking_ratio` left unset, the model applies the Article 6 minimum (0 on exempt parcels) instead. Only `calcSingle` can do this: `calcParcel` fills an unset lever from `DEFAULT_INPUTS`.
***Note:*** when the user chooses AMI 30% for both affordable and market for-sale units, we use the prices listed in HHFDC 2026's [Honolulu County Income, Rent, and Sales Price Guidelines](https://dbedt.hawaii.gov/hhfdc/files/2026/06/2026-HHFDC-Honolulu-County-Income-Limits_Sales-Price-Guidelines-1.pdf) for AMI 50%, as that is the lowest AMI level listed for sale units.

## Floor area counted toward FAR

"Buildable area" is the model's term. The law limits **floor area**: "the area of all floors of a structure excluding unroofed areas" (ROH § 21-10.1). The ordinance excludes parking structures (with covered driveways and accessways, porte cocheres and parking attendant booths), attics with head room under 7 ft, basements, lanais, decorative projections, roofing that only screens rooftop machinery, and areas under rooftop solar panels or unsupported overhangs that are not otherwise enclosed.

| Space | ROH § 21-10.1 | Model |
| --- | --- | --- |
| Housing, including its corridors, stairs, elevators and mechanical space (the 20% efficiency loss) | Counts | Counts |
| Retail | Counts | Counts |
| Ground-floor and podium stalls | Excluded as parking structures | Excluded |
| Loading spaces | Not listed as excluded | Excluded (assumption) |
| Bicycle parking | Not listed as excluded | Excluded (assumption) |
| Ground-floor lobby | Not listed as excluded | Excluded (assumption) |
| Attics, basements, lanais | Excluded | Not built by the model |

***Model assumption:*** treating loading, bicycle parking and the ground-floor lobby as outside FAR goes further than the text of § 21-10.1. Loading and bicycle parking may fall under parking structures when they sit inside one, but the ordinance does not say so, and it has not been confirmed with the Department of Planning and Permitting. Where FAR limits the building, counting these spaces would leave less floor area for housing, so the model may slightly overstate units. The model applies the same rule in every pathway.

## Business districts (Table 21-3.4)

B-1, B-2, BMX-3 and BMX-4 follow Table 21-3.4 and §§ 21-3.110-1, 21-3.120-1 and 21-3.120-2.

**Modeled:**

- FAR: B-1 1.0, B-2 2.5, BMX-3 2.5, BMX-4 4.0. Lot coverage is not regulated.
- Open-space bonus up to 3.5 FAR in B-2 and BMX-3 and 7.5 in BMX-4, none in B-1; each square foot of public open space earns 5 sq ft of floor area (10 in BMX-4). See [Open-space bonus](#open-space-bonus).
- Height: the zoned height in the parcel data, which the Max Height lever adds to or subtracts from. B-1 parcels are 40 ft at most (Table 21-3.4; 435 are 40 ft, 53 are 30 ft and 22 are 25 ft); 18 B-1 lots matched to a higher height-map zone were checked and set to 40 ft. BMX-4 starts at 350 ft at most on lots under 35,000 sq ft (§ 21-3.120-1(a)(1)). These are starting heights, not caps: as in every district, a user can raise the height to test a taller building.
- Step-back above 40 ft (1 ft per 10 ft) in B-2 and BMX-3. None in B-1 or BMX-4.
- Nonresidential space in B-1 and B-2 (§ 21-5.50-1(c)), next.

**Not modeled:**

- BMX-4's height setback, by decision: no part of a building may rise above a 65° plane drawn from the street centerline, over at least half of each street frontage (§ 21-3.120-2(c)(5)). It is deliberately left out: it needs each street's width, which the parcel data lacks, and a tower can meet it by where it sits on the lot. BMX-4 buildings are limited only by yards, height and FAR, which can be optimistic on lots along narrow streets.
- Transitional height setbacks where a lot adjoins a residential, apartment or resort lot (§ 21-3.110-1(c)(2) and (4), § 21-3.120-2(c)(3) and (4)); they need the neighbouring lots' zoning.
- Arcade bonuses: 3 sq ft of floor area per square foot of arcade (5 in BMX-4).
- Above 350 ft in BMX-4: the major special district permit and the 35% of the lot kept as public open space (§ 21-3.120-1(a)(3), (b)).
- The 5 ft front yard for structures up to 12 ft tall, and open space or an arcade in place of the front yard on streets wider than 50 ft (Table 21-3.4, note 5).
- Yards that follow the adjoining district's dwelling yards (Table 21-3.4, notes 3 and 4).

### Nonresidential space in B-1 and B-2 (§ 21-5.50-1(c))

A B-1 or B-2 lot can't be all housing. Table 21-5.1 permits multi-unit dwellings there subject to § 21-5.50-1(c) (Ord. 25-2, in effect since January 3, 2025), which gives a project two options. BMX-3 and BMX-4 permit them outright.

| Option | The law | The model |
| --- | --- | --- |
| (A) Housing above, `above` | All housing on consecutive floors above all nonresidential uses, with at least one nonresidential use. A residential lobby of up to 1,500 sq ft may be on the ground floor. No minimum size | No housing on the ground floor. It holds a shop, parking and loading, and a lobby of up to 1,500 sq ft; any ground left over is open. The shop is 10% of the ground floor, the Ground-Floor Retail default (`DEFAULT_RETAIL_SHARE`, an assumption) |
| (B) Minimum floor area, `min_floor_area` | Lots of 3 acres or less: 0.2 FAR. Over 3 and under 7 acres: the greater of 10,000 sq ft and 0.05 FAR. Over 7 acres: the greater of 40,000 sq ft and 0.05 FAR. Housing can go anywhere | That much ground-floor retail, beside housing or parking (`minNonresidentialSqft`). Where it doesn't fit on the ground floor, (B) isn't available. Exactly 7 acres, which the law leaves out, takes the larger minimum |

**Which option:** the model runs both and keeps the higher residual land value, or the one with more units where neither pencils, as for the open-space bonus. `business_housing` on the result is the option taken; as an input, "above" or "min_floor_area" forces one ("auto" is the default).

**Retail that is required** is built whether or not the Use Mix toggle is on. It counts toward FAR, costs and earns what any retail does, and needs stalls off exempt lots and loading. With the toggle on, the Ground-Floor Retail share sets its size, but never below what option (B) needs; a share of 0% is the same as the toggle off. The slider is hidden while the toggle is off, so the default 10% applies then.

**Where it applies:** Standard and TOD, except an IPD-T project with approval: it takes BMX-3 uses (§ 21-9.100-5(d)(1)), which is our reading and is not confirmed with the Department of Planning and Permitting. IPD-T lots at Base or that can't be approved, and all PD-T lots (§ 21-9.100-7), are covered.

**Effect:** on the Citywide View's B-1 and B-2 parcels under Standard at default settings, units fall 6.8% in B-1 (39,612 to 36,900) and 1.1% in B-2 (257,286 to 254,430), 0.3% of all Standard units. Units rated strong fall more, from 749,616 to 594,013 across Standard (188,411 to 31,911 in B-2): many B-2 lots sit within a few hundredths of a point of the return on cost they need, so the space moves them to marginal. That drop comes mostly from the assumed size of (A)'s shop: with a 1,000 sq ft shop instead of 10% of the ground floor, 179,499 units in B-2 would be rated strong.

**Assumptions and gaps:**

- The size of (A)'s shop, since the law sets none.
- Required retail takes Table 21-6.2's 90% joint-use rate off exempt lots on the retail's own stalls, not on housing stalls set with the Parking lever (see [Joint use](#levers-and-warnings)), as retail turned on with the toggle does, so "Housing only" and "Ground floor retail" at 10% nearly agree.
- At low parking most of (A)'s ground floor is empty: the shop takes 10%, the lobby at most 1,500 sq ft, and with no stalls the rest is left open (about three quarters of it in both districts with the Parking lever at 0, and under 10% at the default). That is legal, but a developer would probably build more retail there. Filling it would be a separate modeling choice.
- Retail stays on the ground floor. The law lets (B)'s space go on any floor.
- HRS § 46-4.6 permits housing in commercial zones "notwithstanding any law to the contrary", but lets counties limit it to floors above the ground floor and set development standards. How it bears on the nonresidential requirement is a legal question; the model follows the city's rule.

**Lots under 5,000 sq ft:** Table 21-3.4 sets a 5,000 sq ft minimum lot area, but about 800 B and BMX parcels are smaller. They are existing nonconforming lots, which can still be built on, so the model keeps them.

**Yards, planned for a later version:** the model uses the one Setbacks value for every yard in every zone. The law's yards for multifamily dwellings differ by district:

| District | Front yard (law) | Side and rear yards (law) | The model (default) | Effect |
| --- | --- | --- | --- | --- |
| B-1 | 10 ft | 10 ft | 10 ft all around | Matches |
| B-2 | 5 ft | 10 ft | 10 ft all around | Front yard 5 ft too deep: slightly conservative |
| BMX-3 | 10 ft | 10 ft | 10 ft all around | Matches |
| BMX-4 | 5 ft | 0 ft | 10 ft all around | Much too strict: the floor plate on a 10,000 sq ft lot is about 36% smaller than the law requires |

The fix would be zone-specific default yards whenever the Setbacks lever is left at its default; it changes results in every zone, so it waits for a later version.

## Open-space bonus

B-2, BMX-3 and BMX-4 lots can raise their FAR by giving up ground as public open space (§ 21-3.110-1(c), § 21-3.120-2(c)). The bonus is optional, the way it is for a developer: `calcSingle` runs the project with and without it and keeps the one with the higher residual land value, or the bigger building when neither pencils. The bonus costs ground, so it often isn't worth it on lower buildings that can't use the extra floor area. `open_space_bonus` on the result is the bonus taken (0 when the project is better without it). Each pathway page says whether the bonus applies.

**Choosing it yourself:** `open_space_bonus_mode` overrides that choice. "auto" (the default) is the comparison above, "on" always takes the bonus and "off" never does. The setting does nothing where no bonus is offered.

**How it is computed:** The bonus fills the gap between the pathway's own FAR and the district's ceiling, and is never negative:

```math
\text{bonus} = \max(0,\ \text{ceiling} - \text{pathway FAR})
```

| Zone | Ceiling FAR | Business district FAR (Table 21-3.4) + bonus |
| --- | --- | --- |
| B-2 | 3.5 | 2.5 + 1.0 = 3.5 |
| BMX-3 | 3.5 | 2.5 + 1.0 = 3.5 |
| BMX-4 | 7.5 | 4.0 + 3.5 = 7.5 |

Apartment, AMX, B-1, industrial and IMX-1 zones have no bonus in the model.

**The ground it costs:** Each square foot of public open space earns 5 sq ft of floor area in B-2 and BMX-3 (§ 21-3.110-1(c)(5), § 21-3.120-2(c)(7)) and 10 sq ft in BMX-4 (§ 21-3.120-2(c)(8)). The model sets that plaza aside and builds the coverage footprint on what remains:

```math
\text{plaza} = \frac{\text{bonus} \times \text{lot}}{\text{ratio}}, \quad \text{ratio} = 5 \text{ (B-2, BMX-3)}, \ 10 \text{ (BMX-4)}
```

***Example:*** a 20,000 sq ft BMX-4 lot gets 3.5 bonus FAR, gives up 7,000 sq ft of plaza and builds on the remaining 13,000 sq ft. A 20,000 sq ft BMX-3 lot gets 1.0 bonus FAR and gives up 4,000 sq ft. Arcades, which earn 3 sq ft (5 in BMX-4) per square foot, are not modeled. The plaza stays set aside even when the user overrides Max FAR. An overridden Max FAR includes the bonus, so "auto" may still build it at Max FAR less the bonus. With `open_space_bonus_mode` "off", the override is the FAR built and no plaza is set aside: BMX-3 at a proposed 4.0 builds the full 4.0, not 4.0 less a 1.0 bonus.

***Note:*** in TOD the comparison runs only when the FAR without the bonus is known: when the user sets Max FAR, or in the Citywide View, where the parcel's TOD envelope supplies it. Otherwise the TOD tier's FAR, which already includes the bonus, is used as is.



## Parking details

### Exempt parcels
§ 21-6.20(a) requires no parking in the Primary Urban Center and Ewa development plan areas (except residential, agricultural and preservation districts) or within 0.5 miles of a rail station. Each parcel in the Citywide View carries `parking_exempt`, and the pathways that apply the Article 6 minimum read it. An exempt parcel needs no housing or retail stalls but still needs loading (§ 21-6.110 is not exempted). "Residential districts" means R-3.5 to R-20 only; apartment and apartment mixed-use are separate district classes, so no modeled parcel falls into the carve-out. The Project View has no parcel, so its below-minimum warning always uses the non-exempt minimum.

Retail uses the Commercial 1 rate (retail and sales, eating and drinking, offices). The model builds only housing and ground-floor retail, so the industrial (1 per 2,000 sq ft), Commercial 2 (1 per 1,000 sq ft), hotel and assembly rates in Table 21-6.1 are not used; housing in resort and industrial zones takes the residential rate.

Dropping stalls from the exempt parcels frees ground and podium floors for units, and each stall costs more to build than its $100 monthly rent repays, so with the Parking lever unset the exemption moves thousands of parcels into strong. Each pathway page gives those totals with and without the exemption. The flat Parking default sets housing stalls on exempt parcels too, so at the defaults the exemption removes only retail stalls, which with retail off means the stalls B-1 and B-2's required retail needs. A 25,006 sq ft, 60 ft B-2 lot, for example, builds 109 units either way, with 104 stalls exempt and 113 not.

### Counting stalls

```math
\text{stalls} = \mathrm{round}\left(j_h \times r \times \text{units} + j \times \frac{\text{retail sq ft}}{500}\right)
```

- **r:** stalls per unit, set by the Parking lever. It defaults to 0.95 (TOD 0.9). With the lever unset, the model uses the legal minimum: the unit mix's average private dwelling area ÷ 1,000. Common areas and accessory recreation areas are excluded (§ 21-6.20(b)(2)(A)), so the unit sizes alone count: studio 300, one-bedroom 500, two-bedroom 700 sq ft.
- **j:** 0.9 when housing and retail both need stalls (Table 21-6.2, residential with retail/commercial), else 1. Retail that B-1 and B-2 require counts, whether or not the Use Mix toggle is on.
- **j<sub>h</sub>:** the same as j with the Parking lever unset, since r is then the legal minimum. With the lever set it is 1: § 21-6.30(g) reduces *required* stalls, and the lever is what the project chooses to build.
- A fraction of 0.5 or more rounds up (§ 21-6.20(b)(1)).

| Unit mix | Average private area (sq ft) | Minimum stalls per unit |
| --- | --- | --- |
| All studios | 300 | 0.30 |
| 75% studios, 25% one-bedroom | 350 | 0.35 |
| Half studios, half one-bedroom (default) | 400 | 0.40 |
| 25% studios, 75% one-bedroom | 450 | 0.45 |
| All one-bedroom | 500 | 0.50 |
| Thirds of studio, one- and two-bedroom | 500 | 0.50 |
| Half one-bedroom, half two-bedroom | 600 | 0.60 |
| All two-bedroom | 700 | 0.70 |

***Example:*** 40 one-bedroom units over 2,000 sq ft of retail need 0.9 × (20 + 4) = 21.6, so 22 stalls. With the Parking lever set to 0.95 they build 38 + 0.9 × 4 = 41.6, so 42.

### Bicycle parking not modeled

the Industrial and Hotel rows of Table 21-6.3 (the model builds no industrial office space or hotel rooms), vertical or stacked spaces (allowed at 4 ft deep and high, which would need less floor area than the 22 sq ft assumed), the location rules of § 21-6.40(d)(2)–(5), the § 21-6.40(e) 15,000 sq ft relief, and substituting extra bicycle spaces for car stalls (§ 21-6.30(h)(2)).

### Levers and warnings

The Parking lever starts at a flat default and does not follow the unit mix or the exemption. A value below the legal minimum is allowed but flagged.

- **No exemption toggle:** Neither view has a switch for the exemption, by decision: the Citywide View reads it from each parcel for the warning, and the Project View, which has no parcel, always warns against the non-exempt minimum.
- **Below the minimum:** A lower value is modeled as if a variance were granted. The Project View's status line says "Parking below the Article 6 minimum of X stalls per unit (§ 21-6.20)", and the Citywide View's parcel card shows a "Parking below legal minimum" tag, both in the warning orange.
- **Retail stalls:** switch on with retail (1 per 500 sq ft, with the 90% joint-use rate where housing has stalls too) and are always required on a non-exempt parcel; the lever sets housing stalls only. On an exempt parcel retail stalls stay at 0 whatever the lever says.
- **Joint use:** Table 21-6.2's 90% applies to required stalls only: the retail's, and the housing's when the lever is unset and the model uses the legal minimum. A ratio the user sets, including each pathway's default, is built as given. An earlier version took 10% off that ratio too. Since exempt lots need no retail stalls they got no reduction, so the same lot could build more stalls and fewer units when exempt; and since the default ratio is above the minimum, adding a small shop could add units.
- **Retail sliders:** Retail Rent and Ground-Floor Retail % appear only when the use mix includes retail, in both tools.

## Operating expenses and the GET exemption

Operating expenses are modeled as a percentage of effective gross income, and represent the cost of management, insurance, maintenance, etc. after stabilization. In Honolulu, 19–20% is typical for affordable projects with a GET exemption (4.712% burden); 24–25% is more typical of market projects. The model's default is 30% of EGI; pathways that assume the GET exemption use 19%. The ratio is a user slider and excludes property tax, which is modeled separately.

**General Excise Tax (GET) exemption:** GET is a tax on gross business receipts; it is charged on the seller, the contractor, architect, lender, property manager, and typically passed through in the price. On Oahu it is 4.5% (4% state plus the 0.5% county surcharge), with a maximum visible pass-on rate of about 4.712%.

HRS § 237-29 is the GET exemption; the certification gate is § 201H-36 (HHFDC) or § 46-15.1 (the counties). A qualified entity receiving gross income for the planning, design, financing, construction, sale or lease of a housing project certified or approved under § 46-15.1 or § 201H-36 may file Form G-37, with a separate form for each project. Section 46-15.1 gives counties the same authorities as HHFDC for developing low to moderate income housing, and provides that county projects get the GET exemption in the same manner as HHFDC projects.

## Aging: the full derivation

Over the hold, a building's market rents fall behind those of new buildings. Market rent, parking and retail income grow 0.5% a year slower than rent growth, so 3.5% instead of 4% (`HOLD.age_rent_drag`, applied in `holdEgi`). Affordable rents keep the full 4%: they are set by HUD's limits, which bind whatever the building's age.

- **Source:** Bokhari and Geltner find real depreciation of 1.5% a year across 107,805 US sales, from 1.82% a year for new buildings to 1.12% at 50 years, with apartments slightly faster. 92% of it, 1.38% a year, is "decline in current real income", and only 0.17% a year is cap rate creep. They conclude that pro formas growing cash flow at a standard 3% are "substantially biased on the high side, especially for newer buildings" ([Bokhari & Geltner, 2018](https://dspace.mit.edu/handle/1721.1/120153)).
- **Why 0.5% of rent:** depreciation varies widely by metro, from 2.95% a year in Dallas to 0.42% in Los Angeles (their Table 5), and it is notably lower where land is physically scarce. Physical land constraints alone explain over 40% of the variation across metros. Honolulu is not in their sample, so the model takes the land-scarce coastal metros at a new building's age (1 to 10 years): Los Angeles 0.25–0.32%, Boston 0.69–0.70%, San Diego 0.70–0.81%, Seattle 0.76–0.83%, San Francisco 1.09–1.00% and New York 1.19–1.06%, about 0.8% a year. 92% of that from income is about 0.7% a year off NOI. Operating expenses and property tax grow on their own series, so a drag on rent moves NOI about 1.45 times as much (EGI is about 1.45 times NOI): 0.7% of NOI is about 0.5% of rent. Their national 1.38% would be a 1% drag.
- **What it measures:** buildings of different ages sold in the same year (the model has year and metro dummies), so it is a building's decline relative to new buildings, not after inflation. The model subtracts it from market rent growth, which follows the market as a whole.
- **Uncertain:** this is inferred from comparable metros, not measured on Oʻahu. Test 0.25% to 1%. Their owners keep spending on capital improvements (over 2% of value a year at NCREIF properties), which this model does not charge.
- **Effect:** on a 20,000 sq ft BMX-3 lot at 60 ft under current zoning, levered IRR at a 20-year hold falls from 13.2% to 12.2% (11.1% at a 1% drag), and at a 1-year hold from 21.3% to 20.9%.

**Affordable rents follow HUD income limits:** Honolulu's median family income grew 4.05% a year from 2015 ($86,900) to 2025 ($129,300), and the income limits that set rent caps grew 4.4% a year from 2015 to 2026. The 2026 increase of 1.3% followed a 9.2% year. HUD caps any single year's increase at 10%, and the limits used for these projects don't fall. Since 2020, growth has averaged 3.4% a year.

## Land cost defaults: how they were set

Each county's default land cost (the Land Cost lever, `land_cost`, set in its `assumptions.lever_defaults`) is a team estimate from November 2026, set after looking at the median prices in the overview's [Land cost](../MODEL_AND_ASSUMPTIONS.md#land-cost) table, not the output of a formula. The pathway defaults (`DEFAULT_INPUTS`) keep the original model's $130, so the package's snapshot tests still run at that value.

### The sales we looked at

- **Sources:** Title Guaranty deed records and the counties' QPub sales
  records, 2020–2025, from UHERO's housing database. MLS land listings were
  also checked, but there are none for Oʻahu and only 1 to 12 elsewhere, so
  they weren't used.
- **Land sales:** sales of land without a building. In Title Guaranty, a $0
  building value at the sale; in QPub, a $0 building assessment. Kauaʻi's QPub
  records have no land/building split, so a Kauaʻi parcel counts as land when
  no house or commercial building is on record for it today. Condominium
  units (CPRs) are left out.
- **Zones:** the multi-family, resort and business zones the model builds in,
  by each parcel's current zoning:
  - Honolulu: A-1, A-2, A-3, AMX-1 to 3, the Waikīkī apartment and resort
    precincts, B-2, BMX-3, BMX-4 and Resort (from the State GIS zoning layer).
  - Maui: A-1, A-2, H-1, H-M, H-2, B-2 and B-3.
  - Hawaiʻi: RM, RCX, V, CG, CN, CV and CDH (from the State GIS zoning layer).
  - Kauaʻi: R-10, R-20, RR-10, RR-20, CG and CN.
- **Price per square foot:** the sale price over the lot area. A deed covering
  several parcels is one sale over their combined area.
- **Cleaning:** sales under $10,000 or on less than 1,000 sqft are left out.
  On Oʻahu these included $10 transfers, slivers of a few square feet, and
  assemblages where only part of the land made it into the records.

### Limits of the land cost defaults

- **Small samples.** Maui and Kauaʻi rest on 24 to 68 sales each.
- **Current zoning.** Zoning is each parcel's today, not at the sale.
- **Not every sale is at market.** Only Honolulu's QPub records flag valid
  sales; the other counties' QPub figures include non-market transfers.
- **Kauaʻi's QPub test is weaker,** since it uses buildings on record today.
  Its QPub median ($79.97) is well above Title Guaranty's ($42.69).
- **Land, not land with a building.** Most redevelopment sites in these
  zones have a building on them, which this default doesn't price. The
  probability of development uses each parcel's assessed value where it's known
  ([the overview](../MODEL_AND_ASSUMPTIONS.md#5-from-profitable-to-built)).
