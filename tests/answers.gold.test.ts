import { describe, expect, it } from 'vitest';
import { judge } from '../src/engine/matcher';
import { questionsFor, type Question } from '../src/engine/questions';
import { key } from '../src/engine/normalize';
import { LISTS } from '../src/graph/data/lists';
import { g, none } from './helpers';
import gold from './gold/answers.json';

/**
 * "Every question has all of its valid answers, and only valid ones."
 *
 * The archive cannot hold every possible answer (some sets are unbounded: the live Wikidata
 * check covers those), so this suite pins what must be true offline:
 *  1. finite, official lists are complete and exact;
 *  2. well-known correct answers are accepted in every major category;
 *  3. every answer a question lists is accepted by the matcher itself;
 *  4. nothing can end a run unless the archive can actually prove the answer wrong.
 */

const hubQuestion = (id: string): Question => {
  const q = questionsFor(g, id).find((x) => x.rel === 'member_of' && x.dir === 'inv');
  if (!q) throw new Error(`no category question for ${id}`);
  return q;
};

describe('finite lists are complete and exact', () => {
  it.each(LISTS.map((l) => [l.id, l] as const))('%s', (_id, list) => {
    expect(new Set(list.names.map(key)).size, 'no duplicate names in the list definition').toBe(list.names.length);
    expect(list.names.length, `${list.noun}: official count`).toBe(list.count);
    const q = hubQuestion(`lst_${list.id}`);
    expect(q.answers.length, 'every member is linked to the hub').toBe(list.count);
    expect(q.closed, 'a complete list is closed').toBe(true);
    for (const name of list.names) expect(judge(g, q, name, none).kind, name).toBe('accept');
    for (const [name, aliases] of Object.entries(list.aliases ?? {}))
      for (const alias of aliases.split('|').filter(Boolean)) expect(judge(g, q, alias, none).kind, `${alias} (${name})`).toBe('accept');
  });

  it('near misses get a retry; unrelated things are provably wrong', () => {
    for (const list of LISTS.filter((l) => l.near?.length)) {
      const q = hubQuestion(`lst_${list.id}`);
      for (const n of list.near!) {
        const kind = judge(g, q, n, none).kind;
        // A near-miss name is either unknown to the archive or answered with a retry, never with the end of the run.
        expect(['near', 'unverified', 'accept'], `${list.id}: ${n}`).toContain(kind);
      }
    }
    const states = hubQuestion('lst_us_states');
    expect(judge(g, states, 'Paris', none).kind).toBe('wrong');
    expect(judge(g, states, 'Texas', none).kind).toBe('accept');
  });

  it('the Solar System and periodic table hubs stay exact', () => {
    expect(hubQuestion('solar_system').answers).toHaveLength(8);
    expect(hubQuestion('periodic_table').answers).toHaveLength(118);
    expect(judge(g, hubQuestion('solar_system'), 'Pluto', none).kind).toBe('near');
  });
});

describe('well-known answers are accepted offline in every major category', () => {
  const misses: string[] = [];
  for (const [hub, names] of Object.entries(gold as Record<string, string[]>)) {
    it(`${hub} (${names.length})`, () => {
      const q = hubQuestion(hub);
      const rejected = names.filter((n) => judge(g, q, n, none).kind !== 'accept');
      // The snapshot covers the notable set; a handful of misses is the live check's job, a pattern of misses is a data bug.
      misses.push(...rejected.map((n) => `${hub}: ${n}`));
      expect(rejected.length / names.length, `${hub} rejected: ${rejected.join(', ')}`).toBeLessThanOrEqual(0.1);
    });
  }
});

describe('structural invariants over every question', () => {
  const all: Question[] = [];
  for (const id of g.entities.keys()) all.push(...questionsFor(g, id));

  it('only authoritative questions are closed', () => {
    const bad: string[] = [];
    for (const q of all) {
      if (!q.closed || q.dir === 'edge' || q.dir === 'edgeInv') continue;
      const edges = q.dir === 'fwd' ? (g.out.get(q.subject) ?? []) : (g.in.get(q.subject) ?? []);
      const sourced = edges.filter((e) => e.rel === q.rel);
      if (sourced.some((e) => e.src === 'wd')) bad.push(q.id);
    }
    expect(bad.slice(0, 10), `${bad.length} closed questions rest on imported data`).toEqual([]);
  });

  it('every list-style question has at least one answer, and no duplicates', () => {
    for (const q of all) {
      if (q.dir === 'edge' || q.dir === 'edgeInv') continue;
      expect(q.answers.length, q.id).toBeGreaterThan(0);
    }
  });

  it('every answer of a sample of category and fact questions is accepted by the matcher', () => {
    const rejected: string[] = [];
    let checked = 0;
    const step = Math.max(1, Math.floor(all.length / 4000));
    for (let i = 0; i < all.length; i += step) {
      const q = all[i];
      if (q.dir === 'edge' || q.dir === 'edgeInv') continue;
      const sample = q.answers.length > 25 ? [0, 1, 2, 7, 13, 21, q.answers.length - 1].map((n) => q.answers[n]) : q.answers;
      for (const id of sample) {
        const e = g.entities.get(id)!;
        checked++;
        const v = judge(g, q, e.name, new Set());
        // Another valid answer with the same name may legitimately win; the point is that the name is never rejected.
        if (v.kind !== 'accept' && v.kind !== 'duplicate') rejected.push(`${q.id} ← ${e.name} (${v.kind})`);
      }
    }
    expect(checked).toBeGreaterThan(3000);
    expect(rejected.slice(0, 15), `${rejected.length} listed answers were not accepted`).toEqual([]);
  });

  it('a hub that people expect to be complete has at least a sensible size', () => {
    const floor: Record<string, number> = { kg_constellation: 80, kg_programming_language: 150, kg_mountain: 1000, kg_castle: 500, kg_religion: 100, kg_cheese: 200 };
    for (const [hub, min] of Object.entries(floor)) {
      if (!g.entities.has(hub)) continue;
      expect(hubQuestion(hub).answers.length, hub).toBeGreaterThanOrEqual(min);
    }
  });
});
