-- Public diary comments. Guests may read; only authenticated users may write.
create table if not exists public.diary_comments (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_comment_id uuid references public.diary_comments(id) on delete cascade,
  content varchar(1000) not null check (char_length(btrim(content)) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists diary_comments_diary_created_idx
  on public.diary_comments(diary_id, created_at asc);
create index if not exists diary_comments_parent_created_idx
  on public.diary_comments(parent_comment_id, created_at asc);

alter table public.diary_comments enable row level security;
revoke all on public.diary_comments from public, anon, authenticated;
grant select on public.diary_comments to anon, authenticated;

drop policy if exists "read comments on public diaries" on public.diary_comments;
create policy "read comments on public diaries" on public.diary_comments
for select to anon, authenticated
using (exists (
  select 1 from public.diaries d
  where d.id = diary_comments.diary_id and d.visibility = 'public'
));

drop policy if exists "authenticated users comment on public diaries" on public.diary_comments;
create policy "authenticated users comment on public diaries" on public.diary_comments
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.diaries d
    where d.id = diary_id and d.visibility = 'public'
  )
);

drop policy if exists "authors soft delete own comments" on public.diary_comments;
drop policy if exists "authors or diary owners soft delete comments" on public.diary_comments;
create policy "authors or diary owners soft delete comments" on public.diary_comments
for update to authenticated
using (
  deleted_at is null
  and (
    user_id = auth.uid()
    or exists (
      select 1 from public.diaries d
      where d.id = diary_id and d.user_id = auth.uid()
    )
  )
)
with check (
  deleted_at is not null
  and (
    user_id = auth.uid()
    or exists (
      select 1 from public.diaries d
      where d.id = diary_id and d.user_id = auth.uid()
    )
  )
);

grant insert on public.diary_comments to authenticated;
grant update (deleted_at) on public.diary_comments to authenticated;

create or replace function public.guard_diary_comment_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_diary uuid;
  recent_count integer;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is null or new.user_id is distinct from auth.uid() then
      raise exception 'Authentication required';
    end if;
    if char_length(btrim(new.content)) not between 1 and 1000 then
      raise exception 'Comment must contain 1 to 1000 characters';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('diary-comment:' || auth.uid()::text, 0));
    select count(*) into recent_count
    from public.diary_comments c
    where c.user_id = auth.uid() and c.created_at >= now() - interval '1 minute';
    if recent_count >= 10 then
      raise exception 'Please wait before posting another comment';
    end if;
    if new.parent_comment_id is not null then
      select c.diary_id into parent_diary
      from public.diary_comments c
      where c.id = new.parent_comment_id and c.deleted_at is null
        and c.parent_comment_id is null;
      if parent_diary is null or parent_diary <> new.diary_id then
        raise exception 'Reply target is unavailable';
      end if;
    end if;
    if not exists (
      select 1 from public.diaries d
      where d.id = new.diary_id and d.visibility = 'public'
    ) then
      raise exception 'Comments are available only on public diaries';
    end if;
    new.created_at := now();
    new.deleted_at := null;
    return new;
  end if;

  if new.id is distinct from old.id
    or new.diary_id is distinct from old.diary_id
    or new.user_id is distinct from old.user_id
    or new.parent_comment_id is distinct from old.parent_comment_id
    or new.content is distinct from old.content
    or new.created_at is distinct from old.created_at
    or old.deleted_at is not null
    or new.deleted_at is null then
    raise exception 'Only a one-way soft delete is permitted';
  end if;
  new.deleted_at := now();
  return new;
end;
$$;

drop trigger if exists diary_comment_guard_before_write on public.diary_comments;
create trigger diary_comment_guard_before_write
before insert or update on public.diary_comments
for each row execute function public.guard_diary_comment_write();

revoke all on function public.guard_diary_comment_write() from public, anon, authenticated;

-- The view deliberately omits account UUIDs and returns only comments attached
-- to public diaries. Deleted comments retain their position without their text.
create or replace view public.public_diary_comments
with (security_barrier = true, security_invoker = true)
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
