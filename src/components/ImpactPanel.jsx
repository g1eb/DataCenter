import { impacts } from '../game/economy.js';
import { count, power } from '../game/format.js';

export function impactRows(state) {
  const i = impacts(state);
  const share = i.population ? Math.round((i.residentsLeft / i.population) * 100) : 0;
  return [
    { label: 'Wildlife displaced', value: count(i.wildlife), note: `${count(i.acres)} ${i.acres === 1 ? 'acre' : 'acres'} of habitat paved` },
    { label: 'Water for cooling', value: `${count(i.gallonsPerDay)} gal/day`, note: `What ${count(i.waterHomes)} homes use. This zip code has ${state.place?.households != null ? '' : 'about '}${count(i.localHomes)}.` },
    { label: 'Power drawn', value: power(i.mw), note: `What ${count(i.powerHomes)} homes use` },
    { label: 'Neighbors gone', value: count(i.residentsLeft), note: `${share}% of ${count(i.population)} residents: noise, rates, the view` },
  ];
}

export default function ImpactPanel({ state }) {
  return (
    <aside className="impact" aria-label="Externalities">
      <h2>Externalities</h2>
      <p className="impact-sub">Not on your balance sheet</p>
      <dl>
        {impactRows(state).map((row) => (
          <div key={row.label} className="impact-row">
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
            <p>{row.note}</p>
          </div>
        ))}
      </dl>
    </aside>
  );
}
