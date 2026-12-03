/**
 * Dev-only harness for Menu / Results / HowTo, outside App.
 * Open http://localhost:5173/src/ui/dev/harness.html?s=menu|results|daily|timeout|zero|howto
 * Results screens use a real run simulated against the local archive.
 */
import '@fontsource-variable/inter-tight';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '../../styles/index.css';
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { todayKey, dailyNumber } from '../../engine/daily';
import type { Run } from '../../engine/game';
import { LocalGraphSource } from '../../engine/source';
import { getGraph } from '../../graph/index';
import { HowTo } from '../screens/HowTo';
import { Menu } from '../screens/Menu';
import { Results } from '../screens/Results';

const source = new LocalGraphSource(getGraph());

function simulate(answers: number, ending: 'wrong' | 'timeout', mode: 'free' | 'daily' = 'free'): Run {
  const dateKey = todayKey();
  let run = source.start({ mode, seed: mode === 'daily' ? `DAILY-${dateKey}` : 'HARNESS-7', dateKey });
  for (let i = 0; i < answers && run.active; i++) {
    const id = run.active.picked.viable[0];
    run = source.submit(run, source.entity(id)!.name, 2400 + ((i * 977) % 5200)).run;
  }
  if (!run.active) return run;
  if (ending === 'timeout') return source.timeout(run, '');
  // A confident wrong answer: any entity of the right kind that isn't accepted.
  const typed = run.active.subject === 'Paris' ? 'Lyon' : 'Atlantis';
  const r = source.submit(run, typed, 3100).run;
  return r.over ? r : source.timeout(run, typed);
}

function Harness() {
  const s = new URLSearchParams(location.search).get('s') ?? 'menu';
  const [muted, setMuted] = useState(false);
  const [settings, setSettings] = useState({});
  const [howto, setHowto] = useState(s === 'howto');
  const run = useMemo(
    () =>
      s === 'daily'
        ? simulate(9, 'wrong', 'daily')
        : s === 'timeout'
          ? simulate(4, 'timeout')
          : s === 'zero'
            ? simulate(0, 'timeout')
            : simulate(13, 'wrong'),
    [s],
  );
  const log = (m: string) => () => console.info('[harness]', m);

  if (s === 'menu' || s === 'howto' || s === 'menu-daily') {
    return (
      <>
        <Menu
          best={17}
          runs={42}
          dailyNumber={dailyNumber(todayKey())}
          daily={s === 'menu-daily' ? { chain: 11, share: '', finishedAt: Date.now() } : null}
          muted={muted}
          stats={source.stats}
          settings={settings}
          onSettings={setSettings}
          onStart={log('start')}
          onDaily={log('daily')}
          onHowTo={() => setHowto(true)}
          onToggleSound={() => setMuted((m) => !m)}
        />
        {howto && <HowTo onClose={() => setHowto(false)} />}
      </>
    );
  }
  return <Results run={run} best={Math.max(13, run.chain.length)} prevBest={s === 'results' ? 9 : 21} source={source} onRetry={log('retry')} onMenu={log('menu')} />;
}

// Reuse the root across HMR re-executions of this entry module.
const w = window as unknown as { __harnessRoot?: ReturnType<typeof createRoot> };
w.__harnessRoot ??= createRoot(document.getElementById('root')!);
w.__harnessRoot.render(
  <StrictMode>
    <Harness />
  </StrictMode>,
);
