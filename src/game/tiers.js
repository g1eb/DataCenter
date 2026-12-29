// The five facilities, smallest to largest. Money is in game dollars.
//   radius      footprint drawn on the map, in metres (compressed so the map stays playable)
//   acres       habitat counted as paved
//   wildlife    animals displaced on average ground; scaled by the kind of land
//   exodus      share of the zip code's residents who eventually leave
//   reach       radius of the greyed-out "people are leaving" zone, in metres
export const TIERS = [
  { id: 'edge',  name: 'Edge Node',         mw: 1,    cost: 10e6,  income: 0.25e6, radius: 60,  acres: 1,    wildlife: 6,    exodus: 0.002, reach: 220 },
  { id: 'colo',  name: 'Colo Hall',         mw: 10,   cost: 120e6, income: 2e6,    radius: 100, acres: 8,    wildlife: 30,   exodus: 0.008, reach: 350 },
  { id: 'hyper', name: 'Hyperscale Campus', mw: 100,  cost: 1.5e9, income: 18e6,   radius: 170, acres: 60,   wildlife: 160,  exodus: 0.03,  reach: 600 },
  { id: 'ultra', name: 'Ultra Campus',      mw: 500,  cost: 18e9,  income: 150e6,  radius: 280, acres: 300,  wildlife: 700,  exodus: 0.09,  reach: 1000 },
  { id: 'giga',  name: 'Giga Site',         mw: 1500, cost: 200e9, income: 1.2e9,  radius: 440, acres: 1000, wildlife: 2500, exodus: 0.2,   reach: 1600 },
];

export const TIER_BY_ID = Object.fromEntries(TIERS.map((t) => [t.id, t]));

// Kinds of land a facility can go on, and how much wildlife each holds
// relative to plain grass.
export const NATURE = {
  wetland: { label: 'Wetland',        weight: 1.6 },
  forest:  { label: 'Forest',         weight: 1.3 },
  reserve: { label: 'Nature reserve', weight: 1.4 },
  park:    { label: 'Public park',    weight: 1.1 },
  grass:   { label: 'Grassland',      weight: 1.0 },
  sand:    { label: 'Beach and dunes', weight: 0.7 },
  open:    { label: 'Open land',      weight: 0.4 },
};

// Rough public ballparks used for the impact panel. They are illustrative,
// not measurements of any real facility; see the About dialog.
export const GALLONS_PER_MW_DAY = 5300;      // evaporative cooling, order of magnitude
export const GALLONS_PER_HOME_DAY = 300;     // typical US household
export const HOMES_PER_MW = 830;             // 1 MW running all year vs. an average US home
export const PEOPLE_PER_HOME = 2.5;
