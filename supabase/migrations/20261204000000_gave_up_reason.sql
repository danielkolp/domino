-- Players can now give up on a question; a report filed afterwards says so.
alter table public.missing_answers drop constraint missing_answers_reason_check;
alter table public.missing_answers add constraint missing_answers_reason_check
  check (reason in ('wrong', 'timeout', 'gave_up'));
