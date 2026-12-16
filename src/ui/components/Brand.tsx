import type { ReactNode } from 'react';

/** A geometric wordmark. Plain paths so the downloaded ticket renders without fonts. */
export function Wordmark() {
  const ring = 'M0 53a47 47 0 1 0 94 0a47 47 0 1 0-94 0M19 53a28 28 0 1 0 56 0a28 28 0 1 0-56 0';
  return (
    <g fillRule="evenodd">
      <path d="M75 -14H94V100H75V87a46 46 0 1 1 0-68ZM20 53a27.5 27.5 0 1 0 55 0a27.5 27.5 0 1 0-55 0"/>
      <path d={ring} transform="translate(104)"/>
      <path d="M211 100V8H230V21C245 2 270 1 283 23C306-6 352 2 352 38V100H333V44C333 17 289 18 289 45V100H270V44C270 17 230 18 230 45V100Z"/>
      <path d="M366 8H385V100H366ZM364 -12a11.5 11.5 0 1 0 23 0a11.5 11.5 0 1 0-23 0"/>
      <path d="M401 100V8H420V22C435 0 481-1 481 38V100H462V45C462 17 420 17 420 45V100Z"/>
      <path d={ring} transform="translate(495)"/>
    </g>
  );
}

/** An edge-lit domino falling through the same succession as the game.
 *  Geometry only: no image, JS animation or WebGL. */
export function Brand({ children }: { children?: ReactNode }) {
  return (
    <figure className="domino-brand" aria-hidden="true">
      <svg className="brand-emblem" viewBox="0 16 560 416" fill="none">
        <defs>
          <linearGradient id="brand-face" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#405635"/>
            <stop offset=".58" stopColor="#223423"/>
            <stop offset="1" stopColor="#131e17"/>
          </linearGradient>
          <linearGradient id="brand-edge" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#eefcb9"/>
            <stop offset=".47" stopColor="#a5cc77"/>
            <stop offset="1" stopColor="#527255"/>
          </linearGradient>
          <radialGradient id="brand-halo">
            <stop stopColor="#9fcb6854"/>
            <stop offset="1" stopColor="#9fcb6800"/>
          </radialGradient>
          <radialGradient id="brand-shadow">
            <stop stopColor="#000" stopOpacity=".85"/>
            <stop offset="1" stopColor="#000" stopOpacity="0"/>
          </radialGradient>
        </defs>
        <g stroke="#a8c990" strokeOpacity=".27">
          <path d="M29 62V49H42M518 49H531V62M29 356V369H42M518 369H531V356"/>
          <path d="M29 209H42M518 209H531M280 49V58M280 348V369" />
          <path d="M280 58V347M42 209H518" opacity=".56" strokeDasharray="2 7" />
          <path d="M274 209h12m-6-6v12" />
        </g>
        <ellipse cx="282" cy="201" rx="209" ry="172" fill="url(#brand-halo)"/>
        <g stroke="#799173" strokeOpacity=".62">
          <ellipse cx="280" cy="305" rx="216" ry="44" opacity=".43"/>
          <ellipse cx="280" cy="305" rx="185" ry="36" opacity=".5"/>
          <ellipse cx="280" cy="305" rx="148" ry="28" opacity=".6"/>
          <path d="M105 323l351-36M105 287l351 36" opacity=".42"/>
          <path d="M307 351h83l61-41h39M71 180h60l59 39" opacity=".64"/>
          <circle cx="190" cy="219" r="3" fill="#799173"/>
          <circle cx="451" cy="310" r="3" fill="#799173"/>
        </g>
        <ellipse cx="283" cy="310" rx="141" ry="23" fill="url(#brand-shadow)"/>
        <g className="brand-study">
        <g className="brand-trace" transform="translate(227 296) rotate(-33) skewY(-11)">
          <rect x="-68" y="-170" width="89" height="170" rx="7" stroke="#b5dba280" strokeDasharray="4 5"/>
          <path d="M-68-85H21" stroke="#b5dba280" strokeDasharray="4 5"/>
        </g>
        <g className="brand-trace-late" transform="translate(365 291) rotate(40) skewY(-11)">
          <rect x="-18" y="-161" width="85" height="161" rx="7" stroke="#b5dba280" strokeDasharray="4 5"/>
          <path d="M-18-80H67" stroke="#b5dba280" strokeDasharray="4 5"/>
        </g>
        <g transform="translate(284 312)">
          <g className="brand-tile">
            <g transform="rotate(17) skewY(-13)">
              <rect x="-45" y="-208" width="109" height="207" rx="10" fill="#172118" stroke="#698159"/>
              <rect x="-55" y="-204" width="109" height="207" rx="10" fill="url(#brand-face)" stroke="url(#brand-edge)" strokeWidth="2"/>
              <rect x="-50" y="-199" width="99" height="197" rx="7" stroke="#d9fcc226"/>
              <path d="M-46-100H45" stroke="#b0cd93b0" strokeWidth="1.6"/>
              <g fill="#142219" stroke="#b4dca1">
                <circle cx="-28" cy="-176" r="9"/>
                <circle cx="27" cy="-126" r="9"/>
                <circle cy="-74" r="9"/>
                <circle cx="-28" cy="-24" r="9"/>
                <circle cx="27" cy="-24" r="9"/>
              </g>
              <path d="M-54-196Q-54-204-47-204H44" stroke="#e9ffb8" strokeOpacity=".88" strokeLinecap="round"/>
            </g>
          </g>
        </g>
        </g>
        <g className="brand-indices" fill="currentColor" fontSize="10" letterSpacing="1.5">
          <text x="43" y="68">FIG. 01</text>
          <text x="518" y="68" textAnchor="end">01 — 03</text>
          <text x="43" y="357">THE CHAIN</text>
          <text x="516" y="357" textAnchor="end">DOMINO / STUDY</text>
        </g>
        <g transform="translate(183 405) scale(.33)" fill="#f1ecdf"><Wordmark/></g>
      </svg>
      {children}
    </figure>
  );
}
