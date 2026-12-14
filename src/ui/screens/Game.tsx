import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../../audio/sound';
import { BUILD } from '../../build';
import { DIFFICULTIES, runTier, tensionFor } from '../../config/difficulty';
import { topicLabel } from '../../config/topics';
import { dailyNumber, pad3 } from '../../engine/daily';
import { clueSeconds, isPending, livesFor, type Fork, type Run } from '../../engine/game';
import { HOT_MULT, type PerkId } from '../../engine/perks';
import { key } from '../../engine/normalize';
import { rarityLabel, rarityPips } from '../../engine/rarity';
import {
  alreadyReported, recordReport, reportAnswer, reportConfig, reportKey, reportMode,
} from '../../engine/report';
import { MAX_LEVEL, multAt, scoreOf } from '../../engine/score';
import { LIVE_BUDGET_MS } from '../../engine/verify';

/** Longest the clock is held for lookups in one round, per answer it needs. */
const HOLD_CAP_MS = 12_000;
import { promptKey } from '../../engine/selector';
import { installId, load, rememberPrompt, update } from '../../state/storage';
import type { QuestionSource } from '../../engine/source';
import { Chain, type ChainItem } from '../components/Chain';
import { GoldTile, RarityTrack } from '../components/GoldTile';
import { Moment, TileBurst } from '../components/Moment';
import { targetFor, gild } from '../../engine/gold';
import { collect } from '../../state/collection';
import { PerkChooser } from '../components/PerkChooser';
import { RicochetButton } from '../components/RicochetButton';
import { RouteChooser } from '../components/RouteChooser';
import type { StageEvents } from '../three/ChainStage';
import { RichText, plain } from '../components/RichText';
import { TimerBar, TimerDigits, useCountdown } from '../components/Timer';
import { deadlineOf, elapsedOn, holdClock, showClue, type Clock } from '../clock';
import { awardFor, countAt, heatOf, stampFor, type Award } from '../score-feed';
import { applyStage, stageVars } from '../theme';
import { useMedia, useShortViewport } from '../hooks/useMedia';

interface Props {
  initial: Run;
  source: QuestionSource;
  /** Longest chain for this kind of run (marks the tile on the stage). */
  best: number;
  /** Best score for this kind of run when it started: passing it is celebrated once. */
  scoreBest: number;
  muted: boolean;
  /** A note to show under the field when the run opens (a challenge whose opening clue changed). */
  notice?: string;
  onToggleSound(): void;
  onEnd(run: Run): void;
  onQuit(): void;
}

type Feedback = { msg: string; key: number; calm?: boolean } | null;

type ReportState = 'idle' | 'sending' | 'sent' | 'already' | 'limited' | 'failed';
/** "This should count", offered for the clue on screen until it changes. */
interface Offer {
  clue: string;
  clueId: string;
  guess: string;
  state: ReportState;
}

const REPORT_TEXT: Record<ReportState, string> = {
  idle: 'This should count',
  sending: 'Sending…',
  sent: 'Thanks, we’ll review it',
  already: 'Already reported',
  limited: 'Too many reports, try later',
  failed: 'Couldn’t send · Retry',
};

/** Set once the backend says the report function isn't there: hidden for the rest of the session. */
let reportsOff = false;

const COLLAPSE_MS = 1180;
const TOAST_MS = 2500;
/** Keys can't pick a route this soon after the chooser appears (a held or doubled key). */
const CHOOSER_GRACE_MS = 250;
const stageEvents: StageEvents = { onImpact: (strength) => sound.clack(strength) };

/** The number on screen counts towards `target`; a new target mid-count starts from where it is. */
function useCountUp(target: number, jump: boolean): number {
  const [shown, setShown] = useState(target);
  const at = useRef(target);
  useEffect(() => {
    if (jump || at.current === target) {
      at.current = target;
      setShown(target);
      return;
    }
    const from = at.current;
    const start = performance.now();
    let raf = 0;
    const step = () => {
      const v = countAt(from, target, performance.now() - start);
      at.current = v;
      setShown(v);
      if (v !== target) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, jump]);
  return shown;
}

export function Game({ initial, source, best, scoreBest, muted, notice, onToggleSound, onEnd, onQuit }: Props) {
  const [run, setRun] = useState(initial);
  const runRef = useRef(run);
  runRef.current = run;
  const [value, setValue] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(notice ? { msg: notice, key: 0 } : null);
  const [award, setAward] = useState<Award | null>(null);
  const [prize, setPrize] = useState('');
  const [offer, setOffer] = useState<Offer | null>(null);
  const [collapsing, setCollapsing] = useState(false);
  const [impact, setImpact] = useState(0);
  const [checking, setChecking] = useState(false);
  const lookup = useRef<AbortController | null>(null);
  const attempts = useRef({ qid: '', keys: new Set<string>() });
  const input = useRef<HTMLInputElement>(null);
  const ended = useRef(false);
  const breaking = useRef(false);
  const finishTimer = useRef<number | undefined>(undefined);
  const reduce = useReducedMotion();
  const narrow = useMedia('(max-width: 767px)');
  const short = useShortViewport();
  const tight = useShortViewport(315);
  const compact = narrow || short;

  const forkAt = useRef(0);
  const active = run.active;
  const fork = run.classic?.fork ?? null;
  const perks = run.classic?.offer ?? null;
  const lives = run.classic?.lives;
  const choosing = fork ?? perks;
  // When this fork or perk offer appeared (kept in render, so no key can slip in before an effect would run).
  const forkSeen = useRef<Fork | readonly PerkId[] | null>(null);
  if (choosing !== forkSeen.current) {
    forkSeen.current = choosing;
    forkAt.current = performance.now();
  }
  const pending = isPending(run);
  const classic = !!run.classic;
  const n = active?.n ?? fork?.n ?? (initial.active?.n ?? 1) + run.chain.length;
  const tier = active?.tier ?? fork?.safe.tier ?? runTier(n, run.difficulty);
  const tension = tensionFor(n);
  const clue = active ? `${active.n}:${active.picked.question.id}` : null;
  const qid = clue ?? (fork ? `fork:${fork.n}` : 'none');
  const topic = run.topic ?? active?.picked.domain ?? run.chain.at(-1)?.gold ?? run.chain.at(-1)?.domain ?? 'geography';
  // The selector's viable sample excludes used answers and remains fixed
  // while the player fills out the rest of a multi-answer round.
  const candidates = active?.picked.viable;
  const target = useMemo(() => {
    const names = (candidates ?? []).map(id => source.entity(id)?.name ?? '').filter(Boolean);
    return targetFor(run.seed + qid, names);
  }, [qid, source, run.seed, candidates]);
  const won = !!active && run.chain.some(l => l.n === active.n && l.gold);
  const visiblePrompt = active && run.mode === 'free' ? promptKey(active.picked.question) : undefined;
  useEffect(() => {
    if (visiblePrompt) rememberPrompt(visiblePrompt);
  }, [visiblePrompt]);

  // The clock exists only while a clue is on screen, and starts when it appears:
  // no time passes while the next clue is prepared or a route is picked (ui/clock.ts).
  const duration = clueSeconds(run, { tier, need: (active ?? fork?.safe)?.need }) * 1000;
  const [clockState, setClock] = useState<Clock | null>(() => showClue(null, clue, duration, performance.now()));
  const clock = showClue(clockState, clue, duration, performance.now());
  if (clock !== clockState) setClock(clock);
  const deadline = clock ? deadlineOf(clock) : Infinity;

  // Environment follows the tier.
  useEffect(() => {
    applyStage(stageVars(tier.index));
    if (!breaking.current) sound.setTension(tension);
  }, [tier.index, tension]);
  useEffect(() => () => {
    lookup.current?.abort();
    sound.stopTension();
    window.clearTimeout(finishTimer.current);
  }, []);

  const finish = useCallback(
    (r: Run) => {
      if (ended.current) return;
      ended.current = true;
      window.clearTimeout(finishTimer.current);
      onEnd(r);
    },
    [onEnd],
  );

  const breakChain = useCallback(
    (r: Run) => {
      if (breaking.current || ended.current) return;
      breaking.current = true;
      setRun(r);
      setCollapsing(true);
      sound.stopTension();
      sound.shatter(r.chain.length);
      finishTimer.current = window.setTimeout(() => finish(r), reduce ? 450 : COLLAPSE_MS);
    },
    [finish, reduce],
  );

  /** Time up or skipped: the last life breaks the chain, any other swaps the clue. */
  const missed = useCallback(
    (r: Run) => {
      if (r.over) {
        breakChain(r);
        return;
      }
      const miss = r.classic!.miss!;
      const could = miss.examples.slice(0, 2).map((id) => source.entity(id)?.name).filter(Boolean).join(' or ');
      sound.hurt();
      setRun(r);
      setValue('');
      const left = r.classic!.lives!;
      setFeedback({
        msg: `${miss.reason === 'timeout' ? 'Time’s up' : 'Skipped'}${could ? ` · ${could} counted` : ''} · ${left} ${left === 1 ? 'life' : 'lives'} left`,
        key: Date.now(),
      });
    },
    [breakChain, source],
  );

  const onExpire = useCallback(() => {
    if (collapsing || !run.active || lookup.current) return;
    missed(source.timeout(run, value));
  }, [collapsing, run, value, source, missed]);

  const surrender = () => {
    if (collapsing || !run.active || breaking.current || ended.current || lookup.current) return;
    missed(source.giveUp(run, value));
  };

  const left = useCountdown({ deadline, running: !!clock && !collapsing && !checking, onExpire });
  // Between clues the bar waits, full, for the next one.
  const shownLeft = clock ? Math.min(left, duration) : pending || choosing ? duration : 0;

  // Classic: the answer is in and the reward is on screen; only then pick the next clue or fork.
  // It can take a moment on a phone, and no clock runs meanwhile.
  useEffect(() => {
    if (!isPending(run) || run.classic?.offer || ended.current || breaking.current) return;
    let timer = 0;
    const raf = requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        const next = source.prepareNext(run);
        setRun(next);
        if (next.over) finish(next);
      }, 0);
    });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [run, source, finish]);


  // One toast at a time: a newer award replaces it, and it fades on its own.
  useEffect(() => {
    if (!award) return;
    const t = window.setTimeout(() => setAward(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [award]);

  // A report offer belongs to its clue.
  const shownOffer = offer && offer.clue === clue && !reportsOff ? offer : null;
  useEffect(() => {
    setOffer((o) => (o && o.clue === clue ? o : null));
  }, [clue]);

  const refocus = () => input.current?.focus({ preventScroll: true });

  const reject = (msg: string) => {
    sound.reject();
    setFeedback({ msg, key: Date.now() });
    input.current?.select();
  };

  /**
   * Any answer turned away without ending the run (unverified, a lookup that timed out, "already
   * used", "fits more than one"): the game may be the one that's wrong, so the player may say so.
   */
  const refuse = (msg: string, clueKey: string, clueId: string, guess: string) => {
    reject(msg);
    if (reportConfig() && !reportsOff && guess.trim()) setOffer({ clue: clueKey, clueId, guess: guess.trim(), state: 'idle' });
  };

  const submitAnswer = () => {
    if (!active || !clock || !clue || breaking.current || ended.current || lookup.current) return;
    const now = performance.now();
    if (now >= deadline) {
      onExpire();
      return;
    }
    sound.unlock();
    if (!value.trim()) {
      reject('Type an answer first.');
      return;
    }
    sound.click();
    const ms = elapsedOn(clock, now);
    const clueId = active.picked.question.id;
    const { run: next, verdict, lifeLost } = source.submit(run, value, ms);
    switch (verdict.kind) {
      case 'accept':
        acceptRun(next, active.tier.index);
        break;
      case 'wrong':
        if (next.over) breakChain(next);
        else if (lifeLost) {
          sound.hurt();
          setRun(next);
          // At least ten seconds to recover on the same clue.
          setClock((c) => holdClock(c, clue, 10_000 - (deadline - now)));
          const spare = next.classic!.lives!;
          refuse(`Not that one · ${spare} ${spare === 1 ? 'life' : 'lives'} left`, clue, clueId, value);
        } else reject('You already tried that one.');
        break;
      case 'duplicate':
        refuse(`You already used ${source.entity(verdict.id)?.name ?? value}.`, clue, clueId, value);
        break;
      case 'unverified':
        if (source.canVerify(run)) void checkOnline(value, ms, clock, clue, clueId);
        else refuse('Couldn’t verify that answer. Try another.', clue, clueId, value);
        break;
      case 'ambiguous':
        refuse('That name fits more than one answer. Be more specific.', clue, clueId, value);
        break;
      case 'empty':
        reject('Type an answer first.');
        break;
    }
  };

  const acceptRun = (next: Run, tierIndex: number) => {
    const last = next.chain.at(-1)!;
    const name = source.entity(last.answer)?.name ?? last.typed;
    const gilded = gild(next.chain, topic, target, name);
    const hit = gilded !== next.chain;
    if (hit) next = { ...next, chain: gilded };
    setPrize(hit ? collect(topic, { name, points: last.points ?? 10 }) : '');
    // Points and rarity are the engine's; the feed only words them.
    const a = awardFor(next.chain, scoreBest);
    sound.place(tierIndex);
    if (a?.kind === 'tick') sound.pip(heatOf(next.chain).quick - 1);
    else if (a) sound.fanfare(a.kind);
    setAward(a);
    if (last.points && last.points >= 50) sound.charge(last.points);
    else if (hit) sound.gold();
    setRun(next);
    setValue('');
    setFeedback(null);
    setImpact((k) => k + 1);
    if (next.over) finish(next); // archive exhausted: a win of sorts
  };

  const checkOnline = async (typed: string, ms: number, at: Clock, clueKey: string, clueId: string) => {
    if (!active) return;
    // The clock is held while a lookup runs, up to HOLD_CAP_MS per answer the round needs.
    const allowance = HOLD_CAP_MS * (active.need ?? 1) - at.held;
    if (attempts.current.qid !== clueKey) attempts.current = { qid: clueKey, keys: new Set() };
    const normalized = key(typed);
    if (attempts.current.keys.has(normalized)) {
      refuse('That one doesn’t count for this clue. Try another.', clueKey, clueId, typed);
      return;
    }
    if (allowance < 500) {
      refuse('Couldn’t verify that answer. Try another.', clueKey, clueId, typed);
      return;
    }
    const budget = Math.min(LIVE_BUDGET_MS, allowance);
    const controller = new AbortController();
    lookup.current = controller;
    setChecking(true);
    setFeedback(null);
    const started = performance.now();
    const result = await source.verify(run, typed, controller.signal, budget).catch(() => ({ status: 'unavailable' }) as const);
    if (lookup.current !== controller || controller.signal.aborted) return;
    lookup.current = null;
    setClock((c) => holdClock(c, clueKey, Math.min(budget, performance.now() - started)));
    setChecking(false);
    if (breaking.current || ended.current) return;
    if (result.status === 'unavailable') {
      // No verdict: not wrong, and the same answer can be tried again, or reported.
      refuse('Couldn’t verify: the lookup didn’t answer in time. Press Enter to try again.', clueKey, clueId, typed);
      return;
    }
    if (result.status === 'no-match') {
      attempts.current.keys.add(normalized);
      refuse('That one doesn’t count for this clue. Try another.', clueKey, clueId, typed);
      return;
    }
    const res = source.acceptExternal(runRef.current, result.answer, typed, ms, clueId);
    if (res.verdict.kind === 'accept') acceptRun(res.run, active.tier.index);
    else if (res.verdict.kind === 'duplicate') refuse(`You already used ${source.entity(res.verdict.id)?.name ?? typed}.`, clueKey, clueId, typed);
    else refuse('Couldn’t verify that answer. Try another.', clueKey, clueId, typed);
  };

  const choose = (side: 'safe' | 'risky') => {
    const r = runRef.current;
    if (!r.classic?.fork || breaking.current || ended.current) return;
    if (performance.now() - forkAt.current < CHOOSER_GRACE_MS) return;
    sound.unlock();
    sound.click();
    setRun(source.chooseRoute(r, side));
    refocus();
  };

  const takePerk = (id: PerkId) => {
    const r = runRef.current;
    if (!r.classic?.offer || breaking.current || ended.current) return;
    if (performance.now() - forkAt.current < CHOOSER_GRACE_MS) return;
    sound.unlock();
    sound.perk();
    setRun(source.choosePerk(r, id));
    setFeedback(null);
    refocus();
  };

  const canRicochet = classic && !collapsing && !checking && source.canRicochet(run);
  const [shot, setShot] = useState(0);
  const ricochet = () => {
    const r = runRef.current;
    refocus();
    if (!r.classic || lookup.current || breaking.current || ended.current || !source.canRicochet(r)) return;
    sound.unlock();
    const res = source.ricochet(r);
    if (res.ok) {
      sound.boing();
      if (!reduce) setShot(Date.now());
      setRun(res.run);
      // What was typed belonged to the clue just escaped.
      setValue('');
      setFeedback({ msg: 'Ricochet: a new branch. Chain kept, multiplier reset.', key: Date.now(), calm: true });
    } else if (res.reason === 'no-branch') {
      reject('No other linked branch from here. Ricochet kept.');
    }
  };

  const sendReport = async () => {
    const o = shownOffer;
    const config = reportConfig();
    refocus();
    if (!o || !config || o.state === 'sending' || o.state === 'sent' || o.state === 'already') return;
    const set = (state: ReportState) =>
      setOffer((cur) => (cur && cur.clueId === o.clueId && cur.guess === o.guess ? { ...cur, state } : cur));
    const k = reportKey(o.clueId, o.guess);
    const log = load().reportLog;
    if (alreadyReported(log, k)) return set('already');
    set('sending');
    const res = await reportAnswer({ clueId: o.clueId, guess: o.guess, mode: reportMode(run), build: BUILD }, config, installId());
    if (res === 'unavailable') {
      reportsOff = true;
      setOffer(null);
      return;
    }
    if (res === 'sent' || res === 'duplicate') update((s) => ({ ...s, reportLog: recordReport(s.reportLog, Date.now(), k) }));
    set(res === 'sent' ? 'sent' : res === 'duplicate' ? 'already' : res === 'rate_limited' ? 'limited' : 'failed');
  };

  // Keyboard: Enter submits (or skips the collapse), Esc abandons the run, Alt+R ricochets.
  // While a fork is open: 1 / ← Safe, 2 / → Risky, and other typing is held back. Never Enter,
  // so a doubled Enter after an answer can't pick a route.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (collapsing) finish(run);
      else onQuit();
    } else if (e.key === 'Enter' && collapsing && !e.repeat) {
      e.preventDefault();
      finish(run);
    } else if (e.altKey && e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (!e.repeat && canRicochet) ricochet();
    } else if (perks && !collapsing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (document.activeElement?.closest('.perk-chooser')) return;
      const pick = perks[Number(e.key) - 1];
      if (pick) {
        e.preventDefault();
        if (!e.repeat) takePerk(pick);
      } else if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
      }
    } else if (fork && !collapsing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (document.activeElement?.closest('.route-chooser')) return; // a focused route button acts as a button
      if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!e.repeat) choose('safe');
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (!e.repeat) choose('risky');
      } else if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
      }
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Keep the cursor in the field at all times.
  useEffect(() => {
    if (!collapsing) refocus();
  }, [qid, collapsing, checking]);

  // One tile per answer (several answers can share a question number in Several mode).
  const firstN = initial.active?.n ?? 1;
  const items = useMemo<ChainItem[]>(() => run.chain.map((l, i) => ({
    n: firstN + i,
    label: source.entity(l.answer)?.name ?? l.typed,
    tier: l.tier,
    gold: !!l.gold,
    pips: l.points ? rarityPips(l.points) : undefined,
  })), [run.chain, source, firstN]);
  const score = scoreOf(run.chain);
  const shownScore = useCountUp(score, !!reduce);
  const prev = run.chain[run.chain.length - 1];
  const prevName = prev ? source.entity(prev.answer)?.name : undefined;
  const subjectName = active ? source.entity(active.subject)?.name ?? '' : '';
  const viaName = active?.via ? source.entity(active.via)?.name : undefined;
  const q = active?.picked.question;
  const prompt = active?.prompt ?? q?.text ?? '';
  const got = active?.got ?? [];
  const hint = useMemo(() => source.letterHint(run), [run, source]);
  const urgent = left < 3000 && !!clock && !collapsing;
  const label = run.mode === 'daily' && run.dateKey ? `DAILY #${pad3(dailyNumber(run.dateKey))}`
    : `${topicLabel(run.topic)} · ${DIFFICULTIES[run.difficulty ?? 'classic'].label}${run.crowd ? ' · Crazy' : run.multi ? ' · Several' : ''}${run.challenge ? ' · Challenge' : ''}`;
  const qLen = q ? plain(prompt).length : 0;
  const qSize = compact
    ? short
      ? qLen > 86 && tight ? 16 : qLen > 80 ? 18 : qLen > 50 ? 21 : 24
      : qLen > 80 ? 24 : qLen > 50 ? 28 : 32
    : `clamp(30px, ${qLen > 90 ? 3.1 : qLen > 60 ? 3.6 : 4.3}vw, ${qLen > 90 ? 56 : 72}px)`;
  const clueMinHeight = compact ? (short ? 0 : 64) : '2.3em';
  // The multiplier this round's answers earn, and how far the Risky ladder has climbed.
  const roundMult = Math.max(active?.mult ?? 1, run.classic?.boost ? HOT_MULT : 1);
  const range = useMemo(() => q && source.range(q), [q, source]);
  const [low, high] = range?.map(v => Math.round(v * roundMult)) ?? [];
  const payout = range && (low === high ? `${low} pts` : `Rarer answers earn more · ${low}–${high} pts`);
  const level = run.classic?.level ?? 0;
  const big = !!award && award.kind !== 'tick';
  const heat = heatOf(run.chain);
  const lastPoints = run.chain.at(-1)?.points ?? 0;
  const stamp = useMemo(() => award && lastPoints >= 50 ? stampFor(run.chain, award) : null, [award, lastPoints, run.chain]);
  const gainTier = lastPoints >= 90 ? 'deep' : lastPoints >= 70 ? 'rare' : lastPoints >= 50 ? 'gold' : 'common';

  const goal = active && (
    <div className="tile-goal" aria-live="polite">
      <span>✦ {won ? 'Gold earned' : 'For gold'}</span>
      <strong>{won ? (short ? '✓' : 'Collected') : target.label}</strong>
    </div>
  );
  const art = (
    <div className="print" key={qid}>
      <div className="rosette" aria-hidden />
      <GoldTile topic={topic}/>
      <i aria-hidden>✦</i><i aria-hidden>✦</i>
    </div>
  );
  const toast = (
    <div className="game-toast micro" aria-live="polite" aria-atomic="true">
      {!award && !!lastPoints && <span className="last-gain">Last answer · {rarityLabel(lastPoints)} +{prev.scored ?? lastPoints}</span>}
      <AnimatePresence initial={false}>
        {award && (
          <motion.span
            key={award.key}
            className="game-toast-text"
            data-big={big}
            initial={reduce ? { opacity: 0 } : big ? { opacity: 0, y: 6, scale: 0.9 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: reduce ? 0.1 : 0.18 } }}
            transition={big && !reduce ? { type: 'spring', stiffness: 520, damping: 22 } : { duration: 0.16 }}
          >
            {(prize || award.headline) && <strong>{prize || award.headline} · </strong>}
            {award.text}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <div
      className="game-root relative flex flex-col overflow-hidden"
      data-compact={compact}
      data-report={!!shownOffer && !collapsing}
      data-short={short}
      data-tight={tight}
      style={{ height: 'var(--vvh, 100dvh)', color: 'var(--ink)', ['--stage-h' as string]: 'clamp(130px, 22vh, 300px)' }}
      onMouseDown={(e) => {
        if (!(e.target as Element).closest('button, input') && !collapsing) refocus();
      }}
    >
      {tier.index >= 5 && <div className="scanlines" aria-hidden />}
      {!collapsing && heat.level > 0 && <div className="heat-glow" data-level={heat.level} aria-hidden />}
      {collapsing && !reduce && <TileBurst items={items} compact={compact} />}

      {/* Impact flash on every accepted answer; stronger for the bigger moments. */}
      <AnimatePresence>
        {impact > 0 && !reduce && (
          <motion.div
            key={impact}
            className="pointer-events-none fixed inset-0 z-40"
            style={{ background: 'var(--accent)' }}
            initial={{ opacity: big ? 0.22 : 0.1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: big ? 0.4 : 0.22, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      <TimerBar left={shownLeft} total={duration} tension={tension} />

      {/* Header */}
      <header className="relative z-10 flex items-baseline justify-between gap-4 px-4 pt-3 md:px-8 md:pt-4">
        <div className="flex min-w-0 items-baseline gap-4">
          {short && active && <><GoldTile topic={topic}/>{goal}</>}
          <span className="font-black tracking-[-0.06em]" style={{ fontSize: 22 }}>
            domino
          </span>
          <span className="micro hidden truncate sm:inline" style={{ color: 'var(--muted)' }}>
            {label}
          </span>
        </div>
        <div className="micro flex flex-none items-center gap-2 md:gap-6" style={{ color: 'var(--muted)' }}>
          <span title="Best score for this kind of run">
            PB/<span className="tabular-nums" style={{ color: 'var(--ink)' }}>{scoreBest}</span>
          </span>
          {short ? (
            <button type="button" onClick={surrender} disabled={checking || !active || collapsing} className="game-util">
              {lives && lives > 1 ? 'Skip' : 'Give up'}
            </button>
          ) : (
            <button
              type="button"
              className="game-util"
              onClick={onToggleSound}
              aria-pressed={!muted}
            >
              SOUND {muted ? 'OFF' : 'ON'}
            </button>
          )}
          <button type="button" className="game-util" onClick={onQuit}>
            <span className="key-hint">ESC </span>QUIT
          </button>
        </div>
      </header>

      {compact && !short && (
        <div className="stage-fade relative z-10" style={{ height: 'clamp(60px, 18%, 200px)', flex: 'none' }}>
          <div className="mobile-print">{art}<div><span className="micro">{topicLabel(topic)}</span>{goal}</div></div>
          {!!items.length && <div className="mini-chain">
            <Chain items={items} best={best} compact collapsed={collapsing} broken={collapsing} tier={tier.index} events={stageEvents} />
          </div>}
        </div>
      )}

      {/* Stage */}
      <main className="game-main relative z-10 grid flex-1 grid-cols-12 gap-x-4 px-4 md:px-8" style={{ minHeight: 0 }}>
        {!compact && (
          <aside className="showpiece">
            <div className="edition micro">{topicLabel(topic)}</div>
            {art}
            {goal}
            {award && prize && prev.gold === topic && <span className="gold-stamp" key={award.key}>✦ {prize}</span>}
          </aside>
        )}
        {/* Score leads; the chain length and the multiplier sit beside it. */}
        <section className="game-score col-span-12 md:col-span-4">
          <div className="game-hud">
            <div className="min-w-0">
              <div className="micro" style={{ color: 'var(--muted)' }}>
                SCORE
              </div>
              {/* Every gain punches the number, throws the points off it and leaves a coloured shadow while it counts. */}
              <div className="score-wrap" data-gain={gainTier} data-counting={shownScore !== score}>
              <motion.div
                key={`n${run.chain.length}`}
                initial={run.chain.length && !reduce ? { scale: big ? 1.35 : 1.18, rotate: big ? -4 : -2 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 13 }}
                className="game-score-number font-black tabular-nums"
                style={{
                  fontSize: compact ? (short ? 40 : 64) : 'clamp(64px, 9vw, 170px)',
                  color: 'var(--accent)',
                  marginLeft: compact ? -2 : '-0.05em',
                }}
                role="img"
                aria-label={`Score ${score}`}
              >
                {shownScore}
              </motion.div>
              {award && !short && <b key={`pop${award.key}`} className="score-pop" aria-hidden>+{award.points}</b>}
              {scoreBest > 0 && score > scoreBest && (
                <span className="pb-badge" title={`Past your best of ${scoreBest}`}>New<br />best</span>
              )}
              </div>
              <div className="game-hud-meta micro" style={{ color: 'var(--muted)' }}>
                  <span className="chain-count" aria-label={`Chain length ${run.chain.length}`}>
                  CHAIN <span className="tabular-nums" style={{ color: 'var(--ink)' }}>{String(run.chain.length).padStart(2, '0')}</span>
                </span>
                {lives !== undefined && (
                  <span className="lives" key={`l${lives}`} role="img" aria-label={`${lives} ${lives === 1 ? 'life' : 'lives'} left`} title="Lives: a mistake costs one. The last one ends the run.">
                    {Array.from({ length: Math.max(lives, livesFor(run.difficulty)) }, (_, i) => <i key={i} data-on={i < lives} />)}
                  </span>
                )}
                {!!run.classic?.overtime && <span className="perk-chip">Overtime {run.classic.overtime}</span>}
                {!!run.classic?.letters && <span className="perk-chip">Letters {run.classic.letters}</span>}
                {!!run.classic?.boost && <span className="perk-chip">Hot hand {run.classic.boost}</span>}
                {heat.level > 0 && (
                  <span key={`h${heat.quick}`} className="heat-chip" data-level={heat.level} title="Quick answers in a row. For show: it doesn't change your score.">
                    {heat.name} {heat.quick}
                  </span>
                )}
                {roundMult > 1 && (
                  <span className="mult-chip" title="This round's answers are multiplied" aria-label={`Risky round: answers score times ${roundMult}`}>
                    ×{roundMult}
                  </span>
                )}
                {classic && (
                  <span
                    className="mult-ladder"
                    title={`Multiplier level ${level} of ${MAX_LEVEL}: the next Risky pick scores ×${multAt(level + 1)}`}
                    aria-label={`Multiplier level ${level} of ${MAX_LEVEL}. Next Risky pick scores times ${multAt(level + 1)}.`}
                  >
                    {Array.from({ length: MAX_LEVEL }, (_, i) => <i key={i} data-on={i < level} />)}
                  </span>
                )}
              </div>
              {!compact && toast}
            </div>
            <div className="game-hud-side">
              <div className="micro" style={{ color: 'var(--muted)' }}>
                TIER {tier.roman} / <span style={{ color: 'var(--ink)' }}>{tier.label}</span> / {Math.round(duration / 1000)}S
              </div>
              <div className="mt-1" aria-hidden>
                <TimerDigits left={shownLeft} size={compact ? (short ? 24 : 32) : 44 + tension * 26} />
              </div>
              {classic && (
                <RicochetButton
                  state={run.classic?.ricochetUsed ? 'used' : !collapsing && source.canRicochet(run) ? 'ready' : 'locked'}
                  disabled={!canRicochet}
                  urgent={urgent}
                  shot={shot}
                  onClick={ricochet}
                />
              )}
            </div>
          </div>
          {compact && toast}
          {compact && !short && <RarityTrack points={lastPoints} />}
        </section>

        {/* Question, or the route chooser in its place */}
        <section className="game-question col-span-12 flex flex-col justify-center pb-4 md:col-span-8 md:pl-6 md:pb-0">
          <div className="game-prompt">
            {perks ? (
              <PerkChooser offer={perks} round={n - 1} minHeight={clueMinHeight} onChoose={takePerk} />
            ) : fork ? (
              <RouteChooser
                fork={fork}
                preview={(side) => source.preview(side)}
                from={prevName}
                minHeight={clueMinHeight}
                onChoose={choose}
              />
            ) : (
              <>
                <div className="game-origin micro mb-4 flex flex-wrap gap-x-3" style={{ color: 'var(--muted)' }}>
                  {!active ? (
                    <span>{pending ? 'Laying the next tile…' : ' '}</span>
                  ) : active.topicPivot ? (
                    <span>NEW TOPIC ▸ <span style={{ color: 'var(--ink)' }}>{subjectName}</span></span>
                  ) : prevName && !got.length ? (
                    <>
                      <span>
                        FROM ▸ <span style={{ color: 'var(--ink)' }}>{prevName}</span>
                      </span>
                      {viaName && (
                        <span>
                          VIA ▸ <span style={{ color: 'var(--ink)' }}>{subjectName}</span>
                        </span>
                      )}
                    </>
                  ) : (
                    <span>
                      ORIGIN ▸ <span style={{ color: 'var(--ink)' }}>{subjectName}</span>
                    </span>
                  )}
                  {q && <span>— {q.label}</span>}
                  {active?.route === 'risky' && <span style={{ color: 'var(--accent)' }}>RISKY ×{roundMult}</span>}
                  {active?.route === 'ricochet' && <span>RICOCHET</span>}
                  <span className="ml-auto hidden md:inline">Q/{pad3(n)}</span>
                </div>

                <div aria-live="polite" className="relative" style={{ minHeight: clueMinHeight }}>
                  <AnimatePresence mode="popLayout" initial={false}>
                    {q && (
                      <motion.h1
                        key={qid}
                        className={urgent && !reduce ? 'disturb' : undefined}
                        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, transition: { duration: 0.09 } }}
                        transition={{ duration: 0.18, ease: [0.2, 0.7, 0.1, 1] }}
                        style={{
                          fontSize: qSize,
                          fontWeight: tension > 0.5 ? 800 : 700,
                          letterSpacing: `${-0.02 - tension * 0.03}em`,
                          lineHeight: 0.98,
                          maxWidth: '22ch',
                          textWrap: 'balance' as never,
                        }}
                      >
                        <RichText text={prompt} />
                      </motion.h1>
                    )}
                  </AnimatePresence>
                </div>

                {hint && <p className="clue-hint micro">One answer starts with <strong>{hint}</strong></p>}

                {active?.need && run.crowd ? (
                  <div className="round-progress" aria-label={`${got.length} of ${active.need} answers given`}>
                    <span className="round-count">{got.length}/{active.need}</span>
                    {!short && got.slice(-6).map((id) => <span key={id} className="round-chip">{source.entity(id)?.name ?? ''}</span>)}
                  </div>
                ) : active?.need ? (
                  <ol className="round-progress" aria-label={`${got.length} of ${active.need} answers given`}>
                    {Array.from({ length: active.need }, (_, i) => (
                      <li key={i} data-filled={i < got.length} aria-label={got[i] ? source.entity(got[i])?.name : `Answer ${i + 1} pending`}>
                        {got[i] && !short ? source.entity(got[i])?.name ?? '' : <span aria-hidden>{got[i] ? '✓' : i + 1}</span>}
                      </li>
                    ))}
                  </ol>
                ) : null}
              </>
            )}
          </div>

          <form
            className={short ? 'game-answer-form mt-2' : 'game-answer-form mt-6 md:mt-10'}
            onSubmit={(e) => {
              e.preventDefault();
              submitAnswer();
            }}
          >
            <label htmlFor="answer" className="sr-only">
              Your answer
            </label>
            <div className="game-entry"><div className="game-field"
              style={{ borderBottom: `2px solid ${urgent ? 'var(--signal)' : 'var(--ink)'}`, opacity: choosing ? 0.45 : 1 }}
            >
              {/* Stays enabled between clues and while a route is picked, so a phone keyboard stays up. */}
              <input
                id="answer"
                ref={input}
                className="answer py-2"
                style={{ fontSize: compact ? (short ? 22 : 26) : 'clamp(28px, 3.2vw, 52px)' }}
                value={value}
                onChange={(e) => {
                  if (choosing || checking) return; // held back while a route or perk is picked or a lookup runs
                  setValue(e.target.value);
                  if (feedback) setFeedback(null);
                  if (offer && offer.state !== 'sending') setOffer(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault();
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint="go"
                placeholder={perks ? 'Take a perk first' : fork ? 'Pick a route first' : 'Your answer'}
                readOnly={checking}
                disabled={collapsing || !!run.over}
                aria-describedby="feedback"
              />
            </div>
            {!collapsing && (
              <button type="submit" disabled={checking || !active} onPointerDown={e => e.preventDefault()} className="game-submit micro px-3">
                Submit {!compact && <span aria-hidden>↵</span>}
              </button>
            )}
            </div>
            <div className="game-feedback mt-2 flex min-h-[18px] items-baseline justify-between gap-4">
              <p id="feedback" className="micro min-w-0" role="status" style={{ color: feedback && !feedback.calm ? 'var(--signal)' : 'var(--muted)' }}>
                {checking
                  ? 'Checking answer…'
                  : collapsing
                  ? run.over?.reason === 'timeout'
                    ? 'Time’s up.'
                    : run.over?.reason === 'gave_up'
                      ? 'You gave up.'
                      : 'Incorrect.'
                  : feedback
                    ? <span key={feedback.key} className={feedback.calm ? 'inline-block' : 'inline-block shake'}>{feedback.msg}</span>
                    : short && award ? <strong className="last-gain">{prize && '✦ Gold · '}{award.text}</strong>
                    : perks
                      ? compact ? 'Tap a perk' : '1 · 2 · 3 to take a perk'
                    : fork
                      ? compact ? 'Tap a route' : '1 / ← Safe · 2 / → Risky · the clock starts when you pick'
                    : prev?.spellingCorrected && prevName
                      ? <span style={{ color: 'var(--ink)' }}>Did you mean <strong>{prevName}</strong>? Counted.</span>
                      : prev?.verified && prevName
                      ? <span style={{ color: 'var(--ink)' }}><strong>{prevName}</strong> counts.</span>
                      : <span className="game-payout">{payout}{!compact && !run.chain.length && ' · Typos forgiven · No repeats'}</span>}
              </p>
              {!collapsing && !short && (
                <div className="flex flex-none items-center gap-2">
                  <button type="button" onClick={surrender} disabled={checking || !active} className="game-util">
                    {lives && lives > 1 ? 'Skip' : 'Give up'}
                  </button>
                </div>
              )}
            </div>
            {shownOffer && !collapsing && (
              <div className="report-row micro">
                <button
                  type="button"
                  className="report-btn"
                  data-state={shownOffer.state}
                  disabled={shownOffer.state === 'sending' || shownOffer.state === 'sent' || shownOffer.state === 'already' || shownOffer.state === 'limited'}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => void sendReport()}
                  title="Sends this clue, your answer, the mode and the game version. No name or email."
                >
                  {REPORT_TEXT[shownOffer.state]}
                </button>
                {shownOffer.state === 'idle' && <span className="report-guess">“{shownOffer.guess}”</span>}
              </div>
            )}
          </form>
        </section>
      </main>

      {!compact && (
        <footer className="relative z-10" style={{ height: 'var(--stage-h)' }}>
          {!items.length && !collapsing
            ? <RarityTrack/>
            : <>
                <Chain items={items} best={best} collapsed={collapsing} broken={collapsing} tier={tier.index} events={stageEvents} />
                {stamp && !reduce && !collapsing && <Moment key={stamp.key} stamp={stamp} answer={prevName ?? prev.typed}/>}
                {prev && !collapsing && (
                  <div className="tile-receipt" key={items.length} data-pips={rarityPips(lastPoints)}>
                    {prev.gold && <GoldTile topic={prev.gold}/>}
                    <div>
                      <span className="micro">{prev.gold && '✦ Gold · '}{rarityLabel(lastPoints)}</span>
                      <strong>{prevName ?? prev.typed}</strong>
                      <b>+{prev.scored ?? lastPoints}</b>
                    </div>
                  </div>
                )}
              </>}
        </footer>
      )}
    </div>
  );
}
