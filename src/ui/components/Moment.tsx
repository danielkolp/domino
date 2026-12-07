import { type CSSProperties } from 'react';
import type { Stamp } from '../score-feed';

/** Tiles thrown by a big pull: fixed angles and reach, so a re-render never reshuffles them. */
const TILES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.21;
  const reach = 110 + ((i * 47) % 120);
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach - 40, turn: ((i * 131) % 720) - 360 };
});

/**
 * A pack-opening pull for the answers that stand out: light, a face-down card that flips to
 * the answer and its rating, then drops into the chain. It sits in a bottom corner, never
 * takes a click or the keyboard, and the clock and the next clue don't wait for it.
 */
export function Moment({ stamp, answer }: { stamp: Stamp; answer: string }) {
  return (
    <div className="moment" data-tone={stamp.tone} style={{ ['--fill']: stamp.rating / 100 } as CSSProperties} aria-hidden>
      <i className="moment-beam" />
      {/* The rarity meter climbs first; the card turns when it stops. */}
      <div className="pull-meter"><i /></div>
      {stamp.shout && <strong className="pull-shout">{stamp.shout}</strong>}
      {TILES.slice(0, stamp.tiles).map((t, i) => (
        <i key={i} className="moment-tile" style={{ ['--x']: `${t.x}px`, ['--y']: `${t.y}px`, ['--turn']: `${t.turn}deg` } as CSSProperties} />
      ))}
      <div className="pull">
        <div className="pull-flip">
          <div className="pull-face">
            <strong className="pull-rating">{stamp.rating}</strong>
            <b className="pull-title">{stamp.title}</b>
            <span className="pull-name">{answer}</span>
            <small className="pull-sub">{stamp.sub}</small>
          </div>
          <div className="pull-back" />
        </div>
      </div>
    </div>
  );
}
