-- Leaderboard: players add a finished run under a name of their choosing.
-- Anyone can add a run and read the boards; nobody can change or delete one with the public key.
-- Remove a bad entry in the Supabase dashboard (Table Editor).
--
-- A board is one set of rules, so runs on it are comparable:
--   daily:2026-12-04                     one day's Daily challenge
--   free:<topic>:<difficulty>:<answers>  free play, e.g. free:mixed:classic:single

create table public.leaderboard (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  board text not null check (board ~ '^(daily:\d{4}-\d{2}-\d{2}|free:[a-z_]{2,20}:[a-z]{2,20}:(single|several|crazy))$'),
  name text not null check (char_length(btrim(name)) between 1 and 20 and name = btrim(name)),
  -- Answers in the chain, then rarity points, then average seconds per answer: higher, higher, lower.
  score int not null check (score between 1 and 1000),
  points int not null default 0 check (points between 0 and 100000),
  avg_ms int not null check (avg_ms between 0 and 600000),
  -- The chain, so a run can be checked by eye.
  answers text[] not null check (cardinality(answers) between 1 and 1000)
);

create index leaderboard_rank on public.leaderboard (board, score desc, points desc, avg_ms);

alter table public.leaderboard enable row level security;

create policy "players can add runs" on public.leaderboard for insert to anon, authenticated with check (true);
create policy "anyone can read the boards" on public.leaderboard for select to anon, authenticated using (true);

revoke all on public.leaderboard from anon, authenticated;
grant insert (board, name, score, points, avg_ms, answers) on public.leaderboard to anon, authenticated;
grant select on public.leaderboard to anon, authenticated;

-- Each name's best run on each board, so one player can't fill a board.
create view public.leaderboard_best with (security_invoker = true) as
select distinct on (board, lower(name)) id, created_at, board, name, score, points, avg_ms
from public.leaderboard
order by board, lower(name), score desc, points desc, avg_ms, created_at;

grant select on public.leaderboard_best to anon, authenticated;
