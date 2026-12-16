# Appendix E: Honolulu pathway details

Detail behind section 2 of the [overview](../MODEL_AND_ASSUMPTIONS.md#2-honolulus-pathways) that it doesn't repeat. TOD's heights, parcel counts and sources are in [Appendix B](reference-tables.md#tod-heights).

## Standard

### Height step-backs by zone


Standard applies each zone's step-back rule. TOD applies the same rules through the underlying zone. Ord. 26-7 left these rules unchanged.

| Zone | Rule | Yards affected | Source |
| --- | --- | --- | --- |
| A-2, A-3 | Above 40 ft: +1 ft per 10 ft of height or portion | Side and rear | ROH § 21-3.80-1(c)(2) |
| AMX-2, AMX-3 | Above 40 ft: +1 ft per 10 ft | Side and rear | ROH § 21-3.90-1(c) |
| B-2, BMX-3, IMX-1 | Above 40 ft: +1 ft per 10 ft | Side and rear | Ord. 17-55 |
| BMX-4 | None | n/a | The LUO uses a 65° street-angle plane over at least half the frontage instead (§ 21-3.120-2(c)(5)); a tower can meet it by its placement, so it is not modeled |
| Resort | Above 30 ft: +1 ft per 10 ft | Side and rear | ROH § 21-3.100-1(c)(3) |
| Waikiki Apartment Precinct and Apartment Mixed Use Subprecinct | Above 40 ft: +1 ft per 10 ft | Front, side and rear | ROH § 21-9.80-5(c)(2) |
| A-1, AMX-1 | None | — | LUO Table 21-3.3 |

How a step-back is applied storey by storey, with a worked example, is in [Height setbacks](../MODEL_AND_ASSUMPTIONS.md#the-building-envelope).

**Not modeled:** BMX-4's 65° street-angle plane, and the transitional height setbacks next to residential and apartment lots (§ 21-3.110-1(c), § 21-3.120-2(c)), which need the neighbouring lots' zoning.

### The parking exemption's effect

**Impact of the exemption.** Citywide View totals with all one-bedroom units and the Parking lever unset, retail off, with the Article 6 minimum on every parcel and then with the exemption applied: stalls fall from 750,853 to 180,124, units rise from 1,500,354 to 1,744,831, and parcels rated strong rise from 6 to 4,351. The default 0.95 ratio puts housing stalls on exempt parcels too, so at the defaults, with retail off, the exemption changes only 1,022 B-1 and B-2 parcels, which must include retail: it drops that retail's stalls. There it lowers stalls from 1,630,499 to 1,624,009; units go from 1,701,067 to 1,701,051 and strong parcels from 1,529 to 1,552.

### Fee waivers for affordable units

Honolulu's pathways build no affordable units, so these waivers don't apply at the defaults. They are kept for a run that sets an affordable share.

**Wastewater system facility charges:** Affordable dwelling units are exempt from wastewater facility charges entirely. In the model this is applied by charging the wastewater fee only on the non-affordable (market) unit count.
**Building permit and plan review fees:** waived in proportion to the affordable share (Ord. 19-8 § 4, adding ROH 18-6.5(i)). The building official waives these fees for "the portion of an affordable rental housing project equal to the percentage of affordable rental housing units."
***Note:*** the ordinance cited above is Bill 7's (Ord. 19-8); its waivers are keyed to affordable rental units, so they reach a Standard project only for the units it rents as affordable. Since the Standard pathway models no affordable units by default, every unit pays these fees.

### Special districts


- Other special districts (Hawaii Capital, Diamond Head, Punchbowl, Chinatown, Thomas Square and others): their parcels run under their underlying zoning.
- Special district permit fees outside TOD.
- An open-space bonus in the Waikiki precincts: the § 21-3.120-2(c) bonus applies only to B-2, BMX-3 and BMX-4 in the model.

## TOD

### Eligibility and statuses

Every parcel gets one of four statuses at its regime's tier, checked in this order. Only eligible parcels get the TOD bonus.

| Status | When | What the model builds | Citywide View map | In the summary |
| --- | --- | --- | --- | --- |
| Not modeled | The parcel data has no height limit | Nothing | Gray | Left out |
| Not applicable | Housing is not permitted in the zone at this tier (see Industrial zones) | 0 units | Orange | Left out |
| Ineligible | Outside every TOD boundary; zone not in § 21-9.100-5(b)(5); lot under 20,000 sq ft; or not entirely in the State urban district. The last two don't apply to PD-T minor and major permits. IPD-T industrial lots that fail these are not applicable instead (see Industrial zones) | The base zoning envelope; at most 10 units in IMX-1 under PD-T | Feasibility color | Counted |
| Eligible | Clears every check | The tier's envelope | Feasibility color | Counted |

Eligible districts (§ 21-9.100-5(b)(5)): A-1, A-2, A-3, AMX-1, AMX-2, AMX-3, B-1, B-2, BMX-3, BMX-4, resort, I-1, I-2, I-3 and IMX-1. The 20,000 sq ft minimum is applied per lot: the model does not combine adjacent lots into one project, which the law allows.

The Citywide View's selected-parcel card shows the regime ("PD-T" or "IPD-T") in a white tag, or "PD-T: Not Applicable" in the warning orange when housing is not allowed at the chosen tier. The Project View's status line shows the envelope in gray, and turns orange when the lot is ineligible or not applicable.

### Industrial zones

Housing in an industrial zone needs a TOD permit, and under PD-T only IMX-1 can get one. Table 21-5.1 bars multi-unit dwellings in industrial districts; IPD-T lifts that by allowing BMX-3 uses (§ 21-9.100-5(d)(1)), while PD-T allows up to 10 dwelling units in IMX-1 only (§ 21-9.100-10(g)(2)). An industrial lot outside every TOD district (no `tod_regime`) is not applicable at every tier; no parcel in the data is one.

| Zone | PD-T Base | PD-T Minor, Major, Approval | IPD-T Base | IPD-T Approval |
| --- | --- | --- | --- | --- |
| I-1, I-2, I-3 | Not applicable | Not applicable | Not applicable | Eligible (BMX-3 uses); not applicable if the lot can't be approved |
| IMX-1 | Not applicable | Eligible, capped at 10 units | Not applicable | Eligible, no unit cap; not applicable if the lot can't be approved |

An IPD-T industrial lot that can't be approved (under 20,000 sq ft, or not entirely in the State urban district) has no housing at any tier, because without approval its zoning is the underlying industrial zoning. In the Citywide View's parcel set that is 626 of the 1,054 IPD-T industrial parcels, 621 of them under 20,000 sq ft.

The 10-unit cap applies to every PD-T IMX-1 lot above Base, including one that can't get the selected tier's permit, so a higher tier never allows more than a minor permit does. In the Citywide View's parcel set, 26 of the 62 PD-T IMX-1 parcels can't get PD-T Approval: 22 are under 20,000 sq ft and 4 are not entirely in the State urban district.

The IMX-1 cap is passed to the Housing Policy Simulator as `max_units`, which also shrinks the building to the floor area 10 units need. The law places those units above the ground floor; the model does not force a non-residential ground floor. On very large IMX-1 lots (several exceed 400,000 sq ft) the cap makes PD-T projects infeasible.

Underlying FAR: I-1 1.0, I-2 and I-3 2.5, IMX-1 1.5. All 1,158 industrial parcels in the data are not applicable at Base.

### Ground floor and parking placement (PD-T)

Inside a TOD special district, parking and loading stay out of the front 40 ft of the lot; the ground-floor use rules that depend on key streets are not modeled, because there is no key-street data. These rules apply to PD-T parcels only, at every tier, since IPD-T lots are outside the special districts.

| Rule | Status | How the model handles it |
| --- | --- | --- |
| § 21-9.100-8(c)(1): no at-grade or ground-floor parking within 40 ft of the front lot line | Modeled | A front strip of the ground floor, the building's width by 40 ft less the front yard (about 2,400 sq ft on a 20,000 sq ft lot), takes no surface stalls, ground-floor stalls or loading. It holds retail, lobby or housing; stalls go behind it or into podium floors |
| § 21-9.100-8(c)(1) exception: a special district permit for small, constrained sites | Not modeled | The 40 ft rule always applies |
| § 21-9.100-8(c)(2): service areas and loading at the side or rear | Modeled | Loading stays out of the front strip |
| § 21-9.100-8(c)(3): vehicle access from a secondary street | Not modeled | The model does not place driveways |
| § 21-9.100-8(c)(4): ground floor of parking structures active within 40 ft of the front | Modeled | Same front strip |
| § 21-9.100-7(a): BMX ground floor in active use on 80% of frontage facing a key street, public open space or transit station | Not modeled | No key-street data; ground-floor retail stays optional |
| § 21-9.100-7(b): AMX ground floor facing those frontages in dwellings or active use | Not modeled; met on the front | Not checked, since there is no key-street data, but met on every lot's front as a side effect: the 40 ft rule keeps parking out of it, and what remains (housing, retail or a residential lobby) all qualify under § 21-9.100(c), which lists lobbies for multi-unit dwellings as active use. Not covered: the side facade of a corner lot facing a key street, which could still get ground-floor stalls |
| § 21-9.100-7(c): up to 10 dwelling units in IMX-1, above the ground floor | Partly modeled | The 10-unit cap applies; units are not forced above the ground floor |

With no parking the strip changes nothing. With parking added the effect is small: at 1 stall per unit and PD-T Approval, PD-T units fall 0.06% (804,587 to 804,116) with the default unit mix and 0.7% (678,428 to 673,918) with all one-bedroom units, and the strip never adds units.

### Fee waivers

**Wastewater system facility charges:** waived for affordable dwelling units provided pursuant to a planned development-transit permit (§ 21-9.100-10) or an interim planned development-transit permit (§ 21-9.100-5).

### Where the model differs from the law

The model follows §§ 21-9.100-5, -8 and -10 for FAR, height, eligibility and uses; the differences below are simplifications or readings of open text, and most make results optimistic.

| Topic | The law | The model | Effect |
| --- | --- | --- | --- |
| Community benefits | Bonuses must be commensurate with benefits (§ 21-9.100-8(a)(1)(E), -5(g)) | Every tier above Base is granted in full and benefits are not priced | Optimistic above Base |
| IPD-T height at Airport and East Kapolei | Capped at the draft plan's height (§ 21-9.100-5(e)(2)(B)) | 2 × zoned height up to 450 ft; plan figures are only in PDFs | Heights are upper bounds |
| East Kapolei regime | Still IPD-T until its special district is adopted | Parcels with a parenthetical are PD-T | Anticipates adoption |
| State urban district | IPD-T projects must be entirely in it (§ 21-9.100-5(b)(4)), and DPP's [PD-T and IPD-T instructions](https://www.honolulu.gov/dpp/wp-content/uploads/sites/56/2025/12/PD-T-and-IPD-T-Instructions-11.25.25.pdf) (November 2025) also require it for PD-T; the special district permits have no such rule (§ 21-9.100-8, Table 21-9.8) | The same. A minor or major permit counts the whole lot, though State land use law can limit housing on the part outside the district | Upper bound for the 19 PD-T lots partly outside it where housing is allowed |
| Combining lots | Several lots, even across a street, can form one 20,000 sq ft project (§ 21-9.100-5(b)(3), -10(a)(1)) | Each lot stands alone | Small lots understated |
| B-1 and B-2 under IPD-T Approval | Uses "may be any of those uses permitted in the BMX-3" district (§ 21-9.100-5(d)(1)) | Exempt from § 21-5.50-1(c)'s nonresidential space: 30 of the 58 IPD-T B-1 and B-2 lots. The other 28 can't be approved and are not exempt | A reading of the text, not confirmed with DPP |
| IMX-1 under PD-T | Up to 10 units above the ground floor | 10-unit cap; ground floor not forced non-residential | Slightly optimistic |
| BMX-4 under IPD-T Approval | Doubling after the bonus would give 15.0; (A) caps FAR at 7.5 | Capped at 7.5 | A reading of open text |
| PD-T Approval without a parenthetical | Height may not exceed the parenthetical (§ 21-9.100-10(c)(2)) | Citywide View keeps the zoned height; Project View uses the major permit height | Project View optimistic |
| Station precincts | Plans map core and TIZ precincts | Quarter-mile distance proxy | Approximate plan ceilings |
| IPD-T flexibility | Yards, building area, open space and landscaping set by the conceptual plan; arcade bonus; public housing at 7.5 FAR and 400 ft | Underlying standards; not modeled | Conservative |
| Affordable housing (Ch. 29) | Applies to for-sale projects of 10 or more units | Not applied: the model is rental only | None |
| Lot size | HHDB land area | GIS polygon area for the 1,158 industrial parcels | Small, near the 20,000 sq ft cutoff |
| Yards (planned for a later version) | Table 21-3.4 yards by district for multifamily dwellings: B-1 and BMX-3 10 ft front and 10 ft side and rear; B-2 5 ft front and 10 ft side and rear; BMX-4 5 ft front and 0 side and rear | The one Setbacks value (default 10 ft) for every yard in every zone | Conservative in B-2 and much too strict in BMX-4 (see [Business districts](pro-forma-details.md#business-districts-table-21-34)) |
| Business-district rules not modeled | BMX-4's 65° street-centerline plane (deliberately left out); transitional height setbacks next to residential, apartment or resort lots; arcade bonuses; BMX-4 above 350 ft needing a major permit and 35% public open space; the 5 ft front yard for structures up to 12 ft | Not modeled (see [Business districts](pro-forma-details.md#business-districts-table-21-34)) | Mostly optimistic |
