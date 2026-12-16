import { memo, useRef, useState, type CSSProperties } from 'react';
import type { Run } from '../../engine/game';
import { fullSet } from '../full-set';
import { rarityPips, RARITY_LABELS } from '../../engine/rarity';
import { scoreOf } from '../../engine/score';
import type { ChainItem } from './Chain';
import { Pips } from './DominoTile';
import interTightUrl from '@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2?url';

const palette = ['#e9e4d8', '#d0dbc0', '#b1cdb6', '#8db79b', '#d4fa75'];
const tint = (pips = 1) => palette[pips - 1];

export interface RunTile extends ChainItem {
  value: number;
}

/** Show the active end of the run. Keep the newest tile in view, even on narrow displays. */
export const RunRack = memo(function RunRack({ items, best, falling }: {
  items: RunTile[]; best: number; falling: boolean;
}) {
  const recent = items.slice(-9);
  return <ol className="run-rack" data-falling={falling} aria-label="Recent answers">
    {recent.map((item,i) => (
      <li key={item.n} style={{'--tile-face': tint(item.pips), '--delay': i*60+'ms'} as CSSProperties}>
        <div title={item.label}>
          <Pips count={item.pips ?? 1} size={38}/>
          <strong>+{item.value}</strong>
          {item.gold && <i aria-label="Gold">✦</i>}
        </div>
        <span>{item.label}</span>
      </li>
    ))}
    <li className="next-slot"><div>?</div><span>{items.length === best ? 'Beat best' : 'Next'}</span></li>
  </ol>;
});

/** The same cascade as the home scene, without a second WebGL context.
 *  Answer pips drive the visible trail. Perspective and tile depth are CSS. */
export const ChainSculpture = memo(function ChainSculpture({ items }: { items: RunTile[] }) {
  const trail = items.slice(-4);
  return <div className="chain-sculpture" aria-hidden="true">
    <div className="chain-plinth">
      {[0, 1, 2, 3].map(i => {
        const item = trail[trail.length - 4 + i];
        return <div key={i} className="chain-marker" style={{
          '--step': i, '--material': item ? tint(item.pips) : null,
        } as CSSProperties}>
          <div className="chain-hinge" key={item?.n ?? 'empty'} data-next={i === 3 && !!item} data-filled={!!item}>
            <div className="chain-surface">
              <Pips count={item?.pips ?? i + 1}/>
              <Pips count={item?.gold ? 6 : (item ? 1 : 0)}/>
            </div>
          </div>
        </div>;
      })}
    </div>
  </div>;
});

/** Match the five rarity bands, in any order, while the chain is alive. */
export const Hand = memo(function Hand({ chain }: { chain: Run['chain'] }) {
  const { collected, complete, lastNew } = fullSet(chain);
  return <div className="set" data-complete={complete}>
    <div aria-live="polite">
      <strong>{complete ? 'Full set ✦' : 'Full set · ' + collected.size + '/5'}</strong>
      <small>{complete ? 'Foil ticket earned' : 'Find one of each rarity'}</small>
    </div>
    <ol aria-label="Rarity collection">{[...RARITY_LABELS].reverse().map(({label,min},i) => {
      const owned = collected.has(i+1);
      const fresh = lastNew && rarityPips(chain.at(-1)?.points ?? 0) === i+1;
      return <li key={i} data-owned={owned} data-new={fresh} style={{'--face': tint(i+1)} as CSSProperties}
        title={label} aria-label={label + (owned ? ' earned' : ' missing')}>
        <Pips count={i+1} size={30}/><span>{min || 10}+</span>
      </li>;
    })}</ol>
  </div>;
});

/** Local, spoiler-free souvenir. No player names or answers in the exported image. */
export function RunTicket({ run, title }: { run: Run; title: string }) {
  const image = useRef<SVGSVGElement>(null);
  const [error, setError] = useState(false);
  const { complete } = fullSet(run.chain);
  const count = run.chain.length;
  const score = scoreOf(run.chain);
  const recent = run.chain.slice(-8);
  const stamp = run.chain.reduce((v,link) => {
    for (const ch of link.answer) v = Math.imul(v ^ ch.charCodeAt(0), 16777619);
    return v;
  }, 2166136261) >>> 0;
  const serial = stamp.toString(16).toUpperCase().padStart(8,'0');

  const save = async () => {
    if (!image.current) return;
    let url: string | undefined;
    try {
      // SVG used as an image cannot load external font files. Embed the same
      // local Inter Tight face in the exported copy, not in the page bundle.
      const res = await fetch(interTightUrl);
      if (!res.ok) throw new Error('Wordmark font unavailable');
      const font = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        void res.blob().then(blob => reader.readAsDataURL(blob), reject);
      });
      const exported = image.current.cloneNode(true) as SVGSVGElement;
      const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      style.textContent = `@font-face{font-family:"Inter Tight Variable";font-weight:100 900;src:url(${font}) format("woff2");}`;
      exported.prepend(style);
      const data = new XMLSerializer().serializeToString(exported);
      url = URL.createObjectURL(new Blob([data], {type: 'image/svg+xml'}));
      const source = new Image();
      source.src = url;
      await source.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 1500;
      canvas.height = 660;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error();
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const a = document.createElement('a');
      a.download = 'domino-' + serial + '.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
      setError(false);
    } catch {
      setError(true);
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  };

  return <div className="ticket">
    <svg ref={image} viewBox="0 0 500 220" width="500" height="220" aria-label="Score ticket" role="img"
      fill="#141612" fontFamily="Arial, sans-serif" fontWeight="bold">
      <defs><linearGradient id="prism" x2="1" y2="0.6">{palette.map((c,i) =>
        <stop key={c} offset={i/4} stopColor={c}/>)}</linearGradient></defs>
      <path d="M15 0H485Q500 0 500 15V94a16 16 0 0 0 0 32V205Q500 220 485 220H15Q0 220 0 205V126a16 16 0 0 0 0 -32V15Q0 0 15 0" fill={complete ? "url(#prism)" : "#e9e4d8"}/>
      <text x="32" y="43" fontFamily='"Inter Tight Variable", "Inter Tight", "Helvetica Neue", Arial, sans-serif' fontSize="28" fontWeight="800" letterSpacing="-.05em">domino</text>
      <text x="472" y="42" textAnchor="end" fontSize={title.length > 32 ? 12 : 16}>{title}</text>
      <text x="23" y="133" fontSize={score>9999 ? 58 : 78} letterSpacing="-4">{score}</text>
      <path d="M252 63V143" stroke="#141612" strokeDasharray="4 4" strokeWidth="2"/>
      <text x="278" y="119" fontSize="58" letterSpacing="-3">{count}</text>
      <text x="278" y="141" fontSize="14">{count === 1 ? 'ANSWER' : 'ANSWERS'}</text>
      {complete && <text x="470" y="85" textAnchor="end" fontSize="17">FULL SET</text>}
      <text x="470" y="134" textAnchor="end" fontFamily="monospace" fontSize="14">#{serial}</text>
      <rect x="26" y="155" width="448" height="51" rx="9"/>
      {recent.map((l,i) => {
        const pips = rarityPips(l.points ?? 0);
        return <g key={i} transform={`translate(${250 + (i - recent.length/2)*54} 163)`}>
          <rect x="9" width="35" height="35" rx="5" fill={tint(pips)}/>
          <g transform="translate(9)"><Pips count={pips} size={35} color="#141612"/></g>
        </g>;
      })}
    </svg>
    <button type="button" onClick={save}>Save ticket ↓</button>
    {error && <span role="status">Couldn’t save. Try a screenshot instead.</span>}
  </div>;
}
