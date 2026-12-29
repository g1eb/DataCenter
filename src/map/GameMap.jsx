import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { TIER_BY_ID, NATURE } from '../game/tiers.js';
import { money, distance, count } from '../game/format.js';
import { sprite, PAD_WIDTH } from './sprites.js';
import { createInspector, circle, metresPerPixel } from './classify.js';

const STYLE_URL = `${import.meta.env.BASE_URL}styles/pastel-tycoon.json`;
// Beverly Hills 90210, the default zip code, until the player picks their own.
const START_VIEW = { center: [-118.4065, 34.0901], zoom: 14.5 };

const REFUSALS = {
  populated: 'Voters live here. Too expensive.',
  water: 'Open water. Not yet.',
  overlap: 'You already paved this.',
};

// A marker element: a zero-size anchor holding the footprint ring and the artwork,
// both positioned around the anchor so the pad's centre sits on the map point.
function spriteElement(tierId, className) {
  const el = document.createElement('div');
  el.className = `dc ${className}`;
  el.dataset.tier = tierId;
  el.innerHTML = `<div class="dc-ring"></div><div class="dc-art">${sprite(tierId).markup}</div>`;
  return el;
}

function sizeElement(el, map, lat) {
  const tier = TIER_BY_ID[el.dataset.tier];
  const art = sprite(tier.id);
  const radiusPx = tier.radius / metresPerPixel(map.getZoom(), lat);
  const scale = (2 * radiusPx) / PAD_WIDTH;
  const artEl = el.querySelector('.dc-art');
  artEl.style.width = `${art.w * scale}px`;
  artEl.style.height = `${art.h * scale}px`;
  artEl.style.left = `${art.minX * scale}px`;
  artEl.style.top = `${(art.minY - 50) * scale}px`;
  const squash = Math.cos((map.getPitch() * Math.PI) / 180);
  const ring = el.querySelector('.dc-ring');
  ring.style.width = `${2 * radiusPx}px`;
  ring.style.height = `${2 * radiusPx * squash}px`;
  ring.style.left = `${-radiusPx}px`;
  ring.style.top = `${-radiusPx * squash}px`;
}

// Props:
//   place     where to centre the map, or null before a zip code is entered
//   active    true while the game is running
//   tier      the facility under the cursor, or null
//   cost      what that facility costs right now
//   money     the player's budget
//   centers   facilities already built
//   quote     (tier, distance) => income per second
//   onPlace   ({ tierId, lng, lat, nature, distance }) => void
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
      pitch: 35,
      bearing: -20,
      minZoom: 13,          // buildings are only in the tiles from here in, and they decide where you can build
      maxZoom: 17,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');

    const placed = new Map();     // center id -> Marker
    let inspect = null;
    let ghost = null;
    let ghostLabel = null;
    let pointer = null;
    let frame = 0;

    const resizeAll = () => {
      for (const marker of placed.values()) sizeElement(marker.getElement(), map, marker.getLngLat().lat);
      if (ghost) sizeElement(ghost.getElement(), map, ghost.getLngLat().lat);
    };

    const hideGhost = () => { if (ghost) ghost.getElement().dataset.state = 'hidden'; };

    const refreshGhost = () => {
      frame = 0;
      const { active, tier, cost, money: budget, centers, quote } = live.current;
      if (!active || !tier || !pointer || !inspect) return hideGhost();
      const lngLat = map.unproject(pointer);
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
      sizeElement(el, map, lngLat.lat);
      const info = inspect(lngLat, tier, centers, TIER_BY_ID);
      if (!info.ok) {
        el.dataset.state = 'bad';
        ghostLabel.textContent = REFUSALS[info.reason];
      } else if (budget < cost) {
        el.dataset.state = 'poor';
        ghostLabel.textContent = `Need ${money(cost)}`;
      } else {
        el.dataset.state = 'ok';
        ghostLabel.textContent = `${NATURE[info.nature].label} · ${info.distance == null ? 'far from any homes' : `homes ${distance(info.distance)} away`} · +${money(quote(tier, info.distance))}/s`;
      }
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
        sizeElement(el, map, c.lat);
        placed.set(c.id, marker);
      }
      map.getSource('impact')?.setData({
        type: 'FeatureCollection',
        features: centers.map((c) => ({
          type: 'Feature',
          properties: {},
          geometry: { type: 'Polygon', coordinates: [circle(c, TIER_BY_ID[c.tierId].reach)] },
        })),
      });
      scheduleGhost();
    };

    map.on('style.load', () => {
      inspect = createInspector(map);
      // The greyed-out zone around each facility, under the labels.
      map.addSource('impact', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      const before = map.getLayer('waterway-name') ? 'waterway-name' : undefined;
      map.addLayer({ id: 'impact-zone', type: 'fill', source: 'impact', paint: { 'fill-color': '#7d766c', 'fill-opacity': 0.28 } }, before);
      map.addLayer({ id: 'impact-edge', type: 'line', source: 'impact', paint: { 'line-color': '#6b5646', 'line-width': 1.5, 'line-dasharray': [2, 2], 'line-opacity': 0.6 } }, before);
      syncCenters(live.current.centers);
    });

    map.on('mousemove', (e) => { pointer = e.point; scheduleGhost(); });
    map.on('mouseout', () => { pointer = null; hideGhost(); });
    map.on('move', () => { resizeAll(); scheduleGhost(); });

    map.on('click', (e) => {
      const { active, tier, cost, money: budget, centers, onPlace } = live.current;
      if (!active || !tier || !inspect) return;
      const info = inspect(e.lngLat, tier, centers, TIER_BY_ID);
      if (!info.ok || budget < cost) {
        // On touch screens there is no hover, so show why the tap did nothing.
        pointer = e.point;
        scheduleGhost();
        return;
      }
      onPlace({ tierId: tier.id, lng: e.lngLat.lng, lat: e.lngLat.lat, nature: info.nature, distance: info.distance });
    });

    api.current = { map, syncCenters, scheduleGhost };
    return () => {
      cancelAnimationFrame(frame);
      api.current = null;
      map.remove();
    };
  }, []);

  const { place, centers, tier, active, money: budget } = props;

  useEffect(() => {
    if (place) api.current?.map.flyTo({ center: [place.lng, place.lat], zoom: 14.5, speed: 1.4 });
  }, [place?.zip]);

  useEffect(() => {
    const a = api.current;
    if (a?.map.getSource('impact')) a.syncCenters(centers);
  }, [centers]);

  // Re-evaluate the ghost when what it depends on changes without the mouse moving.
  useEffect(() => { api.current?.scheduleGhost(); }, [tier?.id, active, budget]);

  return <div ref={container} className="game-map" data-placing={active && tier ? '' : undefined} />;
}
