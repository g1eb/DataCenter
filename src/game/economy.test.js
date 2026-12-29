import test from 'node:test';
import assert from 'node:assert/strict';
import { reducer, initialState, costOf, isUnlocked, incomeFor, proximityFactor, popFactor, incomePerSecond, impacts, START_MONEY } from './economy.js';
import { TIERS, TIER_BY_ID } from './tiers.js';

const place = { zip: '90292', name: 'Marina Del Rey', state: 'CA', lat: 33.98, lng: -118.45, population: 21000 };
const start = () => reducer(initialState, { type: 'start', place });

test('closer to homes pays more', () => {
  assert.equal(proximityFactor(50), 2);
  assert.equal(proximityFactor(null), 0.5);
  assert.ok(proximityFactor(300) > proximityFactor(900));
  assert.ok(incomeFor(TIERS[0], 21000, 200) > incomeFor(TIERS[0], 21000, 1500));
});

test('bigger zip codes pay more', () => {
  assert.ok(popFactor(100000) > popFactor(20000));
  assert.ok(popFactor(20000) > popFactor(500));
});

test('only the smallest tier is unlocked at the start', () => {
  assert.deepEqual(TIERS.map((t) => isUnlocked(t, START_MONEY)), [true, false, false, false, false]);
});

test('a tier unlocks at the price of its first facility', () => {
  const colo = TIER_BY_ID.colo;
  assert.equal(isUnlocked(colo, colo.cost - 1), false);
  assert.equal(isUnlocked(colo, colo.cost), true);
  assert.equal(costOf(colo, 0), colo.cost);
});

test('placing charges the price, raises the next price and starts income', () => {
  let s = start();
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'wetland', distance: 200 });
  assert.equal(s.centers.length, 1);
  assert.equal(s.money, START_MONEY - TIER_BY_ID.edge.cost);
  assert.ok(costOf(TIER_BY_ID.edge, 1) > TIER_BY_ID.edge.cost);
  assert.ok(incomePerSecond(s) > 0);
  assert.ok(s.wildlife > TIER_BY_ID.edge.wildlife, 'wetland holds more wildlife than average');
  const before = s.money;
  s = reducer(s, { type: 'tick' });
  assert.equal(s.money, before + incomePerSecond(s));
  assert.ok(s.residentsLeft > 0);
});

test('a facility beside homes drives out its full share of residents, a remote one a third', () => {
  const near = reducer(start(), { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: 100 });
  const far = reducer(start(), { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: null });
  assert.equal(near.exodusTarget, Math.round(place.population * TIER_BY_ID.edge.exodus));
  assert.equal(far.exodusTarget, Math.round((place.population * TIER_BY_ID.edge.exodus) / 3));
});

test('cannot place what you cannot afford or have not unlocked', () => {
  const s = start();
  assert.equal(reducer(s, { type: 'place', tierId: 'giga', lng: 0, lat: 0, nature: 'open', distance: null }), s);
  const broke = { ...s, money: 1 };
  assert.equal(reducer(broke, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'open', distance: null }), broke);
});

test('the game carries on after everyone has left, until the player cashes out', () => {
  let s = { ...start(), exodusTarget: place.population, residentsLeft: place.population - 1 };
  s = reducer(s, { type: 'tick' });
  s = reducer(s, { type: 'tick' });
  assert.equal(s.phase, 'playing');
  assert.equal(impacts(s).residentsLeft, place.population, 'never more than live there');
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: 100 });
  assert.equal(s.centers.length, 1, 'and building still works');
  assert.equal(reducer(s, { type: 'end' }).phase, 'ended');
});

test('a bigger facility replaces smaller ones and refunds what they cost', () => {
  let s = start();
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: 200 });
  const edge = s.centers[0];
  assert.equal(edge.paid, TIER_BY_ID.edge.cost);
  const colo = TIER_BY_ID.colo;
  // Just short of the price, until the refund is counted.
  s = { ...s, money: colo.cost - edge.paid, peak: colo.cost };
  const wildlife = s.wildlife;
  s = reducer(s, { type: 'place', tierId: 'colo', lng: 0, lat: 0, nature: 'grass', distance: 200, replaces: [edge.id] });
  assert.deepEqual(s.centers.map((c) => c.tierId), ['colo']);
  assert.equal(s.money, 0);
  assert.equal(s.counts.edge, 0);
  assert.equal(costOf(TIER_BY_ID.edge, s.counts.edge), TIER_BY_ID.edge.cost, 'the next edge node is back to its first price');
  assert.equal(s.mw, colo.mw);
  assert.equal(s.acres, colo.acres);
  assert.ok(s.wildlife > wildlife, 'displaced wildlife does not come back');
  assert.notEqual(s.centers[0].id, edge.id);
});

test('a facility cannot replace one its own size or bigger', () => {
  let s = start();
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: 200 });
  s = { ...s, money: 1e9 };
  assert.equal(reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: 200, replaces: [s.centers[0].id] }), s);
});

test('a zip code with no residents can still be played', () => {
  let s = reducer(initialState, { type: 'start', place: { ...place, population: 0 } });
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'forest', distance: null });
  s = reducer(s, { type: 'tick' });
  assert.equal(s.phase, 'playing');
  assert.ok(s.money > START_MONEY - TIER_BY_ID.edge.cost);
});

test('the local home count is the Census figure when there is one', () => {
  const counted = reducer(initialState, { type: 'start', place: { ...place, households: 11234 } });
  assert.equal(impacts(counted).localHomes, 11234);
  assert.equal(impacts(start()).localHomes, Math.round(place.population / 2.5));
});

test('cashing out can be undone: the same game carries on', () => {
  let s = start();
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: 100 });
  s = reducer(s, { type: 'tick' });
  const ended = reducer(s, { type: 'end' });
  assert.equal(reducer(ended, { type: 'tick' }), ended, 'nothing is earned while the report is up');
  const resumed = reducer(ended, { type: 'resume' });
  assert.deepEqual(resumed, s);
  assert.ok(reducer(resumed, { type: 'tick' }).money > s.money);
});

test('removing a facility gives back what was paid for it, and nothing else', () => {
  let s = start();
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'forest', distance: 100 });
  s = { ...s, money: 20e6 };
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 1, lat: 0, nature: 'forest', distance: 100 });
  const [first, second] = s.centers;
  assert.ok(second.paid > first.paid, 'the second one cost more');
  const after = reducer(s, { type: 'remove', id: second.id });
  assert.equal(after.money, s.money + second.paid);
  assert.equal(after.spent, s.spent - second.paid);
  assert.deepEqual(after.centers, [first]);
  assert.equal(after.counts.edge, 1);
  assert.equal(after.mw, TIER_BY_ID.edge.mw);
  assert.equal(after.acres, TIER_BY_ID.edge.acres);
  assert.equal(incomePerSecond(after), first.income);
  assert.equal(after.wildlife, s.wildlife, 'the animals do not come back');
  assert.equal(after.exodusTarget, s.exodusTarget, 'nor do the neighbors');
  assert.equal(costOf(TIER_BY_ID.edge, after.counts.edge), second.paid, 'the next one costs what this one did');
});

test('only a facility that is there can be removed, and only during play', () => {
  let s = start();
  s = reducer(s, { type: 'place', tierId: 'edge', lng: 0, lat: 0, nature: 'grass', distance: 100 });
  assert.equal(reducer(s, { type: 'remove', id: 99 }), s);
  const ended = reducer(s, { type: 'end' });
  assert.equal(reducer(ended, { type: 'remove', id: s.centers[0].id }), ended);
});
