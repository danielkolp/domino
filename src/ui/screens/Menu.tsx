import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { pad3 } from '../../engine/daily';
import type { RunSettings } from '../../engine/game';
import type { DailyRecord } from '../../state/storage';
import { Brand } from '../components/Brand';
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

const HomeScene = lazy(() => import('../components/FallingDominoes').then(m => ({ default: m.FallingDominoes })));
const TileLab = lazy(() => import('./TileLab'));

const marks = {
  run: 'M7 4L20 12 7 20Z',
  daily: 'M3 6H21V21H3ZM8 3V8M16 3V8M4 11H20M9 16H15',
  board: 'M6 4H18V9A6 6 0 0 1 6 9ZM6 6H2Q2 13 7 13M18 6H22Q22 13 17 13M12 16V21M8 21H16',
  how: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM9 9C9 4 19 6 14 11L12 13V14M12 17V17.2',
  lab: 'M4 3H14V21H4Z M4 12H14M9 7.5V7.6M9 16.5V16.6M18 5L22 19',
  on: 'M3 9V15H7L13 20V4L7 9ZM17 9Q19 12 17 15M20 6Q24 12 20 18',
  off: 'M3 9V15H7L13 20V4L7 9ZM17 10L22 15M22 10L17 15',
};
function Icon({ name }: {name: keyof typeof marks}) {
  return <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" fill={name==='run' ? 'currentColor' : 'none'} strokeWidth={2.25}><path d={marks[name]}/></svg>;
}

const isTyping = (el: Element | null) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable);

export function Menu({ best, runs, dailyNumber, daily, muted, stats, settings, onSettings, onStart, onDaily, onHowTo, onLeaderboard, onToggleSound }: Props) {
  const [setup, setSetup] = useState(false);
  const [lab, setLab] = useState(false);
  const [scene, setScene] = useState(false);
  useEffect(() => {
    if (setup || lab) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    let timer = 0;
    let idle = 0;
    const cancel = () => {
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback?.(idle);
    };
    const schedule = () => {
      cancel();
      if (reduced.matches || nav.connection?.saveData || (nav.deviceMemory ?? 4) <= 2) {
        setScene(false);
        return;
      }
      timer = window.setTimeout(() => {
        if (window.requestIdleCallback) idle = window.requestIdleCallback(() => setScene(true), { timeout: 1800 });
        else setScene(true);
      }, 1100);
    };
    schedule();
    reduced.addEventListener('change', schedule);
    return () => { cancel(); reduced.removeEventListener('change', schedule); };
  }, [setup, lab]);
  const actions = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (setup || lab) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement) || document.activeElement?.matches('a[href]')) return;
      // Utility buttons handle their own keys.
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
  }, [setup, lab, onDaily, onHowTo, onLeaderboard, onToggleSound]);

  const n = (x: number) => x.toLocaleString('en-US');
  const items = [
    { label: 'Start run', icon: 'run', key: '↵', onClick: () => setSetup(true) },
    {
      label: daily ? 'Daily result' : 'Daily challenge', icon: 'daily',
      key: 'D', onClick: onDaily,
    },
    ...(onLeaderboard ? [{ label: 'Leaderboard', icon: 'board' as const, key: 'L', onClick: onLeaderboard }] : []),
    { label: 'How to play', icon: 'how', key: '?', onClick: onHowTo },
  ] as const;

  return (
    <main className="arcade">
      <header className="arcade-bar">
        <div className="records">
          <span>Runs <b>{n(runs)}</b></span>
          <span title="Best score with your current settings">Best <b>{n(best)}</b></span>
        </div>
        <div className="utilities" data-own-keys>
          <button type="button" onClick={() => setLab(true)}><Icon name="lab"/>Tile lab</button>
          <button type="button" onClick={onToggleSound} aria-label="Sound" aria-pressed={!muted} aria-keyshortcuts="M">
            <Icon name={muted ? 'off' : 'on'}/><span>Sound {muted ? 'off' : 'on'}</span>
          </button>
        </div>
      </header>
      <div className="arcade-stage">
        <h1 className="sr-only">Domino</h1>
        <Brand>
          {scene && !lab && <Suspense fallback={null}>
            <HomeScene className="home-dominoes" paused={setup} ambient/>
          </Suspense>}
        </Brand>
        <nav aria-label="Main menu" className="arcade-keys">
          <h2>Every answer<br/>tips over<br/><em>the next question.</em></h2>
          <p>Beat the clock. Go obscure. It pays more.</p>
          <ul>{items.map((item,i) => (
            <li key={item.key}>
              <button
                ref={el => { actions.current[i] = el; }}
                onClick={item.onClick} className={'press press-' + item.icon}
                aria-keyshortcuts={i === 0 ? 'Enter' : item.key}
              >
                <Icon name={item.icon}/>
                {item.label}
                {item.icon === 'daily' && <small>#{pad3(dailyNumber)}</small>}
                <kbd aria-hidden>{item.key}</kbd>
              </button>
            </li>
          ))}</ul>
        </nav>
      </div>
      <footer className="arcade-bar">
        <span>{n(stats.entities)} answers · {n(stats.edges)} links</span>
        <a href={`${import.meta.env.BASE_URL}data-sources.txt`}>Data sources ↗︎</a>
      </footer>
      {lab && <Suspense fallback={<p role="status" className="app-notice">Loading tiles…</p>}>
        <TileLab close={() => setLab(false)} />
      </Suspense>}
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
