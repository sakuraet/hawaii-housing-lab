# Policy Scenario Comparison: What Levers Drive Housing Construction in Hawaiʻi?

*Hawaiʻi Housing Lab · Housing Data and Technology Innovation Challenge · December 2026*

## Bottom line

Hawaiʻi's four counties have zoned capacity for about 2.1 million apartments but we expect only about 3,500 to be finished in the next five years. We tested three ways the legislature could raise that number: Transit-Oriented Development (TOD) reform, parking reform, and fee reduction. TOD has the largest impact; letting buildings near transit be larger raises expected completions by 70 to 75 percent statewide. About three-quarters of that gain is along the Skyline rail line on Oʻahu. If the legislature wants to deliver the most housing for its political capital, it should concentrate transit-oriented development along rail on Oʻahu's already dense south shore.

## Scenarios Addressed

We modeled the three policy levers (TOD, parking, fees) that apply to land already zoned for apartments in all four counties under the following assumptions:

- **Baseline:** Each county's current zoning, parking minimums, and fees were applied to every parcel zoned for apartments. In Honolulu this includes the Standard Development Pathway.
- **Transit-oriented development (TOD):** In Honolulu, parcels in the city's TOD districts around Skyline stations get the most height and density the city's TOD rules allow. On the neighbor islands, parcels within half a mile of a major transit stop get double the floor area and density, 1.5 times the height (at least 65 feet) and 0.5 parking spaces per home. A major transit stop is a county transit hub specified in the State's TOD plans, a TOD pilot area (e.g., Līhuʻe's town core), or a bus stop where all routes together run four or more buses an hour through the 7 to 9 a.m. or the 3 to 6 p.m. weekday peak. We also test a floor area ratio of 4.0 in place of double density, as enabled by Act 159.
- **Parking reduction:** Parking minimums are replaced everywhere by 0.9 spaces per home. We use 0.9 spaces per home, the average for Honolulu rental projects approved through discretionary review since 2021, as the parking builders would still choose to provide once the requirement is gone.
- **Fee reduction:** Every development fee is cut in half, including permits and plan review, sewer, water and park dedication. We model this both by halving actual county fees (generally around $19,000 to $33,000 per home) and halving the challenge's $50,000-per-home benchmark.

We credit each policy with the increase in the number of apartments, in buildings of five or more units, expected to be finished within five years of its passage. The tool estimates each parcel's chance of a permit from how profitable an apartment project would be there, using a relationship fitted to Honolulu's 2017–2025 apartment permits. We further assume that developers will construct about 81% of the units zoning allows and that about 73% of permitted homes are finished within five years.

Our ranking is based on the tool's published statewide results. Combinations, neighborhoods and sensitivity tests come from our runs of the tool's model code, which can be found in the project’s public repository ([`scripts/scenario-areas.mjs`](../scripts/scenario-areas.mjs)).

## Ranking of Results

| Rank | Scenario | Homes in five years (range) | Change from baseline | Confidence |
| --- | --- | --- | --- | --- |
| 1 | TOD, floor area ratio 4.0 | 6,053 (5,327–7,566) | +2,597 (+75%) | Medium |
| 2 | TOD, double density | 5,871 (5,166–7,339) | +2,415 (+70%) | Medium |
| 3 | Fees halved, $50,000 benchmark | 3,416 (3,006–4,270) | +609 (+22%)* | Medium |
| 3 | Fees halved, actual county fees | 3,758 (3,307–4,698) | +302 (+9%) | High |
| 4 | Parking at 0.9 spaces per home | 3,575 (3,146–4,469) | +119 (+3%) | Low |

<sub>Confidence is in each scenario's rank, not its count. *Against a 2,807-home baseline with fees at $50,000 per home.</sub>

We evaluated all eight combinations of reforms. Across all scenarios, TOD is always the most important lever. On Oʻahu, TOD and fee cuts combined produce 97% of what all three levers would produce; adding parking reform contributes only about 70 more homes, as TOD assumes developers will build 0.9 parking spaces per home inside the districts where development will concentrate. The levers reinforce each other; on Oʻahu, the same fee cut produces 70% to 90% more homes combined with TOD reform as marginal developments break even.

![Expected homes in five years by combination of levers, by county](images/policy-lever-combinations.png)

<sub>From our runs of `scripts/scenario-areas.mjs` on the tool's statewide parcel table.</sub>

If the legislature's goal is to deliver the most units from a single lever, TOD always ranks first. If the goal is to deliver housing on the neighbor islands, how much bigger TOD lets buildings get matters more. A floor area ratio of 4.0 adds about 90 homes in Hawaiʻi County and about 160 on Kauaʻi. By contrast, doubling density adds fewer than 20 in each. If the goal is to realize most of the effect in the smallest geographic area, a fee cut limited to Honolulu's TOD districts keeps about two-thirds of its Oʻahu gain once TOD is in place on only 17% of the island's parcels—conversely, parking reform is the most geographically dispersed with about 70% of its gain coming from outside the TOD districts.

## What Drives the Differences

For every parcel zoned for apartments, our tool compares what the largest project zoning allows would be worth when finished with what it would cost to build, including land, existing buildings, fees and parking. It converts that profitability into odds of development trained on the profitability of past construction projects in Honolulu.

| County | Zoned apartment capacity (homes) | Expected in five years | Share of capacity |
| --- | --- | --- | --- |
| Honolulu | 1,615,802 | 2,274 | 0.14% |
| Maui | 328,620 | 1,133 | 0.34% |
| Hawaiʻi | 156,809 | 39 | 0.03% |
| Kauaʻi | 30,938 | 10 | 0.03% |

At today's construction costs and prices, Hawaiʻi has far more zoned room than projects that pencil out. Even the most profitable parcel has under a 1% chance of producing finished homes within five years.

Density increases (from TOD) beat cost cuts (from parking and fee reduction) because of how high Hawaiʻi's land costs are. Fee cuts scale based on what we use as a baseline benchmark: halving actual county fees adds 9% more homes above baseline and halving the $50,000 benchmark adds 22% more homes above baseline. Cutting parking to 0.9 has a small impact because developers in Hawaiʻi neighborhoods without parking requirements already build about that many spaces per unit. Cutting spaces per unit to 0.5 would matter a lot—a structured parking space in Honolulu costs about $62,700—but only if fewer residents owned cars—a significant shift in consumer behavior that might be enabled in the longer run with the full build out of Honolulu’s rail line.

Honolulu sees bigger shifts in development than the neighbor islands because about 61% of its zoned capacity sits at the margin of our probability-of-development model; in the baseline it’s profitable to develop on paper but not enough to attract much capital.

### Oʻahu TOD gains by station

In Honolulu, TOD adds about 1,860 expected homes, an 82% increase. The gain is spread along Skyline—Honolulu’s automated light metro system. About a quarter of those homes, roughly 450, are on industrial land between Kapālama and Honolulu International Airport where apartments are not allowed today. They count towards our total only if TOD rezones that land—and our model doesn’t take into account the cost of industrial cleanup and lost industrial space. With all three levers in place, 96% of Oʻahu's roughly 2,240 added homes would be in neighborhoods Skyline serves.

![Expected homes by Oʻahu area, baseline and with all three levers](images/policy-oahu-areas.png)

<sub>From our runs of `scripts/scenario-areas.mjs`. Areas are groups of tax map zones and sections, not neighborhood board areas.</sub>

### The neighbor islands

On the neighbor islands, TOD again matters most. TOD adds about 540 homes on Maui (+47%), though about 160 of them are on 14 resort lots near Whalers Village in Kāʻanapali that qualify only because a temporary bus detour puts bus service there at exactly four buses an hour in the afternoon. On Hawaiʻi Island and Kauaʻi, double density adds few homes; with a floor area ratio of 4.0 and all three levers, Kona rises from 15 to 77 expected homes, Hilo from 10 to 36 and Līhuʻe from 6 to 169.

![Expected homes by neighbor-island area, baseline and with all three levers](images/policy-neighbor-islands.png)

<sub>From our runs of `scripts/scenario-areas.mjs`.</sub>

## Which Assumptions Matter Most

Our assumption of parking spaces per unit is the only thing that could change the ordered ranking of policy levers by impact (TOD, then fee reform, then parking). The tool assumes builders would provide 0.9 spaces per home without a requirement, the average for Honolulu rental projects approved through discretionary review since 2021. If builders would go down to 0.5 spaces, parking reform increases development by 43% statewide and 53% in Honolulu, moving from last place to second. In Honolulu, all three levers together would then increase development by about 150% instead of about 100%.

We don't know precisely how strongly building responds to profit. Our estimate is trained on 37 Honolulu projects. Across its plausible range, TOD adds between 63% and 113% in Honolulu and the tool's package between 71% and 148%. The results are best read as relative changes. The tool's own baseline ranges from 3,041 to 4,320 homes depending on market conditions, but each lever's percentage change holds steady.

## What the Tool Cannot Say

Our tool estimates the market-rate apartments we expect to be finished within five years based on similar consumer preferences to those that exist today—and becomes less reliable deeper into the future. It does not account for water, sewer and road capacity, the cost of converting industrial land, how prices would respond if many projects started at once, or the parts of Honolulu’s Kakaʻako district under separate state-run zoning (the chart’s Ala Moana–Kakaʻako area counts only lots under city zoning). It also excludes single-family homes and accessory dwelling units. Honolulu in particular has a large amount of state and federally owned land near Downtown that could be developed profitably but is out of scope for this project.
