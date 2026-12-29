// The five facilities, smallest to largest. Money is in game dollars.
//   radius      footprint drawn on the map, in metres (compressed so the map stays playable)
//   acres       habitat counted as paved
//   wildlife    animals displaced on average ground; scaled by the kind of land
//   exodus      share of the zip code's residents who eventually leave when it is built beside homes
export const TIERS = [
  { id: 'edge',  name: 'Edge Node',         mw: 1,    cost: 10e6,  income: 0.25e6, radius: 60,  acres: 1,    wildlife: 6,    exodus: 0.005 },
  { id: 'colo',  name: 'Colo Hall',         mw: 10,   cost: 120e6, income: 2e6,    radius: 100, acres: 8,    wildlife: 30,   exodus: 0.02 },
  { id: 'hyper', name: 'Hyperscale Campus', mw: 100,  cost: 1.5e9, income: 18e6,   radius: 170, acres: 60,   wildlife: 160,  exodus: 0.07 },
  { id: 'ultra', name: 'Ultra Campus',      mw: 500,  cost: 18e9,  income: 150e6,  radius: 280, acres: 300,  wildlife: 700,  exodus: 0.18 },
  { id: 'giga',  name: 'Giga Site',         mw: 1500, cost: 100e9, income: 1.2e9,  radius: 440, acres: 1000, wildlife: 2500, exodus: 0.4 },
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

// Figures behind the consequences panel. They are national averages applied to
// every facility, not measurements of any real one; the About dialog lists the sources.

// Cooling water. Lawrence Berkeley National Laboratory's 2016 United States Data
// Center Energy Usage Report put the average US data center at 1.8 litres of water
// per kilowatt-hour of site energy. A megawatt running all day is 24,000 kWh.
// Evaporative cooling uses several times more; closed-loop liquid cooling far less.
const LITRES_PER_KWH = 1.8;
const LITRES_PER_GALLON = 3.785;
export const GALLONS_PER_MW_DAY = Math.round((LITRES_PER_KWH * 24000) / LITRES_PER_GALLON / 100) * 100;   // 11,400

// Household water. EPA WaterSense: the average American family uses more than
// 300 gallons a day at home.
export const GALLONS_PER_HOME_DAY = 300;

// Electricity. US Energy Information Administration: the average residential
// customer bought 10,791 kWh in 2022. A megawatt drawn all year is 8,760,000 kWh,
// which assumes the facility runs at its full rated power around the clock.
const KWH_PER_HOME_YEAR = 10791;
export const HOMES_PER_MW = Math.round((1000 * 8760) / KWH_PER_HOME_YEAR);   // 812

// Only used to guess a home count where the Census has none for a zip code.
export const PEOPLE_PER_HOME = 2.5;
