import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { DIFFICULTIES, TIERS } from '../../config/difficulty';
import { topicLabel, TOPICS } from '../../config/topics';
import { dailyNumber, pad3 } from '../../engine/daily';
import { averageMs, highestTier, type Run } from '../../engine/game';
import { rarityLabel, rarityTotal } from '../../engine/rarity';
import { scorecard } from '../../engine/share';
import type { QuestionSource } from '../../engine/source';
import type { Domain } from '../../graph/schema';
import { boardLabel, RunLeaderboard } from '../components/Leaderboard';
import { ReportMissing } from '../components/ReportMissing';
import { boardFor } from '../../engine/leaderboard';
import { reportConfig } from '../../engine/report';
import { RichText } from '../components/RichText';
import { RouteDiagram } from '../components/RouteDiagram';
import '../../styles/screens.css';

interface Props {
  run: Run;
  best: number;
  prevBest: number;
  source: QuestionSource;
  onRetry(): void;
  onMenu(): void;
}

const isTyping = (el: Element | null) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable);

const isTouch = () =>
  typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);

function Reveal({ i, children, className }: { i: number; children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(0.6, i * 0.07), ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

function verdictLine(run: Run): string {
  const r = run.over?.reason;
  if (r === 'exhausted') return 'No more questions in this chain.';
  if (r === 'timeout') return 'Time ran out.';
  if (r === 'gave_up') return 'You gave up.';
  return 'Wrong answer.';
}

export function Results({ run, best, prevBest, source, onRetry, onMenu }: Props) {
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const retryRef = useRef<HTMLButtonElement>(null);

  const n = run.chain.length;
  const over = run.over;
  const isNewBest = n > prevBest && n > 0;
  const tier = TIERS[highestTier(run)];
  const avg = averageMs(run) / 1000;
  const name = (id: string) => source.entity(id)?.name ?? id;
  const daily = run.mode === 'daily' && run.dateKey ? dailyNumber(run.dateKey) : null;
  // Runs saved before rarity scoring have no points.
  const rarest = run.chain.filter((l) => l.points !== undefined).sort((a, b) => b.points! - a.points!)[0];

  const share = useCallback(async () => {
    const text = scorecard(run);
    window.clearTimeout(timer.current);
    try {
      if (isTouch() && navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied('copied');
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return;
      setCopied('failed');
    }
    timer.current = window.setTimeout(() => setCopied('idle'), 2000);
  }, [run]);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => retryRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement)) return;
      const onButton = document.activeElement?.tagName === 'BUTTON';
      if (e.key === 'Enter') {
        if (onButton) return; // let the focused button act
        e.preventDefault();
        onRetry();
      } else if (e.key === 'r' || e.key === 'R') onRetry();
      else if (e.key === 's' || e.key === 'S') void share();
      else if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        onMenu();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRetry, onMenu, share]);

  // Route: start from the first question's subject.
  const originId = run.chain[0]?.subject ?? over?.question?.subject ?? '';
  const originEntity = source.entity(originId);
  const steps = run.chain.map((l) => ({ label: name(l.answer), domain: l.domain, relation: l.label }));
  const broke = over && over.reason !== 'exhausted' ? { relation: over.question?.label ?? '' } : undefined;

  // Domain composition of the chain.
  const counts = new Map<Domain, number>();
  for (const l of run.chain) counts.set(l.domain, (counts.get(l.domain) ?? 0) + 1);
  const domains = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <main className="atlas" aria-labelledby="results-title">
      <div className="atlas-spread">
        {/* ---------------- Left page ---------------- */}
        <section className="atlas-page">
          <Reveal i={0} className="atlas-head atlas-rule">
            <span className="atlas-folio">01</span>
            <span className="caps">Results of the run</span>
            <span className="caps ml-auto" style={{ color: 'var(--muted)' }}>
              {daily ? `Daily № ${pad3(daily)}` : `${topicLabel(run.topic)} · ${DIFFICULTIES[run.difficulty ?? 'classic'].label}${run.crowd ? ' · Crazy' : run.multi ? ' · Several' : ''}`}
            </span>
          </Reveal>

          <Reveal i={1} className="mt-8">
            <h1 id="results-title" className="caps-lg m-0">
              Chain length
              {isNewBest && (
                <span className="atlas-stamp" role="status">
                  New best
                </span>
              )}
            </h1>
            <div className="atlas-number" aria-label={`${n} answers`}>
              {n}
            </div>
            <p className="serif atlas-verdict">{verdictLine(run)}</p>
          </Reveal>

          <Reveal i={2} className="mt-auto pt-10">
            <table className="atlas-table">
              <tbody>
                <tr>
                  <th scope="row">Answers in chain</th>
                  <td>{pad3(n)}</td>
                </tr>
                <tr>
                  <th scope="row">Personal best</th>
                  <td>
                    {isNewBest ? (
                      <>
                        <span style={{ color: 'var(--muted)', textDecoration: 'line-through' }}>{pad3(prevBest)}</span>
                        {'  '}
                        <span style={{ color: 'var(--red)' }}>{pad3(best)}</span>
                      </>
                    ) : (
                      pad3(best)
                    )}
                  </td>
                </tr>
                {rarest && (
                  <tr>
                    <th scope="row">Rarity score</th>
                    <td>
                      {pad3(rarityTotal(run.chain))}
                      <span style={{ color: 'var(--muted)' }}> · rarest {name(rarest.answer)}, {rarityLabel(rarest.points!).toLowerCase()}</span>
                    </td>
                  </tr>
                )}
                <tr>
                  <th scope="row">Average answer</th>
                  <td>{n ? `${avg.toFixed(1)} s` : '—'}</td>
                </tr>
                <tr>
                  <th scope="row">Deepest tier</th>
                  <td>
                    {tier.roman} · {tier.label}
                  </td>
                </tr>
                <tr>
                  <th scope="row">{daily ? 'Challenge' : 'Seed'}</th>
                  <td>{daily ? `#${pad3(daily)} · ${run.dateKey}` : run.seed.slice(0, 12).toUpperCase()}</td>
                </tr>
              </tbody>
            </table>
          </Reveal>

          <Reveal i={3} className="atlas-actions">
            <button ref={retryRef} className="atlas-btn primary" onClick={onRetry} aria-keyshortcuts="Enter R">
              {daily ? 'Free run' : 'Retry'} <span className="key">↵</span>
            </button>
            <button className="atlas-btn" onClick={() => void share()} aria-keyshortcuts="S">
              {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Share'}{' '}
              <span className="key">S</span>
            </button>
            <button className="atlas-btn" onClick={onMenu} aria-keyshortcuts="Escape">
              Menu <span className="key">ESC</span>
            </button>
            <span className="sr-only" aria-live="polite">
              {copied === 'copied' ? 'Scorecard copied to clipboard' : ''}
            </span>
          </Reveal>
        </section>

        {/* ---------------- Right page ---------------- */}
        <section className="atlas-page">
          <Reveal i={4} className="atlas-head atlas-rule">
            <span className="atlas-folio">02</span>
            <span className="caps">The route</span>
            <span className="caps ml-auto" style={{ color: 'var(--muted)' }}>
              Fig. 1
            </span>
          </Reveal>

          <Reveal i={5} className="mt-4">
            <RouteDiagram
              origin={{ label: originEntity?.name ?? originId, domain: originEntity?.domain }}
              steps={steps}
              broke={broke}
              ariaLabel={`Route: ${[originEntity?.name ?? originId, ...steps.map((s) => s.label)].join(', then ')}${broke ? ', then the break' : ''}.`}
            />
            {domains.length > 0 && (
              <figure className="atlas-domains">
                <div className="atlas-domain-bar" aria-hidden>
                  {domains.map(([d, c]) => (
                    <span key={d} style={{ flexGrow: c, background: TOPICS[d].color }} />
                  ))}
                </div>
                <figcaption>
                  {domains.map(([d, c]) => (
                    <span key={d} className="atlas-domain">
                      <i style={{ background: TOPICS[d].color }} />
                      {TOPICS[d].label} <span style={{ color: 'var(--muted)' }}>{c}</span>
                    </span>
                  ))}
                </figcaption>
              </figure>
            )}
          </Reveal>

          <Reveal i={6} className="atlas-break">
            <div className="atlas-head atlas-rule">
              <span className="atlas-folio">03</span>
              <span className="caps">Last question</span>
              {over?.question && (
                <span className="caps ml-auto" style={{ color: 'var(--muted)' }}>
                  Question {n + 1} · Tier {TIERS[over.tier]?.roman}
                </span>
              )}
            </div>

            {over?.reason === 'exhausted' || !over?.question ? (
              <p className="serif atlas-explain">
                You answered every question the game could find for this chain.
              </p>
            ) : (
              <>
                <p className="atlas-question">
                  <RichText text={over.prompt ?? over.question.text} />
                </p>
                <dl className="atlas-dl">
                  {over.progress && (
                    <>
                      <dt className="caps">This round</dt>
                      <dd>{over.progress.got} of {over.progress.need} named</dd>
                    </>
                  )}
                  <dt className="caps">{over.reason === 'timeout' ? 'Typed before time ran out' : over.reason === 'gave_up' ? 'Typed before giving up' : 'Your answer'}</dt>
                  <dd>
                    {over.typed && over.reason === 'wrong' ? <s className="atlas-wrong">{over.typed}</s> : over.typed || 'No answer'}
                  </dd>
                  {over.examples.length > 0 && (
                    <>
                      <dt className="caps">{over.question.answers.length === 1 ? 'Answer' : 'Example answers'}</dt>
                      <dd>{over.examples.map(name).join(' · ')}</dd>
                    </>
                  )}
                </dl>
                {over.correction && <p className="serif atlas-explain"><RichText text={over.correction} /></p>}
                {over.explanation && (
                  <p className="serif atlas-explain">
                    <RichText text={over.explanation} />
                  </p>
                )}
                <ReportMissing run={run} matchedName={over.wrongId ? name(over.wrongId) : undefined} />
              </>
            )}
          </Reveal>

          {reportConfig() && (
            <Reveal i={7} className="atlas-board">
              <div className="atlas-head atlas-rule">
                <span className="atlas-folio">04</span>
                <span className="caps">Leaderboard</span>
                <span className="caps ml-auto" style={{ color: 'var(--muted)' }}>
                  {boardLabel(boardFor(run))}
                </span>
              </div>
              <RunLeaderboard run={run} answerName={name} />
            </Reveal>
          )}
        </section>
      </div>
    </main>
  );
}
