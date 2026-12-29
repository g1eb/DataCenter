import { loopNoise } from './noise.js';
import { beeps } from './construction.js';

// What a data center sounds like from the fence line: mains hum from the
// transformers pushed until it distorts, electrical crackle, the roar of air
// handling and a thin whine on top. That steady part runs all the time; the
// soundscape's mix decides how much is heard. Over it come the signals of a site
// that never stops working: equipment alarms inside, delivery trucks backing up outside.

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
  return {
    // Queue the alarms and trucks due before `until`. `level` is the soundscape's
    // load, 0 to 1: nothing beeps before anything is built, and the more that is
    // built, the more often something does.
    schedule(until, level) {
      nextAlarm = Math.max(nextAlarm, ctx.currentTime);
      nextTruck = Math.max(nextTruck, ctx.currentTime);
      if (level <= 0) {
        nextAlarm = until + rand(0.5, 2);
        nextTruck = until + rand(3, 6);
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
    },
  };
}
