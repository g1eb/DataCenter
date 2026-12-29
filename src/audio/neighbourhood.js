import { playNoise } from './noise.js';

// The people who live here, heard from a distance: someone ringing a bicycle
// bell as they ride by, a dog barking a few yards over, a lawn sprinkler.
// These are the neighbors the facilities drive out, so they fade with the
// rest of the place. Each takes (ctx, out, at, noise), plays once starting
// at `at`, and returns how many seconds it lasts.

const rand = (lo, hi) => lo + Math.random() * (hi - lo);

// One strike of a small bell: a few pure tones that ring on and die away, the
// high ones first.
function ding(ctx, out, at, volume) {
  for (const [hz, share, ring] of [[2150, 1, 1.1], [4350, 0.45, 0.7], [5900, 0.25, 0.4]]) {
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(volume * share, at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    osc.connect(env).connect(out);
    osc.start(at);
    osc.stop(at + ring + 0.02);
  }
}

// A bicycle passing from one side to the other: the freewheel ticking, and a
// "ding-ding" on the way.
export function bicycle(ctx, out, at, noise) {
  const length = rand(2.6, 3.4);
  const from = Math.random() < 0.5 ? -0.8 : 0.8;
  const place = ctx.createStereoPanner();
  place.pan.setValueAtTime(from, at);
  place.pan.linearRampToValueAtTime(-from, at + length);
  place.connect(out);
  // Loudest as it goes by in the middle.
  const pass = ctx.createGain();
  pass.gain.setValueAtTime(0.25, at);
  pass.gain.linearRampToValueAtTime(1, at + length / 2);
  pass.gain.linearRampToValueAtTime(0.25, at + length);
  pass.connect(place);

  const ticks = ctx.createBiquadFilter();
  ticks.type = 'highpass';
  ticks.frequency.value = 3800;
  ticks.connect(pass);
  for (let t = at; t < at + length; t += 0.07) {
    const env = ctx.createGain();
    env.gain.value = 0;
    env.gain.setValueAtTime(0.02, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    playNoise(ctx, noise.white, t, 0.014).connect(env).connect(ticks);
  }

  const first = at + length * rand(0.3, 0.45);
  const volume = rand(0.035, 0.055);
  ding(ctx, pass, first, volume);
  ding(ctx, pass, first + 0.2, volume);
  return length + 0.8;      // the last ding rings on a little after the bicycle has gone
}

// A dog a few yards over: two to five barks, muffled by the houses in between.
export function dog(ctx, out, at, noise) {
  const place = ctx.createStereoPanner();
  place.pan.value = rand(-0.8, 0.8);
  place.connect(out);
  const distance = ctx.createBiquadFilter();
  distance.type = 'lowpass';
  distance.frequency.value = 2400;
  distance.connect(place);
  const pitch = rand(0.8, 1.25);      // small dog or big dog
  const barks = Math.round(rand(2, 5));
  let t = at;
  for (let i = 0; i < barks; i++) {
    const length = rand(0.11, 0.15);
    const volume = rand(0.09, 0.13);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const mouth = ctx.createBiquadFilter();
    mouth.type = 'bandpass';
    mouth.frequency.value = 850 * pitch;
    mouth.Q.value = 1.3;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(290 * pitch, t + length);
    osc.connect(mouth);
    // The rough edge of a bark.
    const grit = ctx.createGain();
    grit.gain.value = 1.2;
    playNoise(ctx, noise.pink, t, length).connect(grit).connect(mouth);
    mouth.connect(env).connect(distance);
    osc.start(t);
    osc.stop(t + length + 0.02);
    // Barks come in twos and threes with a breath in between.
    t += length + (i % 3 === 2 ? rand(0.5, 0.9) : rand(0.12, 0.2));
  }
  return t - at;
}

// A lawn sprinkler: "tk, tk, tk, tk" as it works its way across, then the quick
// rattle as it swings back.
export function sprinkler(ctx, out, at, noise) {
  const place = ctx.createStereoPanner();
  const side = rand(-0.7, 0.7);
  place.connect(out);
  const spray = ctx.createBiquadFilter();
  spray.type = 'highpass';
  spray.frequency.value = 2600;
  spray.connect(place);
  const volume = rand(0.035, 0.05);
  const tick = (t, loudness) => {
    const env = ctx.createGain();
    env.gain.value = 0;
    env.gain.setValueAtTime(loudness, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    playNoise(ctx, noise.white, t, 0.05).connect(env).connect(spray);
  };
  const across = Math.round(rand(12, 17));
  const every = rand(0.19, 0.23);
  let t = at;
  // The spray drifts a little to one side as the head turns.
  place.pan.setValueAtTime(side - 0.15, t);
  place.pan.linearRampToValueAtTime(side + 0.15, t + across * every);
  for (let i = 0; i < across; i++, t += every) tick(t, volume);
  for (let i = 0; i < 14; i++, t += 0.055) tick(t, volume * 0.7);
  return t - at;
}
