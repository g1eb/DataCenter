import { loopNoise } from './noise.js';
import { takeTurns } from './turns.js';
import { frogs, crickets, ducks, heron } from './wetland.js';
import { bicycle, dog, sprinkler } from './neighbourhood.js';

// The place before anything is built: wind in the trees, surf, songbirds, gulls,
// and frogs, crickets, ducks and a heron in the marsh. And the neighborhood: a
// bicycle going by, a dog, a lawn sprinkler.
// Wind and surf run continuously and songbirds chatter over them. Everything else
// is occasional and takes turns, one sound at a time with a pause after it, so the
// place never gets crowded.

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// A slow sine that pushes a parameter up and down around the value it is set to.
function sway(ctx, param, hz, depth) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = hz;
  const amount = ctx.createGain();
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
  return lfo;
}

function wind(ctx, out, noise) {
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 550;
  band.Q.value = 0.6;
  // A breeze, not a gale: this is the first thing a new player hears, possibly
  // with the volume turned right up, and gusting noise is easily taken for surf.
  const level = ctx.createGain();
  level.gain.value = 0.15;
  loopNoise(ctx, noise.pink).connect(band).connect(level).connect(out);
  // Gusts: louder and brighter together, on two unrelated slow cycles.
  sway(ctx, level.gain, 0.07, 0.05);
  sway(ctx, level.gain, 0.023, 0.03);
  sway(ctx, band.frequency, 0.05, 160);
}

function surf(ctx, out, noise) {
  // The body of the wave: low rumble that swells and falls back every nine seconds or so.
  // Kept well under the wind and the birds: the sea is in the distance, not at your
  // feet. It only just swells, so no wave ever seems to break over the listener.
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 480;
  const body = ctx.createGain();
  body.gain.value = 0.05;
  loopNoise(ctx, noise.brown).connect(low).connect(body).connect(out);
  sway(ctx, body.gain, 0.11, 0.025);
  sway(ctx, low.frequency, 0.11, 110);
  // The wash as it breaks: hiss on the same cycle.
  const high = ctx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 2200;
  const wash = ctx.createGain();
  wash.gain.value = 0.007;
  loopNoise(ctx, noise.pink).connect(high).connect(wash).connect(out);
  sway(ctx, wash.gain, 0.11, 0.005);
}

// One whistled note sliding from one pitch to another.
function note(ctx, out, at, { from, to, length, volume, pan }) {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(volume, at + Math.min(0.012, length / 3));
  env.gain.linearRampToValueAtTime(0, at + length);
  const place = ctx.createStereoPanner();
  place.pan.value = pan;
  osc.connect(env).connect(place).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

// Three kinds of songbird phrase. `pitch` shifts the whole phrase so no two birds match.
const SONGS = [
  // A few bright upward cheeps.
  (ctx, out, at, bird) => {
    const count = Math.round(rand(2, 5));
    for (let i = 0; i < count; i++) note(ctx, out, at + i * 0.13, { ...bird, from: 3000 * bird.pitch, to: 4600 * bird.pitch, length: 0.07 });
  },
  // A fast two-note trill.
  (ctx, out, at, bird) => {
    const count = Math.round(rand(6, 12));
    for (let i = 0; i < count; i++) {
      const f = (i % 2 ? 5000 : 4200) * bird.pitch;
      note(ctx, out, at + i * 0.055, { ...bird, from: f, to: f * 0.96, length: 0.04 });
    }
  },
  // A falling whistle with two short answers.
  (ctx, out, at, bird) => {
    note(ctx, out, at, { ...bird, from: 4200 * bird.pitch, to: 2600 * bird.pitch, length: 0.26 });
    note(ctx, out, at + 0.34, { ...bird, from: 3300 * bird.pitch, to: 3700 * bird.pitch, length: 0.08 });
    note(ctx, out, at + 0.46, { ...bird, from: 3300 * bird.pitch, to: 3700 * bird.pitch, length: 0.08 });
  },
];

function songbird(ctx, out, at) {
  pick(SONGS)(ctx, out, at, { pitch: rand(0.8, 1.3), volume: rand(0.06, 0.15), pan: rand(-0.8, 0.8) });
}

// A gull somewhere off toward the water: a few harsh cries that rise fast and sag.
// Like every sound that takes turns, it returns how long it lasts.
function gull(ctx, out, at) {
  const pan = rand(-0.9, 0.9);
  const volume = rand(0.03, 0.07);
  const pitch = rand(0.85, 1.15);
  const cries = Math.round(rand(2, 5));
  let end = at;
  for (let i = 0; i < cries; i++) {
    const t = at + i * rand(0.42, 0.55);
    const length = rand(0.28, 0.4);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(900 * pitch, t);
    osc.frequency.linearRampToValueAtTime(1500 * pitch, t + 0.06);
    osc.frequency.linearRampToValueAtTime(1050 * pitch, t + length);
    const throat = ctx.createBiquadFilter();
    throat.type = 'bandpass';
    throat.frequency.value = 1900;
    throat.Q.value = 3;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.04);
    env.gain.linearRampToValueAtTime(volume * 0.6, t + length * 0.7);
    env.gain.linearRampToValueAtTime(0, t + length);
    const place = ctx.createStereoPanner();
    place.pan.value = pan;
    osc.connect(throat).connect(env).connect(place).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.02);
    end = Math.max(end, t + length);
  }
  return end - at;
}

// The occasional sounds, which take turns: the wildlife, and the people who live here.
const OCCASIONAL = [gull, frogs, crickets, ducks, heron, bicycle, dog, sprinkler];
const PAUSE = [2.5, 6];     // seconds of nothing but wind and songbirds between two of them

export function createNature(ctx, out, noise) {
  wind(ctx, out, noise);
  surf(ctx, out, noise);
  let nextBird = ctx.currentTime + 0.4;
  const occasional = takeTurns(OCCASIONAL, { first: ctx.currentTime + rand(2, 5), gap: PAUSE });

  return {
    // Queue every call due before `until` (in the audio clock's seconds).
    // `life` runs from 1, an untouched place, down to 0, where almost nothing sings.
    schedule(until, life = 1) {
      const now = ctx.currentTime;
      const often = Math.max(0.1, life ** 1.5);
      nextBird = Math.max(nextBird, now);
      while (nextBird < until) {
        songbird(ctx, out, nextBird);
        // Sparse enough to leave room for everything that takes turns.
        nextBird += rand(1, 3) / often;
      }
      occasional.schedule(now, until, often, (sound, at) => sound(ctx, out, at, noise));
    },
  };
}
