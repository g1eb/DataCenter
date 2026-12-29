import { loopNoise } from './noise.js';

// What a data center sounds like from the fence line: mains hum from the
// transformers pushed until it distorts, electrical crackle, the roar of air
// handling, a thin whine on top, and equipment alarms going off inside.
// The steady part runs all the time; the soundscape's mix decides how much is heard.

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

export function createIndustry(ctx, out, noise) {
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
}
