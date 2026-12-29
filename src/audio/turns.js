// Lets a set of occasional sounds take turns: one at a time, with a pause after
// each, so that no two of them ever play over one another. Every sound gets a
// turn before any comes round again, and none plays twice in a row.

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

//   sounds   whatever is taking turns: names, functions, anything
//   first    when the first turn is, in seconds
//   gap      [shortest, longest] pause between the end of one sound and the start of the next
export function takeTurns(sounds, { first, gap }) {
  let next = first;
  let waiting = [];
  let last = null;

  return {
    // Give out the turns that start between `now` and `until`. `play(sound, at)`
    // starts one and returns how long it lasts. `pace` scales the pauses: 2 halves
    // them, 0.5 doubles them.
    schedule(now, until, pace, play) {
      next = Math.max(next, now);
      while (next < until) {
        if (!waiting.length) {
          waiting = shuffled(sounds);
          // The next to play is taken from the end: move it if it has only just played.
          if (waiting.length > 1 && waiting.at(-1) === last) waiting.unshift(waiting.pop());
        }
        last = waiting.pop();
        const length = play(last, next);
        next += length + (gap[0] + Math.random() * (gap[1] - gap[0])) / pace;
      }
    },

    // No turn before `at`.
    holdUntil(at) {
      next = Math.max(next, at);
    },
  };
}
