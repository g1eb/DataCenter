import { loopNoise } from './noise.js';

// What a data center sounds like from the fence line: mains hum from the
// transformers, the roar of air handling, and a thin whine on top.
// It runs all the time; the soundscape's mix decides how much of it is heard.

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
}

export function createIndustry(ctx, out, noise) {
  // Transformer hum: the 60 Hz mains and its harmonics. Small speakers cannot
  // play 60 Hz at all, so the harmonics carry it.
  tone(ctx, out, 'sine', 60, 0.5);
  tone(ctx, out, 'sine', 120, 0.34);
  tone(ctx, out, 'triangle', 180, 0.12);
  tone(ctx, out, 'sine', 240, 0.07);
  tone(ctx, out, 'sine', 360, 0.035);

  // The rattle on top of the hum.
  const buzz = ctx.createBiquadFilter();
  buzz.type = 'bandpass';
  buzz.frequency.value = 480;
  buzz.Q.value = 2;
  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.value = 120;
  const buzzLevel = ctx.createGain();
  buzzLevel.gain.value = 0.06;
  saw.connect(buzz).connect(buzzLevel).connect(out);
  saw.start();

  // Cooling: a wide low roar and the hiss of moving air.
  filtered(ctx, out, noise.pink, 'bandpass', 320, 0.8, 0.55);
  filtered(ctx, out, noise.white, 'bandpass', 1800, 1.2, 0.035);

  // Fan whine: two close pitches that beat slowly against each other.
  tone(ctx, out, 'sine', 1470, 0.012);
  tone(ctx, out, 'sine', 1477, 0.012);
}
