import { TOPICS } from '../../config/topics';
import type { Fork } from '../../engine/game';
import type { RoutePreview } from '../../engine/routes';

interface Props {
  fork: Fork;
  preview(side: Fork['safe']): RoutePreview;
  /** Name of the answer both routes link from. */
  from?: string;
  minHeight: number | string;
  onChoose(side: 'safe' | 'risky'): void;
}

/**
 * Classic: pick the next clue's route. Shows each side's topic and domain, never
 * the clue or how it links. Sits where the clue card goes so nothing jumps; the
 * buttons never take focus from the answer field, so a phone keyboard stays up.
 * Keys (1 / ← Safe, 2 / → Risky) are handled by the game screen.
 */
export function RouteChooser({ fork, preview, from, minHeight, onChoose }: Props) {
  const sides = [
    { side: 'safe' as const, key: '1', head: 'Safe', mult: fork.safe.mult ?? 1, view: preview(fork.safe) },
    { side: 'risky' as const, key: '2', head: 'Risky', mult: fork.risky.mult ?? 1, view: preview(fork.risky) },
  ];
  return (
    <div className="route-chooser" role="group" aria-labelledby="route-chooser-title" style={{ minHeight }}>
      <div id="route-chooser-title" className="micro route-chooser-title" style={{ color: 'var(--muted)' }}>
        {from ? <>FROM ▸ <span style={{ color: 'var(--ink)' }}>{from}</span> · </> : null}PICK THE NEXT CLUE
        <span className="route-chooser-clock"> · CLOCK STARTS WHEN YOU PICK</span>
      </div>
      <div className="route-options">
        {sides.map(({ side, key, head, mult, view }) => (
          <button
            key={side}
            type="button"
            className="route-option"
            data-route={side}
            aria-keyshortcuts={side === 'safe' ? '1 ArrowLeft' : '2 ArrowRight'}
            aria-label={`${head}${mult > 1 ? ` times ${mult}` : ', times 1'}: ${view.topic}, ${TOPICS[view.domain].label}`}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onChoose(side)}
          >
            <span className="route-option-head micro">
              <span className="key-hint route-key">{key}</span>
              {head} <span className="route-mult">×{mult}</span>
            </span>
            <span className="route-option-topic">{view.topic}</span>
            <span className="route-option-domain micro">
              <i style={{ background: TOPICS[view.domain].color }} aria-hidden />
              {TOPICS[view.domain].label}
              {side === 'risky' && <span className="route-option-note"> · harder clue</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
