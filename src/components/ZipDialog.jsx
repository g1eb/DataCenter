import { useState } from 'react';
import { lookupZip } from '../data/lookup.js';

const ERRORS = {
  'not-found': 'No US zip code matches that. Try another.',
  network: 'Could not reach the zip code lookup. Check your connection and try again.',
};

// Where the game opens when the address carries no zip code of its own.
export const DEFAULT_ZIP = '90210';

export default function ZipDialog({ initialZip = '', onStart, onAbout }) {
  const [zip, setZip] = useState(initialZip || DEFAULT_ZIP);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    if (!/^\d{5}$/.test(zip)) return setError('Enter a five-digit US zip code.');
    setBusy(true);
    setError(null);
    try {
      onStart(await lookupZip(zip));
    } catch (err) {
      setError(ERRORS[err.message] || ERRORS.network);
      setBusy(false);
    }
  }

  return (
    <div className="overlay">
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="zip-title" onSubmit={submit}>
        <p className="eyebrow">Congratulations on the promotion</p>
        <h2 id="zip-title">Welcome, CEO.</h2>
        <p>
          The board wants compute, and it wants it cheap. Pick a market, find the land nobody is using
          (nobody who votes, anyway) and start building.
        </p>
        <label className="field">
          <span>Zip code to develop</span>
          <input
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            placeholder={DEFAULT_ZIP}
            value={zip}
            onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))}
            autoFocus
          />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Surveying…' : 'Break ground'}</button>
          <button type="button" className="btn-link" onClick={onAbout}>What is this?</button>
        </div>
      </form>
    </div>
  );
}
