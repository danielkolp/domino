import type { Graph } from '../graph/build';
import { getGraph } from '../graph/index';
import type { Entity } from '../graph/schema';
import { accept, startRun, submit, timeout, type Run, type StartOptions, type SubmitResult } from './game';
import { key } from './normalize';
import { canVerify, verifyOnline, type ExternalAnswer } from './verify';

type SourceStart = StartOptions;

/**
 * The presentation layer only ever talks to a QuestionSource.
 *
 * LocalGraphSource (this prototype) answers synchronously from the curated
 * graph plus the bundled Wikidata snapshot: zero latency, works offline,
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
  entity(id: string): Entity | undefined;
  /** Can the active question be checked live against Wikidata? */
  canVerify(run: Run): boolean;
  /** Ask Wikidata whether `input` answers the active question. Resolves null on no match or no network. */
  verify(run: Run, input: string): Promise<ExternalAnswer | null>;
  /** Credit an answer the live check confirmed. */
  acceptExternal(run: Run, ext: ExternalAnswer, typed: string, ms: number): SubmitResult;
  /** Warm caches for upcoming questions. A no-op locally. */
  prefetch?(run: Run): Promise<void>;
}

export class LocalGraphSource implements QuestionSource {
  readonly kind = 'local' as const;
  private g: Graph;
  readonly stats: QuestionSource['stats'];

  constructor(graph = getGraph()) {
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
  entity(id: string): Entity | undefined {
    return this.g.entities.get(id);
  }
  canVerify(run: Run): boolean {
    return !!run.active && canVerify(this.g, run.active.picked.question);
  }
  verify(run: Run, input: string): Promise<ExternalAnswer | null> {
    return run.active ? verifyOnline(this.g, run.active.picked.question, input) : Promise.resolve(null);
  }
  acceptExternal(run: Run, ext: ExternalAnswer, typed: string, ms: number): SubmitResult {
    const g = this.g;
    const q = run.active!.picked.question;
    let id = this.byQid(ext.qid);
    if (!id) {
      id = `ext_${ext.qid}`;
      const subject = g.entities.get(q.subject);
      const e: Entity = {
        id, name: ext.label, type: q.answerTypes[0] ?? 'concept', domain: q.domain ?? subject?.domain ?? 'pop',
        fame: 3, aliases: [], tags: [], qid: ext.qid,
      };
      g.entities.set(id, e);
      const k = key(ext.label);
      if (k) {
        g.alias.set(k, [...(g.alias.get(k) ?? []), id]);
        g.keys.set(id, [k]);
      }
      this.qids?.set(ext.qid, id);
    }
    if (run.used.includes(id)) return { run, verdict: { kind: 'duplicate', id } };
    return accept(g, run, id, typed, ms, 'external');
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

let local: LocalGraphSource | null = null;
export function getSource(): QuestionSource {
  return (local ??= new LocalGraphSource());
}
