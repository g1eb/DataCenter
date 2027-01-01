import { useCallback, useEffect, useRef, useState } from 'react';
import { createSoundscape } from './soundscape.js';

const LOOKAHEAD = 3;      // seconds of bird calls kept queued
const MUTED_KEY = 'dct-muted';

// The player's choice is remembered between visits where the browser allows it.
const savedMuted = () => {
  try { return localStorage.getItem(MUTED_KEY) === '1'; } catch { return false; }
};
const saveMuted = (muted) => {
  try { localStorage.setItem(MUTED_KEY, muted ? '1' : '0'); } catch { /* private browsing: not remembered */ }
};

// Runs the game's soundscape. Browsers only allow sound after the player has
// clicked or typed, so nothing starts until the first interaction.
//   megawatts   total power of everything built, which sets how much hum there is
//   built       { id, size, leaving } of the newest facility; a new id plays the
//               construction sound, then the neighbors it drives out leaving
// Returns { muted, toggleMuted } for a sound on/off button.
export function useSoundscape({ megawatts, built }) {
  const audio = useRef(null);     // { ctx, sound } once unlocked
  const load = useRef(megawatts);
  load.current = megawatts;
  const [muted, setMuted] = useState(savedMuted);
  const quiet = useRef(muted);
  quiet.current = muted;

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
        // Muting cuts the opening fade short, so only say so when it is muted.
        if (quiet.current) audio.current.sound.setMuted(true);
        pump();
        timer = setInterval(pump, 1000);
      }
      audio.current.ctx.resume();
    };

    // No hum from a tab nobody is looking at.
    const onVisibility = () => {
      if (!audio.current) return;
      if (document.hidden) audio.current.ctx.suspend();
      else audio.current.ctx.resume();
    };

    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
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

  // Facilities are numbered in the order they are built, so a number higher than
  // any heard so far is a new one. When the newest is removed, the one before it
  // becomes the newest again, and that must not sound like building. With nothing
  // left on the map the count starts over, as a new game numbers from one again.
  const lastBuilt = useRef(built?.id ?? 0);
  useEffect(() => {
    if (built && built.id > lastBuilt.current) audio.current?.sound.build(built.size, built.leaving);
    lastBuilt.current = built ? Math.max(lastBuilt.current, built.id) : 0;
  }, [built?.id]);

  const toggleMuted = useCallback(() => {
    setMuted((was) => {
      saveMuted(!was);
      audio.current?.sound.setMuted(!was);
      return !was;
    });
  }, []);

  return { muted, toggleMuted };
}
