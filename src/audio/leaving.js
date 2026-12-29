// The neighbors moving out: a car door, an engine starting, and the car pulling
// away down the street until it cannot be heard any more.

const rand = (lo, hi) => lo + Math.random() * (hi - lo);

function door(ctx, out, noise, at) {
  // The thump of the door...
  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(170, at);
  thump.frequency.exponentialRampToValueAtTime(55, at + 0.09);
  const body = ctx.createGain();
  body.gain.setValueAtTime(0.5, at);
  body.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  thump.connect(body).connect(out);
  thump.start(at);
  thump.stop(at + 0.2);
  // ...and the click of the latch.
  const click = ctx.createBufferSource();
  click.buffer = noise.white;
  const sharp = ctx.createBiquadFilter();
  sharp.type = 'bandpass';
  sharp.frequency.value = 2600;
  const snap = ctx.createGain();
  snap.gain.setValueAtTime(0.25, at);
  snap.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  click.connect(sharp).connect(snap).connect(out);
  click.start(at, Math.random() * 2, 0.06);
}

function car(ctx, out, noise, at) {
  const pitch = rand(0.85, 1.25);
  const from = rand(-0.5, 0.5);
  const to = from < 0 ? -1 : 1;                 // drives off to whichever side is nearer
  const place = ctx.createStereoPanner();
  place.pan.setValueAtTime(from, at);
  place.connect(out);

  door(ctx, place, noise, at);
  if (Math.random() < 0.6) door(ctx, place, noise, at + rand(0.25, 0.5));

  // The starter turning over.
  const starts = at + 0.75;
  const starter = ctx.createOscillator();
  starter.type = 'sawtooth';
  starter.frequency.value = 95 * pitch;
  const whir = ctx.createGain();
  whir.gain.setValueAtTime(0, starts);
  whir.gain.linearRampToValueAtTime(0.1, starts + 0.05);
  whir.gain.setValueAtTime(0.1, starts + 0.4);
  whir.gain.linearRampToValueAtTime(0, starts + 0.48);
  const crank = ctx.createOscillator();
  crank.frequency.value = 13;
  const crankDepth = ctx.createGain();
  crankDepth.gain.value = 0.08;
  crank.connect(crankDepth).connect(whir.gain);
  starter.connect(whir).connect(place);

  // The engine catching, revving, and pulling away through two gears.
  const runs = starts + 0.45;
  const away = runs + 0.9;
  const gone = away + 3.6;
  const engine = ctx.createOscillator();
  engine.type = 'sawtooth';
  engine.frequency.setValueAtTime(50 * pitch, runs);
  engine.frequency.linearRampToValueAtTime(85 * pitch, runs + 0.35);
  engine.frequency.linearRampToValueAtTime(62 * pitch, away);
  engine.frequency.linearRampToValueAtTime(125 * pitch, away + 1.4);
  engine.frequency.setValueAtTime(88 * pitch, away + 1.45);
  engine.frequency.linearRampToValueAtTime(135 * pitch, gone);
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.setValueAtTime(700, runs);
  muffle.frequency.linearRampToValueAtTime(240, gone);       // duller as it gets further off
  const level = ctx.createGain();
  level.gain.setValueAtTime(0, runs);
  level.gain.linearRampToValueAtTime(0.26, runs + 0.2);
  level.gain.setValueAtTime(0.26, away + 0.6);
  level.gain.linearRampToValueAtTime(0, gone);
  engine.connect(muffle).connect(level).connect(place);

  // Tyres on the road.
  const road = ctx.createBufferSource();
  road.buffer = noise.pink;
  const hiss = ctx.createBiquadFilter();
  hiss.type = 'bandpass';
  hiss.frequency.value = 950;
  const tyres = ctx.createGain();
  tyres.gain.setValueAtTime(0, away);
  tyres.gain.linearRampToValueAtTime(0.1, away + 0.9);
  tyres.gain.linearRampToValueAtTime(0, gone);
  road.connect(hiss).connect(tyres).connect(place);
  road.start(away, Math.random(), gone - away);

  place.pan.setValueAtTime(from, away);
  place.pan.linearRampToValueAtTime(to, gone);

  for (const o of [starter, crank]) { o.start(starts); o.stop(starts + 0.5); }
  engine.start(runs);
  engine.stop(gone + 0.05);
}

// `cars` households pack up and go, one after another.
export function playDeparture(ctx, out, noise, cars, at = ctx.currentTime) {
  for (let i = 0; i < cars; i++) car(ctx, out, noise, at + i * rand(0.9, 1.5));
}
