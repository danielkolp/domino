import { useState } from 'react';
import type { Link } from '../../engine/game';
import { rarityLabel } from '../../engine/rarity';
import { linkScore } from '../../engine/score';
import { RichText } from './RichText';

const ROUTE_NAME = { safe: 'Safe', risky: 'Risky', ricochet: 'Ricochet' } as const;

/**
 * The run as a row of answer chips. Tapping one shows its clue, the points it
 * scored and how the clue was reached; one at a time.
 */
export function ChainStrip({ chain, nameOf }: { chain: readonly Link[]; nameOf(id: string): string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!chain.length) return null;
  const link = open !== null ? chain[open] : undefined;
  return (
    <div className="strip">
      <ol className="strip-chips" aria-label="Your answers, in order">
        {chain.map((l, i) => (
          <li key={i}>
            <button
              type="button"
              className="strip-chip"
              data-route={l.route ?? ''}
              aria-expanded={open === i}
              aria-controls="strip-detail"
              onClick={() => setOpen((o) => (o === i ? null : i))}
            >
              <span className="strip-n">{i + 1}</span>
              {nameOf(l.answer) || l.typed}
              {l.route === 'risky' && <span aria-label=", Risky"> ▲</span>}
              {l.route === 'ricochet' && <span aria-label=", Ricochet"> ↺</span>}
            </button>
          </li>
        ))}
      </ol>
      <div id="strip-detail" className="strip-detail" aria-live="polite">
        {link ? (
          <>
            <p className="strip-clue"><RichText text={link.text} /></p>
            <p className="strip-facts">
              <strong>{nameOf(link.answer) || link.typed}</strong>
              {link.points !== undefined && (
                <>
                  {' · '}+{linkScore(link)} · {rarityLabel(link.points)}
                  {(link.mult ?? 1) > 1 && <> · {link.points} × {link.mult}</>}
                </>
              )}
              {link.route && <> · {ROUTE_NAME[link.route]}</>}
              {link.verified && <> · checked on Wikidata</>}
            </p>
          </>
        ) : (
          <p className="strip-hint">Tap an answer to see its clue and points.</p>
        )}
      </div>
    </div>
  );
}
