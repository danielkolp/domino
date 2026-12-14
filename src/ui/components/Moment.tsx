import { type CSSProperties } from 'react';
import type { Stamp } from '../score-feed';
import type { ChainItem } from './Chain';
import { Pips } from './DominoTile';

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

/** The stage can be offscreen while typing. Throw the last dominoes through
 * the visible play area, with a separate accelerating fall and sideways spin. */
export function TileBurst({ items, compact }: { items: ChainItem[]; compact: boolean }) {
  const count = Math.min(compact ? 12 : 19, 7 + items.length);
  return (
    <div className="table-burst" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const tile = items[items.length - 1 - i];
        const angle = (i + .5) / count * Math.PI;
        const speed = .72 + ((i * 13) % 9) / 16;
        return (
          <div key={i} style={{
            '--flight': `${speed * Math.cos(angle) * 66}vw`,
            '--rise': `${(compact ? 8 : 32) + speed * Math.sin(angle) * (compact ? 32 : 60)}%`,
            '--spin': `${(i % 2 ? -1 : 1) * (310 + (i * 137) % 540)}deg`,
            '--roll': `${i % 3 ? 345 : -525}deg`,
            '--delay': `${(i * 37) % 110}ms`,
          } as CSSProperties}>
            <b data-gold={!!tile?.gold || (!tile && i % 4 === 0)}>
              <Pips count={tile?.pips ?? i % 6 + 1} size={32}/>
              <Pips count={(tile?.tier ?? i % 6) + 1} size={32}/>
            </b>
          </div>
        );
      })}
    </div>
  );
}
