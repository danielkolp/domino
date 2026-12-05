/**
 * Dev-only harness for Menu / Results / HowTo, outside App.
 * Open http://localhost:5173/src/ui/dev/harness.html?s=menu|results|classic|challenge|daily|timeout|zero|howto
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
import { challengeFor, replyFor, rowsOf } from '../../engine/challenge';
import type { Run } from '../../engine/game';
import { scoreOf } from '../../engine/score';
import { LocalGraphSource } from '../../engine/source';
import { getGraph } from '../../graph/index';
import { HowTo } from '../screens/HowTo';
import { Menu } from '../screens/Menu';
import { Results } from '../screens/Results';

const source = new LocalGraphSource(getGraph());

function simulate(answers: number, ending: 'wrong' | 'timeout', mode: 'free' | 'daily' = 'free', roguelike = false): Run {
  const dateKey = todayKey();
  let run = source.start({ mode, seed: mode === 'daily' ? `DAILY-${dateKey}` : 'HARNESS-7', dateKey, roguelike });
  for (let i = 0; i < answers && !run.over; i++) {
    // Classic: settle the round, taking Risky on every other fork.
    if (!run.active) run = source.prepareNext(run);
    if (run.classic?.fork) run = source.chooseRoute(run, i % 2 ? 'risky' : 'safe');
    if (!run.active) break;
    const id = run.active.picked.viable[0];
    run = source.submit(run, source.entity(id)!.name, 2400 + ((i * 977) % 5200)).run;
  }
  if (!run.over && !run.active) run = source.prepareNext(run);
  if (run.classic?.fork) run = source.chooseRoute(run, 'safe');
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
            : s === 'classic' || s === 'challenge'
              ? simulate(11, 'wrong', 'free', true)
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
  const score = scoreOf(run.chain);
  // A made-up friend's run of the same challenge, to show the comparison.
  const payload = s === 'challenge' ? challengeFor(run) : null;
  const challenge = payload
    ? { payload, against: { ...replyFor(run, payload, (id) => source.entity(id)?.name, 'Sam'), sc: Math.max(0, score - 40), a: rowsOf(run, (id) => source.entity(id)?.name).slice(0, 4) } }
    : undefined;
  return (
    <Results
      run={run}
      best={Math.max(13, run.chain.length)}
      prevBest={s === 'results' ? 9 : 21}
      scoreBest={Math.max(score, 600)}
      prevScoreBest={s === 'classic' ? Math.max(0, score - 50) : 600}
      challenge={challenge}
      source={source}
      onRetry={log('retry')}
      onMenu={log('menu')}
    />
  );
}

// Reuse the root across HMR re-executions of this entry module.
const w = window as unknown as { __harnessRoot?: ReturnType<typeof createRoot> };
w.__harnessRoot ??= createRoot(document.getElementById('root')!);
w.__harnessRoot.render(
  <StrictMode>
    <Harness />
  </StrictMode>,
);
