-- JuvynDiary public diary comments.
-- Apply after the initial schema. This migration does not expose private diary metadata.

create table if not exists public.diary_comments (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Juvyn 用户',
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists diary_comments_diary_created_idx
  on public.diary_comments(diary_id, created_at asc);
create index if not exists diary_comments_user_created_idx
  on public.diary_comments(user_id, created_at desc);

alter table public.diary_comments enable row level security;

create or replace function public.set_diary_comment_author_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'Authentication required';
  end if;
  select coalesce(p.display_name, 'Juvyn 用户')
    into new.author_name
  from public.user_profiles p
  where p.user_id = new.user_id;
  new.author_name := coalesce(new.author_name, 'Juvyn 用户');
  return new;
end;
$$;

revoke all on function public.set_diary_comment_author_name() from public, anon, authenticated;

drop trigger if exists set_diary_comment_author_name_before_insert on public.diary_comments;
create trigger set_diary_comment_author_name_before_insert
before insert on public.diary_comments
for each row execute function public.set_diary_comment_author_name();

drop policy if exists "public diaries comments are readable" on public.diary_comments;
create policy "public diaries comments are readable" on public.diary_comments
for select to anon, authenticated
using (exists (
  select 1 from public.diaries d
  where d.id = diary_id and d.visibility = 'public'
));

drop policy if exists "authenticated users comment on public diaries" on public.diary_comments;
create policy "authenticated users comment on public diaries" on public.diary_comments
for insert to authenticated
with check (
  user_id = auth.uid()
  and char_length(btrim(body)) between 1 and 1000
  and exists (
    select 1 from public.diaries d
    where d.id = diary_id and d.visibility = 'public'
  )
);

drop policy if exists "commenter or diary owner deletes comments" on public.diary_comments;
create policy "commenter or diary owner deletes comments" on public.diary_comments
for delete to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.diaries d
    where d.id = diary_id and d.user_id = auth.uid()
  )
);

revoke all on public.diary_comments from public;
grant select on public.diary_comments to anon, authenticated;
grant insert, delete on public.diary_comments to authenticated;
