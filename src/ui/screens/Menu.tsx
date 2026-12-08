import { useEffect, useRef, useState } from 'react';
import { pad3 } from '../../engine/daily';
import type { RunSettings } from '../../engine/game';
import type { DailyRecord } from '../../state/storage';
import { FallingDominoes } from '../components/FallingDominoes';
import { GRAVITY_MAX, GRAVITY_MIN, GravitySlider } from '../components/GravitySlider';
import { LookPicker } from '../components/LookPicker';
import { isLook, type Look } from '../three/menu-looks';
import { RunSetup } from './RunSetup';
import '../../styles/screens.css';

interface Props {
  best: number;
  runs: number;
  dailyNumber: number;
  daily: DailyRecord | null;
  muted: boolean;
  stats: { entities: number; edges: number; wikidata: boolean };
  settings: RunSettings;
  onSettings(settings: RunSettings): void;
  onStart(): void;
  onDaily(): void;
  onHowTo(): void;
  /** Absent when the leaderboard isn't set up. */
  onLeaderboard?(): void;
  onToggleSound(): void;
}

const LOOK_KEY = 'domino.tiles';
function savedLook(): Look {
  try {
    const v = localStorage.getItem(LOOK_KEY);
    return isLook(v) ? v : 'classic';
  } catch {
    return 'classic';
  }
}

const GRAVITY_KEY = 'domino.gravity';
function savedGravity(): number {
  try {
    const v = Number(localStorage.getItem(GRAVITY_KEY));
    return v >= GRAVITY_MIN && v <= GRAVITY_MAX ? v : 1;
  } catch {
    return 1;
  }
}

const isTyping = (el: Element | null) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable);

export function Menu({ best, runs, dailyNumber, daily, muted, stats, settings, onSettings, onStart, onDaily, onHowTo, onLeaderboard, onToggleSound }: Props) {
  const [setup, setSetup] = useState(false);
  const [look, setLook] = useState<Look>(savedLook);
  const pickLook = (l: Look) => {
    setLook(l);
    try {
      localStorage.setItem(LOOK_KEY, l);
    } catch {
      /* private mode: it just won't be remembered */
    }
  };
  const [gravity, setGravity] = useState(savedGravity);
  const pickGravity = (g: number) => {
    setGravity(g);
    try {
      localStorage.setItem(GRAVITY_KEY, String(g));
    } catch {
      /* private mode: it just won't be remembered */
    }
  };
  const actions = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (setup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement) || document.activeElement?.matches('a[href]')) return;
      // The tile-style menu handles its own keys.
      if (document.activeElement?.closest('[data-own-keys]')) return;
      const focusIdx = actions.current.findIndex((b) => b === document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = actions.current.length;
        const next = focusIdx < 0 ? 0 : (focusIdx + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
        actions.current[next]?.focus();
        return;
      }
      if (e.key === 'Enter') {
        if (focusIdx >= 0) return; // the focused button handles it natively
        e.preventDefault();
        setSetup(true);
        return;
      }
      // A shortcut's letter mustn't land in the answer box the next screen focuses ("dpencil").
      const k = e.key.toLowerCase();
      const act = k === 'd' ? onDaily : k === '?' || k === 'h' ? onHowTo : k === 'l' ? onLeaderboard : k === 'm' ? onToggleSound : undefined;
      if (act) {
        e.preventDefault();
        act();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setup, onDaily, onHowTo, onLeaderboard, onToggleSound]);

  const n = (x: number) => x.toLocaleString('en-US');
  const items: Array<{ label: string; key: string; onClick(): void; primary?: boolean; aria?: string }> = [
    { label: 'Start run', key: '↵', onClick: () => setSetup(true), primary: true },
    {
      label: daily ? `Daily #${pad3(dailyNumber)} · ${daily.chain} ${daily.chain === 1 ? 'answer' : 'answers'}` : `Daily #${pad3(dailyNumber)}`,
      key: 'D',
      onClick: onDaily,
      aria: daily ? `Daily challenge ${dailyNumber}, played, chain ${daily.chain}. View result.` : undefined,
    },
    ...(onLeaderboard ? [{ label: 'Leaderboard', key: 'L', onClick: onLeaderboard }] : []),
    { label: 'How to play', key: '?', onClick: onHowTo },
    { label: muted ? 'Sound off' : 'Sound on', key: 'M', onClick: onToggleSound, aria: muted ? 'Sound is off. Turn on.' : 'Sound is on. Turn off.' },
  ];

  return (
    <main className="menu">
      <div className="grain" />

      <header className="menu-top">
        <div className="menu-lead flex items-baseline gap-4">
          <span className="text-[19px] font-extrabold tracking-[-0.05em]">domino</span>
          <span className="micro hidden sm:inline" style={{ color: 'var(--muted)' }}>
            Chain trivia against the clock
          </span>
          <div className="menu-controls">
            <LookPicker value={look} onChange={pickLook} />
            <GravitySlider value={gravity} onChange={pickGravity} />
          </div>
        </div>
        <div className="menu-stats flex items-baseline gap-5">
          <span className="micro" style={{ color: 'var(--muted)' }}>
            Runs <span style={{ color: 'var(--ink)' }}>{pad3(runs)}</span>
          </span>
          <span className="micro" title="Best score for the run you have set up">
            <span style={{ color: 'var(--muted)' }}>PB/</span>
            <span style={{ color: 'var(--accent)' }}>{pad3(best)}</span>
          </span>
        </div>
      </header>

      <FallingDominoes className="menu-dominoes" paused={setup} look={look} gravity={gravity} />

      <h1 className="sr-only">Domino</h1>

      <section className="menu-tagline">
        <h2>
          <span style={{ color: 'var(--accent)' }}>Every answer</span>
          <br />
          tips over
          <br />
          <span style={{ color: 'var(--accent)' }}>the next question.</span>
        </h2>
        <div className="menu-byline">
          <div>
            <div className="menu-byline-lead text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
              Answer “Japan” and the next question is about Japan.
            </div>
            <div className="menu-byline-sub mt-1 text-[13px]" style={{ color: 'var(--muted)' }}>
              Rare answers score more. Pick Risky clues to multiply them.
            </div>
          </div>
        </div>
      </section>

      <nav className="menu-actions" aria-label="Main menu">
        <ul>
          {items.map((it, i) => (
            <li key={it.key}>
              <button
                ref={(el) => {
                  actions.current[i] = el;
                }}
                className={`menu-action${it.primary ? ' primary' : ''}`}
                onClick={it.onClick}
                aria-label={it.aria}
                aria-keyshortcuts={it.key === '↵' ? 'Enter' : it.key}
              >
                <span className="label">{it.label}</span>
                <span className="key" aria-hidden>
                  {it.key}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <footer className="menu-foot">
        <span className="micro" style={{ color: 'var(--muted)' }}>
          {n(stats.entities)} answers · {n(stats.edges)} links between them
        </span>
        <a className="micro underline pointer-events-auto" href={`${import.meta.env.BASE_URL}data-sources.txt`}>Data sources</a>
      </footer>
      {setup && (
        <RunSetup
          settings={settings}
          onSettings={onSettings}
          onStart={onStart}
          onClose={() => setSetup(false)}
        />
      )}
    </main>
  );
}
