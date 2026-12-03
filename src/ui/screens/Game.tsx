import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../../audio/sound';
import { CROWD, DIFFICULTIES, runTier, tensionFor } from '../../config/difficulty';
import { topicLabel } from '../../config/topics';
import { dailyNumber, pad3 } from '../../engine/daily';
import type { Run } from '../../engine/game';
import { LIVE_BUDGET_MS } from '../../engine/live';
import type { Verdict } from '../../engine/matcher';
import { key } from '../../engine/normalize';
import type { QuestionSource } from '../../engine/source';
import { Chain, type ChainItem } from '../components/Chain';
import type { StageEvents } from '../three/ChainStage';
import { RichText, plain } from '../components/RichText';
import { TimerBar, TimerDigits, useCountdown } from '../components/Timer';
import { applyStage, stageVars } from '../theme';
import { useMedia } from '../hooks/useMedia';

interface Props {
  initial: Run;
  source: QuestionSource;
  best: number;
  muted: boolean;
  onToggleSound(): void;
  onEnd(run: Run): void;
  onQuit(): void;
}

type Feedback = { msg: string; key: number } | null;

const COLLAPSE_MS = 1180;
const stageEvents: StageEvents = { onImpact: (strength) => sound.clack(strength) };

export function Game({ initial, source, best, muted, onToggleSound, onEnd, onQuit }: Props) {
  const [run, setRun] = useState(initial);
  const [value, setValue] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [collapsing, setCollapsing] = useState(false);
  const [impact, setImpact] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const ended = useRef(false);
  const breaking = useRef(false);
  const finishTimer = useRef<number | undefined>(undefined);
  const reduce = useReducedMotion();
  const compact = useMedia('(max-width: 767px)');

  const active = run.active;
  const n = active?.n ?? (initial.active?.n ?? 1) + run.chain.length;
  const tier = active?.tier ?? runTier(n, run.difficulty);
  const tension = tensionFor(n);
  const qid = active ? `${active.n}:${active.picked.question.id}` : 'none';

  // A fresh deadline for every question; the clock starts the moment it renders.
  // Several answers get proportionally more time: the base clock plus 45% per extra answer.
  const need = active?.need ?? 1;
  const got = active?.got ?? [];
  const duration = run.answers === 'crowd'
    ? (CROWD.baseSeconds + CROWD.secondsPerAnswer * need) * 1000
    : tier.seconds * 1000 * (1 + 0.45 * (need - 1));
  const deadline = useMemo(() => performance.now() + duration, [qid, duration]);
  const [grace, setGrace] = useState({ id: '', ms: 0 });
  const [checking, setChecking] = useState(false);
  const lookup = useRef<AbortController | null>(null);
  const attempts = useRef({ id: '', keys: new Set<string>() });
  const dl = deadline + (grace.id === qid ? grace.ms : 0);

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

  const onExpire = useCallback(() => {
    if (collapsing || !run.active || lookup.current) return;
    breakChain(source.timeout(run, value));
  }, [collapsing, run, value, source, breakChain]);

  const left = useCountdown({ deadline: dl, running: !!active && !collapsing && !checking, onExpire });

  const reject = (msg: string) => {
    sound.reject();
    setFeedback({ msg, key: Date.now() });
    input.current?.select();
  };

  const qidRef = useRef(qid);
  qidRef.current = qid;

  /** Apply a verdict from the engine to the screen. */
  const apply = (next: Run, verdict: Verdict, from: NonNullable<typeof active>) => {
    switch (verdict.kind) {
      case 'accept':
        if (next.chain.length === run.chain.length && !next.over) {
          // One of several answers: the same question stays open.
          sound.click();
          sound.milestone();
          setRun(next);
          setValue('');
          const corrected = verdict.how === 'fuzzy' ? source.entity(verdict.id)?.name : undefined;
          setFeedback(corrected ? { msg: `Did you mean ${corrected}? Counted.`, key: Date.now() } : null);
          break;
        }
        sound.place(from.tier.index);
        if (next.chain.length % 5 === 0) sound.milestone();
        setRun(next);
        setValue('');
        setFeedback(null);
        setImpact((k) => k + 1);
        if (next.over) finish(next); // archive exhausted: a win of sorts
        break;
      case 'wrong':
        breakChain(next);
        break;
      case 'duplicate':
        reject(`You already used ${source.entity(verdict.id)?.name ?? value}.`);
        break;
      case 'unverified':
        reject('Couldn’t verify that answer. Try another.');
        break;
      case 'ambiguous':
        reject('That name fits more than one answer. Be more specific.');
        break;
      case 'empty':
        reject('Type an answer first.');
        break;
    }
  };

  const submitAnswer = () => {
    if (!active || breaking.current || ended.current || lookup.current) return;
    const now = performance.now();
    if (now >= dl) {
      onExpire();
      return;
    }
    sound.unlock();
    if (!value.trim()) {
      reject('Type an answer first.');
      return;
    }
    sound.click();
    const ms = now - (dl - duration);
    const { run: next, verdict } = source.submit(run, value, ms);
    // Each answer of a crowd question may need its own lookup.
    const budget = LIVE_BUDGET_MS * need - (grace.id === qid ? grace.ms : 0);
    if (attempts.current.id !== qid) attempts.current = { id: qid, keys: new Set() };
    const guess = key(value);
    if (verdict.kind !== 'unverified' || budget < 1 || attempts.current.keys.has(guess) || !source.verify || !source.canVerify?.(run)) {
      apply(next, verdict, active);
      return;
    }
    const controller = new AbortController();
    lookup.current = controller;
    attempts.current.keys.add(guess);
    setChecking(true);
    setFeedback(null);
    const asked = qidRef.current;
    const typed = value;
    const t0 = performance.now();
    source
      .verify(run, typed, controller.signal, budget)
      .catch(() => null)
      .then((verified) => {
        if (lookup.current !== controller || controller.signal.aborted) return;
        lookup.current = null;
        setChecking(false);
        if (qidRef.current !== asked || breaking.current || ended.current) return;
        const elapsed = Math.min(budget, performance.now() - t0);
        setGrace((g) => ({ id: asked, ms: (g.id === asked ? g.ms : 0) + elapsed }));
        if (!verified) {
          apply(next, verdict, active);
          return;
        }
        const hit = source.submit(run, typed, ms, verified);
        apply(hit.run, hit.verdict, active);
      });
  };

  // Keyboard: Enter submits (or skips the collapse), Esc abandons the run.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (collapsing) finish(run);
        else onQuit();
      } else if (e.key === 'Enter' && collapsing && !e.repeat) {
        e.preventDefault();
        finish(run);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [collapsing, run, finish, onQuit]);

  // Keep the cursor in the field at all times.
  useEffect(() => {
    if (!collapsing) input.current?.focus({ preventScroll: true });
  }, [qid, collapsing]);

  const items = useMemo<ChainItem[]>(() => run.chain.map((l) => ({
    n: l.n,
    label: (source.entity(l.answer)?.name ?? l.typed) + (l.answers && l.answers.length > 1 ? ` +${l.answers.length - 1}` : ''),
    tier: l.tier,
  })), [run.chain, source]);
  const prev = run.chain[run.chain.length - 1];
  const prevName = prev ? source.entity(prev.answer)?.name : undefined;
  const subjectName = active ? source.entity(active.subject)?.name ?? '' : '';
  const viaName = active?.via ? source.entity(active.via)?.name : undefined;
  const q = active?.picked.question;
  const urgent = left < 3000 && !!active && !collapsing;
  const label = run.mode === 'daily' && run.dateKey ? `DAILY #${pad3(dailyNumber(run.dateKey))}`
    : `${topicLabel(run.topic)} · ${DIFFICULTIES[run.difficulty ?? 'classic'].label}${run.answers === 'crowd' ? ' · Crazy' : ''}`;
  const shown = active?.text ?? q?.text ?? '';
  const qLen = q ? plain(shown).length : 0;
  const qSize = compact
    ? qLen > 80 ? 24 : qLen > 50 ? 28 : 32
    : `clamp(30px, ${qLen > 90 ? 3.1 : qLen > 60 ? 3.6 : 4.3}vw, ${qLen > 90 ? 56 : 72}px)`;

  return (
    <div
      className="relative flex flex-col overflow-hidden"
      style={{ height: 'var(--vvh, 100dvh)', color: 'var(--ink)', ['--stage-h' as string]: 'clamp(200px, 34vh, 400px)' }}
      onMouseDown={(e) => {
        if (!(e.target as Element).closest('button, input') && !collapsing) input.current?.focus({ preventScroll: true });
      }}
    >
      {tier.index >= 5 && <div className="scanlines" aria-hidden />}

      {/* Tier columns: six thin rules, the current one lit. */}

      {/* Impact flash on every accepted answer. */}
      <AnimatePresence>
        {impact > 0 && !reduce && (
          <motion.div
            key={impact}
            className="pointer-events-none fixed inset-0 z-40"
            style={{ background: 'var(--accent)' }}
            initial={{ opacity: 0.12 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>

      <TimerBar left={active ? Math.min(left, duration) : 0} total={duration} tension={tension} />

      {/* Header */}
      <header className="relative z-10 flex items-baseline justify-between gap-4 px-4 pt-3 md:px-8 md:pt-4">
        <div className="flex items-baseline gap-4">
          <span className="font-black tracking-[-0.06em]" style={{ fontSize: 22 }}>
            domino
          </span>
          <span className="micro hidden whitespace-nowrap min-[520px]:inline" style={{ color: 'var(--muted)' }}>
            {label}
          </span>
        </div>
        <div className="micro flex items-baseline gap-3 whitespace-nowrap md:gap-6" style={{ color: 'var(--muted)' }}>
          <span>
            PB/<span style={{ color: 'var(--ink)' }}>{pad3(best)}</span>
          </span>
          <button
            type="button"
            className="micro -my-3 px-2 py-3"
            onClick={onToggleSound}
            aria-pressed={!muted}
            style={{ color: 'var(--muted)' }}
          >
            SOUND {muted ? 'OFF' : 'ON'}
          </button>
          <button type="button" className="micro -my-3 px-2 py-3" onClick={onQuit} style={{ color: 'var(--muted)' }}>
            <span className="hidden md:inline">ESC </span>QUIT
          </button>
        </div>
      </header>

      {compact && (
        <div className="relative z-10" style={{ height: 'clamp(110px, 27%, 230px)', flex: 'none' }}>
          <Chain items={items} best={best} compact collapsed={collapsing} broken={collapsing} tier={tier.index} events={stageEvents} />
        </div>
      )}

      {/* Stage */}
      <main className="relative z-10 grid flex-1 grid-cols-12 gap-x-4 px-4 md:px-8" style={{ minHeight: 0 }}>
        {/* Chain length — the score is the size of the thing you built. */}
        <section className="col-span-12 flex items-end justify-between md:col-span-4 md:flex-col md:items-start md:justify-center">
          <div>
            <div className="micro" style={{ color: 'var(--muted)' }}>
              CHAIN
            </div>
            <motion.div
              key={run.chain.length}
              initial={reduce ? false : { y: 10, opacity: 0.4 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 700, damping: 30 }}
              className="font-black tabular-nums"
              style={{
                fontSize: compact ? 96 : 'clamp(120px, 19vw, 330px)',
                letterSpacing: '-0.075em',
                lineHeight: 0.78,
                color: tier.index >= 2 ? 'var(--accent)' : 'var(--ink)',
                marginLeft: compact ? -4 : '-0.06em',
              }}
              aria-label={`Chain length ${run.chain.length}`}
            >
              {String(run.chain.length).padStart(2, '0')}
            </motion.div>
          </div>
          <div className="mt-3 md:mt-6">
            <div className="micro" style={{ color: 'var(--muted)' }}>
              TIER {tier.roman} / <span style={{ color: 'var(--ink)' }}>{tier.label}</span> / {Math.round(duration / 1000)}S
            </div>
            <div className="mt-1" aria-hidden>
              <TimerDigits left={active ? Math.min(left, duration) : 0} size={compact ? 34 : 44 + tension * 26} />
            </div>
          </div>
        </section>

        {/* Question */}
        <section className="col-span-12 flex flex-col justify-center pb-4 md:col-span-8 md:pl-6 md:pb-0">
          <div className="micro mb-4 flex flex-wrap gap-x-3" style={{ color: 'var(--muted)' }}>
            {prevName ? (
              <>
                <span>
                  FROM ▸ <span style={{ color: 'var(--ink)' }}>{prevName}</span>
                </span>
                {viaName && (
                  <span>
                    {active?.topicPivot ? 'TOPIC PIVOT' : 'VIA'} ▸ <span style={{ color: 'var(--ink)' }}>{subjectName}</span>
                  </span>
                )}
              </>
            ) : (
              <span>
                ORIGIN ▸ <span style={{ color: 'var(--ink)' }}>{subjectName}</span>
              </span>
            )}
            {q && <span>— {q.label}</span>}
            <span className="ml-auto hidden md:inline">Q/{pad3(n)}</span>
          </div>

          <div aria-live="polite" className="relative" style={{ minHeight: compact ? 90 : '2.3em' }}>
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
                  <RichText text={shown} />
                </motion.h1>
              )}
            </AnimatePresence>
          </div>

          {need > 1 && (
            <p className="micro mt-3" role="status" style={{ color: 'var(--muted)' }}>
              <span style={{ color: 'var(--accent)' }}>{got.length}/{need}</span>
              {got.length > 0 && <> · {got.length > 8 && '… · '}{got.slice(-8).map((id) => source.entity(id)?.name ?? id).join(' · ')}</>}
              {got.length === 0 && <> · different answers each time</>}
            </p>
          )}

          <form
            className="mt-6 md:mt-10"
            onSubmit={(e) => {
              e.preventDefault();
              submitAnswer();
            }}
          >
            <label htmlFor="answer" className="sr-only">
              Your answer
            </label>
            <div
              style={{ borderBottom: `2px solid ${urgent ? 'var(--signal)' : 'var(--ink)'}` }}
            >
              <input
                id="answer"
                ref={input}
                className="answer py-2"
                style={{ fontSize: compact ? 26 : 'clamp(28px, 3.2vw, 52px)' }}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint="go"
                placeholder={run.chain.length === 0 ? 'Type, then press Enter' : ''}
                disabled={collapsing || !active}
                aria-describedby="feedback"
              />
            </div>
            <div className="mt-2 flex min-h-[18px] items-baseline justify-between gap-4">
              <p id="feedback" className="micro" role="status" style={{ color: feedback ? 'var(--signal)' : 'var(--muted)' }}>
                {collapsing
                  ? run.over?.reason === 'timeout'
                    ? 'Time’s up.'
                    : 'Incorrect.'
                  : feedback
                    ? <span key={feedback.key} className="inline-block shake">{feedback.msg}</span>
                    : prev?.spellingCorrected && prevName
                      ? <span style={{ color: 'var(--ink)' }}>Did you mean <strong>{prevName}</strong>? Counted.</span>
                      : compact ? '' : '↵ Submit · Typos forgiven · No repeats'}
              </p>
              {compact && !collapsing && (
                <button type="submit" className="micro min-h-11 whitespace-nowrap px-5" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                  Submit ↵
                </button>
              )}
            </div>
          </form>
        </section>
      </main>

      {!compact && (
        <footer className="relative z-10" style={{ height: 'var(--stage-h)' }}>
          <Chain items={items} best={best} collapsed={collapsing} broken={collapsing} tier={tier.index} events={stageEvents} />
        </footer>
      )}
    </div>
  );
}
