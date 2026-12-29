// Looping noise, the raw material for wind, surf, fans and dust.
//   white  equal energy at every pitch: hiss
//   pink   less energy the higher it goes: wind, rain, air handling
//   brown  mostly low rumble: surf, distant engines

const SECONDS = 5;
const BLEND = 0.25;     // seconds at the seam cross-faded so the loop does not click

function generate(kind, length) {
  const out = new Float32Array(length);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === 'pink') {
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      out[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
    } else if (kind === 'brown') {
      last = (last + 0.02 * white) / 1.02;
      out[i] = last * 3.5;
    } else {
      out[i] = white;
    }
  }
  return out;
}

function buffer(ctx, kind) {
  const length = Math.floor(ctx.sampleRate * SECONDS);
  const blend = Math.floor(ctx.sampleRate * BLEND);
  const raw = generate(kind, length + blend);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  data.set(raw.subarray(0, length));
  // Fade what would have come after the end into the start, so end and start join up.
  for (let i = 0; i < blend; i++) {
    const t = i / blend;
    data[i] = raw[length + i] * (1 - t) + raw[i] * t;
  }
  return buf;
}

export function noiseBuffers(ctx) {
  return { white: buffer(ctx, 'white'), pink: buffer(ctx, 'pink'), brown: buffer(ctx, 'brown') };
}

// A noise source that plays forever, starting somewhere random so two of them never line up.
export function loopNoise(ctx, buf) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.start(0, Math.random() * buf.duration);
  return src;
}

// A stretch of noise that plays once, from `at` for `length` seconds.
export function playNoise(ctx, buf, at, length) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;        // so a stretch longer than the recording still plays through
  src.start(at, Math.random() * buf.duration);
  src.stop(at + length);
  return src;
}
