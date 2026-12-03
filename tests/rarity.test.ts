import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import { askableFor } from '../src/engine/questions';
import { fameFromLinks, rarity, rarityLabel, rarityTotal } from '../src/engine/rarity';
import { scorecard } from '../src/engine/share';
import { g } from './helpers';

const fame = (id: string) => g.entities.get(id)!.fame;
// A long open list with a spread of fame: the best- and least-known answers.
const list = [...g.entities.keys()]
  .filter((id) => g.entities.get(id)!.fame >= 4)
  .flatMap((id) => askableFor(g, id))
  .find((q) => !q.closed && q.answers.length >= 30 && new Set(q.answers.map(fame)).size >= 4)!;
const byFame = [...list.answers].sort((a, b) => fame(b) - fame(a));

describe('rarity', () => {
  it('scores the best-known answer low and the least-known high', () => {
    const top = rarity(g, list, byFame[0]);
    const deep = rarity(g, list, byFame[byFame.length - 1]);
    expect(top.points).toBeLessThanOrEqual(30);
    expect(deep.points).toBeGreaterThanOrEqual(70);
    expect(top.label).toBe(rarityLabel(top.points));
  });

  it('stays between 10 and 100, in steps of 5', () => {
    for (const id of list.answers) {
      const { points } = rarity(g, list, id);
      expect(points).toBeGreaterThanOrEqual(10);
      expect(points).toBeLessThanOrEqual(100);
      expect(points % 5).toBe(0);
    }
  });

  it('gives every answer to a short list the minimum', () => {
    const short = { ...list, answers: list.answers.slice(0, 3) };
    expect(rarity(g, short, short.answers[2]).points).toBe(10);
  });

  it('rates a live-checked answer by how many Wikipedias cover it', () => {
    expect(fameFromLinks(300)).toBe(5);
    expect(fameFromLinks(3)).toBe(1);
    expect(rarity(g, list, 'ext_Q1', { fame: 1 }).points).toBeGreaterThan(rarity(g, list, 'ext_Q1', { fame: 5 }).points);
  });

  it('adds points to each link, the run total and the scorecard', () => {
    let run: Run = startRun(g, { mode: 'free', seed: 'RARITY-1' });
    for (let i = 0; i < 4 && run.active; i++) {
      const p = run.active.picked;
      run = submit(g, run, g.entities.get(p.viable[0])!.name, 2000).run;
    }
    expect(run.chain.length).toBeGreaterThan(0);
    for (const l of run.chain) expect(l.points).toBeGreaterThanOrEqual(10);
    expect(scorecard(run)).toContain(`RARITY ${rarityTotal(run.chain)}`);
  });

  it('leaves the scorecard of a run saved before rarity alone', () => {
    let run: Run = startRun(g, { mode: 'free', seed: 'RARITY-2' });
    run = submit(g, run, g.entities.get(run.active!.picked.viable[0])!.name, 2000).run;
    const old = { ...run, chain: run.chain.map(({ points: _, ...l }) => l) };
    expect(scorecard(old)).not.toContain('RARITY');
  });
});
