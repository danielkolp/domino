import { useState } from 'react';
import { sound } from '../../audio/sound';

/** Domino's hand-lettered mark. Also printed on the run ticket. */
export function Wordmark() {
  const o = 'M0 56a49 46 0 1 0 98 0a49 46 0 1 0-98 0M35 56a14 19 0 1 0 28 0a14 19 0 1 0-28 0';
  return (
    <g fillRule="evenodd">
      <path d={'M62 -15H98V100H62V91Q53 103 38 102C-13 102-13 10 38 10Q54 10 62 21ZM35 56a14 19 0 1 0 28 0a14 19 0 1 0-28 0'}/>
      <path d={o} transform="translate(102)"/>
      <path d="M204 100V12H239V24C249 7 280 3 290 24C307 1 348 6 348 40V100H312V51C312 36 294 36 294 51V100H258V51C258 36 240 36 240 51V100Z"/>
      <path d="M354 12H390V100H354Z M353 -12a19 17 0 1 0 38 0a19 17 0 1 0-38 0"/>
      <path d="M396 100V12H431V24C446 3 491 3 491 42V100H455V52C455 34 432 36 432 53V100Z"/>
      <path d={o} transform="translate(495)"/>
    </g>
  );
}

const tiles = [
  ['translate(80 231) rotate(-58) scale(.62)',1],
  ['translate(126 170) rotate(-38) scale(.83)',3],
  ['translate(193 122) rotate(-18)',4],
  ['translate(531 109) rotate(29) scale(.63)',2],
  ['translate(586 177) rotate(53) scale(.60)',5],
] as const;

/** An illustrated title, not a screenshot or a WebGL dependency. */
export function Poster() {
  const [jump, setJump] = useState(0);
  return <button type="button" className="poster" data-own-keys aria-label="Make the domino jump" onClick={() => {
    sound.unlock();
    sound.boing();
    setJump(jump + 1);
  }}>
    <svg viewBox="0 0 660 455" aria-hidden="true" key={jump} fill="#fff4d7">
      <defs>
        <pattern id="ink-dots" patternUnits="userSpaceOnUse" width="6" height="6">
          <circle cx="3" cy="3" r="1.6" fill="#10201b"/>
        </pattern>
        <g id="flash"><path d="M0 -27 Q3 -3 22 0 Q3 3 0 27 Q-3 3 -22 0 Q-3 -3 0 -27"/></g>
        <g id="domino-logo"><Wordmark/></g>
      </defs>
      <g fill="#a1ec65">
        <path d="M24 183l69 4 -47 -13 16 -5 -46 -15 26 19zM154 266l-108 41 87 -21 -50 26 118 -32zM483 237l140 22 -77 -26 59 -2 -113 -11z"/>
        <path d="M228 76l-50 -67 51 39 -10 -29 37 46zM417 64l36 -53 -6 34 51 -26 -47 51z"/>
      </g>
      <use href="#flash" transform="translate(77 106)"/>
      <use href="#flash" transform="translate(126 63) scale(.45)"/>
      <use href="#flash" transform="translate(551 54) scale(.58)"/>
      <use href="#flash" transform="translate(621 116) scale(.9)"/>
      <use href="#flash" transform="translate(23 275) scale(.55)"/>
      <g stroke="#081c18" strokeWidth="5" strokeLinejoin="round">
        {tiles.map(([transform, n],i) => <g key={n} transform={transform}>
          <g className="air-tile" style={{animationDelay: 32*i+'ms'}}>
            <rect x="-39" y="-58" width="60" height="119" rx="10" fill="#739f83"/>
            <rect x="-39" y="-58" width="60" height="119" rx="10" fill="url(#ink-dots)"/>
            <rect x="-27" y="-63" width="60" height="119" rx="10" />
            <path d="M-18 -3H24" strokeWidth="3"/>
            <g fill="#081c18" stroke="none">
              {n%2===1 && <circle cx="3" cy="-33" r="6"/>}
              {n>1 && <><circle cx="-10" cy="-46" r="6"/><circle cx="16" cy="-20" r="6"/></>}
              {n>3 && <><circle cx="16" cy="-46" r="6"/><circle cx="-10" cy="-20" r="6"/></>}
              <circle cx="-10" cy="12" r="6"/><circle cx="16" cy="38" r="6"/>
            </g>
          </g>
        </g>)}
      </g>
      {/* A rubber-hose runner, mid-stride. */}
      <g className="runner" stroke="#081c18" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M306 203Q274 287 206 232 M343 200Q438 188 439 250 M277 130Q215 125 187 201 M393 131Q436 193 471 138" fill="none" strokeWidth="24"/>
        <path d="M301 207Q273 272 221 235 M352 194Q430 192 441 239 M272 124Q222 120 191 187 M393 123Q439 188 470 133" fill="none" strokeWidth="3" stroke="#7cc986"/>
        <g transform="translate(339 125) rotate(13)">
          <rect x="-79" y="-97" width="136" height="209" rx="22" fill="#42995c"/>
          <rect x="-79" y="-97" width="136" height="209" rx="22" fill="url(#ink-dots)"/>
          <rect x="-60" y="-106" width="136" height="209" rx="21" fill="#c1fa6c"/>
          <path d="M-49 -72V-83Q-49 -96 -34 -96H1" stroke="#f7ffe5" strokeWidth="6" fill="none"/>
          <path d="M-46 9H62" strokeWidth="4"/>
          <g fill="#081c18">
            <circle cx="-26" cy="32" r="8"/><circle cx="8" cy="56" r="8"/><circle cx="42" cy="80" r="8"/>
          </g>
          <g className="eyes" strokeWidth="4">
            <ellipse cx="0" cy="-61" rx="17" ry="29"/><ellipse cx="34" cy="-61" rx="17" ry="29"/>
            <path fill="#081c18" stroke="none" d="M14 -64a9 18 0 1 0 0 8L6 -59zM48 -64a9 18 0 1 0 0 8L40 -59z"/>
          </g>
          <path d="M-25 -33Q-5 -19 46 -34Q14 29 -25 -33Z" fill="#081c18"/>
          <path d="M-3 -17Q10 -24 23 -17Q13 -7 -3 -17Z" fill="#ff754a" stroke="none"/>
          <path d="M-34 -27Q-31 -39 -19 -41" fill="none" strokeWidth="4"/>
        </g>
        <g transform="translate(195 210) rotate(-26)">
          <rect x="-25" y="-30" rx="11" width="50" height="19"/>
          <path d="M-18 -14C-49 -10 -43 28 -26 27C-24 39 -4 42 3 33C10 43 28 35 26 21C44 21 38 -9 17 -13Z"/>
          <path d="M25 22C9 22 5 13 14 5M-26 26L-26 11M3 31L1 21" fill="none" strokeWidth="4"/>
        </g>
        <g transform="translate(472 116) rotate(14)">
          <rect x="-25" y="11" rx="11" width="50" height="19"/>
          <path d="M-18 16Q-37 8 -29 -20L-28 -57C-26 -73 -6 -73 -5 -57L-4 -26C13 -36 21 -29 21 -23C34 -24 37 -13 31 -6Q37 7 17 16Z"/>
          <path d="M-27 -21Q12 -25 6 -9Q5 -3 -10 -3M6 -8Q17 4 31 -6" strokeWidth="4" fill="none"/>
        </g>
        <g transform="translate(200 254) rotate(-34)">
          <rect x="-15" y="-25" width="26" height="46" rx="10" />
          <path fill="#ff7649" d="M-17 -23Q-41 -29 -53 -5C-63 19 -60 55 -44 57Q-20 63 -11 18Z"/>
          <path d="M-39 -20Q-60 30 -34 55C-70 74 -77 0 -49 -23Z"/>
          <path d="M-26 -7L-15 -5M-29 4L-15 7" strokeWidth="4" stroke="#fff4d7"/>
        </g>
        <g transform="translate(445 250) rotate(-20)">
          <rect x="-31" y="-21" width="50" height="21" rx="10"/>
          <path d="M-27 -2C-36 4 -42 41 -20 42L67 37C86 -9 52 -40 16 -4Z" fill="#ff7649"/>
          <path d="M-33 28L71 24Q78 32 67 42L-27 46Q-37 43 -33 28Z"/>
          <path d="M19 -4L26 5M6 0L11 8" strokeWidth="5" stroke="#fff4d7"/>
        </g>
      </g>
      <g transform="translate(41 327) rotate(-5) skewX(-14)">
        <use href="#domino-logo" transform="translate(0 13)" fill="#98e578" stroke="#081c18" strokeWidth="9"/>
        <use href="#domino-logo" stroke="#081c18" strokeWidth="9" paintOrder="stroke"/>
      </g>
    </svg>
  </button>;
}
