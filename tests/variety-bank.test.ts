import { describe, expect, it } from 'vitest';
import { startRun, clueHash, type StartOptions } from '../src/engine/game';
import { judge } from '../src/engine/matcher';
import { askableFor, explain } from '../src/engine/questions';
import { varietyBank } from '../src/engine/variety-bank';
import { g } from './helpers';

describe('regular-run question expansion', () => {
  it('adds closed clues with unique prompts, gradeable answers and explanations', () => {
    const prompts = new Set<string>();
    const bank = [...varietyBank(g).values()].flat();
    expect(bank.length).toBeGreaterThan(60);
    expect(new Set(bank.map((q) => q.domain)).size).toBeGreaterThanOrEqual(8);
    for (const q of bank) {
      expect(prompts.has(q.text), q.text).toBe(false);
      prompts.add(q.text);
      expect(q.closed).toBe(true);
      expect(askableFor(g, q.subject).some((old) => old.id === q.id || old.text === q.text), q.text).toBe(false);
      for (const answer of q.answers) {
        const hit = judge(g, q, g.entities.get(answer)!.name, new Set());
        expect(hit, q.text).toMatchObject({ kind: 'accept', id: answer });
        expect(explain(g, q, answer)).toBe(q.explanation);
      }
    }
  });
  it('accepts a shared link whose opener came from the new bank', () => {
    const q = varietyBank(g).get('solar_system')!.find((clue) => clue.answers[0] === 'mars_planet')!;
    const run = startRun(g, { mode: 'free', seed: 'new-bank', challenge: 'linked',
      opening: { subject: q.subject, qhash: clueHash(q.id) } });
    expect(run.active?.picked.question.id).toBe(q.id);
    expect(run.expandedVariety).toBeUndefined();
  });
  it('does not enable the bank in Daily, Crazy or old shared challenges', () => {
    const modes: StartOptions[] = [
      { mode: 'daily', seed: 'DAILY-2026-12-08' },
      { mode: 'free', crowd: true, seed: 'GOLDEN-1' },
      { mode: 'free', roguelike: true, seed: 'shared', challenge: 'shared' },
    ];
    for (const opts of modes) expect(startRun(g, { ...opts, expandedVariety: true })).toEqual(startRun(g, opts));
  });
});
