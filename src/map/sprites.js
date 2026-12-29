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

const GREEN = '#5FDC93';
const RED = '#FF8A75';
const AMBER = '#FFC857';
const BLUE = '#7FC8FF';
const SCAN_RED = '#FF3B2F';
const SCAN_BLUE = '#3FA9FF';
const RACK = [GREEN, GREEN, AMBER, GREEN, BLUE, GREEN, RED];     // mostly healthy

function scene() {
  const items = [];
  const all = [];
  const paint = [];     // markings painted on the pad, under everything that stands on it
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

  function box(x, y, w, d, h, c, z0 = 0) {
    const top = [P(x, y, z0 + h), P(x + w, y, z0 + h), P(x + w, y + d, z0 + h), P(x, y + d, z0 + h)];
    const left = [P(x, y + d, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + h), P(x, y + d, z0 + h)];
    const right = [P(x + w, y, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + h), P(x + w, y, z0 + h)];
    return { svg: polygon(left, c.left) + polygon(right, c.right) + polygon(top, c.top), pts: [...top, ...left, ...right] };
  }

  // A status light. `pace` is how it blinks: '' steadily on and off, 'fast' for
  // the flicker of busy hardware, 'slow' for a beacon that swells and fades.
  const led = (x, y, z, color = GREEN, pace = '', r = 1.5) => {
    const [cx, cy] = P(x, y, z);
    const cls = pace ? `dc-led dc-led-${pace}` : 'dc-led';
    return `<circle class="${cls}" style="animation-delay:${(-(n++ * 0.37) % 2.4).toFixed(2)}s" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${color}"/>`;
  };

  // A scanner: a dark strip along a wall with a light racing from one end to the
  // other and back. It runs from (x1, y) to (x2, y) at height z, on a wall facing
  // the viewer. The light is drawn at the start; the stylesheet slides it by
  // (--dx, --dy), which is the length of the strip less the light's own length.
  let scanners = 0;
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

  const steam = (x, y, z) => {
    const [cx, cy] = P(x, y, z);
    return [0, 1, 2].map((i) => `<circle class="dc-steam" style="animation-delay:${-(i + (n++ % 3) * 0.4)}s" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#fff"/>`).join('');
  };

  return {
    // A server hall: long box, a tinted window band, rooftop chillers and status lights.
    hall(x, y, w, d, h = 20) {
      const body = box(x, y, w, d, h, HALL);
      const band = polygon([P(x, y + d, h * 0.45), P(x + w, y + d, h * 0.45), P(x + w, y + d, h * 0.7), P(x, y + d, h * 0.7)], '#8FC3D3');
      let roof = '';
      const units = Math.max(1, Math.floor(w / 14));
      for (let i = 0; i < units; i++) roof += box(x + 4 + i * ((w - 8) / units), y + d * 0.25, Math.min(7, w / units - 3), d * 0.5, 3, UNIT, h).svg;
      // The end wall: a panel of four status lights.
      let lights = led(x + w, y + d * 0.3, h * 0.6) + led(x + w, y + d * 0.7, h * 0.6, RED)
        + led(x + w, y + d * 0.3, h * 0.3, AMBER, 'fast', 1.2) + led(x + w, y + d * 0.7, h * 0.3, GREEN, 'fast', 1.2);
      // The long wall: a row of rack lights flickering under the window band.
      const racks = Math.max(3, Math.floor(w / 8));
      for (let i = 0; i < racks; i++) lights += led(x + ((i + 0.5) * w) / racks, y + d, h * 0.24, RACK[(i + Math.round(x + y)) % RACK.length], i % 3 === 1 ? 'fast' : '', 1.1);
      // Above the window band: the scanner, sweeping the length of the hall.
      const scan = scanner(x + 3, x + w - 3, y + d, h * 0.86, 1.5 * shrink);
      add(x + y + w + d, body.svg + band + scan + roof + lights, [...body.pts, P(x, y, h + 3)]);
    },
    // Substation or generator yard.
    yard(x, y, w, d, h = 8) {
      const b = box(x, y, w, d, h, YARD);
      const lights = led(x + w, y + d / 2, h * 0.6, RED) + led(x + w * 0.25, y + d, h * 0.55, AMBER, 'fast', 1.2) + led(x + w * 0.75, y + d, h * 0.55, AMBER, '', 1.2);
      add(x + y + w + d, b.svg + lights, b.pts);
    },
    // Cooling tower with drifting steam.
    tower(x, y, s, h = 22) {
      const b = box(x, y, s, s, h, TOWER);
      // A red beacon on the rim, so aircraft can see it.
      const beacon = led(x + s, y + s, h, RED, 'slow', 1.8);
      add(x + y + 2 * s, b.svg + beacon + steam(x + s / 2, y + s / 2, h + 3), [...b.pts, P(x + s / 2, y + s / 2, h + 22)]);
    },
    // Gas plant: a block with two stacks.
    plant(x, y, w, d, h = 14) {
      const b = box(x, y, w, d, h, HALL);
      const s1 = box(x + w * 0.2, y + d * 0.3, 5, 5, 20, STACK, h);
      const s2 = box(x + w * 0.6, y + d * 0.3, 5, 5, 20, STACK, h);
      const beacons = led(x + w * 0.2 + 5, y + d * 0.3 + 5, h + 20, RED, 'slow', 1.8) + led(x + w * 0.6 + 5, y + d * 0.3 + 5, h + 20, RED, 'slow', 1.8)
        + led(x + w, y + d * 0.5, h * 0.5, AMBER, 'fast', 1.2) + led(x + w * 0.3, y + d, h * 0.4, GREEN, '', 1.2) + led(x + w * 0.7, y + d, h * 0.4, AMBER, 'fast', 1.2);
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
    // A row of parking bays: a back line from (x, y) running `length` along the
    // x or y axis, with a divider every `bay` units reaching `depth` out from it.
    parking(x, y, length, depth, along = 'x', bay = 5) {
      const solid = `stroke="${LINE}" stroke-width="0.8" stroke-linecap="round"`;
      const count = Math.round(length / bay);
      if (along === 'x') {
        paint.push(stripe(x, y, x + length, y, solid));
        for (let i = 0; i <= count; i++) paint.push(stripe(x + (i * length) / count, y, x + (i * length) / count, y + depth, solid));
      } else {
        paint.push(stripe(x, y, x, y + length, solid));
        for (let i = 0; i <= count; i++) paint.push(stripe(x, y + (i * length) / count, x + depth, y + (i * length) / count, solid));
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
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(1)} ${minY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" aria-hidden="true">${ground}${body}</svg>`;
      return { markup, minX, minY, w, h };
    },
  };
}

const LAYOUTS = {
  edge(s) {
    s.ringRoad();
    s.parking(27, 73, 46, 9);              // in front of the hall
    s.parking(79, 29, 38, 7, 'y');         // down its side
    s.hall(24, 26, 52, 44, 18);
  },
  colo(s) {
    s.ringRoad();
    s.parking(18, 63, 45, 9);              // in front of the hall, beside the generator yard
    s.parking(18, 76, 45, 9);
    s.hall(16, 22, 68, 38, 20);
    s.yard(66, 72, 18, 14);
  },
  hyper(s) {
    s.ringRoad(5, 6);
    s.fit(9);
    s.hall(8, 6, 84, 28);
    s.hall(8, 42, 84, 28);
    s.yard(10, 80, 26, 12);
    s.tower(60, 78, 16);
  },
  ultra(s) {
    s.ringRoad(5, 6);
    s.fit(9);
    s.hall(5, 5, 42, 32);
    s.hall(53, 5, 42, 32);
    s.hall(5, 43, 42, 32);
    s.hall(53, 43, 42, 32);
    s.yard(6, 82, 28, 12);
    s.tower(48, 81, 14);
    s.tower(72, 81, 14);
  },
  giga(s) {
    s.ringRoad(5, 6);
    s.fit(9);
    for (const y of [4, 38]) for (const x of [4, 36.5, 69]) s.hall(x, y, 27, 28, 22);
    s.plant(5, 74, 36, 20);
    s.tower(50, 78, 13, 24);
    s.tower(67, 78, 13, 24);
    s.tower(84, 78, 13, 24);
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
