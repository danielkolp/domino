import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { pad3 } from '../../engine/daily';
import type { RunSettings } from '../../engine/game';
import type { DailyRecord } from '../../state/storage';
import { FallingDominoes } from '../components/FallingDominoes';
import { Wordmark } from '../components/Wordmark';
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
  onToggleSound(): void;
}

/** The four phases of every turn — the column rules light up as the dominoes fall. */
const PHASES = ['Answer', 'Consequence', 'Chain', 'Collapse'];

const isTyping = (el: Element | null) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable);

export function Menu({ best, runs, dailyNumber, daily, muted, stats, settings, onSettings, onStart, onDaily, onHowTo, onToggleSound }: Props) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState(0);
  const [setup, setSetup] = useState(false);
  const actions = useRef<Array<HTMLButtonElement | null>>([]);

  // Phase marker steps in time with the domino cycle (7.2s / 4).
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setPhase((p) => (p + 1) % 4), 1800);
    return () => window.clearInterval(id);
  }, [reduce]);

  useEffect(() => {
    if (setup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement) || document.activeElement?.matches('a[href]')) return;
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
      } else if (e.key === 'd' || e.key === 'D') onDaily();
      else if (e.key === '?' || e.key === 'h' || e.key === 'H') onHowTo();
      else if (e.key === 'm' || e.key === 'M') onToggleSound();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setup, onDaily, onHowTo, onToggleSound]);

  const n = (x: number) => x.toLocaleString('en-US');
  const items: Array<{ label: string; key: string; onClick(): void; primary?: boolean; aria?: string }> = [
    { label: 'Start run', key: '↵', onClick: () => setSetup(true), primary: true },
    {
      label: daily ? `Daily #${pad3(dailyNumber)} · ${daily.chain} answers` : `Daily #${pad3(dailyNumber)}`,
      key: 'D',
      onClick: onDaily,
      aria: daily ? `Daily challenge ${dailyNumber}, played, chain ${daily.chain}. View result.` : undefined,
    },
    { label: 'How to play', key: '?', onClick: onHowTo },
    { label: muted ? 'Sound off' : 'Sound on', key: 'M', onClick: onToggleSound, aria: muted ? 'Sound is off. Turn on.' : 'Sound is on. Turn off.' },
  ];

  return (
    <main className="menu">
      <div className="grain" />

      <div className="menu-rules" aria-hidden>
        {PHASES.map((p, i) => (
          <div key={p} className="menu-rule" data-on={i === phase} style={{ left: `${i * 25}%` }}>
            <span className="micro menu-rule-top">
              {pad3(i + 1)} / {p}
              <span className="menu-rule-tick" />
            </span>
          </div>
        ))}
      </div>

      <header className="menu-top">
        <div className="flex items-baseline gap-4">
          <span className="text-[19px] font-extrabold tracking-[-0.05em]">domino</span>
          <span className="micro hidden sm:inline" style={{ color: 'var(--muted)' }}>
            A trivia roguelike
          </span>
        </div>
        <div className="flex items-baseline gap-5">
          <span className="micro" style={{ color: 'var(--muted)' }}>
            Runs <span style={{ color: 'var(--ink)' }}>{pad3(runs)}</span>
          </span>
          <span className="micro" title="Personal best">
            <span style={{ color: 'var(--muted)' }}>PB/</span>
            <span style={{ color: 'var(--accent)' }}>{pad3(best)}</span>
          </span>
        </div>
      </header>

      <FallingDominoes className="menu-dominoes" paused={setup} />

      <Wordmark className="menu-wordmark" />

      <section className="menu-tagline">
        <h2>
          <span style={{ color: 'var(--accent)' }}>Everything you know</span>
          <br />
          leads to something
          <br />
          <span style={{ color: 'var(--accent)' }}>you don't.</span>
        </h2>
        <div className="menu-byline">
          <div>
            <div className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
              Your answer becomes the next question’s subject.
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
          Local archive · {n(stats.entities)} entries · {n(stats.edges)} links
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
