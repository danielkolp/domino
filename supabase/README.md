# Missing-answer reports

After a run ends, the results page offers **Report a missing answer**: the player
sends the question and the answer they think should have counted. Reports go to
a Supabase table. Until the two settings below are set, the button is hidden.

## Set it up

1. Create a project at [supabase.com](https://supabase.com) (the free plan is plenty).
2. In the project, open **SQL Editor**, paste
   [`migrations/20261203000000_missing_answers.sql`](migrations/20261203000000_missing_answers.sql) and run it.
   It creates `missing_answers`, which the public key can add to but not read, change or delete.
3. In **Project Settings → API** (or **API Keys**), copy the **Project URL** and the public key:
   the **publishable** key (`sb_publishable_…`) or, on older projects, the **anon** key.
   Never use the secret or `service_role` key here.
4. Locally, put them in `.env.local` (git ignores it) and restart `npm run dev`:

   ```
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_…
   ```

5. The published site uses the `domino` project (`wuosofiuslexvrdtsysi`), named in
   `.github/workflows/pages.yml`. To point it elsewhere, set `SUPABASE_URL` and
   `SUPABASE_ANON_KEY` under **Settings → Secrets and variables → Actions → Variables**
   in the GitHub repository; they override the workflow's defaults.

## Review reports

Open **Table Editor → missing_answers**. Each row has the question, the answer,
what the game took it for (`matched`, when it called the answer wrong), why the
run ended, and the seed or daily date. Set `status` to `added` or `rejected` once
you've dealt with it. A good answer usually means a missing alias or a thin list:
see `npm run report:banks` in the main README.

## What is sent

Only the question, the typed answer, the matched item's name, the run's mode,
difficulty and seed. No account, name, IP-derived data or anything else from the
player's device (Supabase's own request logs aside).

---

# Answer reports ("This should count") and Classic boards

Two more migrations, applied to the published site's project. For a new project, apply them in the
Supabase **SQL Editor**, in this order, after the three above (paste each file and run it):

1. [`migrations/20261206000000_answer_reports.sql`](migrations/20261206000000_answer_reports.sql):
   `answer_reports` (one row per clue and normalised guess, with a count of distinct reporters,
   the modes and builds it came from, and a review `status`), `answer_report_hits` (who reported
   which group, so one reporter counts once) and `answer_report_rate` (recent calls, for the limits).
   Row level security is on with no policies, and the public key has no rights on these tables:
   it can only call `report_answer(p_clue, p_guess, p_mode, p_build, p_reporter)`, a
   `security definer` function with an empty `search_path` that checks every argument,
   normalises the guess itself and returns `ok`, `duplicate`, `rate_limited` or `invalid`.
2. [`migrations/20261206010000_classic_scores.sql`](migrations/20261206010000_classic_scores.sql):
   `classic_scores` and the `classic_best` view (each name's best run per board, by Score, then
   chain length, then average time). Same rules as `leaderboard`: anyone can add and read, nobody
   can change or delete with the public key. `leaderboard` itself is untouched.

Both are tested locally against a real Postgres (PGlite) in `tests/answer-reports.sql.test.ts`,
with Supabase's roles and default grants: `npx vitest run tests/answer-reports.sql.test.ts`.

To undo either, drop what it created (`drop function public.report_answer(text, text, text, text, text);
drop table public.answer_report_rate, public.answer_report_hits, public.answer_reports;` or
`drop view public.classic_best; drop table public.classic_scores;`).

## Limits on reports

- **20 calls per reporter per hour** and **500 calls in any 10 minutes for everyone** (server).
  A repeat of the same clue and guess by the same reporter is `duplicate` and still counts towards the limit.
- **One report per clue and spelling, 10 an hour** on the device itself (`canReport` in
  `src/engine/report.ts`), before anything is sent.
- A reporter is the SHA-256 of a random id the device makes up and keeps in local storage. It is
  pseudonymous and resettable (clear storage, private window, another device), so the per-reporter
  limits and the "one reporter counts once" rule are best effort. The global cap is the real
  ceiling. No IP address, name or email is stored.
- Guesses are at most 120 characters, clue ids 300, builds 40 (`[0-9A-Za-z.+_-]`), and the mode is
  `classic`, `daily` or `crazy`.

## Reviewing reports

`scripts/review/reports.ts` runs on your machine. For `list`, `reject` and `approve <id>` it needs
the project URL and the **service role** (or secret) key **in the shell**, never in a `.env` file
and never in a `VITE_` variable (those are built into the public site; the script refuses to run
if one holds the key):

```sh
export SUPABASE_URL=https://<project>.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=...          # Project Settings → API keys; keep it out of files
npx tsx scripts/review/reports.ts list                     # new reports, most reported first
npx tsx scripts/review/reports.ts list --status all --limit 100
npx tsx scripts/review/reports.ts approve 12 --answer wd_Q2813            # counts as an archive entity
npx tsx scripts/review/reports.ts approve 13 --new "Diet Pepsi" --fame 3  # a new answer, for that clue only
npx tsx scripts/review/reports.ts approve 14 --new "Diet Pepsi" --alias "Pepsi Diet"  # same answer, another spelling
npx tsx scripts/review/reports.ts reject 15 --note "not a drink"
```

`list` shows the clue rebuilt from the archive, the guess, and what the game says about it today
(a guess a later build already accepts shows `accepted now`; mark it `duplicate` in the dashboard).

Without a key: in the dashboard, **Table Editor → answer_reports → Export → CSV**, then

```sh
npx tsx scripts/review/reports.ts import answer_reports.csv
npx tsx scripts/review/reports.ts approve --clue "kg_drink|member_of|inv" --guess "Diet Pepsi" --new "Diet Pepsi"
```

and set the row's `status` to `approved` (and `resolution`) in the dashboard.

`approve` appends one line to `src/knowledge/approved-answers.json`; nothing is ever approved
automatically. Check and ship it with `npx vitest run tests/approved-answers.test.ts`, then commit.
An approval counts for that one clue only (in Daily too, the same for everyone on a build). It
never changes the clue's answer list, so which clues are picked, their difficulty and the Daily
sequence stay the same. A new answer becomes an archive item with no links (fame 1-3, default 2):
it can be shown and scored, but the chain moves on to a fresh topic after it. Spellings of one
answer share its id, so Crazy counts them once.

## Classic boards: `VITE_CLASSIC_BOARDS`

Classic runs (free play with routes and multipliers) are ranked by Score on `classic:<topic>:<difficulty>:<single|several>`
boards. Until the boards are switched on, **a Classic run can't be added to any board** (it is
never sent to the old `leaderboard`), challenge runs never are, and the old boards stay readable.
Daily and Crazy keep using `leaderboard` exactly as before.

They are on for the published site. To switch them on elsewhere:

1. Apply `20261206010000_classic_scores.sql` (above).
2. Locally: add `VITE_CLASSIC_BOARDS=1` to `.env.local` and restart `npm run dev`.
3. The published site: `.github/workflows/pages.yml` passes `VITE_CLASSIC_BOARDS` from the
   repository variable `CLASSIC_BOARDS`, on when unset. Set **Settings → Secrets and variables →
   Actions → Variables → `CLASSIC_BOARDS` = `0`** and deploy to switch them off. When on, the game
   still checks the table exists (`classicAvailable`) before offering to add a run.

## Trying it locally without the real project

```sh
npx tsx scripts/dev/mock-supabase.ts          # in-memory stand-in on http://127.0.0.1:54399
VITE_SUPABASE_URL=http://127.0.0.1:54399 VITE_SUPABASE_ANON_KEY=sb_publishable_mock VITE_CLASSIC_BOARDS=1 npm run dev
curl "http://127.0.0.1:54399/__mock?report=rate_limited"   # or missing, duplicate, invalid, error, ok
curl "http://127.0.0.1:54399/__mock?classic=missing"       # as before the Classic migration
```

Variables set in the shell win over `.env.local`, so the real project isn't contacted.
