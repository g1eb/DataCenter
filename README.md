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

Population comes from the US Census Bureau's American Community Survey, and the
Census API needs a free key on every request. [Request one](https://api.census.gov/data/key_signup.html),
then:

```sh
cp .env.example .env.local    # and paste the key in
```

Without a key the game still runs, on a placeholder population of 25,000 that the
header labels as such. The key ships in the built JavaScript, so anyone can read
it; Census keys are free and only rate-limited, but do not reuse one you care about.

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
- **Externalities** (`src/game/tiers.js`): wildlife, water, power and residents
  leaving. The per-megawatt constants are rough public ballparks, not measurements.
- **Sprites** (`src/map/sprites.js`): flat pastel isometric SVG, generated in code.

## Next

- Wildlife sprites on the map (herons in the wetland), animated with GSAP
- WebAudio soundscape: reeds, frogs and birds that the hum gradually masks
- Before-and-after slider
