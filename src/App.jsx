import { useCallback, useEffect, useReducer, useState } from 'react';
import GameMap from './map/GameMap.jsx';
import ZipDialog from './components/ZipDialog.jsx';
import AboutDialog from './components/AboutDialog.jsx';
import BuildBar from './components/BuildBar.jsx';
import ImpactPanel from './components/ImpactPanel.jsx';
import EndDialog from './components/EndDialog.jsx';
import ShareButton from './components/ShareButton.jsx';
import { reducer, initialState, costOf, incomeFor, incomePerSecond } from './game/economy.js';
import { TIERS, TIER_BY_ID } from './game/tiers.js';
import { money, count } from './game/format.js';
import { useSoundscape } from './audio/useSoundscape.js';

const zipFromUrl = () => {
  const zip = new URLSearchParams(window.location.search).get('zip') || '';
  return /^\d{5}$/.test(zip) ? zip : '';
};

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [about, setAbout] = useState(false);
  const playing = state.phase === 'playing';
  const newest = state.centers.at(-1);
  const { muted, toggleMuted } = useSoundscape({ megawatts: state.mw, built: newest && { id: newest.id, size: TIERS.indexOf(TIER_BY_ID[newest.tierId]), leaving: newest.exodus } });

  // One game tick a second.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(timer);
  }, [playing]);

  const start = useCallback((place) => {
    // Keep the zip code in the address so a game can be shared as a link.
    window.history.replaceState(null, '', `?zip=${place.zip}`);
    dispatch({ type: 'start', place });
  }, []);

  const tier = TIER_BY_ID[state.selected];
  const population = state.place?.population || 0;
  const quote = useCallback((t, metres) => incomeFor(t, population, metres), [population]);
  const onPlace = useCallback((site) => dispatch({ type: 'place', ...site }), []);
  const onRemove = useCallback((id) => dispatch({ type: 'remove', id }), []);
  const income = incomePerSecond(state);

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <div className="brand">
            <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="34" height="34" />
            <h1>Build a Data Center</h1>
          </div>
          {state.place && (
            <div className="cash" aria-live="off">
              {/* A new key each earning second restarts the bounce. */}
              <span className="cash-num" key={income > 0 ? state.seconds : 'idle'} data-earning={income > 0 ? '' : undefined}>{money(state.money)}</span>
              <span className="cash-rate">+{money(income)}/s</span>
            </div>
          )}
        </div>
        {state.place && (
          <div className="place-chip" title={state.place.populationEstimated ? 'No Census figure for this zip code, so the game is using a placeholder.' : state.place.populationSource}>
            <strong>{state.place.name}, {state.place.state} {state.place.zip}</strong>
            <span>{state.place.populationEstimated ? '~' : ''}{count(population)} residents{state.place.populationEstimated ? ' (placeholder)' : ''}</span>
          </div>
        )}
        <div className="header-actions">
          {playing && state.centers.length > 0 && (
            <button className="btn-primary btn-cashout" onClick={() => dispatch({ type: 'end' })}>Cash out</button>
          )}
          <button className="btn-icon" onClick={toggleMuted} aria-pressed={!muted} aria-label="Sound" title={muted ? 'Turn sound on' : 'Turn sound off'}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
              {muted
                ? <path d="M15.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                : <path d="M15 9a4.2 4.2 0 0 1 0 6m2.6-8.6a8 8 0 0 1 0 11.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
            </svg>
          </button>
          <ShareButton place={state.place} />
          <button className="btn-link btn-about" onClick={() => setAbout(true)}>About</button>
        </div>
      </header>

      <main className="main">
        <GameMap
          place={state.place}
          active={playing}
          tier={tier}
          cost={costOf(tier, state.counts[tier.id] || 0)}
          money={state.money}
          centers={state.centers}
          quote={quote}
          onPlace={onPlace}
          onRemove={onRemove}
        />
        {state.place && <ImpactPanel state={state} />}
        {playing && <BuildBar state={state} onSelect={(tierId) => dispatch({ type: 'select', tierId })} />}
      </main>

      {state.phase === 'intro' && !about && <ZipDialog initialZip={zipFromUrl()} onStart={start} onAbout={() => setAbout(true)} />}
      {state.phase === 'ended' && !about && <EndDialog state={state} onResume={() => dispatch({ type: 'resume' })} onAgain={() => dispatch({ type: 'reset' })} onAbout={() => setAbout(true)} />}
      {about && <AboutDialog onClose={() => setAbout(false)} />}
    </div>
  );
}
