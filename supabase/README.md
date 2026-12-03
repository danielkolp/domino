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
