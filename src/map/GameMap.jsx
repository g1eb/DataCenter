import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { TIER_BY_ID, NATURE } from '../game/tiers.js';
import { money, distance, count } from '../game/format.js';
import { proximityFactor } from '../game/economy.js';
import { sprite, PAD_WIDTH } from './sprites.js';
import { createHomeIndex, createInspector, drawOrder, facilityAt, fromScreen, snapToNeighbours, PAD_ASPECT, VIEW } from './classify.js';

const STYLE_URL = `${import.meta.env.BASE_URL}styles/pastel-tycoon.json`;
// Manhattan's Upper West Side, 10024, beside Central Park: the default zip code,
// until the player picks their own.
const START_VIEW = { center: [-73.9764, 40.7864], zoom: 14.5 };
// A new neighbourhood nearer than this is glided to. Anything further is cut to:
// the map cannot zoom out to cross the distance quickly, so a glide from New York
// to Los Angeles would crawl over every street in between.
const GLIDE_WITHIN = 5000;      // metres

const REFUSALS = {
  populated: 'Voters live here. Too expensive.',
  water: 'Open water. Not yet.',
  overlap: 'Already built on. Only something bigger can replace it.',
};

// What tearing down the facilities with these ids pays back.
const refundFor = (centers, ids) => centers.reduce((sum, c) => (ids.includes(c.id) ? sum + c.paid : sum), 0);

// Fills the tooltip: an optional income figure, then lines of text, then, for a
// site picked by tap, the buttons that build there or let go of it.
// It is called every second as the budget changes, so it leaves the tooltip
// alone when nothing in it has changed: rebuilding a button under a finger
// that is halfway through pressing it would lose the press.
function label(el, rate, lines, buttons = false) {
  const text = lines.filter(Boolean);
  const signature = JSON.stringify([rate, text, buttons]);
  if (el.dataset.signature === signature) return;
  el.dataset.signature = signature;
  el.replaceChildren();
  if (rate) {
    const big = document.createElement('strong');
    big.className = 'dc-label-rate';
    big.textContent = rate;
    el.appendChild(big);
  }
  for (const line of text) {
    const row = document.createElement('span');
    row.textContent = line;
    el.appendChild(row);
  }
  if (buttons) {
    const row = document.createElement('span');
    row.className = 'dc-label-actions';
    row.innerHTML = '<button type="button" class="dc-build">Build here</button><button type="button" class="dc-cancel" aria-label="Cancel">✕</button>';
    el.appendChild(row);
  }
}

// A marker element: a zero-size anchor holding the footprint outline and the artwork,
// both positioned around the anchor so the pad's centre sits on the map point.
function spriteElement(tierId, className) {
  const el = document.createElement('div');
  el.className = `dc ${className}`;
  el.dataset.tier = tierId;
  // The outline is the pad's own diamond, so what lights up is exactly the ground the facility takes.
  el.innerHTML = `<svg class="dc-ring" viewBox="-100 -100 200 200" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,-100 100,0 0,100 -100,0" /></svg><div class="dc-art">${sprite(tierId).markup}</div>`;
  return el;
}

// How many pixels a metre across the screen takes up at this spot. The tilted
// map is drawn in perspective, so this is larger near the bottom of the view
// than near the top, and the facilities have to shrink and grow with it.
function pixelsPerMetre(map, lngLat) {
  const a = map.project(lngLat);
  const b = map.project(fromScreen(lngLat, 100, 0));
  return Math.hypot(b.x - a.x, b.y - a.y) / 100;
}

function sizeElement(el, map, lngLat) {
  const tier = TIER_BY_ID[el.dataset.tier];
  const art = sprite(tier.id);
  const radiusPx = tier.radius * pixelsPerMetre(map, lngLat);
  const scale = (2 * radiusPx) / PAD_WIDTH;
  const artEl = el.querySelector('.dc-art');
  artEl.style.width = `${art.w * scale}px`;
  artEl.style.height = `${art.h * scale}px`;
  artEl.style.left = `${art.minX * scale}px`;
  artEl.style.top = `${(art.minY - 50) * scale}px`;
  const ring = el.querySelector('.dc-ring');
  ring.style.width = `${2 * radiusPx}px`;
  ring.style.height = `${2 * radiusPx * PAD_ASPECT}px`;
  ring.style.left = `${-radiusPx}px`;
  ring.style.top = `${-radiusPx * PAD_ASPECT}px`;
  // Where a tooltip can go: just below the pad's front corner, or just above the rooftops.
  el.dataset.below = radiusPx * PAD_ASPECT + 10;
  el.dataset.above = (art.minY - 50) * scale - 8;
}

// Places the tooltip under the facility and centred on it, then nudges it back
// inside the map if that would run it off an edge: sideways near the left or
// right, and up above the facility when there is no room left below.
// `tip` is laid over the map, not inside it, so its position is in the map's own pixels.
function fitLabel(tip, el, map, lngLat) {
  const edge = 8;
  const box = map.getContainer().getBoundingClientRect();
  const at = map.project(lngLat);
  const width = tip.offsetWidth, height = tip.offsetHeight;
  const left = Math.min(Math.max(at.x - width / 2, edge), Math.max(edge, box.width - edge - width));
  // It can sit over the build bar if it has to, but goes above the facility first when there is room.
  const bar = document.querySelector('.build-bar')?.getBoundingClientRect();
  const floor = (bar ? bar.top - box.top : box.height) - edge;
  const below = at.y + Number(el.dataset.below), above = at.y + Number(el.dataset.above) - height;
  // Above, it may rise over the header as far as the top of the screen: on a short
  // screen, such as a phone held sideways, there is nowhere else for it to go.
  const ceiling = edge - box.top;
  const top = below + height > floor && above >= ceiling ? above : Math.min(below, box.height - edge - height);
  tip.style.left = `${left}px`;
  tip.style.top = `${Math.max(ceiling, top)}px`;
}

// Props:
//   place     where to centre the map, or null before a zip code is entered
//   active    true while the game is running
//   tier      the facility under the cursor, or null
//   cost      what that facility costs right now
//   money     the player's budget
//   centers   facilities already built
//   quote     (tier, distance) => income per second
//   onPlace   ({ tierId, lng, lat, nature, distance, replaces }) => void
//   onRemove  (center id) => void
export default function GameMap(props) {
  const container = useRef(null);
  const live = useRef(props);
  live.current = props;
  const api = useRef(null);

  useEffect(() => {
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE_URL,
      ...START_VIEW,
      // One fixed angle: the facilities are drawn for it, so the map may pan and zoom but not turn or tilt.
      pitch: VIEW.pitch,
      bearing: VIEW.bearing,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      // The map data is at its most detailed from zoom 14 in, and identical at every zoom
      // past that. Stopping there means what counts as a building, and so what a site
      // earns, never changes as the player zooms.
      minZoom: 14,
      maxZoom: 17,
      attributionControl: { compact: true },
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

    const placed = new Map();     // center id -> Marker
    let inspect = null;
    const homes = createHomeIndex();
    let unread = true;            // map data has arrived that the index has not seen yet
    let ghost = null;
    // The tooltip for the site under the cursor. It lives beside the map, not in
    // it, so it can show over the panels and the build bar that cover the map's edges.
    const ghostLabel = document.createElement('div');
    ghostLabel.className = 'dc-label';
    ghostLabel.dataset.state = 'hidden';
    // Its buttons are the only part of a site that can be pressed. Presses on them are
    // kept from everything underneath.
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'dblclick']) {
      ghostLabel.addEventListener(type, (e) => { if (e.target.closest('button')) e.stopPropagation(); });
    }
    ghostLabel.addEventListener('click', (e) => {
      if (!e.target.closest('button')) return;
      e.stopPropagation();
      if (e.target.closest('.dc-build')) buildChosen();
      else letGo();
    });
    container.current.parentElement.appendChild(ghostLabel);
    let pointer = null;           // where the mouse is, in pixels: the site follows it
    let chosen = null;            // on a touch screen, the site picked by a first tap, waiting for a second
    let lastTouch = -Infinity;    // when a finger last came down, to tell taps from mouse clicks
    let frame = 0;

    const resizeAll = () => {
      for (const marker of placed.values()) sizeElement(marker.getElement(), map, marker.getLngLat());
      if (ghost) sizeElement(ghost.getElement(), map, ghost.getLngLat());
    };

    const hideGhost = () => {
      if (ghost) ghost.getElement().dataset.state = 'hidden';
      ghostLabel.dataset.state = 'hidden';
    };

    const refreshGhost = () => {
      frame = 0;
      const { active, tier, cost, money: budget, centers, quote } = live.current;
      if (!active) chosen = null;
      if (!active || !tier || !(chosen || pointer) || !inspect) return hideGhost();
      // The site picked by a tap, or else the one under the cursor, pulled into line
      // with its neighbours when it is close to them.
      const lngLat = chosen || snapToNeighbours(map.unproject(pointer), tier, centers, TIER_BY_ID);
      if (!ghost || ghost.getElement().dataset.tier !== tier.id) {
        ghost?.remove();
        const el = spriteElement(tier.id, 'dc-ghost');
        ghost = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
      }
      ghost.setLngLat(lngLat);
      const el = ghost.getElement();
      sizeElement(el, map, lngLat);
      const info = inspect(lngLat, tier, centers, TIER_BY_ID);
      const refund = info.ok ? refundFor(centers, info.replaces) : 0;
      if (!info.ok) {
        el.dataset.state = 'bad';
        label(ghostLabel, null, [REFUSALS[info.reason]]);
      } else if (budget + refund < cost) {
        el.dataset.state = 'poor';
        label(ghostLabel, null, [`Need ${money(cost - refund)}`]);
      } else {
        // What this exact spot would pay, large and in the header's gold, then why:
        // the land, how far the nearest homes are, and what that distance does to the income.
        el.dataset.state = 'ok';
        const homes = info.distance == null ? 'far from any homes' : `homes ${distance(info.distance)} away`;
        const why = `${NATURE[info.nature].label} · ${homes} · location ×${proximityFactor(info.distance).toFixed(1)}`;
        const swap = info.replaces.length ? `Replaces ${info.replaces.length} smaller · ${money(refund)} back` : null;
        label(ghostLabel, `+${money(quote(tier, info.distance))}/s`, [why, swap], Boolean(chosen));
      }
      ghostLabel.dataset.state = el.dataset.state;
      fitLabel(ghostLabel, el, map, lngLat);
    };

    const scheduleGhost = () => { if (!frame) frame = requestAnimationFrame(refreshGhost); };

    const syncCenters = (centers) => {
      const ids = new Set(centers.map((c) => c.id));
      for (const [id, marker] of placed) if (!ids.has(id)) { marker.remove(); placed.delete(id); }
      for (const c of centers) {
        if (placed.has(c.id)) continue;
        const el = spriteElement(c.tierId, 'dc-built');
        const float = document.createElement('div');
        float.className = 'dc-float';
        float.textContent = `−${count(c.wildlife)} animals · −${count(c.exodus)} neighbors`;
        float.addEventListener('animationend', () => float.remove());
        el.appendChild(float);
        const marker = new maplibregl.Marker({ element: el }).setLngLat([c.lng, c.lat]).addTo(map);
        sizeElement(el, map, c);
        placed.set(c.id, marker);
      }
      // Stack them back to front, whatever order they were built in, so a facility
      // nearer the viewer always covers the one behind it.
      drawOrder(centers).forEach((id, i) => { placed.get(id).getElement().style.zIndex = String(i + 1); });
      scheduleGhost();
    };

    map.on('style.load', () => {
      inspect = createInspector(map, homes);
      scheduleGhost();
    });

    // Note the buildings in each batch of map data once it has finished loading.
    map.on('sourcedata', (e) => { if (e.sourceId === 'openmaptiles' && e.tile) unread = true; });
    map.on('idle', () => {
      if (!unread) return;
      unread = false;
      homes.add(map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' }));
      scheduleGhost();
    });

    // Touch screens have no hover, so placing takes two steps there: a tap picks a
    // site and shows what it would pay, and a button in the tooltip builds. A finger also sets off
    // the browser's stand-in mouse events a moment later; those are told apart by time.
    const fromTouch = () => performance.now() - lastTouch < 800;
    // Noted for a finger anywhere on the page, before anything else sees it, so it
    // is also known for presses on the tooltip's buttons, which never reach the map.
    const noteTouch = () => { lastTouch = performance.now(); };
    window.addEventListener('touchstart', noteTouch, { capture: true, passive: true });

    map.on('mousemove', (e) => {
      if (fromTouch()) return;
      chosen = null;
      pointer = e.point;
      scheduleGhost();
    });
    map.on('mouseout', () => { if (!chosen) { pointer = null; hideGhost(); } });
    map.on('move', () => { resizeAll(); scheduleGhost(); });

    // Builds `tier` at `site` if it can be built there and paid for. Says whether it did.
    const build = (site) => {
      const { tier, cost, money: budget, centers, onPlace } = live.current;
      const info = inspect(site, tier, centers, TIER_BY_ID);
      if (!info.ok || budget + refundFor(centers, info.replaces) < cost) return false;
      onPlace({ tierId: tier.id, lng: site.lng, lat: site.lat, nature: info.nature, distance: info.distance, replaces: info.replaces });
      return true;
    };

    // The tooltip's two buttons, for a site picked by tap.
    const buildChosen = () => {
      const { active, tier } = live.current;
      if (active && tier && inspect && chosen && build(chosen)) chosen = null;
      scheduleGhost();
    };
    const letGo = () => {
      chosen = null;
      scheduleGhost();
    };

    map.on('click', (e) => {
      const { active, tier, centers } = live.current;
      if (!active || !tier || !inspect) return;
      const site = snapToNeighbours(e.lngLat, tier, centers, TIER_BY_ID);
      if (fromTouch()) {
        // A tap never builds. It picks a site, or moves the pick, so the player can try
        // spot after spot and see what each would pay; "Build here" in the tooltip builds.
        // The map stays where it is; the tooltip moves itself to stay in view.
        chosen = site;
        pointer = null;
      } else if (!build(site)) {
        // Nothing to build: leave the tooltip up, saying why.
        pointer = e.point;
      }
      scheduleGhost();
    });

    // A right click on a facility tears it down and refunds it. Only with a mouse: on
    // a touch screen the same event comes from a long press, which is too easy to do
    // by accident while moving the map.
    map.on('contextmenu', (e) => {
      const { active, centers, onRemove } = live.current;
      if (!active || fromTouch()) return;
      const center = facilityAt(e.lngLat, centers, TIER_BY_ID);
      if (!center) return;
      e.originalEvent.preventDefault();       // no browser menu over a facility
      // The refund floats up from where the facility stood.
      const el = document.createElement('div');
      el.className = 'dc';
      const float = document.createElement('div');
      float.className = 'dc-float dc-float-refund';
      float.textContent = `+${money(center.paid)} back`;
      el.appendChild(float);
      const note = new maplibregl.Marker({ element: el }).setLngLat([center.lng, center.lat]).addTo(map);
      el.style.zIndex = String(centers.length + 2);
      float.addEventListener('animationend', () => note.remove());
      onRemove(center.id);
    });

    // The grid of noted buildings is laid out for one neighbourhood. For a new one,
    // empty it and read the loaded map data again, even if the map does not move.
    const moveTo = (place) => {
      chosen = null;
      homes.clear(place.lat);
      unread = true;
      const view = { center: [place.lng, place.lat], zoom: 14.5 };
      const near = map.getCenter().distanceTo(new maplibregl.LngLat(place.lng, place.lat)) < GLIDE_WITHIN;
      if (near) map.easeTo({ ...view, duration: 900 });
      else map.jumpTo(view);
      map.triggerRepaint();
    };

    api.current = { map, syncCenters, scheduleGhost, moveTo };
    return () => {
      window.removeEventListener('touchstart', noteTouch, { capture: true });
      ghostLabel.remove();
      cancelAnimationFrame(frame);
      api.current = null;
      map.remove();
    };
  }, []);

  const { place, centers, tier, active, money: budget } = props;

  useEffect(() => {
    if (place) api.current?.moveTo(place);
  }, [place?.zip]);

  useEffect(() => {
    api.current?.syncCenters(centers);
  }, [centers]);

  // Re-evaluate the ghost when what it depends on changes without the mouse moving.
  useEffect(() => { api.current?.scheduleGhost(); }, [tier?.id, active, budget]);

  return <div ref={container} className="game-map" data-placing={active && tier ? '' : undefined} />;
}
