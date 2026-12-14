import { memo, useId, useRef, useState } from 'react';
import { DOMAINS, type Domain } from '../../graph/schema';
import { topicLabel } from '../../config/topics';
import { readCollection } from '../../state/collection';
import { Pips } from './DominoTile';
import { RARITY_LABELS, rarityLabel } from '../../engine/rarity';

// Cut into the lower face of each tile, in a shared 64-unit printing area.
const dies: Record<Domain, string> = {
  geography: 'M32 6a26 26 0 1 0 .01 0M32 6C14 17 14 47 32 58C50 47 50 17 32 6M6 32H58M12 17Q32 24 52 17M12 47Q32 40 52 47',
  history: 'M13 7H51M13 57H51M17 7V15Q17 24 30 32Q17 40 17 49V57M47 7V15Q47 24 34 32Q47 40 47 49V57M23 51L32 44L41 51ZM26 21H38L32 26Z',
  science: 'M32 28a4 4 0 1 0 .1 0M3 32a29 10 0 1 0 58 0a29 10 0 1 0 -58 0M17.5 7a29 10 60 1 0 29 50a29 10 60 1 0 -29 -50M17.5 57a29 10 -60 1 0 29 -50a29 10 -60 1 0 -29 50',
  space: 'M12 35A20 20 0 0 1 49 21M52 28A20 20 0 0 1 16 44M14 31C-18 56 35 42 55 26Q69 14 46 17M24 22Q29 17 34 18M51 3V11M47 7H55M9 49V57M5 53H13',
  math: 'M8 21Q11 15 17 15H57L55 21H45L42 42Q42 51 53 45C49 57 33 54 35 42L38 21H26L22 46Q20 55 12 51Q18 41 19 21Z',
  literature: 'M32 17Q21 8 6 12V49Q20 45 32 54Q44 45 58 49V12Q43 8 32 17V54M13 22L24 24M13 30L24 32M40 24L51 22M40 32L51 30',
  music: 'M25 44V16L53 8V37M25 25L53 17M25 44a9 7 -20 1 0 -17 6a9 7 -20 1 0 17 -6M53 37a9 7 -20 1 0 -17 6a9 7 -20 1 0 17 -6',
  film: 'M7 26L5 16L54 5L56 15ZM7 26H57V55H7ZM26 34L40 41L26 48ZM15 14L23 22M31 11L39 18M45 8L53 15',
  philosophy: 'M4 32Q32 -6 60 32Q32 70 4 32ZM32 19a13 13 0 1 0 .01 0M32 28a4 4 0 1 0 .01 0M32 4V9M32 55V60M13 10L16 14M51 10L48 14',
  language: 'M7 9H45V37H24L13 46V37H7ZM22 30L28 16L34 30M24 26H32M52 23H58V49H52V57L42 49H29V44',
  technology: 'M13 13H51V51H13ZM23 23H41V41H23ZM22 6V13M32 6V13M42 6V13M22 51V58M32 51V58M42 51V58M6 22H13M6 32H13M6 42H13M51 22H58M51 32H58M51 42H58',
  nature: 'M9 56L43 22M17 48C4 26 22 14 55 7Q55 59 17 48ZM29 35V24M29 35H41',
  art: 'M35 6C9 4 -5 36 16 52Q26 60 34 56C45 49 24 40 48 38C68 36 57 8 35 6ZM17 29a3 3 0 1 0 .1 0M25 18a3 3 0 1 0 .1 0M39 16a3 3 0 1 0 .1 0M47 25a3 3 0 1 0 .1 0',
  myth: 'M39 4L10 36H28L20 60L55 24H36ZM8 9V19M3 14H13M51 45V55M46 50H56',
  sports: 'M17 8H47Q47 39 32 39Q17 39 17 8ZM17 13H6Q6 30 21 30M47 13H58Q58 30 43 30M32 39V50M23 50H41L46 57H18ZM27 19L32 24L38 16',
  food: 'M8 7V21Q8 32 17 32Q26 32 26 21V7M17 7V57M49 57V7Q35 15 36 37H49',
  games: 'M22 43L15 51C6 58 1 49 5 35L9 21Q12 10 24 14L32 17L40 14Q53 10 55 21L59 35C63 49 58 58 49 51L42 43ZM14 29H26M20 23V35M42 31L43 31M49 25L50 25',
  transport: 'M8 31L15 14H49L56 31V48H8ZM8 31H56M15 38H21M43 38H49M14 48V54H20V48M44 48V54H50V48M10 26L5 24M54 26L59 24',
  weather: 'M18 41C0 41 4 19 19 22C22 3 48 4 48 23C61 23 63 41 48 41H42M33 27L22 43H32L27 58L43 37H33Z',
  architecture: 'M5 21L32 6L59 21ZM9 26H55M13 31V47M23 31V47M41 31V47M51 31V47M9 52H55M5 58H59',
  soccer: 'M32 6a26 26 0 1 0 .01 0M32 20L44 29L39 42H25L20 29ZM32 20V12L23 8M32 12L41 8M44 29L52 26L54 19M52 26L58 33M39 42L45 50L41 56M45 50L52 48M25 42L19 50L23 56M19 50L12 48M20 29L12 26L10 19M12 26L6 33',
  lol: 'M32 5L48 16L58 14L52 40L32 58L12 40L6 14L16 16ZM32 14L43 29L32 46L21 29ZM12 24L21 29L15 34M52 24L43 29L49 34M32 14V46',
  pop: 'M32 4L40 23L60 25L45 39L49 58L32 48L15 58L19 39L4 25L24 23ZM32 23L35 30L42 31L36 36L38 43L32 39L26 43L28 36L22 31L29 30Z',
};

export const GoldTile = memo(function GoldTile({ topic }: { topic: Domain }) {
  const id = useId();
  const serial = DOMAINS.indexOf(topic) + 1;
  return (
    <svg className="foil" viewBox="0 0 140 250" aria-hidden>
      <defs>
        <linearGradient id={id} x2=".6" y2="1">
          {['#ffe496','#cf8734','#ffcf64','#fff4bd','#eeb854','#ffdc83','#bd7126'].map((c,i) =>
            <stop key={c} offset={i/6} stopColor={c}/>)}
        </linearGradient>
      </defs>
      <rect x="8" y="9" width="130" height="239" rx="13" fill="#8a4919" stroke="#ffc969" strokeWidth="2"/>
      <rect x="2" y="2" width="130" height="239" rx="13" fill={`url(#${id})`} stroke="#fff0af" strokeWidth="3"/>
      <g fill="none" stroke="#462509">
        <rect x="9" y="9" width="116" height="225" rx="8" strokeWidth="1.5"/>
        <path d="M13 15H121V109H13ZM13 133H121V228H13Z" strokeWidth=".65"/>
        <path d="M10 117H124M10 125H124" strokeWidth="1.5"/>
        <circle cx="67" cy="121" r="5" fill="#ffde85" strokeWidth="2"/>
        <circle cx="67" cy="121" r="2" fill="#462509"/>
        <g transform="translate(17 12)" color="#33200d" strokeWidth="0"><Pips count={(serial-1)%6+1} size={100}/></g>
        <g transform="translate(67 179)">
          {Array.from({length:60}, (_,i) => <path key={i} transform={`rotate(${i*6})`} d={i%3 ? 'M0 -37v-3' : 'M0 -36v-7'} strokeWidth={i%3 ? .8 : 1.3}/>)}
        </g>
        <path transform="translate(35 147)" d={dies[topic]} strokeWidth="3.8" strokeLinejoin="round" strokeLinecap="round"/>
      </g>
      <text x="67" y="228" textAnchor="middle" fontSize="9" fontWeight="900" fontFamily="monospace" fill="#412104">{String(serial).padStart(2,'0')}</text>
    </svg>
  );
});

export function CollectionButton({ onPick, won }: { onPick?: (d: Domain) => void; won?: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [book, setBook] = useState(readCollection);
  const [open, setOpen] = useState(false);
  const count = Object.keys(book).length;
  return <>
    <button type="button" className="collection-link" onClick={() => {
      setBook(readCollection());
      setOpen(true);
      dialog.current?.showModal();
    }}>
      <span aria-hidden>✦</span> {won ? `Won ${won} · ` : ''}Gold tiles {count}/{DOMAINS.length} ↗
    </button>
    <dialog ref={dialog} className="tile-collection" aria-labelledby="collection-title" onCancel={e => e.stopPropagation()} onClose={() => setOpen(false)}>
      <header>
        <h2 id="collection-title">Gold tiles <em>{count}/{DOMAINS.length}</em></h2>
        <button type="button" onClick={() => dialog.current?.close()}>Close ×</button>
      </header>
      <p>{count === DOMAINS.length ? 'Full set! Try beating your best in each topic.' : 'Match the optional target to earn a tile. We check the name on the domino, even when you use a nickname.'} Your rarest match in each topic stays on this device.{onPick && ' Pick a tile to set your topic.'}</p>
      <div className="binder">
        {open && DOMAINS.map(d => {
          const best = book[d];
          const face = <><GoldTile topic={d}/><strong>{topicLabel(d)}</strong><small>{best ? `${best.name} · ${best.points} pts` : 'Uncollected'}</small></>;
          return onPick
            ? <button key={d} type="button" data-owned={!!best} onClick={() => { onPick(d); dialog.current?.close(); }}>{face}</button>
            : <div key={d} data-owned={!!best}>{face}</div>;
        })}
      </div>
    </dialog>
  </>;
}

export const RarityTrack = memo(function RarityTrack({ points = 0 }: { points?: number }) {
  return <div className="rarity-track" aria-label="Rarity points">
    {[...RARITY_LABELS].reverse().map(({ label, min }, i) =>
      <div key={label} data-hit={points > 0 && rarityLabel(points) === label}>
        <Pips size={24} count={i+1}/><span>{label}</span><b>{min || 10}+</b>
      </div>
    )}
  </div>;
});
