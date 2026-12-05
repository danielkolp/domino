-- "This should count": players report an answer the game couldn't verify.
-- Reports are grouped by clue and normalised guess, so "Kool-Aid", "kool aid" and "KOOL AID!"
-- are one row with a count. The public key can do one thing: call report_answer(). It can't
-- read, add to, change or delete any table here directly.
-- Review with `npx tsx scripts/review/reports.ts list` (service key from the shell) or in the
-- dashboard; approving writes src/knowledge/approved-answers.json. Nothing is accepted automatically.
--
-- No IP address, name or email is stored. A reporter is the SHA-256 of a random id the
-- player's device made up (resettable, so the per-reporter limits are best effort).

create table public.answer_reports (
  id bigint generated always as identity primary key,
  -- The clue as the game knows it ("kg_drink|member_of|inv").
  clue_id text not null check (char_length(clue_id) between 1 and 300),
  -- Lower case, no spaces or punctuation: what groups the spellings.
  norm_guess text not null check (char_length(norm_guess) between 1 and 120),
  -- The first spelling reported, as typed.
  sample_guess text not null check (char_length(sample_guess) between 1 and 120),
  modes text[] not null default '{}' check (modes <@ array['classic', 'daily', 'crazy']),
  -- Builds it was reported from (the first 20).
  builds text[] not null default '{}' check (cardinality(builds) <= 20),
  -- Distinct reporters.
  reports int not null default 0 check (reports >= 0),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'approved', 'rejected', 'duplicate')),
  -- What was done: the approved entity, or why not.
  resolution text check (char_length(resolution) <= 500),
  unique (clue_id, norm_guess)
);

create index answer_reports_queue on public.answer_reports (status, reports desc, last_seen desc);

-- Who reported what, so one reporter counts once per group.
create table public.answer_report_hits (
  report_id bigint not null references public.answer_reports (id) on delete cascade,
  reporter text not null check (reporter ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  primary key (report_id, reporter)
);

-- Recent calls, for the rate limits. Rows older than an hour are cleared as calls come in.
create table public.answer_report_rate (
  id bigint generated always as identity primary key,
  reporter text not null check (reporter ~ '^[0-9a-f]{64}$'),
  at timestamptz not null default now()
);

create index answer_report_rate_reporter on public.answer_report_rate (reporter, at);
create index answer_report_rate_at on public.answer_report_rate (at);

-- Row level security with no policies: only the owner (and the service key) can touch the rows.
alter table public.answer_reports enable row level security;
alter table public.answer_report_hits enable row level security;
alter table public.answer_report_rate enable row level security;

-- Supabase grants new tables to anon and authenticated by default; take that back.
revoke all on public.answer_reports, public.answer_report_hits, public.answer_report_rate from public, anon, authenticated;
revoke all on sequence public.answer_reports_id_seq, public.answer_report_rate_id_seq from public, anon, authenticated;

-- The only way in for players. Runs as its owner (security definer), so:
--  * search_path is empty and every name is schema-qualified, so nothing a caller creates can stand in;
--  * every argument is checked here, and the guess is normalised here, not trusted from the client;
--  * it returns only a status word, never data.
-- Returns 'ok' (counted), 'duplicate' (this reporter already reported this guess for this clue),
-- 'rate_limited' (20 calls per reporter per hour, 500 calls in 10 minutes overall) or 'invalid'.
create function public.report_answer(p_clue text, p_guess text, p_mode text, p_build text, p_reporter text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_guess text;
  v_norm text;
  v_id bigint;
  v_new int;
begin
  if p_clue is null or p_guess is null or p_mode is null or p_build is null or p_reporter is null then
    return 'invalid';
  end if;
  v_guess := pg_catalog.btrim(pg_catalog.regexp_replace(p_guess, '[[:space:][:cntrl:]]+', ' ', 'g'));
  if pg_catalog.char_length(p_clue) not between 1 and 300
    or p_clue ~ '[[:cntrl:]]'
    or pg_catalog.char_length(v_guess) not between 1 and 120
    or p_mode not in ('classic', 'daily', 'crazy')
    or p_build !~ '^[0-9A-Za-z.+_-]{1,40}$'
    or p_reporter !~ '^[0-9a-f]{64}$' then
    return 'invalid';
  end if;

  -- Same idea as the game's key(): case, spacing, punctuation and a leading article don't matter.
  v_norm := pg_catalog.lower(pg_catalog.normalize(v_guess, 'NFKC'));
  v_norm := pg_catalog.regexp_replace(v_norm, '^(the|a|an) ', '');
  v_norm := pg_catalog.replace(v_norm, '&', 'and');
  v_norm := pg_catalog.regexp_replace(v_norm, '[[:space:][:punct:]’‘“”–—…·]+', '', 'g');
  if pg_catalog.char_length(v_norm) not between 1 and 120 then
    return 'invalid';
  end if;

  -- One reporter at a time, so their count can't be raced past.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_reporter, 0));
  delete from public.answer_report_rate where at < pg_catalog.now() - interval '1 hour';
  if (select pg_catalog.count(*) from public.answer_report_rate
      where reporter = p_reporter and at > pg_catalog.now() - interval '1 hour') >= 20
    or (select pg_catalog.count(*) from public.answer_report_rate
      where at > pg_catalog.now() - interval '10 minutes') >= 500 then
    return 'rate_limited';
  end if;
  insert into public.answer_report_rate (reporter) values (p_reporter);

  insert into public.answer_reports (clue_id, norm_guess, sample_guess)
  values (p_clue, v_norm, v_guess)
  on conflict (clue_id, norm_guess) do update set clue_id = excluded.clue_id
  returning id into v_id;

  insert into public.answer_report_hits (report_id, reporter) values (v_id, p_reporter)
  on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then
    return 'duplicate';
  end if;

  update public.answer_reports set
    reports = reports + 1,
    last_seen = pg_catalog.now(),
    modes = case when p_mode = any (modes) then modes else pg_catalog.array_append(modes, p_mode) end,
    builds = case when p_build = any (builds) or pg_catalog.cardinality(builds) >= 20 then builds
      else pg_catalog.array_append(builds, p_build) end
  where id = v_id;
  return 'ok';
end;
$$;

revoke all on function public.report_answer(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.report_answer(text, text, text, text, text) to anon, authenticated;
