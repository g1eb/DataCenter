import { loopNoise, playNoise } from './noise.js';
import { takeTurns } from './turns.js';
import { beeps } from './construction.js';

// What a data center sounds like from the fence line: mains hum from the
// transformers pushed until it distorts, electrical crackle, the roar of air
// handling and a thin whine on top. That steady part runs all the time; the
// soundscape's mix decides how much is heard. Over it come the signals of a site
// that never stops working: equipment alarms inside, delivery trucks backing up outside,
// and heavy plant cutting in and out: chiller compressors, and on the bigger
// sites a backup diesel generator being run up.

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function tone(ctx, out, type, hz, volume) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = hz;
  const level = ctx.createGain();
  level.gain.value = volume;
  osc.connect(level).connect(out);
  osc.start();
}

function filtered(ctx, out, buf, type, hz, q, volume) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz;
  filter.Q.value = q;
  const level = ctx.createGain();
  level.gain.value = volume;
  loopNoise(ctx, buf).connect(filter).connect(level).connect(out);
  return level;
}

// Soft clipping: whatever goes in comes out squashed and gritty.
function overdrive(ctx, amount) {
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * amount);
  shaper.curve = curve;
  shaper.oversample = '2x';
  return shaper;
}

// One beep from a piece of equipment somewhere on the site.
function beep(ctx, out, at, hz, length, pan, type = 'square') {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = hz;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(0.04, at + 0.008);
  env.gain.setValueAtTime(0.04, at + length - 0.015);
  env.gain.linearRampToValueAtTime(0, at + length);
  const place = ctx.createStereoPanner();
  place.pan.value = pan;
  osc.connect(env).connect(place).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

const ALARMS = [
  // A power supply complaining: three quick high beeps.
  (ctx, out, at, pan) => { for (let i = 0; i < 3; i++) beep(ctx, out, at + i * 0.16, 2400, 0.08, pan); },
  // A door or panel alarm: two tones, back and forth.
  (ctx, out, at, pan) => { for (let i = 0; i < 4; i++) beep(ctx, out, at + i * 0.3, i % 2 ? 1500 : 1850, 0.24, pan, 'triangle'); },
  // A single chirp, the kind nobody can ever find.
  (ctx, out, at, pan) => beep(ctx, out, at, 3100, 0.06, pan),
  // A long steady fault tone.
  (ctx, out, at, pan) => beep(ctx, out, at, 980, 0.9, pan),
];

// A delivery truck backing up to a loading dock somewhere on a site.
const TRUCK_PITCHES = [1250, 1090, 1420, 1180];
function truck(ctx, out, at) {
  const place = ctx.createStereoPanner();
  place.pan.value = rand(-0.8, 0.8);
  place.connect(out);
  beeps(ctx, place, at, Math.round(rand(4, 9)), pick(TRUCK_PITCHES), rand(0.03, 0.055));
}

// A gain that comes up over `attack` seconds, holds, and falls away over `release`.
function swell(ctx, at, length, peak, attack, release) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(peak, at + attack);
  env.gain.setValueAtTime(peak, at + length - release);
  env.gain.linearRampToValueAtTime(0, at + length);
  return env;
}

// A gain that throbs between `floor` and 1, `hz` times a second.
function throb(ctx, at, end, hz, floor) {
  const gate = ctx.createGain();
  gate.gain.value = (1 + floor) / 2;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = hz;
  const depth = ctx.createGain();
  depth.gain.value = (1 - floor) / 2;
  lfo.connect(depth).connect(gate.gain);
  lfo.start(at);
  lfo.stop(end);
  return gate;
}

// A chiller compressor cutting in: a clunk as the contactor closes, then a
// shuddering low rumble for a few seconds until it cuts out again.
function compressor(ctx, out, at, noise) {
  const length = rand(4, 7);
  const place = ctx.createStereoPanner();
  place.pan.value = rand(-0.6, 0.6);
  place.connect(out);

  const clunk = ctx.createOscillator();
  clunk.frequency.setValueAtTime(95, at);
  clunk.frequency.exponentialRampToValueAtTime(42, at + 0.1);
  const hit = ctx.createGain();
  hit.gain.setValueAtTime(0.35, at);
  hit.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  clunk.connect(hit).connect(place);
  clunk.start(at);
  clunk.stop(at + 0.2);

  const body = ctx.createBiquadFilter();
  body.type = 'lowpass';
  body.frequency.value = 280;
  const shudder = throb(ctx, at, at + length, rand(10, 13), 0.5);
  body.connect(shudder).connect(swell(ctx, at, length, 0.3, 0.5, 1.1)).connect(place);
  for (const hz of [49, 98.5, 147]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    // It labours up to speed, and sags as it cuts out.
    osc.frequency.setValueAtTime(hz * 0.8, at);
    osc.frequency.linearRampToValueAtTime(hz, at + 0.6);
    osc.frequency.setValueAtTime(hz, at + length - 1);
    osc.frequency.linearRampToValueAtTime(hz * 0.7, at + length);
    osc.connect(body);
    osc.start(at);
    osc.stop(at + length);
  }
  const air = ctx.createGain();
  air.gain.value = 1.5;
  playNoise(ctx, noise.brown, at, length).connect(air).connect(body);
  return length;
}

// The backup diesel generator on its test run: the starter whining up, the
// engine catching, a slow heavy chug for a while, and then it winds down.
function generator(ctx, out, at, noise) {
  const length = rand(7, 11);
  const place = ctx.createStereoPanner();
  place.pan.value = rand(-0.6, 0.6);
  place.connect(out);

  const starter = ctx.createOscillator();
  starter.type = 'sawtooth';
  starter.frequency.setValueAtTime(110, at);
  starter.frequency.linearRampToValueAtTime(290, at + 0.8);
  const whine = ctx.createBiquadFilter();
  whine.type = 'bandpass';
  whine.frequency.value = 700;
  whine.Q.value = 1.2;
  starter.connect(whine).connect(throb(ctx, at, at + 0.9, 34, 0.3)).connect(swell(ctx, at, 0.9, 0.14, 0.1, 0.15)).connect(place);
  starter.start(at);
  starter.stop(at + 0.9);

  const run = at + 0.7;
  const running = length - 0.7;
  const exhaust = ctx.createBiquadFilter();
  exhaust.type = 'lowpass';
  exhaust.frequency.value = 480;
  const idle = rand(28, 34);        // firing strokes: the pitch of the chug
  exhaust.connect(throb(ctx, run, at + length, idle / 2, 0.25)).connect(swell(ctx, run, running, 0.42, 0.7, 1.8)).connect(place);
  for (const [times, type] of [[1, 'sawtooth'], [2, 'square'], [3, 'sawtooth']]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(idle * times * 0.6, run);
    osc.frequency.linearRampToValueAtTime(idle * times, run + 0.8);
    osc.frequency.setValueAtTime(idle * times, at + length - 1.8);
    osc.frequency.linearRampToValueAtTime(idle * times * 0.45, at + length);
    const share = ctx.createGain();
    share.gain.value = 1 / times;
    osc.connect(share).connect(exhaust);
    osc.start(run);
    osc.stop(at + length);
  }
  const rattle = ctx.createGain();
  rattle.gain.value = 1.2;
  playNoise(ctx, noise.brown, run, running).connect(rattle).connect(exhaust);
  return length;
}

// Sites with less load than this have no generator to test.
const GENERATOR_FROM = 0.4;

// `out` takes the steady hum; `signals` takes the alarms and trucks, which the
// soundscape keeps audible even when only a little has been built.
export function createIndustry(ctx, out, noise, signals = out) {
  // Transformer hum: the 60 Hz mains and its harmonics, overdriven so it growls.
  // Small speakers cannot play 60 Hz at all, so the harmonics carry it.
  const growl = overdrive(ctx, 2.6);
  const humLevel = ctx.createGain();
  humLevel.gain.value = 0.55;
  growl.connect(humLevel).connect(out);
  tone(ctx, growl, 'sine', 60, 0.5);
  tone(ctx, growl, 'sine', 120, 0.4);
  tone(ctx, growl, 'triangle', 180, 0.16);
  tone(ctx, growl, 'sine', 240, 0.1);
  tone(ctx, growl, 'sine', 360, 0.05);
  // A second transformer a hair out of tune, so the hum throbs.
  tone(ctx, growl, 'sine', 120.6, 0.25);

  // Buzz: the rattle of laminations, in two bands.
  for (const [hz, centre, volume] of [[120, 480, 0.13], [60, 900, 0.07]]) {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = centre;
    band.Q.value = 2.5;
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = hz;
    const level = ctx.createGain();
    level.gain.value = volume;
    saw.connect(band).connect(level).connect(out);
    saw.start();
  }

  // Fuzz: hiss chopped 120 times a second, the crackle of high voltage.
  const fuzz = filtered(ctx, out, noise.white, 'highpass', 1400, 0.7, 0);
  const chop = ctx.createOscillator();
  chop.type = 'square';
  chop.frequency.value = 120;
  const chopDepth = ctx.createGain();
  chopDepth.gain.value = 0.045;
  const chopBase = ctx.createConstantSource();
  chopBase.offset.value = 0.045;
  chop.connect(chopDepth).connect(fuzz.gain);
  chopBase.connect(fuzz.gain);
  chop.start();
  chopBase.start();

  // Cooling: a deep rumble, a wide roar and the hiss of moving air.
  filtered(ctx, out, noise.brown, 'lowpass', 140, 0.7, 0.5);
  filtered(ctx, out, noise.pink, 'bandpass', 320, 0.8, 0.7);
  filtered(ctx, out, noise.white, 'bandpass', 1800, 1.2, 0.045);

  // Fan whine: two close pitches that beat slowly against each other.
  tone(ctx, out, 'sine', 1470, 0.014);
  tone(ctx, out, 'sine', 1477, 0.014);

  let nextAlarm = ctx.currentTime + rand(1, 3);
  let nextTruck = ctx.currentTime + rand(2, 5);
  // Heavy plant takes turns, so two machines never start up over each other.
  const plant = takeTurns([compressor, generator], { first: ctx.currentTime + rand(4, 8), gap: [7, 14] });
  return {
    // Queue the alarms, trucks and plant due before `until`. `level` is the soundscape's
    // load, 0 to 1: nothing beeps before anything is built, and the more that is
    // built, the more often something does.
    schedule(until, level) {
      nextAlarm = Math.max(nextAlarm, ctx.currentTime);
      nextTruck = Math.max(nextTruck, ctx.currentTime);
      if (level <= 0) {
        nextAlarm = until + rand(0.5, 2);
        nextTruck = until + rand(3, 6);
        plant.holdUntil(until + rand(4, 8));
        return;
      }
      while (nextAlarm < until) {
        pick(ALARMS)(ctx, signals, nextAlarm, rand(-0.7, 0.7));
        nextAlarm += rand(2, 6) / (0.35 + level * 2.2);
      }
      while (nextTruck < until) {
        truck(ctx, signals, nextTruck);
        nextTruck += rand(6, 13) / (0.5 + level * 1.5);
      }
      plant.schedule(ctx.currentTime, until, 0.5 + level, (machine, at) => (
        (machine === generator && level < GENERATOR_FROM ? compressor : machine)(ctx, out, at, noise)
      ));
    },
  };
}
