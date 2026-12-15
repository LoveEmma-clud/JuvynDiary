-- Rebuild the public projection without exposing the owner's internal auth UUID.
-- Drop policies that depend on the view before replacing it.
drop policy if exists "owners and public diary readers view photos" on storage.objects;
drop policy if exists "authenticated users comment on public diaries" on public.diary_comments;
drop policy if exists "users create reports for public diaries" on public.content_reports;

drop view if exists public.public_diaries;
create view public.public_diaries
with (security_barrier = true, security_invoker = false)
as
select d.id, d.title, d.body, d.tags, d.photo_paths, d.created_at,
       coalesce(p.display_name, 'Juvyn 用户') as author_name
from public.diaries d
left join public.public_profile_names p on p.user_id = d.user_id
where d.visibility = 'public';

grant select on public.public_diaries to anon, authenticated;

-- Recreate all policies through the safe public projection.
create policy "users create reports for public diaries" on public.content_reports
for insert to authenticated with check (
  reporter_id = auth.uid()
  and exists (select 1 from public.public_diaries d where d.id = diary_id)
);

create policy "owners and public diary readers view photos" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'diary-photos' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (
      select 1 from public.public_diaries d
      where name = any(d.photo_paths)
    )
  )
);

create policy "authenticated users comment on public diaries" on public.diary_comments
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.public_diaries d where d.id = diary_id)
);
