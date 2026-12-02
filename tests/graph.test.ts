import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import { mulberry32 } from '../src/engine/rng';
import { questionsFor } from '../src/engine/questions';
import { allModules, STARTERS } from '../src/graph/index';
import { checkModules } from '../src/graph/validate';
import { g } from './helpers';

describe('graph integrity', () => {
  it('has no dangling ids, unknown relations or type mismatches', () => {
    const errors = checkModules(allModules()).filter((i) => i.level === 'error');
    expect(errors.map((e) => e.msg)).toEqual([]);
  });

  it('every starter exists and opens with an accessible question', () => {
    for (const s of STARTERS) {
      expect(g.entities.has(s), s).toBe(true);
      expect(questionsFor(g, s).length, s).toBeGreaterThan(0);
      const run = startRun(g, { mode: 'free', seed: `START-${s}`, starters: [s] });
      expect(run.active!.tier.index).toBe(0);
    }
  });

  it('generated questions read cleanly', () => {
    for (const id of g.entities.keys()) {
      for (const q of questionsFor(g, id)) {
        expect(q.text, q.id).not.toMatch(/\.\.$|\?\.$|undefined|present-day the |what is now the the|\s{2}/);
        expect(q.text.charAt(0), q.id).toMatch(/[A-Z0-9*"']/);
      }
    }
  });

  it('merges Wikidata people into their curated entries', () => {
    const names = [...g.entities.values()].filter((e) => e.type === 'person').map((e) => e.name);
    for (const n of ['Henri Becquerel', 'Fyodor Dostoevsky', 'Dennis Ritchie', 'Baruch Spinoza']) {
      expect(names.filter((x) => x === n), n).toHaveLength(1);
    }
    expect(g.entities.has('becquerel') && g.entities.has('spinoza')).toBe(true);
    expect([...g.entities.values()].some((e) => /^(Benedictus de Spinoza|Antoine Henri Becquerel)$/.test(e.name))).toBe(false);
  });

  it('renders common nouns in lower case mid-sentence', () => {
    const t = (id: string) => questionsFor(g, id).map((x) => x.text).join(' ');
    expect(t('penicillin')).toMatch(/Who discovered penicillin\?/);
    expect(t('kangaroo')).toMatch(/where the kangaroo is native/);
    expect(t('tesla_coil')).toMatch(/the Tesla coil/);
  });

  it('an oracle player can usually go 30+ deep', () => {
    const N = 300;
    let deep = 0;
    for (let i = 0; i < N; i++) {
      const rng = mulberry32(i * 31 + 7);
      let run: Run = startRun(g, { mode: 'free', seed: `ORACLE-${i}`, starters: STARTERS });
      while (run.active && run.chain.length < 30) {
        const pool = run.active.picked.viable;
        const ans = pool[Math.floor(rng() * pool.length)];
        const res = submit(g, run, g.entities.get(ans)!.name, 3000);
        expect(res.verdict.kind, `oracle answer ${ans} for ${run.active.picked.question.id}`).toBe('accept');
        run = res.run;
      }
      if (run.chain.length >= 30) deep++;
    }
    expect(deep / N).toBeGreaterThanOrEqual(0.95);
  }, 60_000);
});
