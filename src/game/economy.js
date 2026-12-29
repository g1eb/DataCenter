import { TIERS, TIER_BY_ID, NATURE, GALLONS_PER_MW_DAY, GALLONS_PER_HOME_DAY, HOMES_PER_MW, PEOPLE_PER_HOME } from './tiers.js';

export const START_MONEY = 12e6;
export const FALLBACK_POPULATION = 25000;
const COST_GROWTH = 1.15;        // each facility of a kind costs 15% more than the last
const NEAR = 150;                // metres: as close to homes as the grid hookup gets cheaper
const REMOTE_EXODUS = 1 / 3;     // share of a facility's exodus that still happens when it is far from homes
const FAR = 1600;                // metres: beyond this, infrastructure eats most of the margin

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// More people in the zip code means more customers: everything earns more.
export function popFactor(population) {
  return clamp(0.6 + Math.log10(Math.max(population, 1000) / 1000), 0.6, 3);
}

// 2x right next to homes, 0.5x far from them. `distance` is metres to the
// nearest populated block, or null when none is in range.
export function proximityFactor(distance) {
  if (distance == null) return 0.5;
  const t = Math.log(clamp(distance, NEAR, FAR) / NEAR) / Math.log(FAR / NEAR);
  return 2 - 1.5 * t;
}

export function incomeFor(tier, population, distance) {
  return tier.income * popFactor(population) * proximityFactor(distance);
}

export function costOf(tier, owned = 0) {
  return Math.round(tier.cost * COST_GROWTH ** owned);
}

// A tier unlocks once the player has ever held its price, so the amount shown
// on a locked tier is also what the first one costs.
export function isUnlocked(tier, peak) {
  return tier === TIERS[0] || peak >= tier.cost;
}

export const initialState = {
  phase: 'intro',            // intro | playing | ended
  place: null,               // { zip, name, state, lat, lng, population, households, populationEstimated, populationSource }
  money: START_MONEY,
  peak: START_MONEY,
  earned: 0,
  spent: 0,
  seconds: 0,
  selected: 'edge',
  centers: [],               // { id, tierId, lng, lat, income, nature, distance, paid }
  nextId: 1,
  counts: {},
  wildlife: 0,
  acres: 0,
  mw: 0,
  exodusTarget: 0,           // residents who will leave, given what is built
  residentsLeft: 0,          // residents who have left so far
};

export function incomePerSecond(state) {
  return state.centers.reduce((sum, c) => sum + c.income, 0);
}

export function reducer(state, action) {
  switch (action.type) {
    case 'start':
      return { ...initialState, phase: 'playing', place: action.place };

    case 'select':
      return { ...state, selected: action.tierId };

    case 'place': {
      if (state.phase !== 'playing') return state;
      const tier = TIER_BY_ID[action.tierId];
      if (!tier) return state;
      const owned = state.counts[tier.id] || 0;
      const cost = costOf(tier, owned);
      // Smaller facilities under the new footprint are torn down and their price refunded.
      const replaced = state.centers.filter((c) => action.replaces?.includes(c.id));
      if (replaced.some((c) => TIER_BY_ID[c.tierId].cost >= tier.cost)) return state;
      const refund = replaced.reduce((sum, c) => sum + c.paid, 0);
      if (state.money + refund < cost || !isUnlocked(tier, state.peak)) return state;
      const { population } = state.place;
      const nature = NATURE[action.nature] ? action.nature : 'open';
      const closeness = (proximityFactor(action.distance) - 0.5) / 1.5;   // 0 far .. 1 next door
      const center = {
        id: state.nextId,
        tierId: tier.id,
        lng: action.lng,
        lat: action.lat,
        nature,
        distance: action.distance,
        paid: cost,
        income: incomeFor(tier, population, action.distance),
        wildlife: Math.round(tier.wildlife * NATURE[nature].weight),
        exodus: Math.round(population * tier.exodus * (REMOTE_EXODUS + (1 - REMOTE_EXODUS) * closeness)),
      };
      const counts = { ...state.counts, [tier.id]: owned + 1 };
      for (const c of replaced) counts[c.tierId] -= 1;
      return {
        ...state,
        money: state.money + refund - cost,
        spent: state.spent + cost - refund,
        centers: [...state.centers.filter((c) => !replaced.includes(c)), center],
        nextId: state.nextId + 1,
        counts,
        // The money comes back. The animals and the neighbors do not.
        wildlife: state.wildlife + center.wildlife,
        acres: state.acres + tier.acres - replaced.reduce((sum, c) => sum + TIER_BY_ID[c.tierId].acres, 0),
        mw: state.mw + tier.mw - replaced.reduce((sum, c) => sum + TIER_BY_ID[c.tierId].mw, 0),
        exodusTarget: Math.min(population, state.exodusTarget + center.exodus),
      };
    }

    // Tears one facility down and hands back what was paid for it.
    case 'remove': {
      if (state.phase !== 'playing') return state;
      const center = state.centers.find((c) => c.id === action.id);
      if (!center) return state;
      const tier = TIER_BY_ID[center.tierId];
      return {
        ...state,
        money: state.money + center.paid,
        spent: state.spent - center.paid,
        centers: state.centers.filter((c) => c !== center),
        counts: { ...state.counts, [tier.id]: state.counts[tier.id] - 1 },
        // As when a bigger facility replaces it: the land, the power and the water
        // are given up, but the animals and the neighbors do not come back.
        acres: state.acres - tier.acres,
        mw: state.mw - tier.mw,
      };
    }

    case 'tick': {
      if (state.phase !== 'playing') return state;
      const income = incomePerSecond(state);
      const money = state.money + income;
      // People do not leave overnight: close a tenth of the gap each second.
      const gap = state.exodusTarget - state.residentsLeft;
      const residentsLeft = gap > 0 ? state.residentsLeft + Math.max(1, Math.round(gap * 0.1)) : state.residentsLeft;
      // The game goes on after the last resident has left: it only ends when the player cashes out.
      return { ...state, money, earned: state.earned + income, peak: Math.max(state.peak, money), seconds: state.seconds + 1, residentsLeft: Math.min(residentsLeft, state.exodusTarget) };
    }

    case 'end':
      return state.phase === 'playing' ? { ...state, phase: 'ended' } : state;

    // Back from the final report to the same game, exactly as it was left.
    case 'resume':
      return state.phase === 'ended' ? { ...state, phase: 'playing' } : state;

    case 'reset':
      return initialState;

    default:
      return state;
  }
}

// Everything the impact panel and the final report show.
export function impacts(state) {
  const population = state.place?.population || 0;
  const gallons = state.mw * GALLONS_PER_MW_DAY;
  return {
    wildlife: state.wildlife,
    acres: state.acres,
    mw: state.mw,
    gallonsPerDay: gallons,
    waterHomes: Math.round(gallons / GALLONS_PER_HOME_DAY),
    powerHomes: state.mw * HOMES_PER_MW,
    // The Census household count when there is one; otherwise a guess from the population.
    localHomes: state.place?.households ?? Math.round(population / PEOPLE_PER_HOME),
    residentsLeft: state.residentsLeft,
    population,
  };
}
