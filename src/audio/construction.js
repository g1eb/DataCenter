// The sound of a facility going in: a whoosh as it drops, a thud as it lands,
// the till ringing up the deal, then trucks idling and beeping as they back up, and steel being knocked about.
// Bigger facilities land harder, bring more trucks and keep them busy for longer.

const rand = (lo, hi) => lo + Math.random() * (hi - lo);

// A stretch of noise that plays once.
function burst(ctx, buf, at, length) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.start(at, Math.random() * (buf.duration - length), length);
  return src;
}

// A gain that rises to `peak` and falls away again.
function envelope(ctx, at, attack, peak, length) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(peak, at + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  return env;
}

function whoosh(ctx, out, noise, at) {
  const sweep = ctx.createBiquadFilter();
  sweep.type = 'bandpass';
  sweep.Q.value = 1.4;
  sweep.frequency.setValueAtTime(260, at);
  sweep.frequency.exponentialRampToValueAtTime(2600, at + 0.42);
  burst(ctx, noise.white, at, 0.6).connect(sweep).connect(envelope(ctx, at, 0.3, 0.5, 0.55)).connect(out);
}

function thud(ctx, out, noise, at, size) {
  const drop = ctx.createOscillator();
  drop.frequency.setValueAtTime(130 - size * 12, at);
  drop.frequency.exponentialRampToValueAtTime(36, at + 0.3);
  drop.connect(envelope(ctx, at, 0.008, 0.9, 0.55 + size * 0.08)).connect(out);
  drop.start(at);
  drop.stop(at + 1.1);
  // The dust it kicks up.
  const dull = ctx.createBiquadFilter();
  dull.type = 'lowpass';
  dull.frequency.value = 1100;
  burst(ctx, noise.pink, at, 0.4).connect(dull).connect(envelope(ctx, at, 0.01, 0.9, 0.35)).connect(out);
}

// A diesel engine ticking over.
function engine(ctx, out, at, length) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(48, at);
  osc.frequency.linearRampToValueAtTime(58, at + length * 0.5);
  osc.frequency.linearRampToValueAtTime(44, at + length);
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 260;
  const level = ctx.createGain();
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(0.3, at + 0.25);
  level.gain.setValueAtTime(0.3, at + length - 0.5);
  level.gain.linearRampToValueAtTime(0, at + length);
  // The chug: the volume wobbling eleven times a second.
  const chug = ctx.createOscillator();
  chug.frequency.value = 11;
  const depth = ctx.createGain();
  depth.gain.value = 0.12;
  chug.connect(depth).connect(level.gain);
  osc.connect(muffle).connect(level).connect(out);
  for (const o of [osc, chug]) { o.start(at); o.stop(at + length + 0.05); }
}

// A reversing alarm. Every truck's is pitched a little differently.
export function beeps(ctx, out, at, count, hz = 1250, volume = 0.08) {
  const soften = ctx.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 3200;
  soften.connect(out);
  for (let i = 0; i < count; i++) {
    const t = at + i * 0.5;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = hz;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.01);
    env.gain.setValueAtTime(volume, t + 0.2);
    env.gain.linearRampToValueAtTime(0, t + 0.23);
    osc.connect(env).connect(soften);
    osc.start(t);
    osc.stop(t + 0.25);
  }
}

// Steel on steel: two pitches that do not agree, ringing briefly.
function clank(ctx, out, at) {
  const pitch = rand(0.85, 1.2);
  for (const hz of [820, 1370, 2150]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = hz * pitch;
    osc.connect(envelope(ctx, at, 0.003, 0.07, rand(0.12, 0.3))).connect(out);
    osc.start(at);
    osc.stop(at + 0.35);
  }
}

// One strike of a small bell: a pitch and two overtones that are not quite in
// tune with it, which is what makes it sound like metal.
function bell(ctx, out, at, hz, volume) {
  for (const [ratio, share, ring] of [[1, 1, 0.7], [2.76, 0.45, 0.45], [5.4, 0.2, 0.25]]) {
    const osc = ctx.createOscillator();
    osc.frequency.value = hz * ratio;
    osc.connect(envelope(ctx, at, 0.004, volume * share, ring)).connect(out);
    osc.start(at);
    osc.stop(at + ring + 0.05);
  }
}

// The till: the drawer knocking open, a soft two-note "cha-ching", and a few coins settling.
function till(ctx, out, noise, at) {
  const knock = ctx.createBiquadFilter();
  knock.type = 'bandpass';
  knock.frequency.value = 1700;
  burst(ctx, noise.white, at, 0.08).connect(knock).connect(envelope(ctx, at, 0.003, 0.1, 0.06)).connect(out);
  bell(ctx, out, at + 0.07, 2093, 0.07);
  bell(ctx, out, at + 0.19, 2637, 0.085);
  for (let i = 0; i < 4; i++) {
    const t = at + 0.3 + i * rand(0.05, 0.09);
    const coin = ctx.createOscillator();
    coin.frequency.value = rand(3600, 5200);
    coin.connect(envelope(ctx, t, 0.002, 0.022, 0.07)).connect(out);
    coin.start(t);
    coin.stop(t + 0.1);
  }
}

// `size` is the facility's rank: 0 for an Edge Node up to 4 for a Giga Site.
export function playConstruction(ctx, out, noise, size, at = ctx.currentTime) {
  const landed = at + 0.42;
  const count = 5 + size * 2;           // beeps from the first truck
  const busy = 1 + count * 0.5;         // seconds of truck work after it lands
  whoosh(ctx, out, noise, at);
  thud(ctx, out, noise, landed, size);
  till(ctx, out, noise, landed + 0.12);
  engine(ctx, out, landed + 0.1, busy);
  beeps(ctx, out, landed + 0.35, count);
  // Bigger jobs bring more trucks, backing up out of step with the first.
  if (size >= 1) beeps(ctx, out, landed + 0.95, count - 2, 1090);
  if (size >= 3) beeps(ctx, out, landed + 1.6, count - 3, 1420);
  for (let i = 0; i <= size; i++) clank(ctx, out, landed + rand(0.5, busy));
}
