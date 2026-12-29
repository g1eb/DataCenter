# Build a Data Center

[![Build a Data Center: an isometric data center campus on a pastel map of wetland, creek and coast](public/social-preview.png)](https://data-center.build/)

**[data-center.build](https://data-center.build/)**

A satirical game about what data centers cost the places they are built in.
Enter a US zip code, and the game hands you its real map: build on the open land,
get paid more the closer you build to people, and watch the panel that keeps the
score your balance sheet leaves out.

Nothing built in the game is a real proposal. It is a what-if, meant to make the
trade visible before the real planning meeting, not after.

## Development

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev      # local dev server with hot reload
npm run build    # production build in dist/
npm test         # game-rule tests
```

## Deploying

The site is published with GitHub Pages from the `gh-pages` branch:

```sh
npm run deploy   # builds, then pushes dist/ to the gh-pages branch
```

The first run creates the `gh-pages` branch; there is nothing to set up by hand
in git. Each run replaces the branch with the new build, so nothing on it should
be edited directly. `public/CNAME` travels with every build and tells GitHub Pages
the site lives at `data-center.build`, and `public/404.html` is the page shown for
any address that does not exist.

One-time setup on GitHub and at the domain registrar:

1. Repository **Settings → Pages**: source "Deploy from a branch", branch `gh-pages`, folder `/ (root)`.
2. DNS for `data-center.build`: the `A` records GitHub lists for an apex domain,
   and a `CNAME` record for `www` pointing at `g1eb.github.io`. The current addresses are in
   [GitHub's custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
3. Back in **Settings → Pages**, tick "Enforce HTTPS" once the certificate is issued.

### Census population

The resident and household counts come from the US Census Bureau's American
Community Survey, bundled as `public/data/zcta.json` so the game never calls the
Census while you play. To build or refresh that file:

1. [Request a free Census API key](https://api.census.gov/data/key_signup.html).
2. `cp .env.example .env.local` and paste the key in.
3. `npm run fetch:census` (or `npm run fetch:census -- 2024` for another survey year).
4. Commit `public/data/zcta.json`.

The key is only used by that script; it is not part of the built game. Zip codes
that are only PO boxes or a single building have no Census area, and until the
file exists no zip code has one: the game then runs on a placeholder of 25,000
residents and labels it as such.

## How it works

- **Map**: MapLibre GL with OpenFreeMap tiles and the style in `public/styles/pastel-tycoon.json`.
- **Where you can build** (`src/map/classify.js`): the game reads the land under the
  cursor from the tiles already on screen. Buildings and residential, commercial or
  industrial land are off limits; wetland, forest, parks, reserves, sand and open
  ground are fair game.
- **Money** (`src/game/economy.js`): each facility pays every second. Income scales
  up with the zip code's population and with how close the site is to homes.
  Each purchase of a tier raises its price by 15%; bigger tiers unlock as your
  budget grows.
- **Consequences** (`src/game/tiers.js`): wildlife, water, power and residents
  leaving. See [Where the numbers come from](#where-the-numbers-come-from).
- **Sound** (`src/audio/`): everything is generated in the browser with the Web
  Audio API; there are no audio files. Wind, surf, songbirds and gulls play until
  you build. Each megawatt adds transformer hum and fan roar and takes birdsong
  away, with equipment alarms beeping more often. Placing a facility plays a
  whoosh, a thud and reversing trucks, then the neighbors' cars driving off.
- **Sprites** (`src/map/sprites.js`): flat pastel isometric SVG, generated in code.

## Where the numbers come from

| Figure | Value in the game | Source |
|---|---|---|
| Residents and homes in a zip code | The estimate for that zip code area: total population (table B01003) and total households (B11001) | [US Census Bureau, American Community Survey 5-year estimates](https://www.census.gov/data/developers/data-sets/acs-5year.html), 2019–2023 by default |
| Water for cooling | 11,400 gallons a day per megawatt | Lawrence Berkeley National Laboratory's 2016 *United States Data Center Energy Usage Report*: an average of 1.8 litres per kWh of site energy, [as reported by Data Center Dynamics](https://www.datacenterdynamics.com/en/opinions-data-center-dcd-industry-views-comment/an-industry-in-transition-1-data-center-water-use/). 1.8 L × 24,000 kWh ÷ 3.785 L per gallon |
| Water a home uses | 300 gallons a day | [EPA WaterSense](https://www.epa.gov/watersense/how-we-use-water): the average American family uses more than 300 gallons a day at home |
| Power a home uses | 812 homes per megawatt | [US Energy Information Administration](https://www.eia.gov/tools/faqs/faq.php?id=97&t=3): the average residential customer bought 10,791 kWh in 2022. 8,760,000 kWh in a megawatt-year ÷ 10,791 |

What to keep in mind when quoting them:

- They are national averages applied to every facility. Water in particular varies
  enormously: evaporative cooling can use several times the average, closed-loop
  liquid cooling far less, and the water used to generate the electricity is not
  counted at all.
- The power comparison assumes a facility draws its full rated power around the clock.
- **Wildlife displaced and neighbors gone are not measurements.** They are made up
  for the game, scaled by the size of the facility, the kind of land and how close
  it is to homes. The shares are in `src/game/tiers.js`.
- Where the Census has no area for a zip code, the game uses a placeholder of
  25,000 residents and guesses homes at 2.5 people each, and labels both.

## Search and sharing

The tags in `index.html` assume the site lives at `https://data-center.build/`:
the canonical address, the link preview tags and the structured data all name it,
as do `public/robots.txt` and `public/sitemap.xml`. Change all of them together if
the site moves.

The card shown when a link is shared is `public/social-preview.png` (1200 × 630).
Its artwork is `scripts/social-preview.html`; the comment at the top of that file
says how to redraw it.

## Next

- Wildlife sprites on the map (herons in the wetland), animated with GSAP
- Sound that depends on where you are looking: louder hum near a facility
- Before-and-after slider
