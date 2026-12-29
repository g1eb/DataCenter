import { playNoise } from './noise.js';

// The voices of the wetland. Each one is occasional: it takes
// (ctx, out, at, noise), plays once starting at `at`, and returns how many
// seconds it lasts, so that whatever schedules it can leave a pause after it.

const rand = (lo, hi) => lo + Math.random() * (hi - lo);

// A gain that switches fully on and off `hz` times a second between `at` and
// `end`: the rattle in a frog's croak.
function pulsing(ctx, at, end, hz) {
  const gate = ctx.createGain();
  gate.gain.value = 0.5;
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  lfo.frequency.value = hz;
  const depth = ctx.createGain();
  depth.gain.value = 0.5;
  lfo.connect(depth).connect(gate.gain);
  lfo.start(at);
  lfo.stop(end);
  return gate;
}

// One syllable of a croak: a buzzy tone sliding up, chopped into a rattle.
function syllable(ctx, out, at, { from, to, length, volume, rattle }) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.linearRampToValueAtTime(to, at + length);
  const throat = ctx.createBiquadFilter();
  throat.type = 'bandpass';
  throat.frequency.value = (from + to) / 2;
  throat.Q.value = 2.5;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(volume, at + 0.015);
  env.gain.setValueAtTime(volume, at + length - 0.02);
  env.gain.linearRampToValueAtTime(0, at + length);
  osc.connect(throat).connect(pulsing(ctx, at, at + length + 0.02, rattle)).connect(env).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

// A few chorus frogs in the reeds, each calling "krek-ek" over and over at its
// own pitch and its own pace.
export function frogs(ctx, out, at) {
  const singers = Math.round(rand(1, 3));
  let end = at;
  for (let s = 0; s < singers; s++) {
    const place = ctx.createStereoPanner();
    place.pan.value = rand(-0.8, 0.8);
    place.connect(out);
    const pitch = rand(0.85, 1.2);
    const volume = rand(0.03, 0.06);
    const rattle = rand(26, 36);
    const every = rand(0.52, 0.66);
    const calls = Math.round(rand(3, 7));
    const start = at + s * rand(0.3, 1.1);
    for (let i = 0; i < calls; i++) {
      const t = start + i * every;
      syllable(ctx, place, t, { from: 1000 * pitch, to: 1250 * pitch, length: 0.09, volume, rattle });
      syllable(ctx, place, t + 0.12, { from: 1450 * pitch, to: 1950 * pitch, length: 0.14, volume, rattle });
      end = Math.max(end, t + 0.28);
    }
  }
  return end - at;
}

// A cricket in the grass: a thin, high chirp of three quick pulses, again and
// again, for a few seconds. One tone does all of it; only its loudness moves.
export function crickets(ctx, out, at) {
  const length = rand(4, 7);
  const volume = rand(0.014, 0.024);
  const osc = ctx.createOscillator();
  osc.frequency.value = rand(4100, 4700);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  const every = rand(0.42, 0.55);
  for (let chirp = at; chirp < at + length - 0.15; chirp += every) {
    // Fade the whole run in and out, so it does not start or stop dead.
    const run = Math.min(1, (chirp - at) / 0.8 + 0.2, (at + length - chirp) / 0.8);
    for (let i = 0; i < 3; i++) {
      const t = chirp + i * 0.036;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(volume * run, t + 0.006);
      env.gain.linearRampToValueAtTime(0, t + 0.024);
    }
  }
  const place = ctx.createStereoPanner();
  place.pan.value = rand(-0.9, 0.9);
  osc.connect(env).connect(place).connect(out);
  osc.start(at);
  osc.stop(at + length);
  return length;
}

// A gain that wobbles between `floor` and 1, `hz` times a second: the rasp in a
// duck's quack or a heron's croak.
function rasp(ctx, at, end, hz, floor) {
  const gate = ctx.createGain();
  gate.gain.value = (1 + floor) / 2;
  const lfo = ctx.createOscillator();
  lfo.type = 'sawtooth';
  lfo.frequency.value = hz;
  const depth = ctx.createGain();
  depth.gain.value = (1 - floor) / 2;
  lfo.connect(depth).connect(gate.gain);
  lfo.start(at);
  lfo.stop(end);
  return gate;
}

// A duck on the water: "QUACK, quack, quack...", each one a little quieter and a
// little later than the one before.
export function ducks(ctx, out, at) {
  const place = ctx.createStereoPanner();
  place.pan.value = rand(-0.8, 0.8);
  place.connect(out);
  const pitch = rand(0.9, 1.15);
  const quacks = Math.round(rand(3, 6));
  let t = at;
  let every = rand(0.24, 0.3);
  let volume = rand(0.07, 0.11);
  for (let i = 0; i < quacks; i++) {
    const length = rand(0.13, 0.18);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(310 * pitch, t);
    osc.frequency.linearRampToValueAtTime(235 * pitch, t + length);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.02);
    env.gain.linearRampToValueAtTime(volume * 0.7, t + length * 0.6);
    env.gain.linearRampToValueAtTime(0, t + length);
    const rough = rasp(ctx, t, t + length + 0.02, 85, 0.45);
    // The nasal honk is two narrow bands of the buzz, not the whole of it.
    for (const [hz, share] of [[1050, 1], [2300, 0.45]]) {
      const bill = ctx.createBiquadFilter();
      bill.type = 'bandpass';
      bill.frequency.value = hz * pitch;
      bill.Q.value = 3;
      const level = ctx.createGain();
      level.gain.value = share;
      osc.connect(bill).connect(level).connect(rough);
    }
    rough.connect(env).connect(place);
    osc.start(t);
    osc.stop(t + length + 0.02);
    t += every;
    every *= 1.1;
    volume *= 0.82;
  }
  return t - at;
}

// A great blue heron lifting off the marsh: one or two long, hoarse croaks, low
// and rough, nothing like a songbird.
export function heron(ctx, out, at, noise) {
  const place = ctx.createStereoPanner();
  place.pan.value = rand(-0.7, 0.7);
  place.connect(out);
  const pitch = rand(0.9, 1.1);
  const croaks = Math.round(rand(1, 2));
  let t = at;
  for (let i = 0; i < croaks; i++) {
    const length = rand(0.45, 0.65);
    const volume = rand(0.1, 0.14) * (i ? 0.7 : 1);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.05);
    env.gain.linearRampToValueAtTime(volume * 0.8, t + length * 0.7);
    env.gain.linearRampToValueAtTime(0, t + length);
    const rough = rasp(ctx, t, t + length + 0.02, 42, 0.15);
    const throat = ctx.createBiquadFilter();
    throat.type = 'bandpass';
    throat.frequency.value = 1000 * pitch;
    throat.Q.value = 0.9;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165 * pitch, t);
    osc.frequency.linearRampToValueAtTime(120 * pitch, t + length);
    osc.connect(throat);
    // Breath in the voice, so it is hoarse and not a clean buzz.
    const breath = ctx.createGain();
    breath.gain.value = 1.6;
    playNoise(ctx, noise.pink, t, length + 0.02).connect(breath).connect(throat);
    throat.connect(rough).connect(env).connect(place);
    osc.start(t);
    osc.stop(t + length + 0.02);
    t += length + rand(0.25, 0.5);
  }
  return t - at;
}

// Birds flushed from the ground by something landing on it: a burst of wingbeats
// from each, fading as the flock scatters to either side. `strength` is how much
// there still is to flush, 0 to 1.
export function takeOff(ctx, out, at, noise, strength = 1) {
  const birds = Math.max(1, Math.round(rand(2, 5) * strength));
  let end = at;
  for (let b = 0; b < birds; b++) {
    const start = at + rand(0, 0.35);
    const beats = Math.round(rand(8, 14));
    const every = rand(0.075, 0.105);
    const from = rand(-0.4, 0.4);
    const place = ctx.createStereoPanner();
    place.pan.setValueAtTime(from, start);
    place.pan.linearRampToValueAtTime(from < 0 ? -0.95 : 0.95, start + beats * every);
    place.connect(out);
    const wing = ctx.createBiquadFilter();
    wing.type = 'bandpass';
    wing.frequency.value = rand(900, 1600);
    wing.Q.value = 0.9;
    wing.connect(place);
    const volume = rand(0.16, 0.26) * strength;
    for (let i = 0; i < beats; i++) {
      const t = start + i * every;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(volume * (1 - (0.85 * i) / beats), t + 0.018);
      env.gain.linearRampToValueAtTime(0, t + 0.06);
      playNoise(ctx, noise.pink, t, 0.065).connect(env).connect(wing);
      end = Math.max(end, t + 0.065);
    }
  }
  return end - at;
}
