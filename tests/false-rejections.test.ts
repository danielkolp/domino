import { describe, expect, it } from 'vitest';
import { TIERS } from '../src/config/difficulty';
import { dailySeed } from '../src/engine/daily';
import type { Run } from '../src/engine/game';
import { askableFor, bundledComplete, questionsFor, type Question } from '../src/engine/questions';
import { hasFootballRoster } from '../src/knowledge/football-roster';
import { difficultyOf } from '../src/engine/selector';
import { LocalGraphSource } from '../src/engine/source';
import { BROAD_CLUES } from './fixtures/broad-clues';
import { g } from './helpers';

const source = new LocalGraphSource(g);
const broad = (hub: string) => questionsFor(g, hub).find((q) => q.rel === 'member_of' && q.dir === 'inv' && !q.group)!;
const clue = (id: string) => questionsFor(g, id.split('|')[0]).find((q) => q.id === id)!;

/** A run whose active question is `question`, as the game would hold it. */
function at(question: Question, mode: Run['mode'] = 'free', need?: number): Run {
  return {
    mode,
    seed: 'FALSE-REJECTIONS',
    ...(mode === 'daily' && { dateKey: '2026-12-04' }),
    ...(need && { crowd: true }),
    chain: [],
    used: [question.subject],
    usedQuestions: [question.id],
    active: {
      n: 1,
      subject: question.subject,
      tier: TIERS[0],
      ...(need && { need, got: [] }),
      picked: { question, viable: question.answers.slice(0, 20), open: question.answers.length, difficulty: difficultyOf(g, question, question.answers.slice(0, 50)), domain: 'pop' },
    },
  };
}

/** Wikidata stand-in: the search finds `qid`; the class check passes when `passes`. */
function wikidata(qid: string, label: string, passes: boolean): typeof fetch {
  return (async (input: URL | RequestInfo) => {
    const url = String(input);
    if (url.includes('wbsearchentities')) return Response.json({ search: [{ id: qid, label }] });
    if (url.includes('sparql') || url.includes('qlever')) {
      return Response.json({ results: { bindings: passes ? [{ x: { value: `http://www.wikidata.org/entity/${qid}` }, links: { value: '40' } }] : [] } });
    }
    return Response.json({});
  }) as typeof fetch;
}

async function withFetch<T>(f: typeof fetch, body: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = f;
  try {
    return await body();
  } finally {
    globalThis.fetch = original;
  }
}

describe('broad clues accept what people reasonably know, from the bundled archive', () => {
  for (const c of BROAD_CLUES) {
    it(broad(c.hub)?.text ?? c.hub, () => {
      const q = broad(c.hub);
      expect(q, c.hub).toBeTruthy();
      for (const t of [...c.valid, ...c.alias]) {
        const res = source.submit(at(q), t, 1500);
        expect(res.verdict.kind, `${q.text} ${t}`).toBe('accept');
        expect(res.run.chain).toHaveLength(1);
      }
      for (const t of c.wrong) expect(source.submit(at(q), t, 1500).verdict.kind, `${q.text} ${t}`).not.toBe('accept');
    });
  }
});

describe('the clue decides, not whether the name exists', () => {
  it('Apple’s products', () => {
    const q = questionsFor(g, 'apple').find((x) => x.rel === 'product_of' && x.dir === 'inv')!;
    for (const t of ['iPhone', 'iPad', 'MacBook', 'iPod', 'Apple Watch', 'iMac', 'AirPods']) expect(source.submit(at(q), t, 1500).verdict.kind, t).toBe('accept');
    for (const t of ['Galaxy S', 'Windows', 'PlayStation']) expect(source.submit(at(q), t, 1500).verdict.kind, t).not.toBe('accept');
  });

  it('nicknames and accentless spellings for Barcelona players', () => {
    const q = clue('soccer_fc_barcelona|plays_for|inv|footballer');
    for (const t of ['Xavi', 'Xavi Hernández', 'Xavi Hernandez', 'Pique', 'Gerard Piqué', 'Samuel Etoo', 'Ronaldinho', 'Iniesta']) {
      expect(source.submit(at(q), t, 1500).verdict.kind, t).toBe('accept');
    }
    expect(source.submit(at(q), 'Cristiano Ronaldo', 1500).verdict.kind).not.toBe('accept');
  });

  it('a name two valid people share counts once, and the other’s full name still counts', () => {
    const q = clue('soccer_fc_barcelona|plays_for|inv|footballer');
    let run = at(q, 'free', 3);
    const first = source.submit(run, 'Cruyff', 1500);
    expect(first.verdict.kind).toBe('accept');
    run = first.run;
    expect(source.submit(run, 'Cruyff', 1500).verdict.kind).toBe('duplicate');
    const other = first.verdict.kind === 'accept' && g.entities.get(first.verdict.id)!.name === 'Johan Cruyff' ? 'Jordi Cruyff' : 'Johan Cruyff';
    expect(source.submit(run, other, 1500).verdict.kind).toBe('accept');
    expect(source.submit(at(q), 'Luis Suárez', 1500).verdict.kind).toBe('accept');
  });

  it('in a crowd round two spellings of one answer count once', () => {
    const q = broad('kg_drink');
    let run = at(q, 'free', 10);
    run = source.submit(run, 'Coca-Cola', 1500).run;
    expect(source.submit(run, 'Coke', 1500).verdict.kind).toBe('duplicate');
    run = source.submit(run, 'whisky', 1500).run;
    expect(source.submit(run, 'whiskey', 1500).verdict.kind).toBe('duplicate');
    run = source.submit(run, 'orange juice', 1500).run;
    expect(source.submit(run, 'OJ', 1500).verdict.kind).toBe('duplicate');
    expect(run.active?.got).toHaveLength(3);
  });
});

describe('free play: a live check that can’t answer is not a wrong answer', () => {
  const painter = () => at(broad('kg_painter'));

  it('a source that fails or times out says “couldn’t verify”, keeps the run, and the answer can be retried', async () => {
    const run = painter();
    const failing = (async () => { throw new TypeError('network down'); }) as unknown as typeof fetch;
    const first = await withFetch(failing, () => source.verify(run, 'Zqx Unknownpainter'));
    expect(first.status).toBe('unavailable');
    expect(run.over).toBeUndefined();
    const retried = await withFetch(wikidata('Q990001', 'Zqx Unknownpainter', true), () => source.verify(run, 'Zqx Unknownpainter'));
    expect(retried.status).toBe('match');
    const res = source.acceptExternal(run, retried.status === 'match' ? retried.answer : (undefined as never), 'Zqx Unknownpainter', 2000);
    expect(res.verdict.kind).toBe('accept');
  });

  it('a convincing wrong answer is refused by the clue’s own check, not by the name existing', async () => {
    const run = painter();
    expect(source.submit(run, 'Isaac Newton', 1500).verdict.kind).not.toBe('accept');
    const checked = await withFetch(wikidata('Q935', 'Isaac Newton', false), () => source.verify(run, 'Isaac Newton'));
    expect(checked.status).toBe('no-match');
    expect(run.over).toBeUndefined();
  });
});

describe('daily: deterministic, and judged from the bundled data alone', () => {
  const days = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));

  it('serves only clues the bundled data can judge', () => {
    for (const day of days) {
      let run = source.start({ mode: 'daily', seed: dailySeed(day), dateKey: day });
      for (let i = 0; i < 10 && run.active; i++) {
        const q = run.active.picked.question;
        expect(q.closed || bundledComplete(g, q) || hasFootballRoster(g, q) || ['started_at', 'scored_at'].includes(q.rel), `${day} ${q.text}`).toBe(true);
        expect(askableFor(g, q.subject, undefined, true)).toContainEqual(q);
        run = source.submit(run, g.entities.get(run.active.picked.viable[0])!.name, 2000).run;
      }
    }
  });

  it('is the same run for everyone on the same day', () => {
    for (const day of days.slice(0, 4)) {
      const a = source.start({ mode: 'daily', seed: dailySeed(day), dateKey: day });
      const b = source.start({ mode: 'daily', seed: dailySeed(day), dateKey: day });
      expect(a.active?.picked.question.id).toBe(b.active?.picked.question.id);
    }
  });

  it('never asks Wikidata', async () => {
    const run = at(broad('kg_painter'), 'daily');
    let wikidataCalls = 0;
    const counting = (async (input: URL | RequestInfo) => {
      if (/wikidata|wikipedia|qlever/.test(String(input))) wikidataCalls++;
      return Response.json({});
    }) as unknown as typeof fetch;
    expect(source.canVerify(run)).toBe(false);
    const checked = await withFetch(counting, () => source.verify(run, 'Zqx Unknownpainter'));
    expect(checked.status).toBe('no-match');
    expect(wikidataCalls).toBe(0);
    // Its answers are judged locally, the same as in free play.
    expect(source.submit(run, 'Pablo Picasso', 1500).verdict.kind).toBe('accept');
    expect(source.submit(run, 'Picasso', 1500).verdict.kind).toBe('accept');
  });
});
