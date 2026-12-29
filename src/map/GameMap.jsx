import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { TIER_BY_ID, NATURE } from '../game/tiers.js';
import { money, distance, count } from '../game/format.js';
import { proximityFactor } from '../game/economy.js';
import { sprite, PAD_WIDTH } from './sprites.js';
import { createHomeIndex, createInspector, drawOrder, fromScreen, snapToNeighbours, PAD_ASPECT, VIEW } from './classify.js';

const STYLE_URL = `${import.meta.env.BASE_URL}styles/pastel-tycoon.json`;
// Beverly Hills 90210, the default zip code, until the player picks their own.
const START_VIEW = { center: [-118.4065, 34.0901], zoom: 14.5 };

const REFUSALS = {
  populated: 'Voters live here. Too expensive.',
  water: 'Open water. Not yet.',
  overlap: 'Already built on. Only something bigger can replace it.',
};

// What tearing down the facilities with these ids pays back.
const refundFor = (centers, ids) => centers.reduce((sum, c) => (ids.includes(c.id) ? sum + c.paid : sum), 0);

const TAP_HINT = 'Tap again to build';

// Fills the tooltip under the cursor: an optional income figure, then one or two lines of text.
function label(el, rate, ...lines) {
  el.replaceChildren();
  if (rate) {
    const big = document.createElement('strong');
    big.className = 'dc-label-rate';
    big.textContent = rate;
    el.appendChild(big);
  }
  for (const line of lines.filter(Boolean)) {
    const row = document.createElement('span');
    row.textContent = line;
    if (line === TAP_HINT) row.className = 'dc-label-hint';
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
function fitLabel(el, map, lngLat) {
  const tip = el.querySelector('.dc-label');
  if (!tip) return;
  const edge = 8;
  const box = map.getContainer().getBoundingClientRect();
  const at = map.project(lngLat);
  const width = tip.offsetWidth, height = tip.offsetHeight;
  const left = Math.min(Math.max(at.x - width / 2, edge), Math.max(edge, box.width - edge - width));
  tip.style.transform = `translateX(${left - at.x}px)`;
  // The build bar lies over the bottom of the map, so the room below ends where it starts.
  const bar = document.querySelector('.build-bar')?.getBoundingClientRect();
  const floor = (bar ? bar.top - box.top : box.height) - edge;
  const below = Number(el.dataset.below), above = Number(el.dataset.above);
  tip.style.top = `${at.y + below + height > floor ? above - height : below}px`;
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
    let ghostLabel = null;
    let pointer = null;           // where the mouse is, in pixels: the site follows it
    let chosen = null;            // on a touch screen, the site picked by a first tap, waiting for a second
    let lastTouch = -Infinity;    // when a finger last came down, to tell taps from mouse clicks
    let frame = 0;

    const resizeAll = () => {
      for (const marker of placed.values()) sizeElement(marker.getElement(), map, marker.getLngLat());
      if (ghost) sizeElement(ghost.getElement(), map, ghost.getLngLat());
    };

    const hideGhost = () => { if (ghost) ghost.getElement().dataset.state = 'hidden'; };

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
        ghostLabel = document.createElement('div');
        ghostLabel.className = 'dc-label';
        el.appendChild(ghostLabel);
        ghost = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
      }
      ghost.setLngLat(lngLat);
      const el = ghost.getElement();
      sizeElement(el, map, lngLat);
      const info = inspect(lngLat, tier, centers, TIER_BY_ID);
      const refund = info.ok ? refundFor(centers, info.replaces) : 0;
      if (!info.ok) {
        el.dataset.state = 'bad';
        label(ghostLabel, null, REFUSALS[info.reason]);
      } else if (budget + refund < cost) {
        el.dataset.state = 'poor';
        label(ghostLabel, null, `Need ${money(cost - refund)}`);
      } else {
        // What this exact spot would pay, large and in the header's gold, then why:
        // the land, how far the nearest homes are, and what that distance does to the income.
        el.dataset.state = 'ok';
        const homes = info.distance == null ? 'far from any homes' : `homes ${distance(info.distance)} away`;
        const why = `${NATURE[info.nature].label} · ${homes} · location ×${proximityFactor(info.distance).toFixed(1)}`;
        const swap = info.replaces.length ? `Replaces ${info.replaces.length} smaller · ${money(refund)} back` : null;
        label(ghostLabel, `+${money(quote(tier, info.distance))}/s`, why, swap, chosen && TAP_HINT);
      }
      fitLabel(el, map, lngLat);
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

    // Touch screens have no hover, so placing takes two taps there: the first picks
    // a site and shows what it would pay, the second builds. A finger also sets off
    // the browser's stand-in mouse events a moment later; those are told apart by time.
    const fromTouch = () => performance.now() - lastTouch < 800;
    map.on('touchstart', () => { lastTouch = performance.now(); });

    map.on('mousemove', (e) => {
      if (fromTouch()) return;
      chosen = null;
      pointer = e.point;
      scheduleGhost();
    });
    map.on('mouseout', () => { if (!chosen) { pointer = null; hideGhost(); } });
    map.on('move', () => { resizeAll(); scheduleGhost(); });

    // Is this tap the second one, on the site already picked? Small facilities are
    // only a few millimetres across on a phone, so a tap counts if it lands on the
    // pad, anywhere within a fingertip of its centre, or on the tooltip.
    const confirms = (e) => {
      const el = ghost?.getElement();
      if (!el || el.dataset.state === 'hidden') return false;
      const centre = map.project(chosen);
      const reach = Math.max(44, el.querySelector('.dc-ring').getBoundingClientRect().width / 2);
      if (Math.hypot(e.point.x - centre.x, e.point.y - centre.y) <= reach) return true;
      const tip = el.querySelector('.dc-label').getBoundingClientRect();
      const { clientX: x, clientY: y } = e.originalEvent;
      return x >= tip.left && x <= tip.right && y >= tip.top && y <= tip.bottom;
    };

    map.on('click', (e) => {
      const { active, tier, cost, money: budget, centers, onPlace } = live.current;
      if (!active || !tier || !inspect) return;
      const touch = fromTouch();
      if (touch && !(chosen && confirms(e))) {
        // First tap, or a tap somewhere else: pick this site, and bring it to the
        // middle of the map that shows above the build bar, where its tooltip has room.
        chosen = snapToNeighbours(e.lngLat, tier, centers, TIER_BY_ID);
        pointer = null;
        scheduleGhost();
        const bar = document.querySelector('.build-bar')?.getBoundingClientRect();
        map.easeTo({ center: chosen, offset: [0, bar ? -bar.height / 2 : 0], duration: 450 });
        return;
      }
      const site = touch ? chosen : snapToNeighbours(e.lngLat, tier, centers, TIER_BY_ID);
      const info = inspect(site, tier, centers, TIER_BY_ID);
      if (!info.ok || budget + refundFor(centers, info.replaces) < cost) {
        // Nothing to build: leave the tooltip up, saying why.
        if (!touch) pointer = e.point;
        scheduleGhost();
        return;
      }
      onPlace({ tierId: tier.id, lng: site.lng, lat: site.lat, nature: info.nature, distance: info.distance, replaces: info.replaces });
      if (touch) { chosen = null; scheduleGhost(); }
    });

    // The grid of noted buildings is laid out for one neighbourhood. For a new one,
    // empty it and read the loaded map data again, even if the map does not move.
    const moveTo = (place) => {
      chosen = null;
      homes.clear(place.lat);
      unread = true;
      map.flyTo({ center: [place.lng, place.lat], zoom: 14.5, speed: 1.4 });
      map.triggerRepaint();
    };

    api.current = { map, syncCenters, scheduleGhost, moveTo };
    return () => {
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
