import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { sound } from '../audio/sound';
import { TIERS } from '../config/difficulty';
import { dailyNumber, dailySeed, todayKey } from '../engine/daily';
import { averageMs, type Run, type RunSettings } from '../engine/game';
import { randomSeed } from '../engine/rng';
import { scorecard } from '../engine/share';
import type { QuestionSource } from '../engine/source';
import { bestFor, bestKey, load, update, type Saved } from '../state/storage';
import { useViewportHeight } from './hooks/useMedia';
import { Game } from './screens/Game';
import { HowTo } from './screens/HowTo';
import { Menu } from './screens/Menu';
import { Results } from './screens/Results';
import { applyStage, MENU_STAGE, PAPER_STAGE } from './theme';

type Screen = { name: 'menu' } | { name: 'game'; run: Run; key: number } | { name: 'results'; run: Run; prevBest: number };

/** Dev-only: `?tier=4` starts a run at Tier IV to inspect late-game tension. */
function devStartAt(): number | undefined {
  if (!import.meta.env.DEV) return undefined;
  const t = Number(new URLSearchParams(location.search).get('tier'));
  return t >= 1 && t <= TIERS.length ? TIERS[t - 1].from : undefined;
}

export function App() {
  const [source, setSource] = useState<QuestionSource | null>(null);
  // The archive is a separate chunk: the menu paints first, the data follows.
  useEffect(() => {
    let live = true;
    void import('../engine/source').then((m) => live && setSource(m.getSource()));
    return () => { live = false; };
  }, []);
  const [saved, setSaved] = useState<Saved>(() => load());
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const [howTo, setHowTo] = useState(false);
  useViewportHeight();

  useEffect(() => {
    sound.setMuted(saved.muted);
  }, [saved.muted]);

  useEffect(() => {
    if (screen.name === 'menu') applyStage(MENU_STAGE);
    if (screen.name === 'results') applyStage(PAPER_STAGE);
  }, [screen.name]);

  const today = todayKey();
  const dailyDone = saved.daily[today] ?? null;

  const startFree = useCallback((settings: RunSettings) => {
    if (!source) return;
    sound.unlock();
    sound.click();
    const run = source.start({ mode: 'free', seed: randomSeed(), startAt: devStartAt(), recentPrompts: load().recentPrompts, ...settings });
    setHowTo(false);
    setScreen({ name: 'game', run, key: Date.now() });
  }, [source]);

  const startDaily = useCallback(() => {
    if (!source) return;
    sound.unlock();
    setHowTo(false);
    const done = load().daily[today];
    if (done?.run) {
      // One attempt per day: reopen the result instead of replaying.
      setScreen({ name: 'results', run: done.run, prevBest: load().best });
      return;
    }
    const run = source.start({ mode: 'daily', seed: dailySeed(today), dateKey: today });
    setScreen({ name: 'game', run, key: Date.now() });
  }, [source, today]);

  const onEnd = useCallback((run: Run) => {
    const key = bestKey(run);
    const prevBest = bestFor(load(), run);
    const next = update((s) => {
      const n = run.chain.length;
      const out: Saved = {
        ...s,
        best: key ? s.best : Math.max(s.best, n),
        bests: key ? { ...s.bests, [key]: Math.max(s.bests[key] ?? 0, n) } : s.bests,
        runs: s.runs + 1,
        answers: s.answers + n,
        totalMs: s.totalMs + averageMs(run) * n,
        // Remember what was asked so the next free runs ask something new.
        seen: run.mode === 'free' ? [...new Set([...(s.seen ?? []), ...run.usedQuestions])].slice(-600) : s.seen,
      };
      if (run.mode === 'daily' && run.dateKey && !s.daily[run.dateKey]) {
        out.daily = { ...s.daily, [run.dateKey]: { chain: n, share: scorecard(run), finishedAt: Date.now(), run } };
      }
      return out;
    });
    setSaved(next);
    setScreen({ name: 'results', run, prevBest });
  }, []);

  const toggleSound = useCallback(() => {
    sound.unlock();
    setSaved(update((s) => ({ ...s, muted: !s.muted })));
  }, []);

  const toMenu = useCallback(() => {
    sound.stopTension();
    setScreen({ name: 'menu' });
  }, []);

  const openHowTo = useCallback(() => {
    setHowTo(true);
    setSaved(update((s) => ({ ...s, seenHowTo: true })));
  }, []);

  if (!source) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="grain" aria-hidden />
        <main className="boot" aria-busy="true">
          <span className="font-black tracking-[-0.06em]" style={{ fontSize: 34 }}>domino</span>
          <span className="micro" role="status" style={{ color: 'var(--muted)' }}>Loading the archive…</span>
          <span className="micro" style={{ color: 'var(--muted)', opacity: 0.7 }}>The first visit downloads about 5 MB</span>
        </main>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain" aria-hidden />
      {screen.name === 'menu' && (
        <Menu
          best={bestFor(saved, saved.settings)}
          runs={saved.runs}
          dailyNumber={dailyNumber(today)}
          daily={dailyDone}
          muted={saved.muted}
          stats={source.stats}
          settings={saved.settings}
          onSettings={(settings) => setSaved(update((s) => ({ ...s, settings })))}
          onStart={() => startFree(saved.settings)}
          onDaily={startDaily}
          onHowTo={openHowTo}
          onToggleSound={toggleSound}
        />
      )}
      {screen.name === 'game' && (
        <Game
          key={screen.key}
          initial={screen.run}
          source={source}
          best={bestFor(saved, screen.run)}
          muted={saved.muted}
          onToggleSound={toggleSound}
          onEnd={onEnd}
          onQuit={toMenu}
        />
      )}
      {screen.name === 'results' && (
        <Results
          run={screen.run}
          best={bestFor(saved, screen.run)}
          prevBest={screen.prevBest}
          source={source}
          onRetry={() => startFree(screen.run.mode === 'free'
            ? { topic: screen.run.topic, difficulty: screen.run.difficulty, multi: screen.run.multi, crowd: screen.run.crowd }
            : saved.settings)}
          onMenu={toMenu}
        />
      )}
      {howTo && <HowTo onClose={() => setHowTo(false)} />}
    </MotionConfig>
  );
}
