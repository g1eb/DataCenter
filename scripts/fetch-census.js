// Downloads population and household counts for every ZIP Code Tabulation Area
// in the United States and writes them to public/data/zcta.json, which the game
// reads when a zip code is entered.
//
//   npm run fetch:census            uses CENSUS_API_KEY from .env.local or the environment
//   npm run fetch:census -- 2024    picks another American Community Survey year
//
// Source: US Census Bureau, American Community Survey 5-year estimates.
//   B01003_001E  total population
//   B11001_001E  total households
// The Census API needs a free key: https://api.census.gov/data/key_signup.html

import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const DEFAULT_YEAR = 2023;
const OUT = new URL('../public/data/zcta.json', import.meta.url);

// Census marks a missing estimate with a large negative number.
const estimate = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

// Turns the API's rows ([header], [population, households, zcta], ...) into
// { '90210': [population, households], ... }. Areas with no population estimate are left out.
export function buildTable(rows) {
  const [header, ...body] = rows;
  const pop = header.indexOf('B01003_001E');
  const homes = header.indexOf('B11001_001E');
  const zip = header.indexOf('zip code tabulation area');
  if (pop < 0 || homes < 0 || zip < 0) throw new Error(`Unexpected columns from the Census API: ${header.join(', ')}`);
  const table = {};
  for (const row of body) {
    const population = estimate(row[pop]);
    if (population == null || !/^\d{5}$/.test(row[zip])) continue;
    table[row[zip]] = [population, estimate(row[homes]) ?? 0];
  }
  return table;
}

async function main() {
  try { process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url))); } catch { /* no .env.local: rely on the environment */ }
  const key = process.env.CENSUS_API_KEY;
  if (!key) {
    console.error('Missing CENSUS_API_KEY. Get a free key at https://api.census.gov/data/key_signup.html\nand put CENSUS_API_KEY=your-key in .env.local (see .env.example).');
    process.exit(1);
  }
  const year = Number(process.argv[2]) || DEFAULT_YEAR;
  const url = `https://api.census.gov/data/${year}/acs/acs5?get=B01003_001E,B11001_001E&for=zip%20code%20tabulation%20area:*&key=${encodeURIComponent(key)}`;

  console.log(`Fetching ${year} ACS 5-year estimates for every zip code area…`);
  const res = await fetch(url);
  const text = await res.text();
  let rows;
  try {
    rows = JSON.parse(text);
  } catch {
    // Errors (a bad key, an unknown year) come back as a web page, not JSON.
    console.error(`The Census API answered ${res.status} with something other than data:\n${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)}`);
    process.exit(1);
  }

  const zips = buildTable(rows);
  const count = Object.keys(zips).length;
  if (count < 30000) console.warn(`Only ${count} areas came back; expected about 33,000. Check the result before committing it.`);

  const data = {
    source: `US Census Bureau, American Community Survey 5-year estimates, ${year - 4}–${year}`,
    year,
    fields: ['population', 'households'],
    zips,
  };
  await mkdir(new URL('./', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data));
  const people = Object.values(zips).reduce((sum, [p]) => sum + p, 0);
  console.log(`Wrote ${count.toLocaleString('en-US')} zip code areas, ${people.toLocaleString('en-US')} residents in all, to public/data/zcta.json`);
  if (zips['90210']) console.log(`Check: 90210 has ${zips['90210'][0].toLocaleString('en-US')} residents in ${zips['90210'][1].toLocaleString('en-US')} households.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
