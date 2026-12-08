import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import { TIERS } from '../config/difficulty';
import {
  challengeId, decodeChallenge, decodeReply, encodeReply, openingMissed, replyFor, startOptionsFor,
  type ChallengePayload, type ReplyPayload,
} from '../engine/challenge';
import { dailyNumber, dailySeed, todayKey } from '../engine/daily';
import { averageMs, type Run, type RunSettings } from '../engine/game';
import { randomSeed } from '../engine/rng';
import { scoreOf } from '../engine/score';
import { scorecard } from '../engine/share';
import type { QuestionSource } from '../engine/source';
import { bestFor, bestKey, load, openingHistory, rememberChallenge, scoreBestFor, scoreKey, update, type Saved } from '../state/storage';
import { useViewportHeight } from './hooks/useMedia';
import { Game } from './screens/Game';
import { HowTo } from './screens/HowTo';
import { LeaderboardDialog } from './components/Leaderboard';
import { ChallengeCard, type Card } from './components/ChallengeCard';
import { reportConfig } from '../engine/report';
import { Menu } from './screens/Menu';
import { Results } from './screens/Results';
import { applyStage, MENU_STAGE, PAPER_STAGE } from './theme';

/** A challenge being played: its rules, and the friend's result when it came from a result link. */
export interface ChallengeRun {
  payload: ChallengePayload;
  against?: ReplyPayload;
}

type Screen =
  | { name: 'menu' }
  | { name: 'game'; run: Run; key: number; challenge?: ChallengeRun; notice?: string }
  | { name: 'results'; run: Run; prevBest: number; prevScoreBest: number; challenge?: ChallengeRun };

/** Dev-only: `?tier=4` starts a run at Tier IV to inspect late-game tension. */
function devStartAt(): number | undefined {
  if (!import.meta.env.DEV) return undefined;
  const t = Number(new URLSearchParams(location.search).get('tier'));
  return t >= 1 && t <= TIERS.length ? TIERS[t - 1].from : undefined;
}

/** The menu's best: score, for the run the settings would start. */
const menuScoreBest = (saved: Saved) =>
  scoreBestFor(saved, { mode: 'free', ...saved.settings, ...(!saved.settings.crowd && { classic: { level: 0, ricochetUsed: false } }) });

export function App() {
  const [source, setSource] = useState<QuestionSource | null>(null);
  // The archive is prebuilt JSON the page starts downloading at once. The loading bar in index.html shows each step.
  useEffect(() => {
    let live = true;
    window.__boot?.(0.3, 0.7, 4000);
    void import('../engine/source')
      .then((m) => m.loadSource(() => live && window.__boot?.(0.75, 0.97, 1800)))
      .then((loaded) => live && setSource(loaded))
      .catch(() => {
        const note = document.querySelector('#boot .note');
        if (note) note.textContent = 'Couldn’t load the archive. Reload to try again.';
      });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (source) window.__bootDone?.();
  }, [source]);
  const [saved, setSaved] = useState<Saved>(() => load());
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const [howTo, setHowTo] = useState(false);
  const [board, setBoard] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const playing = useRef<ChallengeRun | undefined>(undefined);
  useViewportHeight();

  useEffect(() => {
    sound.setMuted(saved.muted);
  }, [saved.muted]);

  useEffect(() => {
    if (screen.name === 'menu') applyStage(MENU_STAGE);
    if (screen.name === 'results') applyStage(PAPER_STAGE);
  }, [screen.name]);

  // Challenge and result links arrive in the fragment: read once the archive is in, then clear it.
  const linkRead = useRef(false);
  useEffect(() => {
    if (!source || linkRead.current) return;
    linkRead.current = true;
    const hash = location.hash;
    if (!/^#[cr]=/.test(hash)) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (hash.startsWith('#c=')) {
      const payload = decodeChallenge(hash);
      if (payload) setCard({ kind: 'challenge', payload });
      else setNotice('That challenge link is broken or too old to open.');
    } else {
      const reply = decodeReply(hash);
      if (reply) setCard({ kind: 'reply', reply });
      else setNotice('That result link is broken or too old to open.');
    }
  }, [source]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const today = todayKey();
  const dailyDone = saved.daily[today] ?? null;

  const startFree = useCallback((settings: RunSettings) => {
    if (!source) return;
    sound.unlock();
    sound.click();
    // Free play that isn't Crazy is Classic: routes, Ricochet and a multiplier.
    const history = load();
    const run = source.start({
      mode: 'free', seed: randomSeed(), startAt: devStartAt(), recentPrompts: history.recentPrompts,
      recentOpenings: openingHistory(history), ...settings, roguelike: !settings.crowd,
    });
    playing.current = undefined;
    setHowTo(false);
    setCard(null);
    setScreen({ name: 'game', run, key: Date.now() });
  }, [source]);

  const startChallenge = useCallback((payload: ChallengePayload, against?: ReplyPayload) => {
    if (!source) return;
    sound.unlock();
    sound.click();
    const run = source.start(startOptionsFor(payload));
    const challenge = { payload, ...(against && { against }) };
    playing.current = challenge;
    setHowTo(false);
    setCard(null);
    setScreen({
      name: 'game', run, key: Date.now(), challenge,
      notice: openingMissed(run, payload) ? 'The archive has changed since this challenge was made: this run opens on a different clue.' : undefined,
    });
  }, [source]);

  const startDaily = useCallback(() => {
    if (!source) return;
    sound.unlock();
    setHowTo(false);
    const done = load().daily[today];
    if (done?.run) {
      // One attempt per day: reopen the result instead of replaying. Reopening never claims a new best.
      const s = load();
      setScreen({
        name: 'results', run: done.run,
        prevBest: Math.max(s.best, done.run.chain.length),
        prevScoreBest: Math.max(scoreBestFor(s, done.run), scoreOf(done.run.chain)),
      });
      return;
    }
    playing.current = undefined;
    const run = source.start({ mode: 'daily', seed: dailySeed(today), dateKey: today });
    setScreen({ name: 'game', run, key: Date.now() });
  }, [source, today]);

  const onEnd = useCallback((run: Run) => {
    const key = bestKey(run);
    const before = load();
    const prevBest = bestFor(before, run);
    const sk = scoreKey(run);
    const prevScoreBest = scoreBestFor(before, run);
    const score = scoreOf(run.chain);
    let next = update((s) => {
      const n = run.chain.length;
      const out: Saved = {
        ...s,
        best: key ? s.best : Math.max(s.best, n),
        bests: key ? { ...s.bests, [key]: Math.max(s.bests[key] ?? 0, n) } : s.bests,
        scoreBests: { ...s.scoreBests, [sk]: Math.max(s.scoreBests?.[sk] ?? 0, score) },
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
    // A challenge run is kept on this device, so a result link from the friend can be compared.
    const challenge = playing.current;
    if (challenge && source) {
      next = rememberChallenge(
        challengeId(challenge.payload),
        encodeReply(replyFor(run, challenge.payload, (id) => source.entity(id)?.name)),
      );
    }
    setSaved(next);
    setScreen({ name: 'results', run, prevBest, prevScoreBest, challenge });
  }, [source]);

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

  // index.html shows the loading screen until the archive is ready.
  if (!source) return null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain" aria-hidden />
      {screen.name === 'menu' && (
        <Menu
          best={menuScoreBest(saved)}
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
          onLeaderboard={reportConfig() ? () => setBoard(true) : undefined}
          onToggleSound={toggleSound}
        />
      )}
      {screen.name === 'game' && (
        <Game
          key={screen.key}
          initial={screen.run}
          source={source}
          best={bestFor(saved, screen.run)}
          scoreBest={scoreBestFor(saved, screen.run)}
          muted={saved.muted}
          notice={screen.notice}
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
          scoreBest={Math.max(scoreBestFor(saved, screen.run), screen.prevScoreBest)}
          prevScoreBest={screen.prevScoreBest}
          challenge={screen.challenge}
          source={source}
          onRetry={() => startFree(screen.run.mode === 'free'
            ? { topic: screen.run.topic, difficulty: screen.run.difficulty, multi: screen.run.multi, crowd: screen.run.crowd }
            : saved.settings)}
          onMenu={toMenu}
        />
      )}
      {howTo && <HowTo onClose={() => setHowTo(false)} />}
      {board && screen.name === 'menu' && <LeaderboardDialog today={today} settings={saved.settings} onClose={() => setBoard(false)} />}
      {card && screen.name === 'menu' && (
        <ChallengeCard
          card={card}
          saved={saved}
          onPlay={startChallenge}
          onClose={() => setCard(null)}
        />
      )}
      {notice && screen.name === 'menu' && (
        <p className="app-notice micro" role="status">
          {notice}
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">×</button>
        </p>
      )}
    </MotionConfig>
  );
}
