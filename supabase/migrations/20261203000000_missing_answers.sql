-- Answers players say the game wrongly refused ("Report a missing answer" on the results page).
-- Players can only add reports: nobody can read, change or delete them with the public key.
-- Review them in the Supabase dashboard (Table Editor) and set status when done.

create table public.missing_answers (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- The question as the game asked it.
  question_id text not null check (char_length(question_id) between 1 and 300),
  question text not null check (char_length(question) between 1 and 500),
  -- What the player says should count.
  answer text not null check (char_length(answer) between 1 and 120),
  -- The archive item the game took the typed answer for, if any (why it said "wrong").
  matched text check (char_length(matched) <= 200),
  reason text not null check (reason in ('wrong', 'timeout')),
  mode text not null check (mode in ('free', 'daily')),
  difficulty text check (char_length(difficulty) <= 20),
  seed text check (char_length(seed) <= 80),
  status text not null default 'new' check (status in ('new', 'added', 'rejected'))
);

alter table public.missing_answers enable row level security;

-- Anyone may file a report, always as new; there is no policy to read, update or delete.
create policy "players can report missing answers"
  on public.missing_answers for insert
  to anon, authenticated
  with check (status = 'new');

revoke all on public.missing_answers from anon, authenticated;
grant insert (question_id, question, answer, matched, reason, mode, difficulty, seed)
  on public.missing_answers to anon, authenticated;
