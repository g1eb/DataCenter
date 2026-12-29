import { noiseBuffers } from './noise.js';
import { createNature } from './nature.js';

// Everything the game plays, generated on the fly with the Web Audio API.
// `ctx` is an AudioContext, or an OfflineAudioContext when rendering to a file.
export function createSoundscape(ctx) {
  const noise = noiseBuffers(ctx);

  // A limiter last in line, so stacked sounds get squeezed instead of crackling.
  const limiter = ctx.createDynamicsCompressor();
  limiter.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(limiter);

  const natureBus = ctx.createGain();
  natureBus.connect(master);
  const nature = createNature(ctx, natureBus, noise);

  return {
    // Queue the calls and one-off sounds due before `until`. Call it about once a
    // second with a time a few seconds ahead of ctx.currentTime.
    schedule(until) {
      nature.schedule(until);
    },
  };
}
