import { noiseBuffers } from './noise.js';
import { createNature } from './nature.js';
import { createIndustry } from './industry.js';
import { playConstruction } from './construction.js';
import { playDeparture } from './leaving.js';
import { takeOff } from './wetland.js';

const FULL_LOAD = 3000;     // megawatts at which nature is all but gone
const VOLUME = 0.7;
const FADE = 1.2;           // seconds a change in the mix takes to settle
const FADE_IN = 4;          // seconds the sound takes to come up when it first starts

// 0 with nothing built, rising quickly at first and levelling off: the first
// megawatt is noticed, the three-thousandth is not.
export function loadLevel(megawatts) {
  return Math.min(1, Math.log10(1 + Math.max(0, megawatts)) / Math.log10(1 + FULL_LOAD));
}

// Everything the game plays, generated on the fly with the Web Audio API.
// `ctx` is an AudioContext, or an OfflineAudioContext when rendering to a file.
export function createSoundscape(ctx) {
  const noise = noiseBuffers(ctx);

  // A limiter last in line, so stacked sounds get squeezed instead of crackling.
  const limiter = ctx.createDynamicsCompressor();
  limiter.connect(ctx.destination);
  // The sound comes up over a few seconds, never all at once: it starts the
  // moment a new player first touches the page, and their volume may be high.
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE_IN);
  master.connect(limiter);

  const natureBus = ctx.createGain();
  natureBus.connect(master);
  const nature = createNature(ctx, natureBus, noise);
  const industryBus = ctx.createGain();
  industryBus.gain.value = 0;
  industryBus.connect(master);
  // Alarms and reversing trucks get a bus of their own, so they can be heard
  // from the first small facility on, while the hum is still faint.
  const signalBus = ctx.createGain();
  signalBus.gain.value = 0;
  signalBus.connect(master);
  const industry = createIndustry(ctx, industryBus, noise, signalBus);

  const effects = ctx.createGain();
  effects.gain.value = 0.8;
  effects.connect(master);

  let life = 1;       // how much of the place is still there, 1 down to 0

  return {
    // Queue the bird calls and alarms due before `until`. Call it about once a
    // second with a time a few seconds ahead of ctx.currentTime.
    schedule(until) {
      nature.schedule(until, life);
      industry.schedule(until, 1 - life);
    },

    setMuted(muted) {
      // Leave the opening fade where it has got to, and go on from there.
      if (master.gain.cancelAndHoldAtTime) master.gain.cancelAndHoldAtTime(ctx.currentTime);
      else master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.05);
    },

    // A facility was placed. `size` is its rank, 0 (smallest) to 4; `leaving` is
    // how many neighbors it will drive out.
    build(size, leaving = 0, at = ctx.currentTime) {
      playConstruction(ctx, effects, noise, size, at);
      // Whatever birds are still about take off as it lands. Fewer each time.
      if (life > 0.15) takeOff(ctx, effects, at + 0.45, noise, Math.min(1, life * 1.4));
      // One car for a handful of people, up to four when thousands go.
      const cars = leaving > 0 ? Math.min(4, 1 + Math.floor(Math.log10(leaving))) : 0;
      playDeparture(ctx, effects, noise, cars, at + 2);
    },

    // Set the mix for the megawatts built so far: more hum, less of everything else.
    // `at once` skips the fade, for rendering a fixed moment to a file.
    setLoad(megawatts, atOnce = false) {
      const level = loadLevel(megawatts);
      life = 1 - level;
      // The place fades about as fast as it is built over. The hum starts as a
      // murmur under it and only takes over once the big facilities arrive, so
      // for most of a game the two are heard together.
      const natureGain = life ** 1.1;
      const industryGain = megawatts > 0 ? 0.06 + 0.55 * level ** 1.5 : 0;
      const signalGain = megawatts > 0 ? 0.55 + 0.45 * level : 0;
      const now = ctx.currentTime;
      if (atOnce) {
        natureBus.gain.setValueAtTime(natureGain, now);
        industryBus.gain.setValueAtTime(industryGain, now);
        signalBus.gain.setValueAtTime(signalGain, now);
      } else {
        natureBus.gain.setTargetAtTime(natureGain, now, FADE);
        industryBus.gain.setTargetAtTime(industryGain, now, FADE);
        signalBus.gain.setTargetAtTime(signalGain, now, FADE);
      }
    },
  };
}
