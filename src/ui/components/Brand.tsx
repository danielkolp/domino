import type { CSSProperties, ReactNode } from 'react';
import { Pips } from './DominoTile';
import { SHOW_FACES } from '../three/faces';

/** The home scene is drawn before the heavier renderer is ready. It keeps the
 *  same twelve faces, diagonal camera angle, and cascade without a GPU. */
export function Brand({ children }: { children?: ReactNode }) {
  return (
    <figure className="domino-brand" aria-hidden="true">
      <svg className="brand-emblem" viewBox="0 16 560 416" fill="none">
        <defs>
          <linearGradient id="brand-face" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#fffef7"/>
            <stop offset=".52" stopColor="#dfded4"/>
            <stop offset="1" stopColor="#bbbdb2"/>
          </linearGradient>
          <linearGradient id="brand-edge" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#eeeee4"/>
            <stop offset="1" stopColor="#898e82"/>
          </linearGradient>
          <radialGradient id="brand-halo">
            <stop stopColor="#9fcb6845"/>
            <stop offset="1" stopColor="#9fcb6800"/>
          </radialGradient>
          <radialGradient id="brand-shadow">
            <stop stopColor="#000" stopOpacity=".8"/>
            <stop offset="1" stopColor="#000" stopOpacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="282" cy="201" rx="235" ry="178" fill="url(#brand-halo)"/>
        <g className="brand-cascade">
          <ellipse cx="280" cy="280" rx="146" ry="34" transform="rotate(-17 280 280)" fill="url(#brand-shadow)"/>
          {[...SHOW_FACES].reverse().map(([top, bottom], back) => {
            const step = SHOW_FACES.length - 1 - back;
            // Draw back to front. Tile geometry is in local coordinates with
            // its origin at the hinge, so each one tips around its own base.
            return <g key={step} transform={`translate(${162 + step * 20.3} ${313 - step * 6.5})`}>
              <g className="brand-hinge" style={{
                '--fall-delay': `${step * .11}s`,
                '--fall-angle': step === 11 ? '72deg' : '49deg',
                '--rest-squash': step === 11 ? .62 : .87,
              } as CSSProperties}>
                <path d="M-18-57q0-2.5 2.1-3.1l5-2.4q1.5-.7 3 .1L4-57.7q3 .9 3 4.6V-5.5q0 2.7-2.5 4.4L-.8 2.3l-15-5.1Z" fill="url(#brand-edge)"/>
                <g transform="skewY(19)">
                  <rect x="-18" y="-53" width="19" height="56" rx="2.5" fill="url(#brand-face)" stroke="#f2f0e7" strokeWidth=".5"/>
                  <path d="M-17-25.4H0" stroke="#62685c" strokeWidth=".7"/>
                  <circle cx="-8.5" cy="-25.4" r=".8" fill="#e4e3da"/>
                  <g transform="translate(-17 -48)" color="#292d26"><Pips count={top} size={17}/></g>
                  <g transform="translate(-17 -20.5)" color="#292d26"><Pips count={bottom} size={17}/></g>
                </g>
              </g>
            </g>;
          })}
        </g>
        <text className="brand-wordmark" x="280" y="413" textAnchor="middle" fill="currentColor">domino</text>
      </svg>
      {children}
    </figure>
  );
}
