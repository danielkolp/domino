import { describe, expect, it } from 'vitest';
import { judge } from '../src/engine/matcher';
import { questionsFor } from '../src/engine/questions';
import { canVerify, checkPattern, verifyOnline } from '../src/engine/verify';
import { resolvedQid } from '../src/graph/data/qids';
import { g, none } from './helpers';

const india = [...g.entities.values()].find((e) => e.type === 'country' && e.name === 'India')!;
const borders = questionsFor(g, india.id).find((q) => q.rel === 'borders' && q.closed)!;
const china = borders.answers.map((id) => g.entities.get(id)!).find((e) => e.name.includes('China'))!;
const chinaQid = china.qid ?? /^wd_(Q\d+)$/.exec(china.id)?.[1] ?? resolvedQid(china.id);

/** Wikidata's name search, answering every lookup with `search`. */
const searchOnly = (search: unknown[]) =>
  (async (input: URL | RequestInfo) => {
    const url = String(input);
    if (url.includes('wbsearchentities')) return new Response(JSON.stringify({ search }));
    if (url.includes('wikipedia')) return new Response(JSON.stringify({ query: { pages: [] } }));
    throw new Error(`a closed list needs no query: ${url}`);
  }) as unknown as typeof fetch;

describe('closed lists', () => {
  it('can be checked live, though Wikidata has no pattern for them', () => {
    expect(checkPattern(g, borders)).toBeNull();
    expect(canVerify(g, borders)).toBe(true);
    expect(chinaQid).toMatch(/^Q\d+$/);
  });

  it('accept another Wikidata name for an answer on the list', async () => {
    const hit = await verifyOnline(g, borders, 'China PR', {
      fetchFn: searchOnly([{ id: chinaQid, label: "People's Republic of China", aliases: ['China PR'] }]),
    });
    expect(hit).toMatchObject({ qid: chinaQid });
  });

  it('never accept anything off the list', async () => {
    const miss = await verifyOnline(g, borders, 'Indonesia', { fetchFn: searchOnly([{ id: 'Q252', label: 'Indonesia' }]) });
    expect(miss).toBeNull();
  });

  it('do not end a run on a two-letter code that only an alias explains', () => {
    expect(judge(g, borders, 'id', none).kind).not.toBe('wrong');
    expect(judge(g, borders, 'Indonesia', none).kind).toBe('wrong');
  });
});
