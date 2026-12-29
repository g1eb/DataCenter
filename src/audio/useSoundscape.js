import { useEffect, useRef } from 'react';
import { createSoundscape } from './soundscape.js';

const LOOKAHEAD = 3;      // seconds of bird calls kept queued

// Runs the game's soundscape. Browsers only allow sound after the player has
// clicked or typed, so nothing starts until the first interaction.
//   megawatts   total power of everything built, which sets how much hum there is
//   built       { id, size } of the newest facility; a new id plays the construction sound
export function useSoundscape({ megawatts, built }) {
  const audio = useRef(null);     // { ctx, sound } once unlocked
  const load = useRef(megawatts);
  load.current = megawatts;

  useEffect(() => {
    let timer;
    const pump = () => audio.current.sound.schedule(audio.current.ctx.currentTime + LOOKAHEAD);

    const unlock = () => {
      if (!audio.current) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        audio.current = { ctx, sound: createSoundscape(ctx) };
        audio.current.sound.setLoad(load.current, true);
        pump();
        timer = setInterval(pump, 1000);
      }
      audio.current.ctx.resume();
    };

    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      clearInterval(timer);
      audio.current?.ctx.close();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    audio.current?.sound.setLoad(megawatts);
  }, [megawatts]);

  const lastBuilt = useRef(built?.id);
  useEffect(() => {
    if (built && built.id !== lastBuilt.current) audio.current?.sound.build(built.size);
    lastBuilt.current = built?.id;
  }, [built?.id]);
}
