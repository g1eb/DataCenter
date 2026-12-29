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
