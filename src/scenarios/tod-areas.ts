// The neighbor islands' TOD Pilot Areas, from the State's TOD infrastructure
// financing study: OPSD, "Hawaiʻi TOD Infrastructure Financing and Delivery
// Strategy for TOD Pilot Areas", Deliverable 1: Review and Summary of
// Existing Data (HR&A Advisors, November 2022),
// https://files.hawaii.gov/dbedt/op/lud/02PROJ/OPSDTODInfra_2022/1.Deliverable1_20221102_HawaiiTODInfraFin.pdf
// The counties chose the areas. The study defines them by maps, not by
// coordinates, so the shapes here are read from its figures and the bus
// agencies' route data; they are approximate (tens of metres).
//
// Kona's pilot area as mapped (Figure 7) covers 13,090 acres from the airport
// to Kailua-Kona, a planning region rather than a walkable TOD area; the
// model takes its corridor the way the study defines Maui's, ½ mile from the
// highway itself.

import type { MajorStop } from "./transit";

/** a TOD area given as a polygon: a parcel whose point is inside it is in
 *  the area */
export interface TodAreaPolygon {
  id: string;
  name: string;
  /** the county, a locality id */
  locality: string;
  /** the outline, [lat, lon] pairs, closed */
  ring: readonly (readonly [number, number])[];
}

/** Maui: the Kaʻahumanu Avenue Community Corridor, "2.5 miles along Main
 *  Street and Kaʻahumanu Avenue from South High Street on the west to Hana
 *  Highway on the east", its TOD Pilot Area the land within ½ mile of it
 *  (Deliverable 1, § 4.2 and Figure 3: "1/2 mile radius", 2,029 acres). The
 *  line follows Maui Bus's route shapes along the avenue (routes 29 and 35,
 *  GTFS shapes.txt), west to east; 2.56 miles. */
export const KAAHUMANU_CORRIDOR: readonly (readonly [number, number])[] = [
  [20.8859, -156.5046], // Main St at S High St, Wailuku
  [20.88651, -156.50287],
  [20.88715, -156.50026],
  [20.8878, -156.49918],
  [20.88856, -156.49824],
  [20.88883, -156.49646],
  [20.88891, -156.48959],
  [20.88886, -156.47719],
  [20.88804, -156.46789],
  [20.88864, -156.46612], // toward Hāna Highway, Kahului
];

/** Hawaiʻi: the Ane Keohokalole Highway Corridor in Kailua-Kona, "the 2.9-mile
 *  Ane Keohokalole Highway ... from Palani Road to Hina Lani Street"
 *  (Deliverable 1, § 4.4). The study's map (Figure 7) shades 13,090 acres
 *  around it, from the Kona airport to Kailua-Kona; the model instead takes
 *  ½ mile from the highway, as the study defines Maui's corridor. The line
 *  is the highway in the U.S. Census Bureau's TIGER/Line 2024 roads for
 *  Hawaiʻi County (tl_2024_15001_roads, "Anekeohokalole Hwy"), south to
 *  north; 3.0 miles. */
export const ANE_KEOHOKALOLE_CORRIDOR: readonly (readonly [number, number])[] = [
  [19.649508, -155.988739], // Palani Road
  [19.65445, -155.991453],
  [19.659453, -155.994342],
  [19.661028, -155.99517],
  [19.663538, -155.996173],
  [19.664551, -155.99675],
  [19.665997, -155.998324],
  [19.667769, -155.999937],
  [19.670892, -156.002137],
  [19.67154, -156.00247],
  [19.67224, -156.00267],
  [19.67464, -156.00301],
  [19.678366, -156.003899],
  [19.680064, -156.004077],
  [19.683785, -156.00421],
  [19.68487, -156.004476],
  [19.687868, -156.00558],
  [19.689094, -156.005867], // Hina Lani Street
];

/** a TOD area given as a line: the land within ½ mile of it */
export interface TodCorridor {
  id: string;
  name: string;
  /** the county, a locality id */
  locality: string;
  /** the line, [lat, lon] pairs */
  line: readonly (readonly [number, number])[];
}

export const TOD_CORRIDORS: readonly TodCorridor[] = [
  {
    id: "pilot-kaahumanu",
    name: "Kaʻahumanu Avenue Community Corridor (TOD Pilot Area)",
    locality: "hi-maui",
    line: KAAHUMANU_CORRIDOR,
  },
  {
    id: "pilot-ane-keohokalole",
    name: "Ane Keohokalole Highway Corridor (TOD Pilot Area)",
    locality: "hi-hawaii",
    line: ANE_KEOHOKALOLE_CORRIDOR,
  },
];

/** the corridors as points every 0.02 mile, so a parcel's distance to the
 *  nearest is its distance to the line within about 50 ft */
export function corridorStops(corridors: readonly TodCorridor[] = TOD_CORRIDORS): MajorStop[] {
  const out: MajorStop[] = [];
  const step = 0.02 / 69; // degrees, about 0.02 mile
  for (const c of corridors) {
    for (let i = 0; i < c.line.length - 1; i++) {
      const [la1, lo1] = c.line[i];
      const [la2, lo2] = c.line[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(la2 - la1, lo2 - lo1) / step));
      for (let k = 0; k <= n; k++) {
        if (i > 0 && k === 0) continue;
        out.push({
          kind: "bus",
          id: c.id,
          name: c.name,
          lat: la1 + ((la2 - la1) * k) / n,
          lon: lo1 + ((lo2 - lo1) * k) / n,
          locality: c.locality,
        });
      }
    }
  }
  return out;
}

/** Kauaʻi: the Līhuʻe Town Core TOD Pilot Area, 195 acres around the Līhuʻe
 *  Civic Center and the Eiwa Street Transit Center (Deliverable 1, § 4.3 and
 *  Figure 5). Traced from Figure 5: its shaded area, placed by the Eiwa Street
 *  Transit Center's bus stops and the figure's scale bar, north up; the
 *  traced outline is 190 acres. */
export const LIHUE_TOWN_CORE: TodAreaPolygon = {
  id: "pilot-lihue",
  name: "Līhuʻe Town Core (TOD Pilot Area)",
  locality: "hi-kauai",
  ring: [
  [21.975338, -159.373425],
  [21.974981, -159.372933],
  [21.974410, -159.373024],
  [21.974220, -159.372923],
  [21.974188, -159.372573],
  [21.973661, -159.372121],
  [21.973661, -159.371921],
  [21.973754, -159.371783],
  [21.973755, -159.370516],
  [21.974017, -159.370138],
  [21.974034, -159.369967],
  [21.973848, -159.369613],
  [21.973841, -159.369419],
  [21.973534, -159.368570],
  [21.973289, -159.368510],
  [21.973247, -159.368348],
  [21.973079, -159.368278],
  [21.972522, -159.368528],
  [21.972263, -159.368811],
  [21.972170, -159.368811],
  [21.972170, -159.368711],
  [21.972357, -159.368510],
  [21.972484, -159.368484],
  [21.972636, -159.368310],
  [21.972817, -159.368303],
  [21.973178, -159.368122],
  [21.973193, -159.367528],
  [21.972974, -159.367067],
  [21.972709, -159.366908],
  [21.972264, -159.366905],
  [21.972136, -159.366806],
  [21.971518, -159.366805],
  [21.971390, -159.366705],
  [21.970679, -159.366704],
  [21.970493, -159.366604],
  [21.970120, -159.366102],
  [21.970119, -159.365235],
  [21.969989, -159.364942],
  [21.969769, -159.364716],
  [21.968629, -159.364197],
  [21.968629, -159.364097],
  [21.968816, -159.363896],
  [21.968950, -159.363865],
  [21.969748, -159.363093],
  [21.969887, -159.363058],
  [21.970404, -159.362461],
  [21.970388, -159.362065],
  [21.970120, -159.361990],
  [21.970027, -159.361889],
  [21.970016, -159.361687],
  [21.969841, -159.361588],
  [21.969722, -159.361158],
  [21.969468, -159.360987],
  [21.969534, -159.360650],
  [21.969095, -159.360084],
  [21.969095, -159.359783],
  [21.969375, -159.359583],
  [21.969561, -159.359583],
  [21.969789, -159.359951],
  [21.969999, -159.360047],
  [21.969969, -159.360191],
  [21.970140, -159.360615],
  [21.970679, -159.361388],
  [21.970801, -159.361733],
  [21.971518, -159.362592],
  [21.971556, -159.362749],
  [21.971964, -159.363172],
  [21.972097, -159.363172],
  [21.972539, -159.362893],
  [21.972777, -159.363155],
  [21.972907, -159.363183],
  [21.973568, -159.362692],
  [21.973749, -159.362685],
  [21.973848, -159.362592],
  [21.974403, -159.362592],
  [21.974442, -159.363233],
  [21.974919, -159.363293],
  [21.975047, -159.363191],
  [21.975058, -159.362943],
  [21.975002, -159.362830],
  [21.974873, -159.362792],
  [21.974873, -159.362692],
  [21.975152, -159.362692],
  [21.975245, -159.362792],
  [21.975257, -159.363391],
  [21.975450, -159.363573],
  [21.975344, -159.363737],
  [21.975431, -159.363996],
  [21.975248, -159.364131],
  [21.975246, -159.364848],
  [21.975302, -159.364961],
  [21.975431, -159.364999],
  [21.975348, -159.365291],
  [21.975524, -159.365497],
  [21.975819, -159.365482],
  [21.975988, -159.365181],
  [21.975983, -159.365001],
  [21.975898, -159.364895],
  [21.975898, -159.364297],
  [21.975983, -159.364195],
  [21.975988, -159.364015],
  [21.975862, -159.363756],
  [21.975693, -159.363617],
  [21.975805, -159.363394],
  [21.975897, -159.363394],
  [21.975943, -159.363546],
  [21.976177, -159.363695],
  [21.976190, -159.363910],
  [21.976352, -159.364177],
  [21.976702, -159.364196],
  [21.976830, -159.364097],
  [21.977109, -159.364097],
  [21.977112, -159.364667],
  [21.977243, -159.364800],
  [21.977666, -159.364690],
  [21.977761, -159.364598],
  [21.978132, -159.364590],
  [21.978507, -159.364398],
  [21.978878, -159.364389],
  [21.978973, -159.364297],
  [21.979530, -159.364189],
  [21.979625, -159.364097],
  [21.980463, -159.364097],
  [21.980463, -159.364297],
  [21.980371, -159.364433],
  [21.980388, -159.364712],
  [21.980505, -159.364800],
  [21.981023, -159.364799],
  [21.981116, -159.364999],
  [21.981129, -159.365314],
  [21.981395, -159.365802],
  [21.981403, -159.366000],
  [21.981675, -159.366604],
  [21.981688, -159.366819],
  [21.981809, -159.366929],
  [21.982217, -159.366902],
  [21.982327, -159.366805],
  [21.982589, -159.366801],
  [21.982700, -159.366705],
  [21.983723, -159.366496],
  [21.983818, -159.366404],
  [21.984080, -159.366400],
  [21.984471, -159.366203],
  [21.984657, -159.366303],
  [21.984660, -159.366585],
  [21.984750, -159.366805],
  [21.984284, -159.367005],
  [21.983638, -159.367112],
  [21.983259, -159.367306],
  [21.982221, -159.367521],
  [21.982047, -159.367722],
  [21.982048, -159.368209],
  [21.981861, -159.368309],
  [21.981302, -159.368410],
  [21.981267, -159.368170],
  [21.981056, -159.368110],
  [21.980650, -159.368309],
  [21.980000, -159.368418],
  [21.979904, -159.368510],
  [21.979285, -159.368511],
  [21.979159, -159.368610],
  [21.978858, -159.368630],
  [21.978699, -159.369018],
  [21.978718, -159.369240],
  [21.978827, -159.369314],
  [21.979345, -159.369313],
  [21.979345, -159.369413],
  [21.978655, -159.369385],
  [21.978600, -159.369613],
  [21.978466, -159.369644],
  [21.978387, -159.369773],
  [21.978413, -159.370315],
  [21.978321, -159.370315],
  [21.978294, -159.369888],
  [21.978041, -159.369714],
  [21.977972, -159.369341],
  [21.977668, -159.369312],
  [21.977558, -159.369216],
  [21.977235, -159.369213],
  [21.977016, -159.369413],
  [21.976830, -159.369413],
  [21.976784, -159.368860],
  [21.976530, -159.368714],
  [21.976245, -159.368737],
  [21.976175, -159.368855],
  [21.976146, -159.369405],
  [21.976180, -159.370582],
  [21.976302, -159.370714],
  [21.976736, -159.370717],
  [21.976736, -159.371018],
  [21.975991, -159.371018],
  [21.975988, -159.370548],
  [21.975885, -159.370421],
  [21.975610, -159.370428],
  [21.975459, -159.370581],
  [21.975441, -159.370707],
  [21.975618, -159.371018],
  [21.975629, -159.371227],
  [21.975804, -159.371419],
  [21.975811, -159.371613],
  [21.975897, -159.371720],
  [21.975898, -159.372418],
  [21.975711, -159.372924],
  [21.975549, -159.373088],
  [21.975431, -159.373425],
  [21.975338, -159.373425],
  ],
};

export const TOD_PILOT_AREAS: readonly TodAreaPolygon[] = [LIHUE_TOWN_CORE];

/** inside a ring of [lat, lon] pairs (ray casting) */
export function inRing(lat: number, lon: number, ring: TodAreaPolygon["ring"]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
