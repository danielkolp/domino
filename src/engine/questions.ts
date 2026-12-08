import type { Graph } from '../graph/build';
import { REL, cap, tidy } from '../graph/relations';
import type { Domain, Edge, EType } from '../graph/schema';
import { hasFootballRoster } from '../knowledge/football-roster';
import { checkable } from './verify';
import { varietyBank } from './variety-bank';

export type Direction = 'fwd' | 'inv' | 'edge' | 'edgeInv';

export interface Question {
  /** Stable id — used for determinism and to avoid repeats within a run. */
  id: string;
  subject: string;
  rel: string;
  dir: Direction;
  group?: string;
  /** May contain *Title* markers for italic rendering. */
  text: string;
  answers: string[];
  answerAliases?: { name: string; id: string }[];
  closed: boolean;
  answerSource?: string;
  explanation?: string;
  easyVariety?: boolean;
  /** Too plain for Medium and up: asked only while the run is holding to Easy. */
  easyOnly?: boolean;
  base: number;
  label: string;
  answerTypes: EType[];
  domain?: Domain;
}

const cache = new WeakMap<Graph, Map<string, Question[]>>();
const topicCache = new WeakMap<Graph, Map<string, Question[]>>();

/** Every question the graph can ask about a node, independent of run state. */
export function questionsFor(g: Graph, node: string, topic?: Domain): Question[] {
  if (topic) {
    let scoped = topicCache.get(g);
    if (!scoped) topicCache.set(g, (scoped = new Map()));
    const k = `${topic}|${node}`;
    const hit = scoped.get(k);
    if (hit) return hit;
    // Keep the original answer set intact so every factually correct answer still counts.
    const qs = questionsFor(g, node).filter(
      (q) => q.domain === topic ||
        (g.entities.get(node)?.domain === topic && q.answers.every((id) => g.entities.get(id)?.domain === topic)),
    );
    scoped.set(k, qs);
    return qs;
  }
  let m = cache.get(g);
  if (!m) cache.set(g, (m = new Map()));
  const hit = m.get(node);
  if (hit) return hit;
  const qs = generate(g, node);
  m.set(node, qs);
  return qs;
}

/**
 * The questions about `node` the game may ask: those it can judge for every answer (see answerable).
 * `offline` (Daily) keeps only those the bundled data can judge with no lookup.
 */
export function askableFor(g: Graph, node: string, topic?: Domain, offline = false): Question[] {
  let m = askCache.get(g);
  if (!m) askCache.set(g, (m = new Map()));
  const k = `${offline ? 'off|' : ''}${topic ?? ''}|${node}`;
  const hit = m.get(k);
  if (hit) return hit;
  const qs = questionsFor(g, node, topic).filter((q) => answerable(g, q, offline));
  m.set(k, qs);
  return qs;
}
const askCache = new WeakMap<Graph, Map<string, Question[]>>();

function generate(g: Graph, node: string): Question[] {
  const me = g.entities.get(node);
  if (!me) return [];
  const qs: Question[] = [];
  const outBy = new Map<string, Edge[]>();
  const inBy = new Map<string, Edge[]>();
  for (const e of g.out.get(node) ?? []) (outBy.get(e.rel) ?? outBy.set(e.rel, []).get(e.rel)!).push(e);
  for (const e of g.in.get(node) ?? []) (inBy.get(e.rel) ?? inBy.set(e.rel, []).get(e.rel)!).push(e);

  // Forward: node is the subject, answers are objects.
  for (const [rel, es] of outBy) {
    const def = REL[rel];
    for (const e of es) {
      if (e.q) {
        qs.push({
          id: `${node}|${rel}|edge|${e.o}`,
          subject: node,
          rel,
          dir: 'edge',
          text: e.q,
          answers: [e.o],
          ...(e.objectAliases && { answerAliases: e.objectAliases.map((name) => ({ name, id: e.o })) }),
          closed: !/^Name\b/i.test(e.q),
          base: e.clueBase ?? def.fwd?.base ?? def.inv?.base ?? 2,
          label: def.label,
          answerTypes: [g.entities.get(e.o)!.type],
          domain: e.topic ?? def.domain,
        });
      }
    }
    if (!def.fwd) continue;
    // A war happened in many places: the few the archive pieced together are no answer to "Where did … take place?".
    if (rel === 'event_place' && me.tags.includes(`partial:${rel}`)) continue;
    const answerAliases = es.flatMap((e) => e.objectAliases?.map((name) => ({ name, id: e.o })) ?? []);
    // "Which country is Igor Tamm from?": a citizen of the Soviet Union or the Russian Empire who was born in
    // Russia is from Russia too. The country they were born in stands for the state they were a citizen of.
    if (rel === 'citizen_of') {
      const answered = new Set(es.map((e) => e.o));
      const historic = es.filter((e) => g.entities.get(e.o)?.type === 'state');
      for (const born of outBy.get('born_country') ?? []) {
        const country = g.entities.get(born.o);
        if (!country || country.type !== 'country' || answered.has(born.o) || !historic.length) continue;
        for (const name of [country.name, ...country.aliases]) answerAliases.push({ name, id: historic[0].o });
      }
    }
    qs.push({
      id: `${node}|${rel}|fwd`,
      subject: node,
      rel,
      dir: 'fwd',
      text: tidy(cap(def.fwd.text(me))),
      answers: [...new Set(es.map((e) => e.o))],
      ...(answerAliases.length && { answerAliases }),
      // A subject tagged `open:<rel>` has a partial list (e.g. regional official languages).
      closed: !!def.fwdClosed && !me.tags.includes(`open:${def.id}`),
      base: def.fwd.base,
      label: def.label,
      answerTypes: def.obj,
      domain: def.domain,
    });
  }

  // Inverse: node is the object, answers are subjects.
  for (const [rel, es] of inBy) {
    const def = REL[rel];
    for (const e of es) {
      if (e.qi) {
        qs.push({
          id: `${node}|${rel}|edgeInv|${e.s}`,
          subject: node,
          rel,
          dir: 'edgeInv',
          text: e.qi,
          answers: [e.s],
          closed: !/^Name\b/i.test(e.qi),
          base: def.inv?.base ?? def.fwd?.base ?? 2,
          label: def.label,
          answerTypes: [g.entities.get(e.s)!.type],
          domain: e.topic ?? def.domain,
        });
      }
    }
    if (!def.inv || def.symmetric) continue;
    // A hand-written hub that now lives inside a bigger category must not ask a second, smaller version.
    if (rel === 'member_of' && me.tags.includes('merged')) continue;
    const subjects = [...new Set(es.map((e) => e.s))];
    const closed = typeof def.invClosed === 'function' ? def.invClosed(me) : !!def.invClosed;
    if (def.inv.group) {
      const groups = new Map<string, string[]>();
      for (const s of subjects) {
        for (const k of def.inv.group(g.entities.get(s)!)) {
          (groups.get(k) ?? groups.set(k, []).get(k)!).push(s);
        }
      }
      for (const [k, members] of groups) {
        qs.push({
          id: `${node}|${rel}|inv|${k}`,
          subject: node,
          rel,
          dir: 'inv',
          group: k,
          text: tidy(cap(def.inv.text(me, k))),
          answers: members,
          closed: false,
          base: def.inv.base,
          label: def.label,
          answerTypes: def.subj,
          domain: def.domain,
        });
      }
    } else {
      qs.push({
        id: `${node}|${rel}|inv`,
        subject: node,
        rel,
        dir: 'inv',
        text: tidy(cap(def.inv.text(me))),
        answers: subjects,
        closed,
        ...(rel === 'member_of' && { answerSource: me.answerSource }),
        base: def.inv.base,
        label: def.label,
        answerTypes: def.subj,
        domain: def.domain ?? es[0].topic,
      });
    }
  }
  return qs;
}

/** Lineups and scorers of every men's World Cup, 1930–2026, from OpenFootball: complete lists. */
const COMPLETE_RECORDS = new Set(['started_at', 'scored_at']);

/**
 * Only ask what can be judged for every possible answer: a closed question
 * (the archive's list is complete), a complete record, or an open question
 * Wikidata can settle for any answer typed. Anything else would mark a true
 * answer wrong just because the archive never heard of it.
 */
export function extraQuestionsFor(g: Graph, node: string, topic?: Domain): Question[] {
  const qs = varietyBank(g).get(node) ?? [];
  return topic ? qs.filter((q) => q.domain === topic) : qs;
}

/** Every subject holding a written Easy clue in a topic. */
export function easyAnchors(g: Graph, topic: string): string[] {
  return [...varietyBank(g)].filter(([, qs]) => qs.some((q) => q.easyOnly && q.domain === topic)).map(([id]) => id).sort();
}

export function answerable(g: Graph, q: Question, offline = false): boolean {
  if (q.closed || COMPLETE_RECORDS.has(q.rel) || hasFootballRoster(g, q) || bundledComplete(g, q)) return true;
  return !offline && checkable(g, q);
}

/**
 * The clue's answers were checked against Wikidata (scripts/knowledge/fetch-clue-answers.ts)
 * and the archive holds every well-known one: no lookup is needed to judge it.
 */
export function bundledComplete(g: Graph, q: Question): boolean {
  return !!g.entities.get(q.subject)?.tags.includes(`complete:${q.rel}|${q.dir}|${q.group ?? ''}`);
}

/** Human explanation for why `answer` satisfies `q`. */
export function explain(g: Graph, q: Question, answer: string): string {
  if (q.explanation) return q.explanation;
  const fwd = q.dir === 'fwd' || q.dir === 'edge';
  const s = fwd ? q.subject : answer;
  const o = fwd ? answer : q.subject;
  const edge = (g.out.get(s) ?? []).find((e) => e.rel === q.rel && e.o === o);
  if (edge?.note) return edge.note;
  return REL[q.rel].explain(g.entities.get(s)!, g.entities.get(o)!).replace(/\*/g, '');
}
