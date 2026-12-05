import { useEffect, useRef, useState } from 'react';
import { DIFFICULTIES } from '../../config/difficulty';
import { topicLabel } from '../../config/topics';
import { challengeId, decodeReply, sameBuild, type ChallengePayload, type ReplyPayload } from '../../engine/challenge';
import type { Saved } from '../../state/storage';
import { ChallengeCompare } from './ChallengeCompare';

export type Card = { kind: 'challenge'; payload: ChallengePayload } | { kind: 'reply'; reply: ReplyPayload };

interface Props {
  card: Card;
  saved: Saved;
  onPlay(payload: ChallengePayload, against?: ReplyPayload): void;
  onClose(): void;
}

function Rules({ p }: { p: ChallengePayload }) {
  return (
    <dl className="challenge-rules">
      <dt className="micro">Topic</dt>
      <dd>{topicLabel(p.t)}</dd>
      <dt className="micro">Difficulty</dt>
      <dd>{DIFFICULTIES[p.d]?.label ?? p.d}</dd>
      <dt className="micro">Answers</dt>
      <dd>{p.m === 'several' ? `Several${p.n ? `, opening with ${p.n}` : ''}` : 'One per clue'}</dd>
      <dt className="micro">Rules</dt>
      <dd>Classic: Safe and Risky routes, one Ricochet</dd>
    </dl>
  );
}

/**
 * Opened from a link: a challenge ("#c=") to play, or a friend's result ("#r=").
 * A result is compared with this device's run of the same challenge; without one,
 * the friend's chain stays hidden until the player chooses to see it.
 */
export function ChallengeCard({ card, saved, onPlay, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const [spoil, setSpoil] = useState(false);
  const p = card.kind === 'challenge' ? card.payload : card.reply;
  const stored = card.kind === 'reply' ? saved.challenges?.[challengeId(card.reply)] : undefined;
  // Saved data from an older build may not decode: then it's as if there were none.
  const mine = stored ? decodeReply(stored) : null;
  const play = () => onPlay(p, card.kind === 'reply' ? card.reply : undefined);

  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab' && root.current) {
        const f = root.current.querySelectorAll<HTMLElement>('button');
        if (!f.length) return;
        const [first, last] = [f[0], f[f.length - 1]];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      // The menu underneath must not act on its own shortcuts; a focused button still acts natively.
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const friend = card.kind === 'reply' ? card.reply.name || 'Your friend' : '';

  return (
    <div className="challenge" role="dialog" aria-modal="true" aria-labelledby="challenge-title" ref={root}>
      <div className="challenge-inner">
        <header className="howto-head">
          <span className="micro" style={{ color: 'var(--muted)' }}>DOMINO · {card.kind === 'challenge' ? 'CHALLENGE' : 'RESULT'}</span>
          <button className="howto-close" onClick={onClose}>Close · Esc</button>
        </header>

        {card.kind === 'challenge' ? (
          <>
            <h2 id="challenge-title" className="challenge-title">You’ve been challenged</h2>
            <p className="challenge-lede">Same opening clue, same rules. Your friend’s answers aren’t in the link. Play, then send your result back.</p>
            <Rules p={p} />
          </>
        ) : mine ? (
          <>
            <h2 id="challenge-title" className="challenge-title">{friend} played your challenge</h2>
            <ChallengeCompare
              mine={{ name: 'You', score: mine.sc, length: mine.len, rows: mine.a }}
              theirs={{ name: friend, score: card.reply.sc, length: card.reply.len, rows: card.reply.a }}
            />
          </>
        ) : (
          <>
            <h2 id="challenge-title" className="challenge-title">{friend} scored {card.reply.sc}</h2>
            <p className="challenge-lede">
              A chain of {card.reply.len}. You haven’t played this challenge on this device, so their answers are hidden.
            </p>
            <Rules p={p} />
            {spoil && (
              <ol className="challenge-spoil" aria-label={`${friend}’s answers`}>
                {card.reply.a.map(([label, scored], i) => (
                  <li key={i}>{label} <span style={{ color: 'var(--muted)' }}>+{scored}</span></li>
                ))}
              </ol>
            )}
          </>
        )}

        {!sameBuild(p) && !mine && (
          <p className="challenge-warn">This link comes from another version of the game. The opening clue should match; later clues may differ.</p>
        )}

        <div className="challenge-actions">
          {card.kind === 'challenge' ? (
            <button ref={primary} className="howto-go" onClick={play}>Play</button>
          ) : mine ? (
            <button ref={primary} className="howto-go" onClick={onClose}>Done</button>
          ) : (
            <>
              <button ref={primary} className="howto-go" onClick={play}>Play this challenge first</button>
              {!spoil && <button className="howto-close" onClick={() => setSpoil(true)}>Show anyway (spoilers)</button>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
