import { describe, expect, it } from 'vitest';
import { tierFor } from '../src/config/difficulty';
import { judge } from '../src/engine/matcher';
import { questionsFor } from '../src/engine/questions';
import { candidates, type PickContext } from '../src/engine/selector';
import { buildGraph } from '../src/graph/build';
import { entities, facts, module } from '../src/graph/dsl';
import { g } from './helpers';

function eligible(node: string, ...used: string[]) {
  const context: PickContext = {
    used: new Set(used),
    usedQuestions: new Set(),
    recentDomains: [],
    tier: tierFor(1),
    rng: () => 0.5,
    allowDeadEnds: true,
  };
  return candidates(g, node, context);
}

describe('playable questions', () => {
  it('skips a specific clue when its only answer was already used', () => {
    const id = 'treaty_trianon|gained_under|edge|romania';
    expect(eligible('treaty_trianon').some((p) => p.question.id === id)).toBe(true);
    expect(eligible('treaty_trianon', 'romania').some((p) => p.question.id === id)).toBe(false);
  });

  it('skips a direct clue once the player has used one of its answers', () => {
    const id = 'porsche|founded_by|fwd';
    expect(eligible('porsche').find((p) => p.question.id === id)?.viable).toEqual([
      'ferdinand_porsche', 'ferry_porsche',
    ]);
    expect(eligible('porsche', 'ferdinand_porsche').some((p) => p.question.id === id)).toBe(false);
  });

  it('keeps an open-ended clue playable without damaging its factual answer set', () => {
    const id = 'europe|in_continent|inv';
    const picked = eligible('europe', 'germany').find((p) => p.question.id === id)!;
    expect(picked.viable).not.toContain('germany');
    expect(picked.viable).toContain('france');
    expect(picked.question.answers).toContain('germany');
    expect(judge(g, picked.question, 'Germany', new Set(['germany'])).kind).toBe('duplicate');
    expect(judge(g, picked.question, 'France', new Set(['germany'])).kind).toBe('accept');
  });

  it('skips identically worded clues with incompatible answers', () => {
    const prompt = 'In which country is the city of London?';
    const fromUK = questionsFor(g, 'london').find((q) => q.text === prompt)!;
    const fromCanada = questionsFor(g, 'wd_Q92561').find((q) => q.text === prompt)!;
    expect(fromUK.answers).toEqual(['uk']);
    expect(fromCanada.answers).toEqual(['canada']);
    expect(eligible('wd_Q92561', 'uk').some((p) => p.question.text === prompt)).toBe(false);
    expect(eligible('london', 'canada').some((p) => p.question.text === prompt)).toBe(false);
  });

  it('does not ask the same visible clue on the same subject under another ID', () => {
    const graph = buildGraph([module(
      entities('technology', [
        ['company', 'Example Company', 'company', 5],
        ['founder', 'Example Founder', 'person', 5],
      ]),
      facts([['company', 'founded_by', 'founder', { q: 'Who founded Example Company?' }]]),
    )]);
    const [authored, generated] = questionsFor(graph, 'company');
    expect(authored.text).toBe(generated.text);
    const picks = candidates(graph, 'company', {
      used: new Set(),
      usedQuestions: new Set([authored.id]),
      recentDomains: [],
      tier: tierFor(1),
      rng: () => 0.5,
      allowDeadEnds: true,
    });
    expect(picks).toEqual([]);
  });
});
