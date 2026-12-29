# Data Center Tycoon

A satirical tycoon game about what data centers cost the places they are built in.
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
  leaving. The per-megawatt constants are rough public ballparks, not measurements.
- **Sound** (`src/audio/`): everything is generated in the browser with the Web
  Audio API; there are no audio files. Wind, surf, songbirds and gulls play until
  you build. Each megawatt adds transformer hum and fan roar and takes birdsong
  away, with equipment alarms beeping more often. Placing a facility plays a
  whoosh, a thud and reversing trucks, then the neighbors' cars driving off.
- **Sprites** (`src/map/sprites.js`): flat pastel isometric SVG, generated in code.

## Next

- Wildlife sprites on the map (herons in the wetland), animated with GSAP
- Sound that depends on where you are looking: louder hum near a facility
- Before-and-after slider
