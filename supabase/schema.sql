-- JuvynDiary secure backend foundation for Supabase (PostgreSQL)
-- Run in Supabase SQL Editor after creating a project. Never put service_role keys in the browser.

create extension if not exists pgcrypto;

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Juvyn',
  user_code text not null unique,
  qr_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

-- User code: registration date + a four-digit random suffix.
-- If the day's 10,000 combinations are exhausted, use a longer random suffix.
create or replace function public.make_user_code(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  date_part text;
  candidate text;
  start_number integer;
  offset_number integer;
begin
  select to_char(created_at at time zone 'UTC', 'YYYYMMDD')
    into date_part from auth.users where id=p_user_id;
  if date_part is null then
    date_part := to_char(current_timestamp at time zone 'UTC', 'YYYYMMDD');
  end if;
  -- Serialize allocation for this registration date to avoid concurrent collisions.
  perform pg_advisory_xact_lock(hashtext(date_part));
  start_number := floor(random() * 10000)::integer;

  -- Search all 10,000 four-digit combinations before using the overflow format.
  for offset_number in 0..9999 loop
    candidate := date_part || lpad(((start_number + offset_number) % 10000)::text, 4, '0');
    if not exists (select 1 from public.user_profiles where user_code = candidate) then
      return candidate;
    end if;
  end loop;

  -- All four-digit combinations for this date are occupied; use an eight-digit suffix.
  loop
    candidate := date_part || lpad(floor(random() * 100000000)::bigint::text, 8, '0');
    exit when not exists (select 1 from public.user_profiles where user_code = candidate);
  end loop;
  return candidate;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_profiles(user_id, display_name, user_code)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(coalesce(new.email,'Juvyn'), '@', 1)),
    public.make_user_code(new.id)
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_juvyndiary on auth.users;
create trigger on_auth_user_created_juvyndiary
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> receiver_id),
  unique(sender_id, receiver_id)
);

create table if not exists public.friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_low,user_high),
  check(user_low < user_high)
);

create or replace function public.accept_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare req public.friend_requests;
begin
  select * into req from public.friend_requests
  where id = p_request_id and receiver_id = auth.uid() and status = 'pending'
  for update;
  if not found then raise exception 'Friend request not found or not permitted'; end if;
  update public.friend_requests set status='accepted', updated_at=now() where id=p_request_id;
  insert into public.friendships(user_low,user_high)
  values (least(req.sender_id,req.receiver_id), greatest(req.sender_id,req.receiver_id))
  on conflict do nothing;
end;
$$;

create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  tags text[] not null default '{}',
  visibility text not null default 'private' check (visibility in ('private','public')),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists diary_entries_user_created_idx
on public.diary_entries(user_id, created_at desc);
create index if not exists diary_entries_public_created_idx
on public.diary_entries(created_at desc) where visibility='public';

alter table public.user_profiles enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.diary_entries enable row level security;

drop policy if exists "profile read self or friends" on public.user_profiles;
create policy "profile read self or friends" on public.user_profiles
for select to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.friendships f
    where (f.user_low=auth.uid() and f.user_high=user_profiles.user_id)
       or (f.user_high=auth.uid() and f.user_low=user_profiles.user_id)
  )
  or exists (
    select 1 from public.friend_requests r
    where r.status='pending'
      and ((r.sender_id=auth.uid() and r.receiver_id=user_profiles.user_id)
        or (r.receiver_id=auth.uid() and r.sender_id=user_profiles.user_id))
  )
);
drop policy if exists "profile update own display name" on public.user_profiles;
create policy "profile update own display name" on public.user_profiles
for update to authenticated
using (user_id=auth.uid())
with check (user_id=auth.uid());

drop policy if exists "friend request participant read" on public.friend_requests;
create policy "friend request participant read" on public.friend_requests
for select to authenticated
using (sender_id=auth.uid() or receiver_id=auth.uid());
drop policy if exists "friend request sender create" on public.friend_requests;
create policy "friend request sender create" on public.friend_requests
for insert to authenticated
with check (sender_id=auth.uid() and status='pending');
drop policy if exists "receiver updates request" on public.friend_requests;
create policy "receiver updates request" on public.friend_requests
for update to authenticated
using (receiver_id=auth.uid() and status='pending')
with check (receiver_id=auth.uid() and status='declined');

drop policy if exists "friendship participants read" on public.friendships;
create policy "friendship participants read" on public.friendships
for select to authenticated
using (user_low=auth.uid() or user_high=auth.uid());

drop policy if exists "read own or public diary entries" on public.diary_entries;
create policy "read own or public diary entries" on public.diary_entries
for select to anon, authenticated
using ((auth.uid() is not null and user_id=auth.uid()) or visibility='public');
drop policy if exists "insert own diary entries" on public.diary_entries;
create policy "insert own diary entries" on public.diary_entries
for insert to authenticated
with check (user_id=auth.uid() and (photo_path is null or photo_path like auth.uid()::text || '/%'));
drop policy if exists "update own diary entries" on public.diary_entries;
create policy "update own diary entries" on public.diary_entries
for update to authenticated
using (user_id=auth.uid())
with check (user_id=auth.uid() and (photo_path is null or photo_path like auth.uid()::text || '/%'));
drop policy if exists "delete own diary entries" on public.diary_entries;
create policy "delete own diary entries" on public.diary_entries
for delete to authenticated
using (user_id=auth.uid());

grant usage on schema public to authenticated;
grant select on public.user_profiles to authenticated;
revoke update on public.user_profiles from authenticated;
grant update (display_name) on public.user_profiles to authenticated;
grant select, insert on public.friend_requests to authenticated;
revoke update on public.friend_requests from authenticated;
grant update (status, updated_at) on public.friend_requests to authenticated;
grant select on public.friendships to authenticated;

-- Add moderation status before any RPC references it (fresh installs and repeat migrations).
alter table public.diary_entries
  add column if not exists moderation_status text not null default 'pending'
  check (moderation_status in ('pending','visible','hidden'));

-- Public feed exposes only fields intended for publication, never auth user UUIDs.
create or replace view public.public_diary_feed
with (security_barrier = true)
as
select id, title, body, tags, visibility, created_at, photo_path
from public.diary_entries
where visibility='public' and moderation_status='visible';

grant select on public.public_diary_feed to anon, authenticated;

-- Authenticated users retrieve only their own diary rows through this narrow RPC.
drop function if exists public.get_my_diary_entries();
create function public.get_my_diary_entries()
returns table(
  id uuid, title text, body text, tags text[], visibility text,
  photo_path text, created_at timestamptz, updated_at timestamptz,
  moderation_status text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.id, d.title, d.body, d.tags, d.visibility,
         d.photo_path, d.created_at, d.updated_at, d.moderation_status
  from public.diary_entries d
  where auth.uid() is not null and d.user_id=auth.uid()
  order by d.created_at desc
$$;
revoke all on function public.get_my_diary_entries() from public, anon;
grant execute on function public.get_my_diary_entries() to authenticated;

-- Block direct table reads so the internal auth UUID cannot be enumerated.
revoke select on table public.diary_entries from anon, authenticated;
grant insert, update, delete on public.diary_entries to authenticated;
revoke all on function public.accept_friend_request(uuid) from public, anon;
grant execute on function public.accept_friend_request(uuid) to authenticated;
revoke all on function public.make_user_code(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Resolve a friend invitation by the user code or opaque QR token without
-- exposing email addresses, passwords, or other profile fields.
create or replace function public.send_friend_request_by_identity(p_identity text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_id uuid;
declare request_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select user_id into target_id
  from public.user_profiles
  where user_code = trim(p_identity)
     or qr_token::text = trim(p_identity)
  limit 1;
  if target_id is null then raise exception 'No matching JuvynDiary account'; end if;
  if target_id = auth.uid() then raise exception 'Cannot add yourself'; end if;
  if exists (
    select 1 from public.friendships
    where user_low = least(auth.uid(), target_id)
      and user_high = greatest(auth.uid(), target_id)
  ) then
    raise exception 'Already friends';
  end if;
  if exists (
    select 1 from public.friend_requests
    where sender_id = auth.uid() and receiver_id = target_id and status = 'pending'
  ) then
    raise exception 'Friend request already sent';
  end if;
  if exists (
    select 1 from public.friend_requests
    where sender_id = target_id and receiver_id = auth.uid() and status = 'pending'
  ) then
    raise exception 'This user has already sent you a request; check incoming requests';
  end if;
  insert into public.friend_requests(sender_id, receiver_id, status)
  values(auth.uid(), target_id, 'pending')
  on conflict(sender_id, receiver_id) do update
    set status='pending', updated_at=now()
    where public.friend_requests.status in ('declined','cancelled');
  select id into request_id from public.friend_requests
  where sender_id=auth.uid() and receiver_id=target_id;
  return request_id;
end;
$$;
revoke all on function public.send_friend_request_by_identity(text) from public, anon;
grant execute on function public.send_friend_request_by_identity(text) to authenticated;

-- Private photo bucket. Paths must begin with the authenticated user's UUID.
insert into storage.buckets(id,name,public)
values('diary-photos','diary-photos',false)
on conflict(id) do nothing;

drop policy if exists "read own diary photos" on storage.objects;
create policy "read own diary photos" on storage.objects
for select to anon, authenticated
using(bucket_id='diary-photos' and ((auth.uid() is not null and (storage.foldername(name))[1]=auth.uid()::text) or exists (select 1 from public.public_diary_feed d where d.photo_path=storage.objects.name)));
drop policy if exists "upload own diary photos" on storage.objects;
create policy "upload own diary photos" on storage.objects
for insert to authenticated
with check(bucket_id='diary-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "update own diary photos" on storage.objects;
create policy "update own diary photos" on storage.objects
for update to authenticated
using(bucket_id='diary-photos' and (storage.foldername(name))[1]=auth.uid()::text)
with check(bucket_id='diary-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "delete own diary photos" on storage.objects;
create policy "delete own diary photos" on storage.objects
for delete to authenticated
using(bucket_id='diary-photos' and (storage.foldername(name))[1]=auth.uid()::text);

-- Owner identity is checked from the verified JWT on the server.
create or replace function public.is_juvyndiary_owner()
returns boolean
language sql
stable
security definer
set search_path = auth, public, pg_temp
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and lower(coalesce(u.email,'')) = 'emmamaker659@gmail.com'
      and u.email_confirmed_at is not null
  )
$$;
revoke all on function public.is_juvyndiary_owner() from public, anon;
grant execute on function public.is_juvyndiary_owner() to authenticated;

-- QR codes should contain only qr_token (or an app URL containing it), never email/password.
-- Admin email checks must be performed server-side; client-side checks are not security.


-- Public diary square reactions. Only public diary entries can be liked or saved.
create table if not exists public.diary_likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, entry_id)
);
create table if not exists public.diary_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, entry_id)
);
alter table public.diary_likes enable row level security;
alter table public.diary_favorites enable row level security;

drop policy if exists "users read own likes" on public.diary_likes;
create policy "users read own likes" on public.diary_likes
for select to authenticated using(user_id=auth.uid());
drop policy if exists "users like public diaries" on public.diary_likes;
create policy "users like public diaries" on public.diary_likes
for insert to authenticated with check (
  user_id=auth.uid() and exists(
    select 1 from public.public_diary_feed d where d.id=entry_id
  )
);
drop policy if exists "users unlike own likes" on public.diary_likes;
create policy "users unlike own likes" on public.diary_likes
for delete to authenticated using(user_id=auth.uid());

drop policy if exists "users read own favorites" on public.diary_favorites;
create policy "users read own favorites" on public.diary_favorites
for select to authenticated using(user_id=auth.uid());
drop policy if exists "users favorite public diaries" on public.diary_favorites;
create policy "users favorite public diaries" on public.diary_favorites
for insert to authenticated with check (
  user_id=auth.uid() and exists(
    select 1 from public.public_diary_feed d where d.id=entry_id
  )
);
drop policy if exists "users remove own favorites" on public.diary_favorites;
create policy "users remove own favorites" on public.diary_favorites
for delete to authenticated using(user_id=auth.uid());

grant select, insert, delete on public.diary_likes to authenticated;
grant select, insert, delete on public.diary_favorites to authenticated;

-- Aggregate counts without exposing the identities of people who liked a diary.
create or replace function public.get_public_diary_like_counts(p_entry_ids uuid[])
returns table(entry_id uuid, like_count bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.id, count(l.user_id)
  from public.public_diary_feed d
  left join public.diary_likes l on l.entry_id=d.id
  where d.visibility='public'
    and d.id=any(p_entry_ids)
    and cardinality(coalesce(p_entry_ids, array[]::uuid[])) <= 50
  group by d.id
$$;
revoke all on function public.get_public_diary_like_counts(uuid[]) from public;
grant execute on function public.get_public_diary_like_counts(uuid[]) to anon, authenticated;


-- Direct table reads remain disabled; use the public view or owner-only RPC.


-- Minimal account security events: never store passwords, tokens, IPs, or diary content.
create table if not exists public.account_security_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('login_success','login_failure')),
  occurred_at timestamptz not null default now()
);
create index if not exists account_security_events_time_idx on public.account_security_events(occurred_at desc);
alter table public.account_security_events
  drop constraint if exists account_security_events_event_type_check;
alter table public.account_security_events
  add constraint account_security_events_event_type_check
  check (event_type in ('login_success','login_failure'));
alter table public.account_security_events enable row level security;
revoke all on public.account_security_events from anon, authenticated;

create or replace function public.record_login_success()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  insert into public.account_security_events(user_id,event_type) values(auth.uid(),'login_success');
end;
$$;
revoke all on function public.record_login_success() from public, anon;
grant execute on function public.record_login_success() to authenticated;

-- Only the server-side login gateway may record rejected password attempts.
-- The raw email is used transiently for lookup and is never persisted.
create or replace function public.record_failed_login(p_email text)
returns void language plpgsql security definer
set search_path = public, auth, pg_temp as $$
declare
  target_user_id uuid;
  normalized_email text;
  recent_failures integer;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  normalized_email := lower(btrim(coalesce(p_email, '')));
  if normalized_email = '' or char_length(normalized_email) > 254 then return; end if;
  select id into target_user_id from auth.users
    where lower(email) = normalized_email limit 1;
  if target_user_id is null then return; end if;
  perform pg_advisory_xact_lock(hashtext(target_user_id::text));
  select count(*) into recent_failures from public.account_security_events
    where user_id=target_user_id and event_type='login_failure'
      and occurred_at > now()-interval '15 minutes';
  if recent_failures >= 10 then return; end if;
  insert into public.account_security_events(user_id,event_type)
    values(target_user_id,'login_failure');
end;
$$;
revoke all on function public.record_failed_login(text) from public, anon, authenticated;
grant execute on function public.record_failed_login(text) to service_role;

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('view_security_events')),
  occurred_at timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;

create or replace function public.get_admin_security_events(p_limit integer default 100)
returns table(user_code text,event_type text,occurred_at timestamptz)
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if not public.is_juvyndiary_owner() then raise exception 'Administrator access required'; end if;
  insert into public.admin_audit_log(admin_user_id,action) values(auth.uid(),'view_security_events');
  return query
    select p.user_code,e.event_type,e.occurred_at
    from public.account_security_events e
    join public.user_profiles p on p.user_id=e.user_id
    order by e.occurred_at desc
    limit greatest(1,least(coalesce(p_limit,100),200));
end;
$$;
revoke all on function public.get_admin_security_events(integer) from public, anon;
grant execute on function public.get_admin_security_events(integer) to authenticated;


-- Public-content moderation: reports can target public posts only.
alter table public.diary_entries
  add column if not exists moderation_status text not null default 'visible'
  check (moderation_status in ('visible','hidden'));
create index if not exists diary_entries_moderation_idx
  on public.diary_entries(moderation_status, created_at desc)
  where visibility='public';

create or replace view public.public_diary_feed
with (security_barrier = true)
as
select id, title, body, tags, visibility, created_at, photo_path
from public.diary_entries
where visibility='public' and moderation_status='visible';
grant select on public.public_diary_feed to anon, authenticated;

create table if not exists public.diary_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  reason text not null check (reason in ('illegal_content','harassment','threats','spam','privacy_violation','other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'pending' check (status in ('pending','reviewed','dismissed','actioned')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique(reporter_id, entry_id)
);
create index if not exists diary_reports_pending_idx
  on public.diary_reports(status, created_at desc);
alter table public.diary_reports enable row level security;
revoke all on public.diary_reports from anon, authenticated;

create or replace function public.submit_diary_report(
  p_entry_id uuid, p_reason text, p_details text default ''
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_reason not in ('illegal_content','harassment','threats','spam','privacy_violation','other') then
    raise exception 'Invalid report reason';
  end if;
  if char_length(coalesce(p_details,'')) > 500 then raise exception 'Report details too long'; end if;
  if not exists (
    select 1 from public.diary_entries d
    where d.id=p_entry_id and d.visibility='public' and d.moderation_status='visible'
  ) then raise exception 'This public diary is unavailable'; end if;
  insert into public.diary_reports(reporter_id,entry_id,reason,details)
  values(auth.uid(),p_entry_id,p_reason,coalesce(p_details,''))
  on conflict(reporter_id,entry_id) do update
    set reason=excluded.reason, details=excluded.details, status='pending',
        created_at=now(), reviewed_at=null;
end;
$$;
revoke all on function public.submit_diary_report(uuid,text,text) from public, anon;
grant execute on function public.submit_diary_report(uuid,text,text) to authenticated;

create or replace function public.get_admin_moderation_queue(p_limit integer default 50)
returns table(
  report_id bigint, entry_id uuid, report_reason text, report_details text,
  report_time timestamptz, diary_title text, diary_body text, diary_time timestamptz
)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_juvyndiary_owner() then raise exception 'Administrator access required'; end if;
  insert into public.admin_audit_log(admin_user_id,action)
  values(auth.uid(),'view_moderation_queue');
  return query
    select r.id, d.id, r.reason, r.details, r.created_at, d.title, d.body, d.created_at
    from public.diary_reports r
    join public.diary_entries d on d.id=r.entry_id
    where r.status='pending' and d.visibility='public'
    order by r.created_at asc
    limit greatest(1,least(coalesce(p_limit,50),100));
end;
$$;
revoke all on function public.get_admin_moderation_queue(integer) from public, anon;
grant execute on function public.get_admin_moderation_queue(integer) to authenticated;

create or replace function public.resolve_diary_report(p_report_id bigint,p_action text)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare target_entry uuid;
begin
  if not public.is_juvyndiary_owner() then raise exception 'Administrator access required'; end if;
  if p_action not in ('dismiss','hide') then raise exception 'Invalid moderation action'; end if;
  select entry_id into target_entry from public.diary_reports
    where id=p_report_id and status='pending' for update;
  if target_entry is null then raise exception 'Report not found or already reviewed'; end if;
  if p_action='hide' then
    update public.diary_entries set moderation_status='hidden', updated_at=now()
    where id=target_entry and visibility='public';
    update public.diary_reports set status='actioned',reviewed_at=now()
      where entry_id=target_entry and status='pending';
  else
    update public.diary_reports set status='dismissed',reviewed_at=now()
      where id=p_report_id;
  end if;
  insert into public.admin_audit_log(admin_user_id,action)
  values(auth.uid(),case when p_action='hide' then 'hide_public_diary' else 'dismiss_report' end);
end;
$$;
revoke all on function public.resolve_diary_report(bigint,text) from public, anon;
grant execute on function public.resolve_diary_report(bigint,text) to authenticated;


-- Expand the administrator audit action allow-list for moderation operations.
alter table public.admin_audit_log drop constraint if exists admin_audit_log_action_check;
alter table public.admin_audit_log add constraint admin_audit_log_action_check
  check (action in ('view_security_events','view_moderation_queue','hide_public_diary','dismiss_report'));


-- Pre-publication moderation: new public posts and materially edited public posts
-- stay out of the public feed until the owner approves them.
alter table public.diary_entries alter column moderation_status set default 'pending';
alter table public.diary_entries drop constraint if exists diary_entries_moderation_status_check;
alter table public.diary_entries add constraint diary_entries_moderation_status_check
  check (moderation_status in ('pending','visible','hidden'));

create or replace function public.require_public_diary_review()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.visibility='public' then
    if tg_op='INSERT' then
      new.moderation_status='pending';
    elsif old.visibility is distinct from new.visibility
       or old.title is distinct from new.title
       or old.body is distinct from new.body
       or old.tags is distinct from new.tags
       or old.photo_path is distinct from new.photo_path then
      new.moderation_status='pending';
    end if;
  else
    new.moderation_status='visible';
  end if;
  return new;
end;
$$;
drop trigger if exists diary_entries_public_review on public.diary_entries;
create trigger diary_entries_public_review
before insert or update on public.diary_entries
for each row execute function public.require_public_diary_review();

create or replace function public.get_admin_pending_public_entries(p_limit integer default 50)
returns table(entry_id uuid, diary_title text, diary_body text, diary_time timestamptz)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_juvyndiary_owner() then raise exception 'Administrator access required'; end if;
  insert into public.admin_audit_log(admin_user_id,action)
  values(auth.uid(),'view_pending_public');
  return query
    select d.id,d.title,d.body,d.created_at
    from public.diary_entries d
    where d.visibility='public' and d.moderation_status='pending'
    order by d.created_at asc
    limit greatest(1,least(coalesce(p_limit,50),100));
end;
$$;
revoke all on function public.get_admin_pending_public_entries(integer) from public, anon;
grant execute on function public.get_admin_pending_public_entries(integer) to authenticated;

create or replace function public.resolve_public_diary_review(p_entry_id uuid,p_action text)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_juvyndiary_owner() then raise exception 'Administrator access required'; end if;
  if p_action not in ('approve','reject') then raise exception 'Invalid review action'; end if;
  update public.diary_entries
    set moderation_status=case when p_action='approve' then 'visible' else 'hidden' end,
        updated_at=now()
    where id=p_entry_id and visibility='public' and moderation_status='pending';
  if not found then raise exception 'Pending public diary not found'; end if;
  insert into public.admin_audit_log(admin_user_id,action)
  values(auth.uid(),case when p_action='approve' then 'approve_public_diary' else 'reject_public_diary' end);
end;
$$;
revoke all on function public.resolve_public_diary_review(uuid,text) from public, anon;
grant execute on function public.resolve_public_diary_review(uuid,text) to authenticated;

alter table public.admin_audit_log drop constraint if exists admin_audit_log_action_check;
alter table public.admin_audit_log add constraint admin_audit_log_action_check
  check (action in (
    'view_security_events','view_moderation_queue','hide_public_diary','dismiss_report',
    'view_pending_public','approve_public_diary','reject_public_diary'
  ));


-- Return each owner's own moderation state so the author can see pending/rejected status.
drop function if exists public.get_my_diary_entries();
create function public.get_my_diary_entries()
returns table(
  id uuid, title text, body text, tags text[], visibility text,
  photo_path text, created_at timestamptz, updated_at timestamptz,
  moderation_status text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.id,d.title,d.body,d.tags,d.visibility,d.photo_path,
         d.created_at,d.updated_at,d.moderation_status
  from public.diary_entries d
  where auth.uid() is not null and d.user_id=auth.uid()
  order by d.created_at desc
$$;
revoke all on function public.get_my_diary_entries() from public, anon;
grant execute on function public.get_my_diary_entries() to authenticated;


-- Prevent clients from setting or changing moderation_status directly.
revoke insert, update on public.diary_entries from authenticated;
grant insert (id,user_id,title,body,tags,visibility,photo_path,created_at,updated_at)
  on public.diary_entries to authenticated;
grant update (id,user_id,title,body,tags,visibility,photo_path,created_at,updated_at)
  on public.diary_entries to authenticated;
grant delete on public.diary_entries to authenticated;


-- Public diary comments, replies, and private interaction notifications.
-- Timestamps are generated by PostgreSQL; clients cannot supply or alter them.
create table if not exists public.diary_comments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_comment_id uuid references public.diary_comments(id) on delete cascade,
  content varchar(1000) not null check (char_length(btrim(content)) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists diary_comments_entry_created_idx
  on public.diary_comments(entry_id, created_at asc);
create index if not exists diary_comments_parent_created_idx
  on public.diary_comments(parent_comment_id, created_at asc);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  comment_id uuid not null references public.diary_comments(id) on delete cascade,
  notification_type text not null check (notification_type in ('diary_comment','comment_reply')),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (recipient_id <> actor_id),
  unique(recipient_id, comment_id)
);
create index if not exists user_notifications_recipient_created_idx
  on public.user_notifications(recipient_id, created_at desc);

alter table public.diary_comments enable row level security;
alter table public.user_notifications enable row level security;
revoke all on public.diary_comments from anon, authenticated;
revoke all on public.user_notifications from anon, authenticated;

drop policy if exists "read comments on visible public diaries" on public.diary_comments;
create policy "read comments on visible public diaries" on public.diary_comments
for select to anon, authenticated
using (exists (
  select 1 from public.public_diary_feed d
  where d.id=diary_comments.entry_id
));
drop policy if exists "authenticated users comment on visible public diaries" on public.diary_comments;
create policy "authenticated users comment on visible public diaries" on public.diary_comments
for insert to authenticated
with check (
  user_id=auth.uid()
  and exists (select 1 from public.public_diary_feed d where d.id=entry_id)
);
drop policy if exists "authors soft delete own comments" on public.diary_comments;
create policy "authors soft delete own comments" on public.diary_comments
for update to authenticated
using (user_id=auth.uid() and deleted_at is null)
with check (user_id=auth.uid() and deleted_at is not null);

drop policy if exists "users read own notifications" on public.user_notifications;
create policy "users read own notifications" on public.user_notifications
for select to authenticated using(recipient_id=auth.uid());
drop policy if exists "users mark own notifications read" on public.user_notifications;
create policy "users mark own notifications read" on public.user_notifications
for update to authenticated
using(recipient_id=auth.uid())
with check(recipient_id=auth.uid());

revoke select on public.diary_comments from anon, authenticated;
grant insert on public.diary_comments to authenticated;
grant update (deleted_at) on public.diary_comments to authenticated;
grant select on public.user_notifications to authenticated;
grant update (read_at) on public.user_notifications to authenticated;

-- Validate the public diary and parent-child relationship on every comment insert.
create or replace function public.validate_diary_comment()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare parent_entry uuid;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'Authentication required';
  end if;
  if char_length(btrim(new.content)) not between 1 and 1000 then
    raise exception 'Comment must contain 1 to 1000 characters';
  end if;
  if (select count(*) from public.diary_comments c
      where c.user_id=auth.uid() and c.created_at > now()-interval '1 minute') >= 10 then
    raise exception 'Please wait before posting another comment';
  end if;
  if not exists (
    select 1 from public.diary_entries d
    where d.id=new.entry_id and d.visibility='public' and d.moderation_status='visible'
  ) then
    raise exception 'Comments are available only on visible public diaries';
  end if;
  if new.parent_comment_id is not null then
    select entry_id into parent_entry
    from public.diary_comments
    where id=new.parent_comment_id and deleted_at is null;
    if parent_entry is null or parent_entry <> new.entry_id then
      raise exception 'Reply target is unavailable or belongs to another diary';
    end if;
  end if;
  new.created_at := now();
  new.deleted_at := null;
  return new;
end;
$$;
drop trigger if exists diary_comment_validate_before_insert on public.diary_comments;
create trigger diary_comment_validate_before_insert
before insert on public.diary_comments
for each row execute function public.validate_diary_comment();

-- Only allow the owner to soft-delete; never permit content, author, parent,
-- diary reference, or creation time to be rewritten through the update grant.
create or replace function public.guard_diary_comment_update()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.id is distinct from old.id
    or new.entry_id is distinct from old.entry_id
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
drop trigger if exists diary_comment_guard_update on public.diary_comments;
create trigger diary_comment_guard_update
before update on public.diary_comments
for each row execute function public.guard_diary_comment_update();

-- A root comment notifies the diary author. A reply notifies its parent author.
-- Self-notifications are skipped; the unique key prevents duplicate delivery.
create or replace function public.create_comment_notification()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare recipient uuid;
declare kind text;
begin
  if new.parent_comment_id is null then
    select user_id into recipient from public.diary_entries
    where id=new.entry_id and visibility='public' and moderation_status='visible';
    kind := 'diary_comment';
  else
    select user_id into recipient from public.diary_comments
    where id=new.parent_comment_id and deleted_at is null;
    kind := 'comment_reply';
  end if;
  if recipient is not null and recipient <> new.user_id then
    insert into public.user_notifications(recipient_id,actor_id,entry_id,comment_id,notification_type)
    values(recipient,new.user_id,new.entry_id,new.id,kind)
    on conflict(recipient_id,comment_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists diary_comment_notify_after_insert on public.diary_comments;
create trigger diary_comment_notify_after_insert
after insert on public.diary_comments
for each row execute function public.create_comment_notification();

-- Remove pending interaction notices if a diary is made private or hidden.
create or replace function public.clear_hidden_diary_notifications()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if new.visibility <> 'public' or new.moderation_status <> 'visible' then
    delete from public.user_notifications where entry_id=new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists diary_clear_notifications_after_visibility_change on public.diary_entries;
create trigger diary_clear_notifications_after_visibility_change
after update of visibility, moderation_status on public.diary_entries
for each row execute function public.clear_hidden_diary_notifications();

-- Safe display view: never exposes account UUIDs or notification recipient data.
create or replace view public.public_diary_comments
with (security_barrier = true) as
select c.id,c.entry_id,c.parent_comment_id,
       case when c.deleted_at is null then c.content else '该评论已删除' end as content,
       c.created_at,c.deleted_at,(c.user_id=auth.uid()) as is_mine
from public.diary_comments c
where exists (
  select 1 from public.public_diary_feed d where d.id=c.entry_id
);
alter view public.public_diary_comments reset (security_invoker);
grant select on public.public_diary_comments to anon, authenticated;

revoke all on function public.validate_diary_comment() from public, anon, authenticated;
revoke all on function public.guard_diary_comment_update() from public, anon, authenticated;
revoke all on function public.create_comment_notification() from public, anon, authenticated;
revoke all on function public.clear_hidden_diary_notifications() from public, anon, authenticated;


-- Feedback rate limiting: retain timestamps only, never feedback content.
create table if not exists public.feedback_rate_limits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists feedback_rate_limits_user_created_idx
  on public.feedback_rate_limits(user_id, created_at desc);
alter table public.feedback_rate_limits enable row level security;
revoke all on public.feedback_rate_limits from public, anon, authenticated;
create or replace function public.consume_feedback_quota()
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare submitted_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  delete from public.feedback_rate_limits
    where user_id=auth.uid() and created_at < now()-interval '2 hours';
  select count(*) into submitted_count from public.feedback_rate_limits
    where user_id=auth.uid() and created_at >= now()-interval '1 hour';
  if submitted_count >= 5 then return false; end if;
  insert into public.feedback_rate_limits(user_id) values(auth.uid());
  return true;
end;
$$;
revoke all on function public.consume_feedback_quota() from public, anon;
grant execute on function public.consume_feedback_quota() to authenticated;
