-- Players are no longer limited in how many answers they can report (was 20 an hour each, and
-- 500 per 10 minutes for everyone). One flood guard remains: 5000 calls in 10 minutes overall.
-- Replaces the function from 20261206000000_answer_reports.sql; grants are unchanged.

create or replace function public.report_answer(p_clue text, p_guess text, p_mode text, p_build text, p_reporter text)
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

  -- No limit per player. Only a flood guard for the whole table, far above anything people tap:
  -- the public key is in the page, so without one a script could fill the database.
  delete from public.answer_report_rate where at < pg_catalog.now() - interval '1 hour';
  if (select pg_catalog.count(*) from public.answer_report_rate
      where at > pg_catalog.now() - interval '10 minutes') >= 5000 then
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
