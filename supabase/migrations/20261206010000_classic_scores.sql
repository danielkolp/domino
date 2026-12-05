-- Classic boards: free play with routes, Ricochet and multipliers, ranked by Score.
-- Kept apart from public.leaderboard, whose boards rank chain length under the old rules,
-- so runs scored differently never share a board. Daily and Crazy stay on public.leaderboard.
-- Anyone can add a run and read the boards; nobody can change or delete one with the public key.
-- Remove a bad entry in the Supabase dashboard (Table Editor).
--
-- A board is one set of rules:
--   classic:<topic>:<difficulty>:<answers>   e.g. classic:mixed:classic:single

create table public.classic_scores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  board text not null check (board ~ '^classic:[a-z_]{2,20}:[a-z]{2,20}:(single|several)$'),
  name text not null check (char_length(btrim(name)) between 1 and 20 and name = btrim(name)),
  -- Score (rarity points times each answer's multiplier), then chain length, then average time.
  score int not null check (score between 0 and 300000),
  chain int not null check (chain between 1 and 1000),
  -- Rarity points before multipliers.
  points int not null default 0 check (points between 0 and 100000),
  avg_ms int not null check (avg_ms between 0 and 600000),
  -- The chain, so a run can be checked by eye.
  answers text[] not null check (cardinality(answers) between 1 and 1000),
  -- The game build that played it ("0.1.0+e40c451").
  build text check (char_length(build) <= 40),
  -- At most 100 rarity points an answer, times at most 3.
  check (score <= chain * 300),
  check (points <= chain * 100),
  check (cardinality(answers) = chain)
);

create index classic_scores_rank on public.classic_scores (board, score desc, chain desc, avg_ms);

alter table public.classic_scores enable row level security;

create policy "players can add classic runs" on public.classic_scores for insert to anon, authenticated with check (true);
create policy "anyone can read the classic boards" on public.classic_scores for select to anon, authenticated using (true);

revoke all on public.classic_scores from public, anon, authenticated;
revoke all on sequence public.classic_scores_id_seq from public, anon, authenticated;
grant insert (board, name, score, chain, points, avg_ms, answers, build) on public.classic_scores to anon, authenticated;
grant select on public.classic_scores to anon, authenticated;

-- Each name's best run on each board, so one player can't fill a board.
create view public.classic_best with (security_invoker = true) as
select distinct on (board, lower(name)) id, created_at, board, name, score, chain, points, avg_ms
from public.classic_scores
order by board, lower(name), score desc, chain desc, avg_ms, created_at;

revoke all on public.classic_best from public, anon, authenticated;
grant select on public.classic_best to anon, authenticated;
