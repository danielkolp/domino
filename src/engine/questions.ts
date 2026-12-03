import type { Graph } from '../graph/build';
import { REL, cap, tidy } from '../graph/relations';
import type { Domain, Edge, EType } from '../graph/schema';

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
  /** Explicit dataset for a scoped bank. Legacy saved questions may omit it. */
  answerSource?: string;
  base: number;
  label: string;
  answerTypes: EType[];
  domain?: Domain;
  /** For "another …" questions: the hub whose members answer it. */
  via?: string;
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
          base: def.fwd?.base ?? def.inv?.base ?? 2,
          label: def.label,
          answerTypes: [g.entities.get(e.o)!.type],
          domain: e.topic ?? def.domain,
        });
      }
    }
    if (!def.fwd) continue;
    const answerAliases = es.flatMap((e) => e.objectAliases?.map((name) => ({ name, id: e.o })) ?? []);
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

  // Sibling: a member of a bank can always lead on to "another one" from the same bank.
  for (const e of outBy.get('member_of') ?? []) {
    const hub = g.entities.get(e.o);
    if (!hub || !hub.noun) continue;
    const siblings = [...new Set((g.in.get(hub.id) ?? []).filter((x) => x.rel === 'member_of' && x.s !== node).map((x) => x.s))];
    if (siblings.length < 2) continue;
    qs.push({
      id: `${node}|member_of|sibling|${hub.id}`,
      subject: node,
      rel: 'member_of',
      dir: 'inv',
      via: hub.id,
      text: tidy(`Name another ${hub.noun}.`),
      answers: siblings,
      closed: !!hub.complete,
      answerSource: hub.answerSource,
      base: 0.9,
      label: REL.member_of.label,
      answerTypes: REL.member_of.subj,
      domain: REL.member_of.domain ?? hub.domain,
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

/** Human explanation for why `answer` satisfies `q`. */
export function explain(g: Graph, q: Question, answer: string): string {
  if (q.via) {
    const hub = g.entities.get(q.via)!;
    return REL.member_of.explain(g.entities.get(answer)!, hub).replace(/\*/g, '');
  }
  const fwd = q.dir === 'fwd' || q.dir === 'edge';
  const s = fwd ? q.subject : answer;
  const o = fwd ? answer : q.subject;
  const edge = (g.out.get(s) ?? []).find((e) => e.rel === q.rel && e.o === o);
  if (edge?.note) return edge.note;
  return REL[q.rel].explain(g.entities.get(s)!, g.entities.get(o)!).replace(/\*/g, '');
}
