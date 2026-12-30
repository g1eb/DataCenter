// Reads the land under a prospective building site straight from the map tiles
// that are already drawn, so no extra data has to be downloaded.

// Style layers that mean "people are here".
const POPULATED = ['building', 'building-top', 'landuse-residential', 'landuse-commercial', 'landuse-industrial', 'landuse-hospital', 'landuse-school', 'landuse-cemetery', 'landuse-railway', 'aeroway-area'];
const WATER = ['water', 'water-intermittent'];
// Style layers that mean "nobody lives here", mapped to the kinds in game/tiers.js.
const NATURE_LAYERS = {
  'pastel-wetland': 'wetland',
  'pastel-protected-park': 'reserve',
  'landcover-wood': 'forest',
  'landcover-grass-park': 'park',
  'landcover-grass': 'grass',
  'landcover-sand': 'sand',
};
// When several kinds overlap (a wetland inside a reserve), the first one here wins.
const NATURE_ORDER = ['wetland', 'forest', 'reserve', 'park', 'sand', 'grass'];

const RINGS = [150, 300, 600, 1000, 1600];   // metres searched for the nearest homes
const DIRECTIONS = 12;

const M_PER_DEG = 111320;

export function offset(lngLat, east, north) {
  return {
    lng: lngLat.lng + east / (M_PER_DEG * Math.cos((lngLat.lat * Math.PI) / 180)),
    lat: lngLat.lat + north / M_PER_DEG,
  };
}

// The map is always shown from this one angle, and the facilities are drawn to
// match it, so "left of" and "in front of" mean the same thing everywhere.
//
// The tilt is the true isometric one, the angle the facilities themselves are
// drawn from, so a pad is a square on the ground with its corners pointing up,
// down, left and right on screen. The turn puts that square's sides along
// Manhattan's street grid, whose avenues run 29 degrees east of north: pads
// there sit flush with the blocks and with the edges of Central Park.
export const VIEW = { bearing: -16, pitch: (Math.atan(Math.SQRT2) * 180) / Math.PI };   // 54.74 degrees
const TURN = (VIEW.bearing * Math.PI) / 180;
const SQUASH = Math.cos((VIEW.pitch * Math.PI) / 180);     // how much the tilt flattens distance up the screen

// Where `b` appears relative to `a` on screen: [right, up], in metres at ground scale.
export function onScreen(a, b) {
  const east = (b.lng - a.lng) * M_PER_DEG * Math.cos((a.lat * Math.PI) / 180);
  const north = (b.lat - a.lat) * M_PER_DEG;
  return [east * Math.cos(TURN) - north * Math.sin(TURN), (east * Math.sin(TURN) + north * Math.cos(TURN)) * SQUASH];
}

// A facility's footprint is the pad it is drawn on: a diamond `radius` metres
// from its centre to its left and right corners, and this share of that to its
// top and bottom corners (the 30 degree isometric view the sprites use).
export const PAD_ASPECT = 0.5 / 0.866;

// Do two pads cover any of the same ground? Pads that only share an edge or a
// corner do not: that is what lets them be laid out in neat rows.
export function padsOverlap(a, radiusA, b, radiusB) {
  const [right, up] = onScreen(a, b);
  const reach = radiusA + radiusB;
  return Math.abs(right) / reach + Math.abs(up) / (reach * PAD_ASPECT) < 0.99;
}

// The facility whose pad is under a point on the map, or null. Where pads meet,
// the one nearest the viewer wins, as it is the one drawn on top.
export function facilityAt(lngLat, centers, tierById) {
  let found = null;
  let lowest = Infinity;
  for (const c of centers) {
    const [right, up] = onScreen(c, lngLat);
    const radius = tierById[c.tierId].radius;
    if (Math.abs(right) / radius + Math.abs(up) / (radius * PAD_ASPECT) > 1) continue;
    const height = onScreen(lngLat, c)[1];      // how far up the screen its centre is
    if (height < lowest) { lowest = height; found = c; }
  }
  return found;
}

// The order to draw facilities in so that nearer ones cover farther ones:
// ids from the top of the screen (farthest) to the bottom (nearest).
export function drawOrder(centers) {
  if (!centers.length) return [];
  const up = (c) => onScreen(centers[0], c)[1];
  return [...centers].sort((a, b) => up(b) - up(a)).map((c) => c.id);
}

// How close, as a share of the new facility's radius, the cursor has to be to a
// tidy spot beside a neighbour before the facility jumps to it.
const SNAP_WITHIN = 0.45;

// Nudges a building site so it lines up with what is already there. Beside each
// existing facility there are eight tidy spots: four sharing an edge with it and
// four touching it corner to corner. If the cursor is near one that is free, the
// site moves there; otherwise it stays under the cursor.
export function snapToNeighbours(lngLat, tier, centers, tierById) {
  let best = null;
  let bestDistance = tier.radius * SNAP_WITHIN;
  for (const c of centers) {
    const reach = tier.radius + tierById[c.tierId].radius;
    const [right, up] = onScreen(c, lngLat);
    const rise = reach * PAD_ASPECT;
    const spots = [[reach / 2, rise / 2], [reach / 2, -rise / 2], [-reach / 2, rise / 2], [-reach / 2, -rise / 2], [reach, 0], [-reach, 0], [0, rise], [0, -rise]];
    for (const [x, y] of spots) {
      const distance = Math.hypot(right - x, up - y);
      if (distance >= bestDistance) continue;
      const spot = fromScreen(c, x, y);
      // A spot is only tidy if nothing else is in the way there.
      if (centers.some((o) => padsOverlap(spot, tier.radius, o, tierById[o.tierId].radius))) continue;
      best = spot;
      bestDistance = distance;
    }
  }
  return best || { lng: lngLat.lng, lat: lngLat.lat };
}

// The reverse: the point that appears `right` and `up` of `a` on screen.
export function fromScreen(a, right, up) {
  const away = up / SQUASH;
  return offset(a, right * Math.cos(TURN) + away * Math.sin(TURN), -right * Math.sin(TURN) + away * Math.cos(TURN));
}

// Remembers where the buildings are, so the distance from a site to the nearest
// homes can be measured from the map's data, not from what happens to be on
// screen. Buildings are noted on a coarse grid as the map loads them, and stay
// noted, so a site is worth the same however the map is panned or zoomed.
const CELL = 50;                 // metres across one square of the grid
const OFFSET = 2 ** 20;          // keeps grid coordinates positive so two fit in one number

export function createHomeIndex() {
  const cells = new Set();
  let widen = null;              // metres per degree of longitude here, which depends on the latitude

  const column = (lng) => Math.floor((lng * widen) / CELL);
  const row = (lat) => Math.floor((lat * M_PER_DEG) / CELL);
  const key = (cx, cy) => (cx + OFFSET) * 2 * OFFSET + (cy + OFFSET);

  return {
    get size() { return cells.size; },
    // Start afresh for a new neighbourhood at latitude `lat`.
    clear(lat) {
      cells.clear();
      widen = lat == null ? null : M_PER_DEG * Math.cos((lat * Math.PI) / 180);
    },

    // Note every corner of every building outline in `features` (GeoJSON polygons).
    add(features) {
      for (const f of features) {
        const g = f.geometry;
        const outlines = g?.type === 'Polygon' ? [g.coordinates[0]] : g?.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0]) : [];
        for (const outline of outlines) {
          for (const [lng, lat] of outline || []) {
            widen ??= M_PER_DEG * Math.cos((lat * Math.PI) / 180);
            cells.add(key(column(lng), row(lat)));
          }
        }
      }
    },

    // Metres from `lngLat` to the nearest noted building, or null if none is within `reach`.
    nearest(lngLat, reach) {
      if (!cells.size) return null;
      const x = (lngLat.lng * widen) / CELL, y = (lngLat.lat * M_PER_DEG) / CELL;     // in squares
      const cx = Math.floor(x), cy = Math.floor(y);
      let best = Infinity;
      // Search outward one ring of squares at a time, stopping once no farther ring could be closer.
      for (let r = 0; r <= Math.ceil(reach / CELL) && (r - 1) * CELL < best; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dy = -r; dy <= r; dy++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            if (!cells.has(key(cx + dx, cy + dy))) continue;
            best = Math.min(best, Math.hypot(cx + dx + 0.5 - x, cy + dy + 0.5 - y) * CELL);
          }
        }
      }
      return best <= reach ? best : null;
    },
  };
}

// `homes` is a createHomeIndex() that the caller keeps filled from the map's data.
export function createInspector(map, homes) {
  const present = (ids) => ids.filter((id) => map.getLayer(id));
  const populated = present(POPULATED);
  const all = present([...POPULATED, ...WATER, ...Object.keys(NATURE_LAYERS)]);
  const canvas = map.getCanvas();

  const inView = (p) => p.x >= 0 && p.y >= 0 && p.x <= canvas.clientWidth && p.y <= canvas.clientHeight;

  // 'populated' | 'water' | a nature kind | 'open', or null when off screen.
  function kindAt(lngLat) {
    const p = map.project(lngLat);
    if (!inView(p)) return null;
    const ids = new Set(map.queryRenderedFeatures(p, { layers: all }).map((f) => f.layer.id));
    if (populated.some((id) => ids.has(id))) return 'populated';
    if (WATER.some((id) => ids.has(id))) return 'water';
    const kinds = new Set([...ids].map((id) => NATURE_LAYERS[id]));
    return NATURE_ORDER.find((k) => kinds.has(k)) || 'open';
  }

  function nearestHomes(lngLat) {
    if (homes?.size) return homes.nearest(lngLat, RINGS[RINGS.length - 1]);
    // Before any building data has been noted, fall back to probing what is drawn on screen.
    for (const r of RINGS) {
      for (let i = 0; i < DIRECTIONS; i++) {
        const a = (i / DIRECTIONS) * 2 * Math.PI;
        const p = map.project(offset(lngLat, Math.cos(a) * r, Math.sin(a) * r));
        if (inView(p) && map.queryRenderedFeatures(p, { layers: populated }).length) return r;
      }
    }
    return null;
  }

  // Can `tier` be built with its centre at `lngLat`?
  // -> { ok, reason?, nature?, distance?, replaces? }
  //    distance: metres to the nearest homes, or null
  //    replaces: ids of smaller facilities under the footprint, which the new one tears down
  return function inspect(lngLat, tier, centers, tierById) {
    const replaces = [];
    for (const c of centers) {
      const other = tierById[c.tierId];
      if (!padsOverlap(lngLat, tier.radius, c, other.radius)) continue;
      if (other.cost >= tier.cost) return { ok: false, reason: 'overlap' };
      replaces.push(c.id);
    }
    // Look at the land under the pad itself: its centre, then its corners, the
    // middles of its edges and four points halfway in.
    const r = tier.radius * 0.96;
    const h = r * PAD_ASPECT;
    const samples = [[0, 0], [r, 0], [-r, 0], [0, h], [0, -h], [r / 2, h / 2], [-r / 2, h / 2], [r / 2, -h / 2], [-r / 2, -h / 2], [r / 2, 0], [-r / 2, 0], [0, h / 2], [0, -h / 2]]
      .map(([right, up]) => fromScreen(lngLat, right, up));
    const kinds = samples.map(kindAt).filter(Boolean);
    if (kinds.includes('populated')) return { ok: false, reason: 'populated' };
    const wet = kinds.filter((k) => k === 'water').length;
    if (kinds[0] === 'water' || wet > kinds.length / 3) return { ok: false, reason: 'water' };

    const tally = {};
    for (const k of kinds) if (k !== 'water') tally[k] = (tally[k] || 0) + 1;
    // Any real habitat under the footprint counts, even when bare ground is the majority.
    const nature = Object.keys(tally).filter((k) => k !== 'open').sort((a, b) => tally[b] - tally[a])[0] || 'open';
    return { ok: true, nature, distance: nearestHomes(lngLat), replaces };
  };
}
