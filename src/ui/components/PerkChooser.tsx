import { PERKS, type PerkId } from '../../engine/perks';

interface Props {
  offer: readonly PerkId[];
  /** The round that earned it. */
  round: number;
  minHeight: number | string;
  onChoose(id: PerkId): void;
}

/**
 * Classic: take one perk. Sits where the clue card goes, like the route chooser, and
 * never takes focus from the answer field. Keys 1 to 3 are handled by the game screen.
 */
export function PerkChooser({ offer, round, minHeight, onChoose }: Props) {
  return (
    <div className="route-chooser perk-chooser" role="group" aria-labelledby="perk-chooser-title" style={{ minHeight }}>
      <div id="perk-chooser-title" className="micro" style={{ color: 'var(--muted)' }}>
        <span style={{ color: 'var(--ink)' }}>{round} DOWN</span> · TAKE A PERK
        <span className="route-chooser-clock"> · NO CLOCK</span>
      </div>
      <div className="route-options perk-options">
        {offer.map((id, i) => (
          <button
            key={id}
            type="button"
            className="route-option perk-option"
            aria-keyshortcuts={String(i + 1)}
            aria-label={`${PERKS[id].label}: ${PERKS[id].detail}`}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onChoose(id)}
          >
            <span className="key-hint route-key micro">{i + 1}</span>
            <span className="route-option-topic">{PERKS[id].label}</span>
            <span className="route-option-domain micro">{PERKS[id].detail}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
