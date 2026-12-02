import type { CSSProperties } from 'react';

/**
 * "The light goes out." Tiers I–II are printed on warm paper; from Tier III
 * the stage is charcoal and acid green takes over. Each tier is darker and
 * grainier than the last.
 */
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
const INK = '#141413';

export const STAGES: Stage[] = [
  { bg: PAPER, ink: INK, muted: 'rgba(20,20,19,.52)', rule: 'rgba(20,20,19,.16)', accent: INK, accentInk: PAPER, tile: INK, tileInk: PAPER, tileEdge: INK, tileShadow: 'rgba(20,20,19,.18)', grain: 0.07, dark: false },
  { bg: '#ddd5c4', ink: INK, muted: 'rgba(20,20,19,.55)', rule: 'rgba(20,20,19,.2)', accent: INK, accentInk: '#ddd5c4', tile: INK, tileInk: '#ddd5c4', tileEdge: INK, tileShadow: 'rgba(20,20,19,.22)', grain: 0.09, dark: false },
  { bg: '#1a1917', ink: PAPER, muted: 'rgba(236,230,216,.5)', rule: 'rgba(236,230,216,.13)', accent: '#d4fa75', accentInk: '#0d0d0c', tile: PAPER, tileInk: INK, tileEdge: PAPER, tileShadow: 'rgba(0,0,0,.6)', grain: 0.11, dark: true },
  { bg: '#121210', ink: PAPER, muted: 'rgba(236,230,216,.46)', rule: 'rgba(236,230,216,.12)', accent: '#d4fa75', accentInk: '#0d0d0c', tile: PAPER, tileInk: INK, tileEdge: PAPER, tileShadow: 'rgba(0,0,0,.7)', grain: 0.14, dark: true },
  { bg: '#0b0b0a', ink: '#f1ecdf', muted: 'rgba(241,236,223,.44)', rule: 'rgba(241,236,223,.11)', accent: '#d4fa75', accentInk: '#0b0b0a', tile: '#f1ecdf', tileInk: INK, tileEdge: '#f1ecdf', tileShadow: 'rgba(0,0,0,.8)', grain: 0.17, dark: true },
  { bg: '#060606', ink: '#f4efe2', muted: 'rgba(244,239,226,.42)', rule: 'rgba(212,250,117,.12)', accent: '#d4fa75', accentInk: '#060606', tile: '#f4efe2', tileInk: INK, tileEdge: '#d4fa75', tileShadow: 'rgba(212,250,117,.15)', grain: 0.2, dark: true },
];

export function stageVars(tier: number): CSSProperties {
  const s = STAGES[Math.max(0, Math.min(STAGES.length - 1, tier))];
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
    ['--signal' as string]: '#e2412b',
  };
}

/** Apply stage variables to <html> so body background, grain and selection follow. */
export function applyStage(vars: CSSProperties) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, String(v));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', String((vars as Record<string, unknown>)['--bg']));
}

export const MENU_STAGE = stageVars(4);
export const PAPER_STAGE = stageVars(0);
