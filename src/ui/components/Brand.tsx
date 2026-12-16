import type { ReactNode } from 'react';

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
        <ellipse cx="282" cy="201" rx="235" ry="178" fill="url(#brand-halo)"/>
        <ellipse cx="283" cy="310" rx="141" ry="23" fill="url(#brand-shadow)"/>
        <g className="brand-study">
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
        <text className="brand-wordmark" x="280" y="413" textAnchor="middle" fill="currentColor">domino</text>
      </svg>
      {children}
    </figure>
  );
}
