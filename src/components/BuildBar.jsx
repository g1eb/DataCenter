import { TIERS } from '../game/tiers.js';
import { costOf, isUnlocked } from '../game/economy.js';
import { money, power } from '../game/format.js';
import { sprite } from '../map/sprites.js';

export default function BuildBar({ state, onSelect }) {
  return (
    <div className="build-bar" role="toolbar" aria-label="Facilities">
      {TIERS.map((tier) => {
        const owned = state.counts[tier.id] || 0;
        const cost = costOf(tier, owned);
        const unlocked = isUnlocked(tier, state.peak);
        const affordable = state.money >= cost;
        return (
          <button
            key={tier.id}
            className="build-card"
            disabled={!unlocked}
            aria-pressed={state.selected === tier.id}
            data-affordable={unlocked && affordable ? '' : undefined}
            onClick={() => onSelect(tier.id)}
          >
            <span className="build-art" dangerouslySetInnerHTML={{ __html: sprite(tier.id).markup }} />
            <span className="build-name">{unlocked ? tier.name : 'Locked'}</span>
            <span className="build-meta">{unlocked ? `${power(tier.mw)} · ${money(cost)}` : `Reach ${money(tier.cost * 0.5)}`}</span>
            {owned > 0 && <span className="build-owned">{owned}</span>}
          </button>
        );
      })}
    </div>
  );
}
