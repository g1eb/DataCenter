import { FALLBACK_POPULATION } from '../game/economy.js';

// American Community Survey 5-year estimates, table B01003 (total population),
// by ZIP Code Tabulation Area. The Census API needs a free key on every request.
const ACS_YEAR = 2023;
const CENSUS_KEY = import.meta.env.VITE_CENSUS_API_KEY;

async function fetchPopulation(zip) {
  if (!CENSUS_KEY) return null;
  const url = `https://api.census.gov/data/${ACS_YEAR}/acs/acs5?get=NAME,B01003_001E&for=zip%20code%20tabulation%20area:${zip}&key=${encodeURIComponent(CENSUS_KEY)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const rows = await res.json();            // [[headers], [name, population, zcta]]
  const population = Number(rows?.[1]?.[1]);
  return Number.isFinite(population) && population > 0 ? population : null;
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

  const population = await fetchPopulation(zip).catch(() => null);
  return {
    zip,
    name: spot['place name'],
    state: spot['state abbreviation'],
    lat: Number(spot.latitude),
    lng: Number(spot.longitude),
    population: population ?? FALLBACK_POPULATION,
    populationEstimated: population == null,
  };
}
