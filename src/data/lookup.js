import { FALLBACK_POPULATION } from '../game/economy.js';

// Population and households for every zip code area, from the US Census Bureau.
// The file is built by `npm run fetch:census` and loaded once, on the first lookup.
//   { source, year, zips: { '90210': [population, households], ... } }
const CENSUS_URL = `${import.meta.env.BASE_URL}data/zcta.json`;
let census;

function loadCensus() {
  census ??= fetch(CENSUS_URL)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => (data?.zips ? data : null))
    // Not generated yet, or offline: the game falls back to a labelled placeholder.
    .catch(() => null);
  return census;
}

// Turns a five-digit zip code into a place the game can start in.
// Throws Error('not-found') for an unknown zip and Error('network') when offline.
export async function lookupZip(zip) {
  let res;
  try {
    res = await fetch(`https://api.zippopotam.us/us/${zip}`);
  } catch {
    throw new Error('network');
  }
  if (res.status === 404) throw new Error('not-found');
  if (!res.ok) throw new Error('network');
  const data = await res.json();
  const spot = data.places?.[0];
  if (!spot) throw new Error('not-found');

  // Zip codes that are only PO boxes or a single building have no Census area of their own.
  const table = await loadCensus();
  const row = table?.zips[zip];
  return {
    zip,
    name: spot['place name'],
    state: spot['state abbreviation'],
    lat: Number(spot.latitude),
    lng: Number(spot.longitude),
    population: row ? row[0] : FALLBACK_POPULATION,
    households: row ? row[1] : null,
    populationEstimated: !row,
    populationSource: row ? table.source : null,
  };
}
