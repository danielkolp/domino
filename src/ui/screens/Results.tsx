import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DIFFICULTIES, TIERS } from '../../config/difficulty';
import { topicLabel } from '../../config/topics';
import { PERKS } from '../../engine/perks';
import { dailyNumber, pad3 } from '../../engine/daily';
import {
  challengeFor, challengeId, encodeChallenge, encodeReply, replyFor, rowsOf, type ChallengePayload, type ReplyPayload,
} from '../../engine/challenge';
import { averageMs, highestTier, type Run } from '../../engine/game';
import { rarityLabel, rarityPips } from '../../engine/rarity';
import { linkScore, scoreOf } from '../../engine/score';
import { scorecard } from '../../engine/share';
import { rememberChallenge } from '../../state/storage';
import type { QuestionSource } from '../../engine/source';
import { boardLabel, RunLeaderboard } from '../components/Leaderboard';
import { ReportMissing } from '../components/ReportMissing';
import { boardFor } from '../../engine/leaderboard';
import { reportConfig } from '../../engine/report';
import { ChallengeCompare } from '../components/ChallengeCompare';
import { RunTicket } from '../components/RunRack';
import { AnswerBook } from '../components/AnswerBook';
import { CollectionButton } from '../components/GoldTile';
import { Pips } from '../components/DominoTile';
import { RichText } from '../components/RichText';
import '../../styles/screens.css';

interface Props {
  run: Run;
  /** Longest chain for this kind of run, and what it was before this run. */
  best: number;
  prevBest: number;
  /** Best score for this kind of run, and what it was before this run. */
  scoreBest: number;
  prevScoreBest: number;
  /** Set when this run answered a challenge (and, from a result link, the friend's run). */
  challenge?: { payload: ChallengePayload; against?: ReplyPayload };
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


/** Copy a link or text, or open the share sheet on a phone. */
async function shareOut(text: string, url?: string): Promise<'copied' | 'shared' | 'failed' | 'cancelled'> {
  try {
    if (isTouch() && navigator.share) {
      await navigator.share(url ? { text, url } : { text });
      return 'shared';
    }
    await navigator.clipboard.writeText(url ? `${text} ${url}` : text);
    return 'copied';
  } catch (e) {
    return (e as DOMException)?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

const linkBase = () => `${location.origin}${location.pathname}`;

export function Results({ run, best, prevBest, scoreBest, prevScoreBest, challenge, source, onRetry, onMenu }: Props) {
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [review, setReview] = useState<string>();
  const [linked, setLinked] = useState<'idle' | 'copied' | 'failed'>('idle');
  const linkTimer = useRef<number | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const retryRef = useRef<HTMLButtonElement>(null);
  const boardEnabled = !!reportConfig();

  const n = run.chain.length;
  const over = run.over;
  const isNewBest = n > prevBest && n > 0;
  const score = scoreOf(run.chain);
  // Runs saved before rarity scoring have no points: they lead with the chain, as they used to.
  const scored = run.chain.some((l) => l.points !== undefined);
  const isNewScoreBest = scored && score > prevScoreBest && score > 0;
  const tier = TIERS[highestTier(run)];
  const avg = averageMs(run) / 1000;
  const name = (id: string) => source.entity(id)?.name ?? run.chain.find(l => l.answer === id)?.typed ?? id;
  const daily = run.mode === 'daily' && run.dateKey ? dailyNumber(run.dateKey) : null;
  const top = run.chain.filter((l) => l.points !== undefined).sort((a, b) => linkScore(b) - linkScore(a))[0];
  // Challenge a friend: Classic free play only. A challenge run sends its result back instead.
  const payload = useMemo(() => challenge?.payload ?? challengeFor(run), [challenge, run]);
  const challengeLink = useCallback(async () => {
    if (!payload) return;
    const reply = encodeReply(replyFor(run, payload, (id) => source.entity(id)?.name));
    rememberChallenge(challengeId(payload), reply);
    const url = challenge ? `${linkBase()}#r=${reply}` : `${linkBase()}#c=${encodeChallenge(payload)}`;
    const text = challenge ? `I scored ${score} on your DOMINO challenge.` : `Beat my DOMINO score of ${score}. Same first clue, same rules.`;
    window.clearTimeout(linkTimer.current);
    const result = await shareOut(text, url);
    if (result === 'cancelled' || result === 'shared') return;
    setLinked(result);
    linkTimer.current = window.setTimeout(() => setLinked('idle'), 2000);
  }, [payload, challenge, run, source, score]);

  const share = useCallback(async () => {
    window.clearTimeout(timer.current);
    const result = await shareOut(scorecard(run));
    if (result === 'cancelled' || result === 'shared') return;
    setCopied(result);
    timer.current = window.setTimeout(() => setCopied('idle'), 2000);
  }, [run]);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    window.clearTimeout(linkTimer.current);
  }, []);
  useEffect(() => retryRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.answer-book[open], .tile-collection[open]') || e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement)) return;
      const onButton = document.activeElement?.tagName === 'BUTTON';
      if (e.key === 'Enter') {
        if (onButton) return; // let the focused button act
        e.preventDefault();
        onRetry();
      } else if (e.key === 'r' || e.key === 'R') onRetry();
      else if (e.key === 's' || e.key === 'S') void share();
      else if ((e.key === 'c' || e.key === 'C') && payload) void challengeLink();
      else if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        onMenu();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRetry, onMenu, share, challengeLink, payload]);

  const context = daily
    ? `Daily #${pad3(daily)}`
    : `${topicLabel(run.topic)} · ${DIFFICULTIES[run.difficulty ?? 'classic'].label}${run.crowd ? ' · Crazy' : run.multi ? ' · Several' : ''}`;
  const facts = [
    scored ? `${n} ${n === 1 ? 'answer' : 'answers'}` : null,
    n ? `${avg.toFixed(1)}s each` : null,
    `reached ${tier.label.toLowerCase()}`,
  ].filter(Boolean).join(' · ');
  // What this run is measured against: the standing best, or the one it just beat.
  const record = scored
    ? isNewScoreBest ? (prevScoreBest > 0 ? `Your best was ${prevScoreBest}.` : '') : `Your best is ${scoreBest}.`
    : isNewBest ? (prevBest > 0 ? `Your longest was ${prevBest}.` : '') : `Your longest is ${best}.`;
  const newBest = scored ? isNewScoreBest : isNewBest;
  const missed = over && over.reason !== 'exhausted' ? over.question : undefined;

  return (
    <main className="atlas" aria-labelledby="results-title">
      {review && <AnswerBook initial={review} source={source} run={run} close={() => setReview(undefined)} />}
      <div className="res-scroll">
        <div className="res">
          <section className="res-col">
            <Reveal i={0}>
              <p className="res-context">{context}</p>
              <h1 id="results-title" className="res-verdict">{verdictLine(run)}</h1>
              <div className="res-score" aria-label={scored ? `Score ${score}` : `${n} answers`}>
                <span className="res-number">{scored ? score : n}</span>
                <span className="res-unit">
                  {newBest && <span className="res-best" role="status">New best</span>}
                  {scored ? 'points' : n === 1 ? 'answer' : 'answers'}
                </span>
              </div>
              <p className="res-facts">{facts}</p>
              {scored && <RunTicket run={run} title={context}/>}
              <CollectionButton won={run.chain.filter(l => l.gold).length}/>
              {record && <p className="res-record">{record}</p>}
              {!!run.classic?.perks?.length && <p className="res-record">Perks: {run.classic.perks.map((id) => PERKS[id].label).join(', ')}</p>}
            </Reveal>

            <Reveal i={1} className="res-slot atlas-break">
              {!missed ? (
                <p className="res-text">You answered every question the game could find for this chain.</p>
              ) : (
                <>
                  <h2 className="res-heading">
                    Question {run.usedQuestions.length} stopped you
                  </h2>
                  <p className="atlas-question">
                    <RichText text={over!.prompt ?? missed.text} />
                  </p>
                  {over!.progress && <p className="res-text">You named {over!.progress.got} of {over!.progress.need}.</p>}
                  <p className="res-typed">
                    {over!.typed
                      ? <>You typed {over!.reason === 'wrong' ? <s className="atlas-wrong">{over!.typed}</s> : <strong>{over!.typed}</strong>}</>
                      : 'You didn’t type anything.'}
                  </p>
                  <button type="button" className="review-link" onClick={() => setReview(missed.id)}>Explore answers &amp; points <span aria-hidden>↗</span></button>
                  {over!.examples.length > 0 && (
                    <>
                      <h3 className="res-label">{missed.answers.length === 1 ? 'The answer' : 'You could have said'}</h3>
                      <ul className="res-examples">
                        {over!.examples.map((id) => <li key={id}>{name(id)}</li>)}
                      </ul>
                    </>
                  )}
                  {over!.correction && <p className="res-text"><RichText text={over!.correction} /></p>}
                  {over!.explanation && !over!.explanation.startsWith('The answer is ') && <p className="res-text"><RichText text={over!.explanation} /></p>}
                  <ReportMissing run={run} matchedName={over!.wrongId ? name(over!.wrongId) : undefined} />
                </>
              )}
            </Reveal>
          </section>

          <section className="res-col">
            {challenge?.against && (
              <Reveal i={2}>
                <h2 className="res-heading">Against {challenge.against.name || 'your friend'}</h2>
                <ChallengeCompare
                  mine={{ name: 'You', score, length: n, rows: rowsOf(run, (id) => source.entity(id)?.name) }}
                  theirs={{ name: challenge.against.name || 'Friend', score: challenge.against.sc, length: challenge.against.len, rows: challenge.against.a }}
                />
              </Reveal>
            )}

            {n > 0 && (
              <Reveal i={3}>
                <h2 className="res-heading">
                  Your chain <span>{n} {n === 1 ? 'answer' : 'answers'}</span>
                </h2>
                <ol className="res-chain">
                  {run.chain.map((l, i) => (
                    <li key={i}>
                      {/* A round of several answers shares one clue: say it once. */}
                      {l.text !== run.chain[i - 1]?.text && <p className="res-clue"><RichText text={l.text} /></p>}
                      <div className="res-bone" data-gold={!!l.gold} data-risk={l.route === 'risky'} data-top={l === top && n > 1}>
                        <span className="res-face" aria-hidden>
                          <Pips count={l.points === undefined ? 1 : rarityPips(l.points)} size={40} />
                        </span>
                        <p className="res-answer">
                          {name(l.answer) || l.typed}
                          <span className="res-tags">
                            {[
                              l.points !== undefined && rarityLabel(l.points),
                              l.gold && `gold · ${topicLabel(l.gold)}`,
                              l === top && n > 1 && 'your best',
                              l.route === 'risky' && `risky ×${l.mult ?? 1}`,
                              l.route === 'ricochet' && 'after a ricochet',
                            ].filter(Boolean).join(' · ')}
                          </span>
                        </p>
                        {l.points !== undefined && <span className="res-points">+{linkScore(l)}</span>}
                      </div>
                      {l.questionId !== run.chain[i + 1]?.questionId && (
                        <button className="review-link" type="button" onClick={() => setReview(l.questionId)}>Review answers <span aria-hidden>↗</span></button>
                      )}
                    </li>
                  ))}
                </ol>
                {scored && <p className="res-foot">More pips means a rarer answer and more points.{run.chain.some((l) => l.route === 'risky') && ' Red pips were Risky.'}</p>}
              </Reveal>
            )}

            {boardEnabled && (
              <Reveal i={4} className="atlas-board">
                <h2 className="res-heading">
                  Leaderboard <span>{boardLabel(boardFor(run))}</span>
                </h2>
                <RunLeaderboard run={run} answerName={name} />
              </Reveal>
            )}
          </section>
        </div>
      </div>

      <div className="atlas-actions">
        <button ref={retryRef} className="atlas-btn primary" onClick={onRetry} aria-keyshortcuts="Enter R">
          {daily ? 'Free run' : 'Play again'} <span className="key">↵</span>
        </button>
        <button className="atlas-btn" onClick={() => void share()} aria-keyshortcuts="S">
          {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Share'} <span className="key">S</span>
        </button>
        {payload && (
          <button className="atlas-btn" onClick={() => void challengeLink()} aria-keyshortcuts="C">
            {linked === 'copied' ? 'Link copied' : linked === 'failed' ? 'Copy failed' : challenge ? 'Send result back' : 'Challenge a friend'}{' '}
            <span className="key">C</span>
          </button>
        )}
        <button className="atlas-btn" onClick={onMenu} aria-keyshortcuts="Escape">
          Menu <span className="key">ESC</span>
        </button>
        <span className="sr-only" aria-live="polite">
          {copied === 'copied' ? 'Scorecard copied to clipboard' : linked === 'copied' ? 'Link copied to clipboard' : ''}
        </span>
      </div>
    </main>
  );
}
