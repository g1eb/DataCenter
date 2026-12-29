import test from 'node:test';
import assert from 'node:assert/strict';
import { onScreen, fromScreen, padsOverlap, snapToNeighbours, drawOrder, PAD_ASPECT } from './classify.js';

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

const edge = { radius: 60 };
const tiers = { edge };

test('a site near a neighbour snaps to share an edge with it', () => {
  const built = [{ ...here, tierId: 'edge' }];
  const tidy = fromScreen(here, 60, 60 * PAD_ASPECT);
  const near = fromScreen(here, 68, 60 * PAD_ASPECT - 9);
  const snapped = snapToNeighbours(near, edge, built, tiers);
  const [right, up] = onScreen(tidy, snapped);
  close(right, 0);
  close(up, 0);
  assert.equal(padsOverlap(snapped, 60, here, 60), false);
});

test('a site far from everything stays under the cursor', () => {
  const built = [{ ...here, tierId: 'edge' }];
  const far = fromScreen(here, 400, 130);
  assert.deepEqual(snapToNeighbours(far, edge, built, tiers), far);
});

test('a site does not snap onto a spot that is already taken', () => {
  const second = { ...fromScreen(here, 60, 60 * PAD_ASPECT), tierId: 'edge' };
  const built = [{ ...here, tierId: 'edge' }, second];
  const snapped = snapToNeighbours(fromScreen(here, 62, 60 * PAD_ASPECT + 2), edge, built, tiers);
  // Nowhere free is close enough, so it is left where the cursor is and the overlap check refuses it.
  assert.equal(padsOverlap(snapped, 60, second, 60), true);
});

test('facilities are drawn back to front, whatever order they were built in', () => {
  // Built from the bottom of the screen upwards: the nearest first.
  const built = [
    { id: 1, ...fromScreen(here, 0, -200) },
    { id: 2, ...fromScreen(here, 60, -100) },
    { id: 3, ...fromScreen(here, -40, 0) },
    { id: 4, ...fromScreen(here, 20, 150) },
  ];
  assert.deepEqual(drawOrder(built), [4, 3, 2, 1]);
  assert.deepEqual(drawOrder([]), []);
});
