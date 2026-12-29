import { useEffect, useRef, useState } from 'react';

// The address of the game, or of the game in one zip code: https://…/?zip=90210
const linkTo = (zip) => `${window.location.origin}${window.location.pathname}${zip ? `?zip=${zip}` : ''}`;

// Phones and tablets have a share sheet worth using; elsewhere copying is quicker.
const canShare = () => typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or a page not served over HTTPS.
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(field);
    field.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch { done = false; }
    field.remove();
    return done;
  }
}

// Copies a link to the game, or opens the share sheet on a phone. Once a zip
// code is being played, the link opens the game there.
export default function ShareButton({ place }) {
  const [note, setNote] = useState('');
  const timer = useRef(null);
  const sharing = canShare();
  const where = place ? `this game in ${place.name}` : 'Build a Data Center';
  const label = sharing ? `Share the link to ${where}` : `Copy the link to ${where}`;

  useEffect(() => () => clearTimeout(timer.current), []);

  const say = (text) => {
    setNote(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(''), 2200);
  };

  const onClick = async () => {
    const url = linkTo(place?.zip);
    if (sharing) {
      try {
        await navigator.share({ title: 'Build a Data Center', text: place ? `What would a data center cost ${place.name}?` : undefined, url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;     // the player closed the sheet
      }
    }
    say((await copy(url)) ? 'Link copied' : 'Could not copy the link');
  };

  return (
    <span className="share">
      <button className="btn-icon" onClick={onClick} aria-label={label} title={label}>
        {note === 'Link copied' ? <CheckIcon /> : <LinkIcon />}
      </button>
      {/* Read out by screen readers when it changes. */}
      <span className={note ? 'share-note on' : 'share-note'} role="status">{note}</span>
    </span>
  );
}

function LinkIcon() {
  return (
    <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8.3 11.7a3.6 3.6 0 0 0 5.1 0l2.7-2.7a3.6 3.6 0 0 0-5.1-5.1l-1 1" />
      <path d="M11.7 8.3a3.6 3.6 0 0 0-5.1 0L3.9 11a3.6 3.6 0 0 0 5.1 5.1l1-1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 10.5l3.6 3.6 7.4-8" />
    </svg>
  );
}
