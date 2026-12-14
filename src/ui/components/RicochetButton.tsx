import { createPortal } from 'react-dom';

interface Props {
  /** Nothing to swap to yet, ready to fire, or already spent this run. */
  state: 'locked' | 'ready' | 'used';
  disabled: boolean;
  /** Time is nearly out: the button asks to be noticed. */
  urgent: boolean;
  /** Set to a new number each time it fires; sends the ball across the screen. */
  shot: number;
  onClick: () => void;
}

const LABEL = { locked: 'Answer one to arm', ready: 'Escape this clue · once', used: 'Spent this run' };

export function RicochetButton({ state, disabled, urgent, shot, onClick }: Props) {
  return (
    <>
      <button
        type="button"
        className="ricochet"
        aria-label={`Ricochet · ${LABEL[state]}`}
        data-state={state}
        data-urgent={urgent && state === 'ready'}
        disabled={disabled}
        aria-keyshortcuts="Alt+R"
        title="Once per run: swap this clue for another branch linked to your last answer. Keeps the chain, resets the multiplier. (Alt+R)"
        onPointerDown={(e) => e.preventDefault()}
        onClick={onClick}
      >
        <svg className="ricochet-icon" viewBox="0 0 32 32" aria-hidden>
          <path d="M3 8 L13 27 L21 11 L25 18" />
          <circle cx="26.5" cy="20.5" r="4.5" />
        </svg>
        <span className="ricochet-text">
          <strong>Ricochet</strong>
          <small>{LABEL[state]}</small>
        </span>
      </button>
      {shot > 0 && createPortal(<i key={shot} className="ricochet-shot" aria-hidden />, document.body)}
    </>
  );
}
