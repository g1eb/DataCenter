import { useEffect, useRef } from 'react';
import { createSoundscape } from './soundscape.js';

const LOOKAHEAD = 3;      // seconds of bird calls kept queued

// Runs the game's soundscape. Browsers only allow sound after the player has
// clicked or typed, so nothing starts until the first interaction.
export function useSoundscape() {
  const audio = useRef(null);     // { ctx, sound } once unlocked

  useEffect(() => {
    let timer;
    const pump = () => audio.current.sound.schedule(audio.current.ctx.currentTime + LOOKAHEAD);

    const unlock = () => {
      if (!audio.current) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        audio.current = { ctx, sound: createSoundscape(ctx) };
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
}
