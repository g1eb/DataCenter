import test from 'node:test';
import assert from 'node:assert/strict';
import { onScreen, fromScreen, padsOverlap, PAD_ASPECT } from './classify.js';

const here = { lng: -118.45, lat: 33.97 };
const close = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) < tolerance, `${a} is not ${b}`);

test('screen offsets convert to map positions and back', () => {
  const there = fromScreen(here, 120, -45);
  const [right, up] = onScreen(here, there);
  close(right, 120);
  close(up, -45);
});

test('pads that share an edge do not overlap, whichever side they are on', () => {
  const r = 60;
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const neighbour = fromScreen(here, sx * r, sy * r * PAD_ASPECT);
    assert.equal(padsOverlap(here, r, neighbour, r), false);
    // Nudged a tenth of the way in, they do.
    const nudged = fromScreen(here, sx * r * 0.9, sy * r * PAD_ASPECT * 0.9);
    assert.equal(padsOverlap(here, r, nudged, r), true);
  }
});

test('pads that touch at a corner do not overlap', () => {
  const r = 60;
  assert.equal(padsOverlap(here, r, fromScreen(here, 2 * r, 0), r), false);
  assert.equal(padsOverlap(here, r, fromScreen(here, 0, 2 * r * PAD_ASPECT), r), false);
  assert.equal(padsOverlap(here, r, fromScreen(here, 1.8 * r, 0), r), true);
});

test('a small pad fits against the edge of a big one', () => {
  const big = 280, small = 60;
  const reach = big + small;
  assert.equal(padsOverlap(here, big, fromScreen(here, reach * 0.3, reach * 0.7 * PAD_ASPECT), small), false);
  assert.equal(padsOverlap(here, big, fromScreen(here, reach * 0.3, reach * 0.6 * PAD_ASPECT), small), true);
});
