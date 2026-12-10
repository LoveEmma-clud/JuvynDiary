-- Restrict direct table reads that could expose internal auth UUIDs.
-- Public clients must read only the explicitly projected public views.
revoke all on public.public_profile_names from public, anon, authenticated;
drop policy if exists "public profile names are readable" on public.public_profile_names;

revoke all on public.diaries from public, anon;
grant select on public.diaries to authenticated;
drop policy if exists "diary owner or public can read" on public.diaries;
drop policy if exists "diary owner reads own diaries" on public.diaries;
create policy "diary owner reads own diaries" on public.diaries
for select to authenticated using (user_id = auth.uid());

-- Remove dependent policies before recreating the public diary view.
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

create policy "users create reports for public diaries" on public.content_reports
for insert to authenticated with check (
  reporter_id = auth.uid()
  and exists (select 1 from public.public_diaries d where d.id = diary_id)
);

-- Storage authorization for public photos uses the safe view, not the base diary table.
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

-- Comment bodies and authors are exposed only through the safe public comment view.
revoke all on public.diary_comments from public, anon, authenticated;
grant insert on public.diary_comments to authenticated;
grant update (deleted_at) on public.diary_comments to authenticated;
create policy "authenticated users comment on public diaries" on public.diary_comments
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.public_diaries d
    where d.id = diary_id
  )
);

drop view if exists public.public_diary_comments;
create view public.public_diary_comments
with (security_barrier = true, security_invoker = false)
as
select c.id, c.diary_id, c.parent_comment_id,
       case when c.deleted_at is null then c.content else '该评论已删除' end as content,
       c.created_at, (c.user_id = auth.uid()) as is_mine,
       (c.user_id = auth.uid() or d.user_id = auth.uid()) as can_delete,
       coalesce(p.display_name, 'Juvyn 用户') as author_name
from public.diary_comments c
join public.diaries d on d.id = c.diary_id
left join public.public_profile_names p on p.user_id = c.user_id
where d.visibility = 'public';
grant select on public.public_diary_comments to anon, authenticated;
