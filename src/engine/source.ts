import type { Graph } from '../graph/build';
import { FREE_STARTERS, getGraph, STARTERS } from '../graph/index';
import type { Entity } from '../graph/schema';
import { startRun, submit, timeout, type Run, type StartOptions, type SubmitResult } from './game';

type SourceStart = Omit<StartOptions, 'starters'>;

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
    return startRun(this.g, { ...opts, starters: opts.mode === 'daily' ? STARTERS : FREE_STARTERS });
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
}

let local: LocalGraphSource | null = null;
export function getSource(): QuestionSource {
  return (local ??= new LocalGraphSource());
}
