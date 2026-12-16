import type { CSSProperties } from 'react';

/** Each tier changes the light on the table and its dominoes. */
interface Stage {
  bg: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  accentInk: string;
  tile: string;
  tileInk: string;
  tileEdge: string;
  tileShadow: string;
  grain: number;
  dark: boolean;
}

const PAPER = '#ece6d8';

/** A dark tier: pale `ink` (as r,g,b) on `bg`, one hot accent. */
const night = (bg: string, ink: string, rgb: string, accent: string, grain: number, edge = ink): Stage => ({
  bg, ink, muted: `rgba(${rgb},.52)`, rule: `rgba(${rgb},.14)`, accent, accentInk: bg, tile: ink, tileInk: bg, tileEdge: edge,
  tileShadow: 'rgba(0,0,0,.7)', grain, dark: true,
});

export const STAGES: Stage[] = [
  night('#09231e', '#faf3e1', '250,243,225', '#c1fa6c', .12),
  night('#101e2b', '#fff0d9', '255,240,217', '#ffc16b', .12),
  night('#1a1917', PAPER, '236,230,216', '#c1fa6c', 0.11),
  night('#0b1730', '#e6f0ff', '230,240,255', '#5fe1ff', 0.13),
  night('#1d0a30', '#f5e9ff', '245,233,255', '#ff74d4', 0.16),
  night('#260705', '#fff0e4', '255,240,228', '#ff8f3c', 0.2, '#ff8f3c'),
];

/** The menu keeps its own near-black, whatever the run's tiers look like. */
const MENU = night('#09231e', '#f1ecdf', '241,236,223', '#c1fa6c', 0.17);

function vars(s: Stage): CSSProperties {
  return {
    ['--bg' as string]: s.bg,
    ['--ink' as string]: s.ink,
    ['--muted' as string]: s.muted,
    ['--rule' as string]: s.rule,
    ['--accent' as string]: s.accent,
    ['--accent-ink' as string]: s.accentInk,
    ['--tile' as string]: s.tile,
    ['--tile-ink' as string]: s.tileInk,
    ['--tile-edge' as string]: s.tileEdge,
    ['--tile-shadow' as string]: s.tileShadow,
    ['--grain' as string]: s.grain,
    // Red has to read on the red tier too.
    ['--signal' as string]: s.accent === '#ff8f3c' ? '#ff5d5d' : '#e2412b',
  };
}

export const stageVars = (tier: number): CSSProperties => vars(STAGES[Math.max(0, Math.min(STAGES.length - 1, tier))]);

/** Apply stage variables to <html> so body background, grain and selection follow. */
export function applyStage(vars: CSSProperties) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, String(v));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', String((vars as Record<string, unknown>)['--bg']));
}

export const MENU_STAGE = vars(MENU);
export const PAPER_STAGE = stageVars(0);
