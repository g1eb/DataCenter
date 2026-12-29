import { money } from '../game/format.js';
import { impactRows } from './ImpactPanel.jsx';

export default function EndDialog({ state, onResume, onAgain, onAbout }) {
  const { place } = state;
  return (
    <div className="overlay">
      <div className="dialog dialog-wide" role="dialog" aria-modal="true" aria-labelledby="end-title">
        <p className="eyebrow">Quarterly report</p>
        <h2 id="end-title">You made {money(state.earned)}.</h2>
        <p>
          {state.centers.length} {state.centers.length === 1 ? 'facility' : 'facilities'} in {place.name}, {place.state}.
          The board is thrilled. Here is the part of the report that never reaches the board.
        </p>
        <dl className="end-costs">
          {impactRows(state).map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
              <p>{row.note}</p>
            </div>
          ))}
        </dl>
        <p>
          <strong>None of this happened.</strong> It was a what-if on a real map. The real versions are
          approved at city and county planning meetings, with public comment periods that most neighbors
          only hear about afterwards. Look up your planning commission's agenda, and go.
        </p>
        <div className="dialog-actions">
          <button className="btn-primary" onClick={onResume}>Keep building</button>
          <button className="btn-secondary" onClick={onAgain}>Try another zip code</button>
          <button className="btn-link" onClick={onAbout}>Read about real proposals</button>
        </div>
      </div>
    </div>
  );
}
