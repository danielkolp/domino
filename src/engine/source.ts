import archiveUrl from 'virtual:archive-url';
import { unpackGraph, type Archive } from '../graph/archive';
import { warmNames, type Graph } from '../graph/graph';
import { seedPromptGroups } from './selector';
import type { Entity } from '../graph/schema';
import { hasFootballRoster, lookupFootballRoster, type FootballPage } from '../knowledge/football-roster';
import {
  accept, canRicochet, chooseRoute, giveUp, prepareNext, ricochet, startRun, submit, timeout,
  type Active, type Link, type RicochetResult, type Run, type StartOptions, type SubmitResult, choosePerk, letterHint } from './game';
import type { PerkId } from './perks';
import { judge, type Verdict } from './matcher';
import { routePreview, type RoutePreview } from './routes';
import { key } from './normalize';
import { fameFromLinks, scoringRange } from './rarity';
import { reviewQuestion, reviewAnswers, reviewReason, type AnswerRow } from './review';
import type { Question } from './questions';
import { LIVE_BUDGET_MS, canVerify, verifyAnswer, type ExternalAnswer, type VerifyResult } from './verify';

type SourceStart = StartOptions;

/**
 * The presentation layer only ever talks to a QuestionSource.
 *
 * LocalGraphSource (this prototype) answers synchronously from the prebuilt
 * archive (the curated graph plus the bundled Wikidata snapshot): zero latency, works offline,
 * no API key.
 *
 * A production RemoteSource would implement the same contract against the
 * server in /server — which can expand the graph from Wikidata and use an
 * LLM purely to *phrase* questions (never as the factual authority). To keep
 * the timer honest it must `prefetch()` the next question for every viable
 * answer while the current one is on screen, so `submit()` never waits on
 * the network.
 */
export interface QuestionSource {
  readonly kind: 'local' | 'remote';
  readonly stats: { entities: number; edges: number; wikidata: boolean };
  start(opts: SourceStart): Run;
  submit(run: Run, input: string, ms: number): SubmitResult;
  timeout(run: Run, typed: string): Run;
  giveUp(run: Run, typed: string): Run;
  entity(id: string): Entity | undefined;
  question(id: string): Question | undefined;
  answers(q: Question, chain: Link[]): AnswerRow[];
  reason(q: Question, id: string): string;
  range(q: Question): [number, number];
  /** Can the active question be checked beyond the archive (Wikidata in free play; the bundled football roster in either mode)? */
  canVerify(run: Run): boolean;
  /** What the archive alone says about `input`, without changing the run. */
  peek(run: Run, input: string): Verdict['kind'];
  /**
   * Check `input` against the active question beyond the archive. A match is cached;
   * "unavailable" means a source timed out or failed, so the same answer may be tried again.
   */
  verify(run: Run, input: string, signal?: AbortSignal, budget?: number): Promise<VerifyResult>;
  /**
   * Credit an answer the live check confirmed. Pass the id of the clue that was checked:
   * if another clue is on screen by then (Ricochet), the answer is refused as unverified.
   */
  acceptExternal(run: Run, ext: ExternalAnswer, typed: string, ms: number, questionId?: string): SubmitResult;
  /** Classic: take a perk on offer (run.classic.offer). */
  choosePerk(run: Run, id: PerkId): Run;
  /** Classic with First letter: how an open answer starts. */
  letterHint(run: Run): string | null;
  /** Classic, after a round: install the next clue, or offer a Safe/Risky fork (run.classic.fork). */
  prepareNext(run: Run): Run;
  /** Classic: take one side of the fork. */
  chooseRoute(run: Run, choice: 'safe' | 'risky'): Run;
  /** Classic, once per run: a different branch from the last answer. */
  ricochet(run: Run): RicochetResult;
  canRicochet(run: Run): boolean;
  /** What the route chooser may show for one side of a fork: the topic, never the clue. */
  preview(side: Active): RoutePreview;
  /** Warm caches for upcoming questions. A no-op locally. */
  prefetch?(run: Run): Promise<void>;
}

export class LocalGraphSource implements QuestionSource {
  readonly kind = 'local' as const;
  private g: Graph;
  private external = new Map<string, Entity>();
  readonly stats: QuestionSource['stats'];

  constructor(graph: Graph) {
    this.g = graph;
    this.stats = {
      entities: graph.entities.size,
      edges: graph.edges.length,
      wikidata: [...graph.entities.keys()].some((id) => id.startsWith('wd_')),
    };
  }

  start(opts: SourceStart): Run {
    return startRun(this.g, opts);
  }
  submit(run: Run, input: string, ms: number): SubmitResult {
    return submit(this.g, run, input, ms);
  }
  timeout(run: Run, typed: string): Run {
    return timeout(this.g, run, typed);
  }
  giveUp(run: Run, typed: string): Run {
    return giveUp(this.g, run, typed);
  }
  prepareNext(run: Run): Run {
    return prepareNext(this.g, run);
  }
  choosePerk(run: Run, id: PerkId): Run {
    return choosePerk(run, id);
  }
  letterHint(run: Run): string | null {
    return letterHint(this.g, run);
  }
  chooseRoute(run: Run, choice: 'safe' | 'risky'): Run {
    return chooseRoute(this.g, run, choice);
  }
  ricochet(run: Run): RicochetResult {
    return ricochet(this.g, run);
  }
  canRicochet(run: Run): boolean {
    return canRicochet(run);
  }
  preview(side: Active): RoutePreview {
    return routePreview(this.g, side);
  }
  entity(id: string): Entity | undefined {
    return this.g.entities.get(id) ?? this.external.get(id);
  }
  question(id: string) { return reviewQuestion(this.g, id); }
  answers(q: Question, chain: Link[]) { return reviewAnswers(this.g, q, chain, id => this.entity(id)); }
  reason(q: Question, id: string) { return reviewReason(this.g, q, id); }
  range(q: Question) { return scoringRange(this.g, q); }
  canVerify(run: Run): boolean {
    if (!run.active) return false;
    const q = run.active.picked.question;
    // Daily stays on bundled data: the football roster ships with the game; Wikidata is free play only.
    return hasFootballRoster(this.g, q) || (run.mode === 'free' && canVerify(this.g, q));
  }
  peek(run: Run, input: string): Verdict['kind'] {
    return run.active ? judge(this.g, run.active.picked.question, input, new Set(run.used)).kind : 'empty';
  }
  private checks = new Map<string, ExternalAnswer>();
  private footballPages = new Map<string, FootballPage>();

  async verify(run: Run, input: string, signal?: AbortSignal, budget?: number): Promise<VerifyResult> {
    if (!run.active || !this.canVerify(run)) return { status: 'no-match' };
    if (signal?.aborted) return { status: 'unavailable' };
    const q = run.active.picked.question;
    const k = `${q.id}|${key(input)}`;
    const cached = this.checks.get(k);
    if (cached) return { status: 'match', answer: cached };
    const time = Math.min(LIVE_BUDGET_MS, budget ?? LIVE_BUDGET_MS);
    if (time < 1) return { status: 'unavailable' };
    const started = performance.now();
    const rosterTimeout = AbortSignal.timeout(Math.floor(Math.min(run.mode === 'daily' ? time : 650, time)));
    const rosterSignal = signal ? AbortSignal.any([signal, rosterTimeout]) : rosterTimeout;
    const roster = await lookupFootballRoster(this.g, q, input, this.footballPages, rosterSignal);
    let result: VerifyResult;
    if (roster) result = { status: 'match', answer: roster };
    else if (run.mode === 'daily') result = rosterTimeout.aborted ? { status: 'unavailable' } : { status: 'no-match' };
    else {
      const remaining = time - (performance.now() - started);
      result = remaining >= 1 ? await verifyAnswer(this.g, q, input, { signal, timeoutMs: remaining }) : { status: 'unavailable' };
    }
    if (signal?.aborted) return { status: 'unavailable' };
    if (result.status === 'match') {
      this.checks.set(k, result.answer);
      if (this.checks.size > 200) this.checks.delete(this.checks.keys().next().value!);
    }
    return result;
  }

  acceptExternal(run: Run, ext: ExternalAnswer, typed: string, ms: number, questionId?: string): SubmitResult {
    if (!run.active || run.over || !this.canVerify(run)) return { run, verdict: { kind: 'unverified' } };
    if (questionId !== undefined && run.active.picked.question.id !== questionId) return { run, verdict: { kind: 'unverified' } };
    const q = run.active.picked.question;
    const id = this.byQid(ext.qid) ?? `ext_${ext.qid}`;
    if (run.used.includes(id)) return { run, verdict: { kind: 'duplicate', id } };
    const subject = this.g.entities.get(q.subject);
    const entity = this.entity(id) ?? {
      id, name: ext.label, type: q.answerTypes[0] ?? 'concept',
      domain: q.domain ?? subject?.domain ?? 'pop',
      fame: ext.links === undefined ? 3 : fameFromLinks(ext.links), aliases: [], tags: [], qid: ext.qid,
    };
    const linked = (ext.linked ?? []).flatMap((qid) => {
      const known = this.byQid(qid);
      return known ? [known] : [];
    });
    const result = accept(this.g, run, id, typed, ms, 'external', entity, linked);
    if (!this.g.entities.has(id)) this.external.set(id, entity);
    return result;
  }
  private qids?: Map<string, string>;
  private byQid(qid: string): string | undefined {
    if (!this.qids) {
      this.qids = new Map();
      for (const e of this.g.entities.values()) {
        const q = e.qid ?? (/^wd_Q\d+$/.test(e.id) ? e.id.slice(3) : undefined);
        if (q) this.qids.set(q, e.id);
      }
    }
    return this.qids.get(qid);
  }
}

/** Download the prebuilt archive and open it. `onLoaded` runs once it has arrived, before it is unpacked. */
export async function loadSource(onLoaded?: () => void): Promise<QuestionSource> {
  const response = await fetch(archiveUrl);
  if (!response.ok) throw new Error(`Could not load the archive (${response.status})`);
  const archive = (await response.json()) as Archive;
  onLoaded?.();
  // Let the loading bar paint before unpacking blocks the page.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const graph = unpackGraph(archive);
  if (archive.prompts) seedPromptGroups(graph, archive.prompts);
  void warmNames(graph);
  return new LocalGraphSource(graph);
}
