import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../../audio/sound';
import { DIFFICULTIES, TIERS, runTier, tensionFor } from '../../config/difficulty';
import { topicLabel } from '../../config/topics';
import { dailyNumber, pad3 } from '../../engine/daily';
import { roundSeconds, type Run } from '../../engine/game';
import { rarityLabel, rarityTotal } from '../../engine/rarity';
import { key } from '../../engine/normalize';
import { LIVE_BUDGET_MS } from '../../engine/verify';

/** Longest the clock is held for lookups in one round, per answer it needs. */
const HOLD_CAP_MS = 12_000;
import { promptKey } from '../../engine/selector';
import { rememberPrompt } from '../../state/storage';
import type { QuestionSource } from '../../engine/source';
import { Chain, type ChainItem } from '../components/Chain';
import type { StageEvents } from '../three/ChainStage';
import { RichText, plain } from '../components/RichText';
import { TimerBar, TimerDigits, useCountdown } from '../components/Timer';
import { applyStage, stageVars } from '../theme';
import { useMedia, useShortViewport } from '../hooks/useMedia';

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
  const compact = narrow || short;

  const active = run.active;
  const n = active?.n ?? (initial.active?.n ?? 1) + run.chain.length;
  const tier = active?.tier ?? runTier(n, run.difficulty);
  const tension = tensionFor(n);
  const qid = active ? `${active.n}:${active.picked.question.id}` : 'none';
  const visiblePrompt = active && run.mode === 'free' ? promptKey(active.picked.question) : undefined;
  useEffect(() => {
    if (visiblePrompt) rememberPrompt(visiblePrompt);
  }, [visiblePrompt]);

  // A fresh deadline for every question; the clock starts the moment it renders.
  const duration = roundSeconds(tier, active?.need, run.crowd) * 1000;
  const baseDeadline = useMemo(() => performance.now() + duration, [qid, duration]);
  // The clock is held while Wikidata is being asked, so a slow lookup never costs the player time.
  const [held, setHeld] = useState({ qid, ms: 0 });
  const heldMs = held.qid === qid ? held.ms : 0;
  const deadline = baseDeadline + heldMs;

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

  const surrender = () => {
    if (collapsing || !run.active || breaking.current || ended.current || lookup.current) return;
    breakChain(source.giveUp(run, value));
  };

  const left = useCountdown({ deadline, running: !!active && !collapsing && !checking, onExpire });

  const reject = (msg: string) => {
    sound.reject();
    setFeedback({ msg, key: Date.now() });
    input.current?.select();
  };

  const submitAnswer = () => {
    if (!active || breaking.current || ended.current || lookup.current) return;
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
    const ms = now - (deadline - duration);
    const { run: next, verdict } = source.submit(run, value, ms);
    switch (verdict.kind) {
      case 'accept':
        acceptRun(next, active.tier.index);
        break;
      case 'wrong':
        breakChain(next);
        break;
      case 'duplicate':
        reject(`You already used ${source.entity(verdict.id)?.name ?? value}.`);
        break;
      case 'unverified':
        if (source.canVerify(run)) void checkOnline(value, ms);
        else reject('Couldn’t verify that answer. Try another.');
        break;
      case 'ambiguous':
        reject('That name fits more than one answer. Be more specific.');
        break;
      case 'empty':
        reject('Type an answer first.');
        break;
    }
  };

  const acceptRun = (next: Run, tierIndex: number) => {
    sound.place(tierIndex);
    if (next.chain.length % 5 === 0) sound.fanfare('milestone');
    setRun(next);
    setValue('');
    setFeedback(null);
    setImpact((k) => k + 1);
    if (next.over) finish(next); // archive exhausted: a win of sorts
  };

  const checkOnline = async (typed: string, ms: number) => {
    if (!active) return;
    // The clock is held while a lookup runs, up to HOLD_CAP_MS per answer the round needs.
    const allowance = HOLD_CAP_MS * (active.need ?? 1) - heldMs;
    if (attempts.current.qid !== qid) attempts.current = { qid, keys: new Set() };
    const normalized = key(typed);
    if (attempts.current.keys.has(normalized)) {
      reject('Wikidata doesn’t list that for this clue. Try another.');
      return;
    }
    if (allowance < 500) {
      reject('Couldn’t verify that answer. Try another.');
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
    setHeld({ qid, ms: heldMs + Math.min(budget, performance.now() - started) });
    setChecking(false);
    if (breaking.current || ended.current) return;
    if (result.status === 'unavailable') {
      // No verdict: not wrong, and the same answer can be tried again.
      reject('Couldn’t verify: the lookup didn’t answer in time. Press Enter to try again.');
      return;
    }
    if (result.status === 'no-match') {
      attempts.current.keys.add(normalized);
      reject('Wikidata doesn’t list that for this clue. Try another.');
      return;
    }
    const res = source.acceptExternal(run, result.answer, typed, ms);
    if (res.verdict.kind === 'accept') acceptRun(res.run, active.tier.index);
    else if (res.verdict.kind === 'duplicate') reject(`You already used ${source.entity(res.verdict.id)?.name ?? typed}.`);
    else reject('Couldn’t verify that answer. Try another.');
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
  }, [qid, collapsing, checking]);

  // One tile per answer (several answers can share a question number in Several mode).
  const firstN = initial.active?.n ?? 1;
  const items = useMemo<ChainItem[]>(() => run.chain.map((l, i) => ({
    n: firstN + i,
    label: source.entity(l.answer)?.name ?? l.typed,
    tier: l.tier,
  })), [run.chain, source, firstN]);
  const prev = run.chain[run.chain.length - 1];
  const points = rarityTotal(run.chain);
  // "Rare +60" after each answer: a deep cut is worth noticing.
  const gained = prev?.points !== undefined && (
    <>
      {' '}
      <span className="ml-1" style={{ color: prev.points >= 50 ? 'var(--accent)' : 'var(--muted)' }}>
        {rarityLabel(prev.points)} +{prev.points}
      </span>
    </>
  );
  const prevName = prev ? source.entity(prev.answer)?.name : undefined;
  const subjectName = active ? source.entity(active.subject)?.name ?? '' : '';
  const viaName = active?.via ? source.entity(active.via)?.name : undefined;
  const q = active?.picked.question;
  const prompt = active?.prompt ?? q?.text ?? '';
  const got = active?.got ?? [];
  const urgent = left < 3000 && !!active && !collapsing;
  const label = run.mode === 'daily' && run.dateKey ? `DAILY #${pad3(dailyNumber(run.dateKey))}`
    : `${topicLabel(run.topic)} · ${DIFFICULTIES[run.difficulty ?? 'classic'].label}${run.crowd ? ' · Crazy' : run.multi ? ' · Several' : ''}`;
  const qLen = q ? plain(prompt).length : 0;
  const qSize = compact
    ? short
      ? qLen > 80 ? 18 : qLen > 50 ? 21 : 24
      : qLen > 80 ? 24 : qLen > 50 ? 28 : 32
    : `clamp(30px, ${qLen > 90 ? 3.1 : qLen > 60 ? 3.6 : 4.3}vw, ${qLen > 90 ? 56 : 72}px)`;

  return (
    <div
      className="game-root relative flex flex-col overflow-hidden"
      data-compact={compact}
      data-short={short}
      style={{ height: 'var(--vvh, 100dvh)', color: 'var(--ink)', ['--stage-h' as string]: 'clamp(200px, 34vh, 400px)' }}
      onMouseDown={(e) => {
        if (!(e.target as Element).closest('button, input') && !collapsing) input.current?.focus({ preventScroll: true });
      }}
    >
      {tier.index >= 5 && <div className="scanlines" aria-hidden />}

      {/* Tier columns: six thin rules, the current one lit. */}
      {!compact && <TierColumns current={tier.index} />}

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
          <span className="micro" style={{ color: 'var(--muted)' }}>
            {label}
          </span>
        </div>
        <div className="micro flex items-center gap-2 md:gap-6" style={{ color: 'var(--muted)' }}>
          <span>
            PB/<span style={{ color: 'var(--ink)' }}>{pad3(best)}</span>
          </span>
          <button
            type="button"
            className="game-util"
            onClick={onToggleSound}
            aria-pressed={!muted}
          >
            SOUND {muted ? 'OFF' : 'ON'}
          </button>
          <button type="button" className="game-util" onClick={onQuit}>
            <span className="key-hint">ESC </span>QUIT
          </button>
        </div>
      </header>

      {compact && !short && (
        <div className="relative z-10" style={{ height: 'clamp(150px, 33%, 300px)', flex: 'none' }}>
          <Chain items={items} best={best} compact collapsed={collapsing} broken={collapsing} tier={tier.index} events={stageEvents} />
        </div>
      )}

      {/* Stage */}
      <main className="game-main relative z-10 grid flex-1 grid-cols-12 gap-x-4 px-4 md:px-8" style={{ minHeight: 0 }}>
        {/* Chain length — the score is the size of the thing you built. */}
        <section className="game-score col-span-12 flex items-end justify-between md:col-span-4 md:flex-col md:items-start md:justify-center">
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
                fontSize: compact ? (short ? 52 : 96) : 'clamp(120px, 19vw, 330px)',
                letterSpacing: '-0.075em',
                lineHeight: 0.78,
                color: tier.index >= 2 ? 'var(--accent)' : 'var(--ink)',
                marginLeft: compact ? -4 : '-0.06em',
              }}
              aria-label={`Chain length ${run.chain.length}`}
            >
              {String(run.chain.length).padStart(2, '0')}
            </motion.div>
            <div className="micro mt-2" style={{ color: 'var(--muted)' }} aria-label={`Rarity score ${points}`}>
              RARITY <span className="tabular-nums" style={{ color: 'var(--ink)' }}>{points}</span>
            </div>
          </div>
          <div className="mt-3 md:mt-6">
            <div className="micro" style={{ color: 'var(--muted)' }}>
              TIER {tier.roman} / <span style={{ color: 'var(--ink)' }}>{tier.label}</span> / {Math.round(duration / 1000)}S
            </div>
            <div className="mt-1" aria-hidden>
              <TimerDigits left={active ? Math.min(left, duration) : 0} size={compact ? (short ? 26 : 34) : 44 + tension * 26} />
            </div>
          </div>
        </section>

        {/* Question */}
        <section className="game-question col-span-12 flex flex-col justify-center pb-4 md:col-span-8 md:pl-6 md:pb-0">
          <div className="game-prompt">
            <div className="micro mb-4 flex flex-wrap gap-x-3" style={{ color: 'var(--muted)' }}>
              {active?.topicPivot ? (
                <span>NEW TOPIC ▸ <span style={{ color: 'var(--ink)' }}>{subjectName}</span></span>
              ) : prevName ? (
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
              <span className="ml-auto hidden md:inline">Q/{pad3(n)}</span>
            </div>

            <div aria-live="polite" className="relative" style={{ minHeight: compact ? (short ? 52 : 90) : '2.3em' }}>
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
            <div
              style={{ borderBottom: `2px solid ${urgent ? 'var(--signal)' : 'var(--ink)'}` }}
            >
              <input
                id="answer"
                ref={input}
                className="answer py-2"
                style={{ fontSize: compact ? (short ? 22 : 26) : 'clamp(28px, 3.2vw, 52px)' }}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault();
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint="go"
                placeholder={run.chain.length === 0 ? 'Type, then press Enter' : ''}
                disabled={collapsing || !active || checking}
                aria-describedby="feedback"
              />
            </div>
            <div className="mt-2 flex min-h-[18px] items-baseline justify-between gap-4">
              <p id="feedback" className="micro" role="status" style={{ color: feedback ? 'var(--signal)' : 'var(--muted)' }}>
                {checking
                  ? 'Checking answer…'
                  : collapsing
                  ? run.over?.reason === 'timeout'
                    ? 'Time’s up.'
                    : run.over?.reason === 'gave_up'
                      ? 'You gave up.'
                      : 'Incorrect.'
                  : feedback
                    ? <span key={feedback.key} className="inline-block shake">{feedback.msg}</span>
                    : prev?.spellingCorrected && prevName
                      ? <span style={{ color: 'var(--ink)' }}>Did you mean <strong>{prevName}</strong>? Counted.{gained}</span>
                      : prev?.verified && prevName
                      ? <span style={{ color: 'var(--ink)' }}>Verified on Wikidata: <strong>{prevName}</strong>.{gained}</span>
                      : active?.need ? <>{got.length} of {active.need} · every correct answer counts{gained}</>
                      : prev?.points !== undefined ? gained
                      : run.multi ? 'Single-answer round'
                      : compact ? '' : '↵ Submit · Typos forgiven · No repeats'}
              </p>
              {!collapsing && (
                <div className="flex flex-none items-center gap-2">
                  <button type="button" onClick={surrender} disabled={checking || !active} className="game-util">
                    Give up
                  </button>
                  {compact && (
                    <button type="submit" disabled={checking || !active} className="game-submit micro px-3" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
                      Submit ↵
                    </button>
                  )}
                </div>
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

function TierColumns({ current }: { current: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 grid grid-cols-6 px-8" aria-hidden>
      {TIERS.map((t, i) => (
        <div key={t.roman} className="relative" style={{ borderLeft: '1px solid var(--rule)' }}>
          <div className="micro absolute left-2" style={{ bottom: 'calc(var(--stage-h) + 14px)', color: i === current ? 'var(--ink)' : 'var(--muted)', opacity: i === current ? 1 : 0.55 }}>
            {String(i + 1).padStart(3, '0')}
            <br />
            TIER/<span style={{ color: i === current ? 'var(--accent)' : undefined }}>{t.label}</span>
            <div className="mt-1" style={{ width: 10, height: 2, background: i <= current ? 'var(--accent)' : 'var(--rule)' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
