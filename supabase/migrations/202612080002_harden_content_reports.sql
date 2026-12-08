-- Prevent self-reporting and repeated reports for the same public diary.
alter table public.content_reports
  drop constraint if exists content_reports_reason_check;
alter table public.content_reports
  add constraint content_reports_reason_check
  check (char_length(btrim(reason)) between 1 and 1000);

create unique index if not exists content_reports_one_per_reporter_diary_idx
  on public.content_reports(reporter_id, diary_id);

drop policy if exists "users create reports for public diaries" on public.content_reports;
create policy "users report other users public diaries once" on public.content_reports
for insert to authenticated
with check (
  reporter_id = auth.uid()
  and exists (
    select 1
    from public.diaries d
    where d.id = diary_id
      and d.visibility = 'public'
      and d.user_id <> auth.uid()
  )
);
