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
            {/* Power and price are separate pieces so a narrow card can stack them. */}
            <span className="build-meta">
              {unlocked ? <><span>{power(tier.mw)}</span><span>{money(cost)}</span></> : <span>Reach {money(tier.cost)}</span>}
            </span>
            {owned > 0 && <span className="build-owned">{owned}</span>}
          </button>
        );
      })}
    </div>
  );
}
