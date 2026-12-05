/**
 * Review "This should count" reports (supabase/migrations/…_answer_reports.sql).
 *
 *   npx tsx scripts/review/reports.ts list [--status new|approved|rejected|duplicate|all] [--limit 50]
 *   npx tsx scripts/review/reports.ts import <export.csv> [--status new|all]
 *   npx tsx scripts/review/reports.ts approve <reportId> (--answer <entityId> | --new "Name") [--alias text] [--fame 1-3] [--note text]
 *   npx tsx scripts/review/reports.ts approve --clue <clueId> --guess <text> (--answer <entityId> | --new "Name") [--alias text]
 *   npx tsx scripts/review/reports.ts reject <reportId> [--note text]
 *
 * list, reject and approve <reportId> read SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from this
 * shell only (never from a .env file, never VITE_*). Without a key, export the table from the
 * dashboard (Table Editor -> answer_reports -> Export CSV), `import` it, and approve with
 * --clue/--guess; then set the row's status in the dashboard.
 *
 * Approving appends to src/knowledge/approved-answers.json (commit it; it ships with the next
 * build). Every approval is a command someone typed: nothing is approved automatically.
 */
import { readFileSync } from 'node:fs';
import { getGraph } from '../../src/graph/index';
import { judge } from '../../src/engine/matcher';
import {
  APPROVED_FILE, addApproval, clueById, describeVerdict, fetchReports, markReport, parseArgs, readApproved, reportLines, reportsFromCsv,
  serviceFromEnv, writeApproved, type Service,
} from './lib';

const USAGE = readFileSync(new URL(import.meta.url), 'utf8').split('*/')[0].replace(/^\/\*\*\n?/, '').replace(/^ \* ?/gm, '');

function service(): Service {
  const s = serviceFromEnv(process.env);
  if ('error' in s) {
    console.error(s.error);
    process.exit(2);
  }
  return s;
}

const today = () => new Date().toISOString().slice(0, 10);

async function main() {
  const { positional: [command, arg], flags } = parseArgs(process.argv.slice(2));
  const file = flags.file ?? APPROVED_FILE;

  if (command === 'list') {
    const rows = await fetchReports(service(), { status: flags.status ?? 'new', limit: Number(flags.limit ?? 50) });
    const g = getGraph();
    console.log(rows.length ? reportLines(g, rows).join('\n\n') : 'No reports.');
    return;
  }

  if (command === 'import') {
    if (!arg) throw new Error('import <export.csv>');
    const status = flags.status ?? 'new';
    const rows = reportsFromCsv(readFileSync(arg, 'utf8')).filter((r) => status === 'all' || r.status === status);
    const g = getGraph();
    console.log(rows.length ? reportLines(g, rows).join('\n\n') : 'No reports.');
    console.log(`\n${rows.length} report groups. Approve with: approve --clue <clueId> --guess "<guess>" (--answer <entityId> | --new "Name")`);
    return;
  }

  if (command === 'approve') {
    let clueId = flags.clue;
    let guess = flags.guess;
    let reportId: number | undefined;
    let s: Service | undefined;
    if (arg) {
      reportId = Number(arg);
      if (!Number.isInteger(reportId)) throw new Error(`Not a report id: ${arg}`);
      s = service();
      const [row] = await fetchReports(s, { id: reportId });
      if (!row) throw new Error(`No report #${reportId}.`);
      clueId = row.clue_id;
      guess ??= row.sample_guess;
    }
    if (!clueId || !guess) throw new Error('approve <reportId> or approve --clue <clueId> --guess <text>');
    const g = getGraph();
    const clue = clueById(g, clueId);
    if (clue) console.log(`${clue.text.replace(/\*/g, '')}\n"${guess}" today: ${describeVerdict(g, judge(g, clue, guess, new Set()))}`);
    const fame = flags.fame !== undefined ? Number(flags.fame) : undefined;
    const { list, entry } = addApproval(g, readApproved(file), {
      clueId, guess, answer: flags.answer, newName: flags.new, alias: flags.alias, fame, note: flags.note, date: today(),
    });
    writeApproved(file, list);
    console.log(`Added to ${file}:\n  ${JSON.stringify(entry)}`);
    if (s && reportId !== undefined) {
      await markReport(s, reportId, 'approved', entry.newAnswer ? `new ${entry.newAnswer.id} (${entry.newAnswer.name})` : `answer ${entry.answer}`);
      console.log(`Report #${reportId} marked approved.`);
    } else console.log('Set the report\'s status to approved in the dashboard (no service key in this shell).');
    console.log('Run `npx vitest run tests/approved-answers.test.ts`, then commit the file.');
    return;
  }

  if (command === 'reject') {
    const id = Number(arg);
    if (!Number.isInteger(id)) throw new Error('reject <reportId>');
    await markReport(service(), id, 'rejected', flags.note ?? 'rejected');
    console.log(`Report #${id} marked rejected.`);
    return;
  }

  console.log(USAGE);
  if (command && command !== 'help') process.exit(1);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
