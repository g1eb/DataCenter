import test from 'node:test';
import assert from 'node:assert/strict';
import { takeTurns } from './turns.js';

const LENGTHS = { a: 1, b: 3, c: 0.5, d: 6 };

// Runs the turns the way the game does, a few seconds at a time, and lists what played.
function run(turns, seconds, pace = 1) {
  const played = [];
  for (let now = 0; now < seconds; now += 1) {
    turns.schedule(now, now + 4, pace, (sound, at) => {
      played.push({ sound, at, end: at + LENGTHS[sound] });
      return LENGTHS[sound];
    });
  }
  return played;
}

test('sounds taking turns never overlap and always leave the pause', () => {
  const played = run(takeTurns(Object.keys(LENGTHS), { first: 2, gap: [1.5, 4] }), 600);
  assert.ok(played.length > 50);
  assert.equal(played[0].at, 2);
  for (let i = 1; i < played.length; i++) {
    const pause = played[i].at - played[i - 1].end;
    assert.ok(pause >= 1.5 - 1e-9 && pause <= 4 + 1e-9, `pause of ${pause}`);
  }
});

test('every sound gets a turn before any comes round again, and none plays twice running', () => {
  const names = Object.keys(LENGTHS);
  const played = run(takeTurns(names, { first: 0, gap: [1, 2] }), 600).map((p) => p.sound);
  for (let i = 0; i + names.length <= played.length; i += names.length) {
    assert.deepEqual([...played.slice(i, i + names.length)].sort(), names);
  }
  for (let i = 1; i < played.length; i++) assert.notEqual(played[i], played[i - 1]);
});

test('a slower pace stretches the pauses', () => {
  const played = run(takeTurns(['a'], { first: 0, gap: [2, 2] }), 100, 0.5);
  assert.ok(Math.abs(played[1].at - played[0].end - 4) < 1e-9);
});

test('turns can be held back', () => {
  const turns = takeTurns(['a'], { first: 0, gap: [1, 1] });
  turns.holdUntil(30);
  assert.equal(run(turns, 60)[0].at, 30);
});
