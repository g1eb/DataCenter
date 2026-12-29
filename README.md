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

The site is built into the `gh-pages` branch and served to visitors by our own
nginx server, which fetches the files from GitHub Pages and caches them:

```
visitor → nginx at data-center.build → g1eb.github.io/DataCenter/ (GitHub Pages)
```

To publish a new version:

```sh
npm run deploy   # builds, then pushes dist/ to the gh-pages branch
```

The first run creates the `gh-pages` branch; there is nothing to set up by hand
in git. Each run replaces the branch with the new build, so nothing on it should
be edited directly. nginx keeps pages for up to ten minutes, so a new version can
take that long to show.

Things to know about this arrangement:

- **No custom domain on GitHub.** The repository's Settings → Pages must have the
  custom domain field empty, and there must be no `CNAME` file in the build.
  With either one set, GitHub redirects `g1eb.github.io/DataCenter/` to
  `data-center.build`, which is nginx, which asks GitHub again: an endless loop.
- **The repository name is part of the address** nginx fetches from. Renaming the
  repository means changing `/DataCenter/` in the nginx configuration too.
- **Error pages.** `public/404.html` is served by GitHub Pages for addresses that
  do not exist. `scripts/server/errors/429.html` (too many requests) and `50x.html`
  (GitHub unreachable) are served by nginx itself and are copied to the server by
  hand, to `/var/www/data-center-errors/`.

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
