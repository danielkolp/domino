import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import { missingAnswer, reportConfig, sendReport } from '../src/engine/report';
import { g } from './helpers';

/** A run that ended on a wrong answer. */
function brokenRun(): Run {
  let run: Run = startRun(g, { mode: 'free', seed: 'REPORT-1', difficulty: 'classic' });
  for (let i = 0; i < 40 && run.active; i++) {
    const q = run.active.picked.question;
    // A known thing that isn't an answer, so the archive can call it wrong.
    const other = [...g.entities.values()].find((e) => e.type === g.entities.get(q.answers[0])!.type && !q.answers.includes(e.id) && e.fame >= 4);
    const next = submit(g, run, other!.name, 2000).run;
    if (next.over) return next;
    run = submit(g, run, g.entities.get(run.active.picked.viable[0])!.name, 2000).run;
  }
  throw new Error('no wrong answer found');
}

describe('report a missing answer', () => {
  it('is hidden until Supabase is configured', () => {
    expect(reportConfig({})).toBeNull();
    expect(reportConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co/', VITE_SUPABASE_ANON_KEY: 'k' })).toEqual({ url: 'https://x.supabase.co', key: 'k' });
  });

  it('describes the question that ended the run, without the asterisks', () => {
    const run = brokenRun();
    const report = missingAnswer(run, '  My Answer  ', 'Something Else')!;
    expect(report).toMatchObject({ answer: 'My Answer', matched: 'Something Else', reason: 'wrong', mode: 'free', seed: 'REPORT-1' });
    expect(report.question_id).toBe(run.over!.question!.id);
    expect(report.question).not.toContain('*');
    expect(missingAnswer(run, '   ')).toBeNull();
  });

  it('posts to the reports table and reports success', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const ok = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const report = missingAnswer(brokenRun(), 'x')!;
    expect(await sendReport(report, { url: 'https://x.supabase.co', key: 'sb_publishable_abc' }, ok)).toBe(true);
    expect(calls[0].url).toBe('https://x.supabase.co/rest/v1/missing_answers');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.apikey).toBe('sb_publishable_abc');
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.parse(String(calls[0].init.body))).toEqual(report);
    // A legacy anon key (a JWT) goes in Authorization too.
    await sendReport(report, { url: 'https://x.supabase.co', key: 'eyJhbGciOi' }, ok);
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe('Bearer eyJhbGciOi');
  });

  it('reports failure when Supabase refuses or is unreachable', async () => {
    const report = missingAnswer(brokenRun(), 'x')!;
    const config = { url: 'https://x.supabase.co', key: 'k' };
    expect(await sendReport(report, config, (async () => new Response('{}', { status: 401 })) as unknown as typeof fetch)).toBe(false);
    expect(await sendReport(report, config, (async () => { throw new TypeError('offline'); }) as unknown as typeof fetch)).toBe(false);
  });
});
