// Flat pastel isometric sprites for the five facilities, drawn as SVG strings
// so they can be dropped straight into map markers and build-bar buttons.
//
// Everything sits on a 100 x 100 ground pad. World (x, y, z) projects to the
// screen with a 30 degree isometric view: x runs down-right, y down-left, z up.

const C = 0.866;
const PAD = 100;
export const PAD_WIDTH = 2 * PAD * C;      // screen width of the pad, in sprite units
const pt = (x, y, z = 0) => [(x - y) * C, (x + y) * 0.5 - z];
const polygon = (pts, fill, attrs = '') =>
  `<polygon points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="${fill}" ${attrs}/>`;

const HALL = { top: '#F6F3EC', left: '#CDD5DC', right: '#B3BEC9' };
const UNIT = { top: '#E4EBEF', left: '#A9C3CC', right: '#93B0BB' };
const YARD = { top: '#F7DDA4', left: '#E3BE7A', right: '#D1A962' };
const TOWER = { top: '#FBFAF6', left: '#DAD6CC', right: '#C6C1B5' };
const STACK = { top: '#E9B3A4', left: '#D69584', right: '#C2806F' };

const ASPHALT = '#CEC6B8';     // the service road, a shade darker than the pad
const LINE = '#F6F1E6';        // paint on the ground

const TRUCK = { top: '#FFFFFF', left: '#E6E9ED', right: '#CFD5DB' };
const CAB = { top: '#E8EEF3', left: '#C6D3DC', right: '#B2C1CC' };
const GREY_TRUCK = { top: '#B4BAC1', left: '#9BA2AA', right: '#8A9199' };
const GREY_CAB = { top: '#C6CBD1', left: '#A9B0B8', right: '#989FA7' };

const CRANE = { top: '#FFDD6B', left: '#F7C331', right: '#E2AC1C', brace: '#B98A12', weight: { top: '#B8BEC4', left: '#9AA2AA', right: '#868E97' } };
const CRATE = { top: '#E9D3B0', left: '#CDB28A', right: '#B89B72' };

// Parked cars: the paint, and the same glass for all of them.
const CARS = ['#F2C84B', '#E2705F', '#646B74', '#79AEE0', '#F5F4F0', '#7CC6A0'];
const GLASS = { top: '#E3EEF4', left: '#BCD0DB', right: '#A8BFCC' };
// A colour for a box's three faces from one paint colour: the top as given, the sides in shade.
const shaded = (hex) => {
  const dim = (by) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, '0')).join('')}`;
  return { top: hex, left: dim(0.86), right: dim(0.76) };
};

const GREEN = '#5FDC93';
const RED = '#FF8A75';
const AMBER = '#FFC857';
const BLUE = '#7FC8FF';
const SCAN_RED = '#FF3B2F';
const SCAN_BLUE = '#3FA9FF';
const FAN = { well: '#6E8792', blades: '#B9CDD4' };
const SOLAR = { glass: '#5478AE', frame: '#A9C4E6' };
const RACK = [GREEN, GREEN, AMBER, GREEN, BLUE, GREEN, RED];     // mostly healthy

function scene() {
  const items = [];
  const all = [];
  const paint = [];     // markings painted on the pad, under everything that stands on it
  const traffic = [];   // trucks on the two roads nearest the viewer, in front of everything
  let road = null;      // { inset, width } of the service road, once there is one
  let n = 0;

  const stripe = (x1, y1, x2, y2, attrs) => {
    const [ax, ay] = pt(x1, y1);
    const [bx, by] = pt(x2, y2);
    return `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" ${attrs}/>`;
  };

  // Buildings are placed through P(), which can pull the whole layout in toward
  // the middle of the pad to leave room round the edge. See fit() below.
  let shrink = 1, margin = 0;
  const P = (x, y, z = 0) => pt(margin + x * shrink, margin + y * shrink, z * shrink);

  const add = (depth, svg, pts) => { items.push({ depth, svg }); all.push(...pts); };

  // `at` turns pad coordinates into screen ones: P for buildings, which fit() may
  // have pulled in from the edge, or pt for things on the road, which it has not.
  function box(x, y, w, d, h, c, z0 = 0, at = P) {
    const top = [at(x, y, z0 + h), at(x + w, y, z0 + h), at(x + w, y + d, z0 + h), at(x, y + d, z0 + h)];
    const left = [at(x, y + d, z0), at(x + w, y + d, z0), at(x + w, y + d, z0 + h), at(x, y + d, z0 + h)];
    const right = [at(x + w, y, z0), at(x + w, y + d, z0), at(x + w, y + d, z0 + h), at(x + w, y, z0 + h)];
    return { svg: polygon(left, c.left) + polygon(right, c.right) + polygon(top, c.top), pts: [...top, ...left, ...right] };
  }

  // A status light: a small square lying flat on one face of a building, so it
  // leans with the wall it is on like everything else in this view.
  //   face   'left'   a wall that runs along x (the long wall of a hall)
  //          'right'  a wall that runs along y (the end wall)
  //          'top'    a roof
  //   pace   how it blinks: '' steadily on and off, 'fast' for the flicker of busy
  //          hardware, 'slow' for a beacon that swells and fades
  //   half   half the length of a side
  const led = (x, y, z, face, color = GREEN, pace = '', half = 1.3) => {
    const corners = face === 'left' ? [P(x - half, y, z - half), P(x + half, y, z - half), P(x + half, y, z + half), P(x - half, y, z + half)]
      : face === 'right' ? [P(x, y - half, z - half), P(x, y + half, z - half), P(x, y + half, z + half), P(x, y - half, z + half)]
        : [P(x - half, y - half, z), P(x + half, y - half, z), P(x + half, y + half, z), P(x - half, y + half, z)];
    const cls = pace ? `dc-led dc-led-${pace}` : 'dc-led';
    return polygon(corners, color, `class="${cls}" style="animation-delay:${(-(n++ * 0.37) % 2.4).toFixed(2)}s"`);
  };

  // A scanner: a dark strip along a wall with a light racing from one end to the
  // other and back. It runs from (x1, y) to (x2, y) at height z, on a wall facing
  // the viewer. The light is drawn at the start; the stylesheet slides it by
  // (--dx, --dy), which is the length of the strip less the light's own length.
  let scanners = 0;
  let cars = 0;         // parked so far, so that each takes the next colour
  const scanner = (x1, x2, y, z, width) => {
    const color = scanners % 2 ? SCAN_BLUE : SCAN_RED;
    const glow = Math.min(7, (x2 - x1) * 0.3);          // length of the lit part
    const [ax, ay] = P(x1, y, z);
    const [bx, by] = P(x2, y, z);
    const [cx, cy] = P(x1 + glow, y, z);
    const [dx, dy] = P(x2 - glow, y, z);
    const f = (v) => v.toFixed(1);
    const seconds = (1.5 + (x2 - x1) / 50 + (scanners % 3) * 0.2).toFixed(2);
    const delay = (-(scanners++ * 0.7) % 3).toFixed(2);
    return `<line x1="${f(ax)}" y1="${f(ay)}" x2="${f(bx)}" y2="${f(by)}" stroke="#39434f" stroke-width="${f(width)}" stroke-linecap="round"/>`
      + `<g class="dc-scan" style="--dx:${f(dx - ax)}px;--dy:${f(dy - ay)}px;animation-duration:${seconds}s;animation-delay:${delay}s">`
      + `<line x1="${f(ax)}" y1="${f(ay)}" x2="${f(cx)}" y2="${f(cy)}" stroke="${color}" stroke-width="${f(width * 2.2)}" stroke-linecap="round" opacity=".35"/>`
      + `<line x1="${f(ax)}" y1="${f(ay)}" x2="${f(cx)}" y2="${f(cy)}" stroke="${color}" stroke-width="${f(width * 0.8)}" stroke-linecap="round"/>`
      + '</g>';
  };

  // A circle lying flat at height z, as this view shows it: an ellipse twice as
  // wide as it is tall.
  const disc = (x, y, z, r, fill) => {
    const [cx, cy] = P(x, y, z);
    return `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(r * shrink * Math.SQRT2 * C).toFixed(2)}" ry="${(r * shrink * Math.SQRT1_2).toFixed(2)}" fill="${fill}"/>`;
  };

  // A row of cooling units on a roof at height z, filling the strip from (x, y)
  // that is w long and d deep. Each is a low box with its fans let into the top.
  const coolers = (x, y, w, d, z) => {
    const count = Math.max(1, Math.floor((w + 2) / 9));
    const pitch = w / count;
    const wide = pitch - 2;
    const fans = Math.max(1, Math.round(d / wide));
    const r = Math.min(wide, d / fans) * 0.36;
    let svg = '';
    for (let i = 0; i < count; i++) {
      const ux = x + i * pitch + 1;
      svg += box(ux, y, wide, d, 2.5, UNIT, z).svg;
      for (let j = 0; j < fans; j++) {
        const fy = y + ((j + 0.5) * d) / fans;
        svg += disc(ux + wide / 2, fy, z + 2.5, r, FAN.well) + disc(ux + wide / 2, fy, z + 2.5, r * 0.45, FAN.blades);
      }
    }
    return svg;
  };

  // Solar panels lying on a roof at height z, in rows that fill the strip from
  // (x, y) that is w long and d deep. Each panel is dark glass with the lines
  // between its cells showing.
  const solar = (x, y, w, d, z) => {
    const gap = 1.2;
    const cols = Math.max(1, Math.floor((w + gap) / 8));
    const rows = Math.max(1, Math.floor((d + gap) / 6));
    const wide = (w - (cols - 1) * gap) / cols;
    const deep = (d - (rows - 1) * gap) / rows;
    const seam = `stroke="${SOLAR.frame}" stroke-width="${(0.35 * shrink).toFixed(2)}"`;
    const line = (a, b) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" ${seam}/>`;
    let svg = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = x + c * (wide + gap), py = y + r * (deep + gap), pz = z + 0.4;
        svg += polygon([P(px, py, pz), P(px + wide, py, pz), P(px + wide, py + deep, pz), P(px, py + deep, pz)], SOLAR.glass)
          + line(P(px + wide / 2, py, pz), P(px + wide / 2, py + deep, pz))
          + line(P(px, py + deep / 2, pz), P(px + wide, py + deep / 2, pz));
      }
    }
    return svg;
  };

  const steam = (x, y, z) => {
    const [cx, cy] = P(x, y, z);
    return [0, 1, 2].map((i) => `<circle class="dc-steam" style="animation-delay:${-(i + (n++ % 3) * 0.4)}s" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#fff"/>`).join('');
  };

  // A line between two points on screen.
  const strut = (a, b, color, width) =>
    `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${color}" stroke-width="${(width * shrink).toFixed(2)}" stroke-linecap="round"/>`;

  return {
    // A yellow tower crane, there while the facility is new. Its mast stands at
    // (x, y) and its jib reaches `reach` back over the buildings behind it. A
    // trolley runs out along the jib and lowers a crate to `lands`, the height of
    // the roof under it, then hauls up and comes back.
    //   after   draw it after everything with a depth up to this, for a crane that
    //           stands in front of some buildings and behind others
    // The stylesheet does the moving: it slides the trolley by (--dx, --dy),
    // stretches the cable from its short length to its full one, and drops the
    // crate by --drop. It also only shows the crane on a facility that has been
    // built, and takes it away once the work is done.
    crane(x, y, { height = 46, reach = 40, lands = 21, after = Infinity } = {}) {
      const s = 3;                  // the mast is this wide and deep
      const mid = x + s / 2;
      const f = (v) => v.toFixed(1);
      // The jib and what hangs under it are behind the mast, so they are drawn first.
      const jib = box(mid - 0.75, y - reach, 1.5, reach, 1.5, CRANE, height).svg;
      const tail = reach * 0.3;     // the short arm on the other side, with the counterweight
      const counter = box(mid - 0.75, y + s, 1.5, tail, 1.5, CRANE, height).svg
        + box(mid - 1.5, y + s + tail - 5, 3, 5, 3, CRANE.weight, height - 3).svg;
      const mast = box(x, y, s, s, height, CRANE).svg;
      // Cross-bracing up the two faces of the mast that can be seen.
      let braces = '';
      const bays = Math.round(height / 6);
      for (let i = 0; i < bays; i++) {
        const lo = (i * height) / bays, hi = ((i + 1) * height) / bays;
        braces += i % 2
          ? strut(P(x, y + s, lo), P(x + s, y + s, hi), CRANE.brace, 0.45) + strut(P(x + s, y + s, lo), P(x + s, y, hi), CRANE.brace, 0.45)
          : strut(P(x + s, y + s, lo), P(x, y + s, hi), CRANE.brace, 0.45) + strut(P(x + s, y, lo), P(x + s, y + s, hi), CRANE.brace, 0.45);
      }
      const cab = box(x - 0.6, y - 0.6, s + 1.2, s + 1.2, 3, CRANE, height + 1.5).svg;
      const peak = box(mid - 0.75, y + s / 2 - 0.75, 1.5, 1.5, 7, CRANE, height + 4.5).svg;
      const apex = P(mid, y + s / 2, height + 11.5);
      const ties = strut(apex, P(mid, y - reach * 0.85, height + 1.5), CRANE.brace, 0.4) + strut(apex, P(mid, y + s + tail - 2, height + 1.5), CRANE.brace, 0.4);

      // The trolley, drawn at the near end of its run.
      const near = y - reach * 0.3, far = y - reach * 0.92;
      const under = height - 1;                       // where the cable leaves the trolley
      const short = (under - lands) * 0.25;           // cable paid out while the crate is carried
      const crate = 2.6;
      const [tx, ty] = P(mid, near, under);
      const [ux, uy] = P(mid, far, under);
      const full = (under - lands - crate) * shrink;  // the cable at its longest, in screen units
      const wire = 0.45 * shrink;
      const hoist = `<g class="dc-trolley" style="--dx:${f(ux - tx)}px;--dy:${f(uy - ty)}px">`
        + `<rect class="dc-cable" x="${(tx - wire / 2).toFixed(2)}" y="${f(ty)}" width="${wire.toFixed(2)}" height="${f(full)}" fill="${CRANE.brace}"/>`
        + `<g class="dc-load" style="--drop:${f(full - (short - crate) * shrink)}px">${box(mid - crate / 2, near - crate / 2, crate, crate, crate, CRATE, under - short).svg}</g>`
        + box(mid - 1.2, near - 1.6, 2.4, 3.2, 1, CRANE.weight, under).svg
        + '</g>';

      items.push({ depth: after, svg: `<g class="dc-crane">${hoist}${jib}${mast}${braces}${counter}${cab}${peak}${ties}</g>` });
    },
    // A server hall: long box, a tinted window band, cooling units and solar panels on the roof, and status lights.
    hall(x, y, w, d, h = 20) {
      const body = box(x, y, w, d, h, HALL);
      const band = polygon([P(x, y + d, h * 0.45), P(x + w, y + d, h * 0.45), P(x + w, y + d, h * 0.7), P(x, y + d, h * 0.7)], '#8FC3D3');
      // The roof: a row of cooling units along the back, solar panels over the rest.
      const rim = 2.5;                                      // bare roof left round the edge
      const cooled = (d - 2 * rim) * 0.4;                   // how deep the row of cooling units is
      const roof = coolers(x + rim, y + rim, w - 2 * rim, cooled, h)
        + solar(x + rim, y + rim + cooled + 2.5, w - 2 * rim, d - 2 * rim - cooled - 2.5, h);
      // The end wall: two arrays of status lights, one above the other, each two
      // rows that run the width of the wall. The upper array is all green; the
      // lower has the odd amber one.
      const edge = 3;                                       // bare wall left at either side
      let lights = '';
      const step = 3;                                       // from one light to the next
      const rows = [0, step, 2 * step + 2, 3 * step + 2];       // heights, with a gap between the arrays
      const bottom = h * 0.5 - rows[3] / 2;
      const across = Math.max(2, Math.floor((d - 2 * edge) / step) + 1);   // lights in a row
      const first = y + d / 2 - ((across - 1) * step) / 2;
      const seed = Math.round(x * 3 + y * 5);               // so no two halls blink alike
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < across; c++) {
          const amber = r < 2 && (c * 2 + r * 3 + seed) % 5 < 2;
          const pace = (c + r * 2 + seed) % 4 === 0 ? 'fast' : '';
          lights += led(x + w, first + c * step, bottom + rows[r], 'right', amber ? AMBER : GREEN, pace, 1.05);
        }
      }
      // The long wall: a row of rack lights flickering under the window band.
      const racks = Math.max(3, Math.floor(w / 8));
      for (let i = 0; i < racks; i++) lights += led(x + ((i + 0.5) * w) / racks, y + d, h * 0.24, 'left', RACK[(i + Math.round(x + y)) % RACK.length], i % 3 === 1 ? 'fast' : '', 1);
      // Above the window band: the scanner, sweeping the length of the hall.
      const scan = scanner(x + 3, x + w - 3, y + d, h * 0.86, 1.5 * shrink);
      add(x + y + w + d, body.svg + band + scan + roof + lights, [...body.pts, P(x, y, h + 3)]);
    },
    // Substation or generator yard.
    yard(x, y, w, d, h = 8) {
      const b = box(x, y, w, d, h, YARD);
      const lights = led(x + w, y + d / 2, h * 0.6, 'right', RED) + led(x + w * 0.25, y + d, h * 0.55, 'left', AMBER, 'fast', 1.1) + led(x + w * 0.75, y + d, h * 0.55, 'left', AMBER, '', 1.1);
      add(x + y + w + d, b.svg + lights, b.pts);
    },
    // Cooling tower with drifting steam.
    tower(x, y, s, h = 22) {
      const b = box(x, y, s, s, h, TOWER);
      // A red beacon on the corner of the rim nearest the viewer, so aircraft can see it.
      const beacon = led(x + s - 2, y + s - 2, h, 'top', RED, 'slow', 1.7);
      add(x + y + 2 * s, b.svg + beacon + steam(x + s / 2, y + s / 2, h + 3), [...b.pts, P(x + s / 2, y + s / 2, h + 22)]);
    },
    // Gas plant: a block with two stacks.
    plant(x, y, w, d, h = 14) {
      const b = box(x, y, w, d, h, HALL);
      const s1 = box(x + w * 0.2, y + d * 0.3, 5, 5, 20, STACK, h);
      const s2 = box(x + w * 0.6, y + d * 0.3, 5, 5, 20, STACK, h);
      const beacons = led(x + w * 0.2 + 2.5, y + d * 0.3 + 2.5, h + 20, 'top', RED, 'slow', 1.7) + led(x + w * 0.6 + 2.5, y + d * 0.3 + 2.5, h + 20, 'top', RED, 'slow', 1.7)
        + led(x + w, y + d * 0.5, h * 0.5, 'right', AMBER, 'fast', 1.1) + led(x + w * 0.3, y + d, h * 0.4, 'left', GREEN, '', 1.1) + led(x + w * 0.7, y + d, h * 0.4, 'left', AMBER, 'fast', 1.1);
      add(x + y + w + d, b.svg + s1.svg + s2.svg + beacons + steam(x + w * 0.2 + 2.5, y + d * 0.3 + 2.5, h + 23) + steam(x + w * 0.6 + 2.5, y + d * 0.3 + 2.5, h + 23), [...b.pts, ...s1.pts, ...s2.pts, P(x + w * 0.2, y + d * 0.3, h + 42)]);
    },
    // Shrinks everything built after this call so it stands `space` units in from
    // every edge of the pad: room for a road round a layout that would otherwise fill it.
    fit(space) {
      margin = space;
      shrink = (PAD - 2 * space) / PAD;
    },
    // A service road round the edge of the pad. It runs right up to the pad's
    // edges at the same place on every pad, so when two facilities of a kind
    // stand side by side their roads join into one.
    ringRoad(inset = 8, width = 8) {
      road = { inset, width };
      const a = inset - width / 2, b = inset + width / 2;
      for (const [lo, hi] of [[a, b], [PAD - b, PAD - a]]) {
        paint.push(polygon([pt(0, lo), pt(PAD, lo), pt(PAD, hi), pt(0, hi)], ASPHALT));
        paint.push(polygon([pt(lo, 0), pt(hi, 0), pt(hi, PAD), pt(lo, PAD)], ASPHALT));
      }
      // Centre lines. A line across the pad is exactly 100 long, and a dash and its
      // gap take 10, so the dashes carry on unbroken from one pad to the next.
      const dashes = `stroke="${LINE}" stroke-width="0.9" stroke-dasharray="6 4" stroke-dashoffset="-2"`;
      for (const at of [inset, PAD - inset]) {
        paint.push(stripe(0, at, PAD, at, dashes));
        paint.push(stripe(at, 0, at, PAD, dashes));
      }
    },
    // A small truck that drives the length of one of the two roads nearest the
    // viewer: `side` is 'left' or 'right', `direction` 1 or -1. It keeps to its
    // own side of the centre line. It is drawn where it sets off; the stylesheet
    // fades it in, slides it slowly by (--dx, --dy) to the far end, and fades it out.
    //   grey      a grey truck, not a white one
    //   follows   the number of an earlier truck (0 for the first) that uses the same
    //             lane: this one keeps its pace and sets off half a lap behind it,
    //             so the two never meet
    truck(side, direction = 1, { grey = false, follows = null } = {}) {
      const body = grey ? GREY_TRUCK : TRUCK, front = grey ? GREY_CAB : CAB;
      const lane = road.width / 2;
      const wide = lane * 0.6, long = wide * 2.4, tall = wide * 1.1, cab = long * 0.3;
      const centre = PAD - road.inset;
      const across = (direction > 0 ? centre : centre - lane) + (lane - wide) / 2;
      const from = direction > 0 ? 1 : PAD - long - 1;
      const to = direction > 0 ? PAD - long - 1 : 1;
      // The cab leads. Each part runs from `a` for `length` along the road.
      const parts = direction > 0
        ? [[from, long - cab, tall, body], [from + long - cab, cab, tall * 0.8, front]]
        : [[from, cab, tall * 0.8, front], [from + cab, long - cab, tall, body]];
      // Along the left road the truck's length is in x; along the right road, in y.
      const place = (a, length, h, c) => (side === 'left' ? box(a, across, length, wide, h, c, 0, pt) : box(across, a, wide, length, h, c, 0, pt));
      const start = side === 'left' ? pt(from, across) : pt(across, from);
      const end = side === 'left' ? pt(to, across) : pt(across, to);
      const k = follows ?? traffic.length;
      const seconds = 22 + (k % 3) * 5;
      const delay = -((k * 7.3 + (side === 'left' ? 0 : 4) + (follows == null ? 0 : seconds / 2)) % seconds);
      traffic.push(`<g class="dc-truck" style="--dx:${(end[0] - start[0]).toFixed(1)}px;--dy:${(end[1] - start[1]).toFixed(1)}px;animation-duration:${seconds}s;animation-delay:${delay.toFixed(1)}s">${parts.map((p) => place(...p).svg).join('')}</g>`);
    },
    // A row of parking bays: a back line from (x, y) running `length` along the
    // x or y axis, with a divider every `bay` units reaching `depth` out from it.
    // `parked` lists the bays with a car in them, counting from 0 at (x, y).
    parking(x, y, length, depth, along = 'x', bay = 5, parked = []) {
      const solid = `stroke="${LINE}" stroke-width="0.8" stroke-linecap="round"`;
      const count = Math.round(length / bay);
      if (along === 'x') {
        paint.push(stripe(x, y, x + length, y, solid));
        for (let i = 0; i <= count; i++) paint.push(stripe(x + (i * length) / count, y, x + (i * length) / count, y + depth, solid));
      } else {
        paint.push(stripe(x, y, x, y + length, solid));
        for (let i = 0; i <= count; i++) paint.push(stripe(x, y + (i * length) / count, x + depth, y + (i * length) / count, solid));
      }
      // The cars: a body and a smaller cabin on top, nose in, each a different colour.
      const each = length / count;
      const wide = each * 0.62, long = depth - 2.4;
      for (const i of parked) {
        const paintwork = shaded(CARS[(cars++) % CARS.length]);
        const centre = (i + 0.5) * each;
        // The car's footprint: its width runs along the row, its length into the bay.
        const [cx, cy, cw, cd] = along === 'x' ? [x + centre - wide / 2, y + 1, wide, long] : [x + 1, y + centre - wide / 2, long, wide];
        const body = box(cx, cy, cw, cd, 1.5, paintwork, 0, pt);
        const cabin = along === 'x'
          ? box(cx + cw * 0.12, cy + cd * 0.22, cw * 0.76, cd * 0.5, 1.1, GLASS, 1.5, pt)
          : box(cx + cw * 0.22, cy + cd * 0.12, cw * 0.5, cd * 0.76, 1.1, GLASS, 1.5, pt);
        items.push({ depth: cx + cy + cw + cd, svg: body.svg + cabin.svg });
      }
    },
    render() {
      const pad = [pt(0, 0), pt(PAD, 0), pt(PAD, PAD), pt(0, PAD)];
      const curb = [pt(0, PAD), pt(PAD, PAD), pt(PAD, PAD, -3), pt(0, PAD, -3)];
      const curb2 = [pt(PAD, 0), pt(PAD, PAD), pt(PAD, PAD, -3), pt(PAD, 0, -3)];
      all.push(...pad, ...curb, ...curb2);
      const xs = all.map((p) => p[0]);
      const ys = all.map((p) => p[1]);
      const minX = Math.min(...xs) - 2, minY = Math.min(...ys) - 2;
      const w = Math.max(...xs) + 2 - minX, h = Math.max(...ys) + 2 - minY;
      const body = items.sort((a, b) => a.depth - b.depth).map((i) => i.svg).join('');
      const ground = polygon(curb, '#BFB6A6') + polygon(curb2, '#ADA493') + polygon(pad, '#DDD6C9', 'stroke="#C9C0B0" stroke-width="1"') + paint.join('');
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(1)} ${minY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" aria-hidden="true">${ground}${body}${traffic.join('')}</svg>`;
      return { markup, minX, minY, w, h };
    },
  };
}

const LAYOUTS = {
  edge(s) {
    s.ringRoad();
    s.parking(27, 73, 46, 9, 'x', 5, [1, 4, 5, 7]);       // in front of the hall
    s.parking(79, 29, 38, 7, 'y', 5, [2, 5]);             // down its side
    s.truck('left');
    s.truck('right', -1, { grey: true });
    s.hall(24, 26, 52, 44, 18);
    s.crane(47, 83.5, { reach: 44, lands: 18.4 });
  },
  colo(s) {
    s.ringRoad();
    s.parking(18, 63, 45, 9, 'x', 5, [0, 3, 6]);          // in front of the hall, beside the generator yard
    s.parking(18, 76, 45, 9, 'x', 5, [1, 2, 5, 7]);
    s.truck('left');
    s.truck('right', -1);
    s.truck('left', -1, { grey: true });
    s.hall(16, 22, 68, 38, 20);
    s.yard(66, 72, 18, 14);
    s.crane(40, 72.5, { reach: 40, lands: 20.4, after: 150 });      // in front of the hall, behind the yard
  },
  hyper(s) {
    s.ringRoad(5, 6);
    s.truck('left');
    s.truck('right');
    s.truck('right', -1, { grey: true });
    s.fit(9);
    s.hall(8, 6, 84, 28);
    s.hall(8, 42, 84, 28);
    s.yard(10, 80, 26, 12);
    s.tower(60, 78, 16);
    s.crane(45, 96, { height: 50, reach: 44, lands: 20.4 });         // out in front, working on the nearer hall
  },
  ultra(s) {
    s.ringRoad(5, 6);
    s.truck('left');
    s.truck('right', -1);
    s.truck('left', -1);
    s.truck('right', 1, { grey: true });
    s.fit(9);
    s.hall(5, 5, 42, 32);
    s.hall(53, 5, 42, 32);
    s.hall(5, 43, 42, 32);
    s.hall(53, 43, 42, 32);
    s.yard(6, 82, 28, 12);
    s.tower(48, 81, 14);
    s.tower(72, 81, 14);
    s.crane(38, 96, { height: 50, reach: 44, lands: 20.4 });
  },
  giga(s) {
    s.ringRoad(5, 6);
    s.truck('left');
    s.truck('right');
    s.truck('left', -1);
    s.truck('right', -1);
    s.truck('left', 1, { grey: true, follows: 0 });     // every lane is taken: share the first truck's
    s.fit(9);
    for (const y of [4, 38]) for (const x of [4, 36.5, 69]) s.hall(x, y, 27, 28, 22);
    s.plant(5, 74, 36, 20);
    s.tower(50, 78, 13, 24);
    s.tower(67, 78, 13, 24);
    s.tower(84, 78, 13, 24);
    s.crane(44, 96, { height: 54, reach: 50, lands: 22.4 });
  },
};

const cache = {};

// { markup, minX, minY, w, h } in sprite units. The centre of the pad is at (0, 50).
export function sprite(tierId) {
  if (!cache[tierId]) {
    const s = scene();
    LAYOUTS[tierId](s);
    cache[tierId] = s.render();
  }
  return cache[tierId];
}
