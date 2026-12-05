import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import {
  alreadyReported, canReport, missingAnswer, newInstallId, recordReport, reportAnswer, reportConfig, reporterId, reportKey, reportMode,
  REPORTS_PER_HOUR, sendReport, type ReportLog,
} from '../src/engine/report';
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

describe('report an answer that should count', () => {
  const config = { url: 'https://x.supabase.co', key: 'sb_publishable_abc' };
  const report = { clueId: 'kg_drink|member_of|inv', guess: '  Kool-Aid ', mode: 'classic' as const, build: '0.1.0+abc1234' };
  const replying = (status: number, body: unknown, calls: [string, RequestInit][] = []) => (async (url: string, init: RequestInit) => {
    calls.push([url, init]);
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;

  it('files under the run’s mode', () => {
    expect(reportMode({ mode: 'daily' })).toBe('daily');
    expect(reportMode({ mode: 'free', crowd: true })).toBe('crazy');
    expect(reportMode({ mode: 'free' })).toBe('classic');
    expect(reportMode({ mode: 'free', multi: true } as never)).toBe('classic');
  });

  it('sends a hashed install id, never the id itself', async () => {
    const id = newInstallId();
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(newInstallId()).not.toBe(id);
    const hashed = await reporterId(id);
    expect(hashed).toMatch(/^[0-9a-f]{64}$/);
    expect(hashed).not.toBe(id);
    expect(await reporterId('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

    const calls: [string, RequestInit][] = [];
    expect(await reportAnswer(report, config, id, replying(200, 'ok', calls))).toBe('sent');
    const [url, init] = calls[0];
    expect(url).toBe('https://x.supabase.co/rest/v1/rpc/report_answer');
    expect(init).toMatchObject({ method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe('sb_publishable_abc');
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.parse(String(init.body))).toEqual({ p_clue: report.clueId, p_guess: 'Kool-Aid', p_mode: 'classic', p_build: '0.1.0+abc1234', p_reporter: hashed });
    expect(String(init.body)).not.toContain(id);
    await reportAnswer(report, { ...config, key: 'eyJhbGciOi' }, id, replying(200, 'ok', calls));
    expect((calls[1][1].headers as Record<string, string>).Authorization).toBe('Bearer eyJhbGciOi');
  });

  it('says what the server said', async () => {
    const id = newInstallId();
    expect(await reportAnswer(report, config, id, replying(200, 'duplicate'))).toBe('duplicate');
    expect(await reportAnswer(report, config, id, replying(200, 'rate_limited'))).toBe('rate_limited');
    expect(await reportAnswer(report, config, id, replying(200, 'invalid'))).toBe('failed');
    // The migration isn't applied: the function is missing.
    expect(await reportAnswer(report, config, id, replying(404, { code: 'PGRST202', message: 'Could not find the function' }))).toBe('unavailable');
    expect(await reportAnswer(report, config, id, replying(400, { code: 'PGRST202' }))).toBe('unavailable');
    expect(await reportAnswer(report, config, id, replying(401, { message: 'bad key' }))).toBe('failed');
    expect(await reportAnswer(report, config, id, replying(500, undefined))).toBe('failed');
    expect(await reportAnswer(report, config, id, (async () => { throw new TypeError('offline'); }) as unknown as typeof fetch)).toBe('failed');
    expect(await reportAnswer({ ...report, guess: '   ' }, config, id, replying(200, 'ok'))).toBe('failed');
  });

  it('limits itself on the device: once per clue and spelling, ten an hour', () => {
    const now = 1_800_000_000_000;
    const k = reportKey('kg_drink|member_of|inv', 'Kool-Aid');
    expect(reportKey('kg_drink|member_of|inv', ' kool aid ')).toBe(k);
    expect(reportKey('kg_dish|member_of|inv', 'Kool-Aid')).not.toBe(k);
    let log: ReportLog = [];
    expect(canReport(log, now, k)).toBe(true);
    log = recordReport(log, now, k);
    expect(alreadyReported(log, k)).toBe(true);
    expect(canReport(log, now + 1, k)).toBe(false);
    expect(canReport(log, now + 86_400_000, k)).toBe(false);
    for (let i = 1; i < REPORTS_PER_HOUR; i++) log = recordReport(log, now + i, reportKey(`clue${i}|member_of|inv`, 'x'));
    expect(canReport(log, now + 60_000, reportKey('other|member_of|inv', 'x'))).toBe(false);
    // An hour after the first ones, there is room again.
    expect(canReport(log, now + 3_600_000 + REPORTS_PER_HOUR, reportKey('other|member_of|inv', 'x'))).toBe(true);
    // The log stays bounded.
    for (let i = 0; i < 1000; i++) log = recordReport(log, now + i, `k${i}`);
    expect(log.length).toBeLessThanOrEqual(300);
  });
});
