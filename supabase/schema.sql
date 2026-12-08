-- JuvynDiary initial Supabase schema
-- Run this file in Supabase SQL Editor using the project owner account.
-- Never expose the service_role key in the browser.

create extension if not exists pgcrypto;

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Juvyn 用户' check (char_length(display_name) between 1 and 24),
  user_code text not null unique,
  qr_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create sequence if not exists public.user_code_overflow_seq;

create or replace function public.make_user_code()
returns text
language plpgsql
as $$
declare
  candidate text;
  start_number integer := floor(random() * 10000)::integer;
  offset_number integer;
  random_suffix text;
  overflow_number bigint;
begin
  -- Walk every four-digit value exactly once from a random starting point.
  -- An advisory transaction lock prevents concurrent registrations taking the same code.
  for offset_number in 0..9999 loop
    candidate := to_char(current_date, 'YYYYMMDD') ||
      lpad(((start_number + offset_number) % 10000)::text, 4, '0');
    perform pg_advisory_xact_lock(hashtext(candidate));
    if not exists (select 1 from public.user_profiles where user_code = candidate) then
      return candidate;
    end if;
  end loop;

  -- Exhaustion fallback: retain the date and a four-digit random segment,
  -- then append a monotonically increasing suffix to guarantee uniqueness.
  random_suffix := lpad(floor(random() * 10000)::integer::text, 4, '0');
  overflow_number := nextval('public.user_code_overflow_seq'::regclass);
  return to_char(current_date, 'YYYYMMDD') || '-' || random_suffix || '-' ||
    lpad(overflow_number::text, 6, '0');
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $trigger$
declare
  requested_name text;
begin
  requested_name := trim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  if char_length(requested_name) not between 1 and 24 then
    raise exception 'A display name between 1 and 24 characters is required';
  end if;

  insert into public.user_profiles(user_id, display_name, user_code, qr_token)
  values (
    new.id,
    requested_name,
    public.make_user_code(),
    gen_random_uuid()
  );
  insert into public.login_security_events(user_id, event_type)
  values (new.id, 'register_success');
  return new;
end;
$trigger$;

drop trigger if exists on_auth_user_created_juvyn on auth.users;
create trigger on_auth_user_created_juvyn
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.diaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '无标题' check (char_length(title) <= 80),
  body text not null default '' check (char_length(body) <= 20000),
  tags text[] not null default '{}',
  visibility text not null default 'private' check (visibility in ('private','public')),
  photo_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists diaries_public_created_idx on public.diaries(created_at desc) where visibility = 'public';
create index if not exists diaries_owner_created_idx on public.diaries(user_id, created_at desc);

create or replace function public.validate_diary_content()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  photo_path text;
begin
  if cardinality(new.photo_paths) > 6 then
    raise exception 'A diary can contain at most six photos';
  end if;
  if cardinality(new.tags) > 10 then
    raise exception 'A diary can contain at most ten tags';
  end if;
  if exists (select 1 from unnest(new.tags) as tag where char_length(tag) > 30) then
    raise exception 'Diary tags must be 30 characters or fewer';
  end if;
  foreach photo_path in array new.photo_paths loop
    if split_part(photo_path, '/', 1) <> new.user_id::text
       or split_part(photo_path, '/', 2) <> new.id::text
       or split_part(photo_path, '/', 3) = '' then
      raise exception 'Diary photo path must belong to this user and diary';
    end if;
  end loop;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists validate_diary_content_before_write on public.diaries;
create trigger validate_diary_content_before_write
before insert or update on public.diaries
for each row execute function public.validate_diary_content();


create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create unique index if not exists friend_requests_pending_pair_idx
  on public.friend_requests(sender_id, receiver_id) where status = 'pending';

create table if not exists public.friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high)
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_action_logs (
  id bigint generated always as identity primary key,
  admin_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  target_type text not null,
  target_id uuid,
  created_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);

create table if not exists public.login_security_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('register_success','login_success','login_failure','security_exception')),
  created_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);
create index if not exists login_security_events_user_created_idx
  on public.login_security_events(user_id, created_at desc);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  diary_id uuid not null references public.diaries(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 1000),
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feedback_type text not null check (feedback_type in ('suggestion','bug','other')),
  content text not null check (char_length(content) between 1 and 5000),
  reply_email text,
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected','failed')),
  moderation_result jsonb not null default '{}'::jsonb,
  delivery_status text not null default 'not_sent' check (delivery_status in ('not_sent','sent','failed')),
  created_at timestamptz not null default now()
);

-- A view for the public square: only public diary fields and the author's display name.
create or replace view public.public_diaries
with (security_barrier = true)
as
select d.id, d.user_id, d.title, d.body, d.tags, d.photo_paths, d.created_at,
       coalesce(p.display_name, 'Juvyn 用户') as author_name
from public.diaries d
left join public.user_profiles p on p.user_id = d.user_id
where d.visibility = 'public';

alter table public.user_profiles enable row level security;
alter table public.diaries enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.admin_users enable row level security;
alter table public.admin_action_logs enable row level security;
alter table public.login_security_events enable row level security;
alter table public.content_reports enable row level security;
alter table public.feedback_submissions enable row level security;

drop policy if exists "profile owner reads own profile" on public.user_profiles;
create policy "profile owner reads own profile" on public.user_profiles
for select to authenticated using (user_id = auth.uid());

drop policy if exists "diary owner or public can read" on public.diaries;
create policy "diary owner or public can read" on public.diaries
for select to anon, authenticated using (visibility = 'public' or user_id = auth.uid());

drop policy if exists "authenticated user creates own diary" on public.diaries;
create policy "authenticated user creates own diary" on public.diaries
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "owner updates own diary" on public.diaries;
create policy "owner updates own diary" on public.diaries
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "owner deletes own diary" on public.diaries;
create policy "owner deletes own diary" on public.diaries
for delete to authenticated using (user_id = auth.uid());

drop policy if exists "participants read friend requests" on public.friend_requests;
create policy "participants read friend requests" on public.friend_requests
for select to authenticated using (sender_id = auth.uid() or receiver_id = auth.uid());

drop policy if exists "sender creates friend request" on public.friend_requests;
create policy "sender creates friend request" on public.friend_requests
for insert to authenticated with check (sender_id = auth.uid());

drop policy if exists "receiver updates friend request" on public.friend_requests;
create policy "receiver declines friend request" on public.friend_requests
for update to authenticated using (receiver_id = auth.uid() and status = 'pending')
with check (receiver_id = auth.uid() and status = 'declined');

drop policy if exists "friendship participants read" on public.friendships;
create policy "friendship participants read" on public.friendships
for select to authenticated using (user_low = auth.uid() or user_high = auth.uid());

drop policy if exists "admin users cannot be managed by clients" on public.admin_users;
create policy "admin users cannot be managed by clients" on public.admin_users
for select to authenticated using (user_id = auth.uid());

drop policy if exists "admin reads action logs" on public.admin_action_logs;
create policy "admin reads action logs" on public.admin_action_logs
for select to authenticated using (exists (
  select 1 from public.admin_users a where a.user_id = auth.uid()
));

drop policy if exists "admin reads security events" on public.login_security_events;
create policy "admin reads security events" on public.login_security_events
for select to authenticated using (exists (
  select 1 from public.admin_users a where a.user_id = auth.uid()
));

drop policy if exists "admin reads content reports" on public.content_reports;
create policy "admin reads content reports" on public.content_reports
for select to authenticated using (exists (
  select 1 from public.admin_users a where a.user_id = auth.uid()
));

drop policy if exists "users create reports for public diaries" on public.content_reports;
create policy "users create reports for public diaries" on public.content_reports
for insert to authenticated with check (
  reporter_id = auth.uid() and exists (
    select 1 from public.diaries d where d.id = diary_id and d.visibility = 'public'
  )
);

drop policy if exists "admin reads feedback submissions" on public.feedback_submissions;
create policy "admin reads feedback submissions" on public.feedback_submissions
for select to authenticated using (exists (
  select 1 from public.admin_users a where a.user_id = auth.uid()
));

-- Private photo bucket. Public diary photos are readable only when linked to a public diary.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('diary-photos', 'diary-photos', false, 8388608, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = false, file_size_limit = 8388608;

drop policy if exists "users upload photos to own folder" on storage.objects;
create policy "users upload photos to own folder" on storage.objects
for insert to authenticated with check (
  bucket_id = 'diary-photos' and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "owners and public diary readers view photos" on storage.objects;
create policy "owners and public diary readers view photos" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'diary-photos' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (
      select 1 from public.diaries d
      where d.visibility = 'public' and name = any(d.photo_paths)
    )
  )
);

drop policy if exists "owners delete own photos" on storage.objects;
create policy "owners delete own photos" on storage.objects
for delete to authenticated using (
  bucket_id = 'diary-photos' and (storage.foldername(name))[1] = auth.uid()::text
);

create or replace function public.record_login_success()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  insert into public.login_security_events(user_id, event_type)
  values (auth.uid(), 'login_success');
end;
$$;

create or replace function public.send_friend_request_by_identity(p_identity text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  request_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select user_id into target_id
  from public.user_profiles
  where user_code = trim(p_identity)
     or qr_token::text = trim(p_identity)
  limit 1;
  if target_id is null then raise exception 'User not found'; end if;
  if target_id = auth.uid() then raise exception 'Cannot add yourself'; end if;
  insert into public.friend_requests(sender_id, receiver_id)
  values (auth.uid(), target_id)
  returning id into request_id;
  return request_id;
exception when unique_violation then
  raise exception 'A pending request already exists';
end;
$$;

create or replace function public.accept_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender uuid;
  receiver uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select sender_id, receiver_id into sender, receiver
  from public.friend_requests
  where id = p_request_id and receiver_id = auth.uid() and status = 'pending'
  for update;
  if sender is null then raise exception 'Pending request not found'; end if;
  update public.friend_requests set status = 'accepted', updated_at = now()
  where id = p_request_id;
  insert into public.friendships(user_low, user_high)
  values (least(sender, receiver), greatest(sender, receiver))
  on conflict do nothing;
end;
$$;

grant select on public.public_diaries to anon, authenticated;
grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;
grant execute on function public.record_login_success() to authenticated;
grant execute on function public.send_friend_request_by_identity(text) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;

-- Add the project owner to admin_users manually from SQL Editor only after verifying the account UUID.
-- Do not grant administrators access to private diary rows, passwords, or auth tokens.


create or replace function public.get_my_social_connections()
returns table(
  kind text,
  request_id uuid,
  connected_user_id uuid,
  display_name text,
  user_code text,
  created_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select 'request'::text, fr.id, p.user_id, p.display_name, p.user_code, fr.created_at
  from public.friend_requests fr
  join public.user_profiles p on p.user_id = fr.sender_id
  where fr.receiver_id = auth.uid() and fr.status = 'pending'
  union all
  select 'friend'::text, null::uuid,
    case when f.user_low = auth.uid() then f.user_high else f.user_low end,
    p.display_name, p.user_code, f.created_at
  from public.friendships f
  join public.user_profiles p
    on p.user_id = case when f.user_low = auth.uid() then f.user_high else f.user_low end
  where f.user_low = auth.uid() or f.user_high = auth.uid()
  order by 1, 6 desc;
$$;

grant execute on function public.get_my_social_connections() to authenticated;


-- Explicit table grants; row-level security remains the authorization boundary.
grant select on public.user_profiles to authenticated;
grant select on public.diaries to anon, authenticated;
grant insert, update, delete on public.diaries to authenticated;
grant select, insert, update on public.friend_requests to authenticated;
grant select on public.friendships to authenticated;
grant select on public.admin_users to authenticated;
grant select on public.login_security_events to authenticated;
grant select, insert on public.content_reports to authenticated;
grant select on public.admin_action_logs to authenticated;
grant select on public.feedback_submissions to authenticated;
grant select on public.public_diaries to anon, authenticated;

-- Keep privileged helper functions unavailable to anonymous callers.
revoke all on function public.make_user_code() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.record_login_success() from public, anon;
revoke all on function public.send_friend_request_by_identity(text) from public, anon;
revoke all on function public.accept_friend_request(uuid) from public, anon;
revoke all on function public.get_my_social_connections() from public, anon;
grant execute on function public.record_login_success() to authenticated;
grant execute on function public.send_friend_request_by_identity(text) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.get_my_social_connections() to authenticated;


create or replace function public.is_current_user_admin()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  );
$$;

create or replace function public.admin_update_report_status(p_report_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_id uuid;
begin
  if auth.uid() is null or not public.is_current_user_admin() then
    raise exception 'Administrator permission required';
  end if;
  if p_status not in ('reviewing','resolved','rejected') then
    raise exception 'Invalid report status';
  end if;
  update public.content_reports
    set status = p_status
    where id = p_report_id
    returning id into changed_id;
  if changed_id is null then
    raise exception 'Report not found';
  end if;
  insert into public.admin_action_logs(admin_user_id, action, target_type, target_id, details)
  values (auth.uid(), 'update_report_status', 'content_report', changed_id, jsonb_build_object('status', p_status));
end;
$$;

revoke all on function public.is_current_user_admin() from public, anon;
revoke all on function public.admin_update_report_status(uuid, text) from public, anon;
grant execute on function public.is_current_user_admin() to authenticated;
grant execute on function public.admin_update_report_status(uuid, text) to authenticated;



-- Reserve feedback rows under a per-user transaction lock so concurrent requests
-- cannot bypass the daily limit. Every attempt (including rejected/failed review)
-- consumes one of the five daily slots.
create or replace function public.reserve_feedback_submission(
  p_user_id uuid,
  p_feedback_type text,
  p_content text,
  p_reply_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $feedback$
declare
  new_id uuid;
  recent_count integer;
begin
  if p_user_id is null
     or p_feedback_type not in ('suggestion', 'bug', 'other')
     or p_content is null
     or char_length(p_content) not between 1 and 5000 then
    raise exception 'Invalid feedback submission';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('feedback:' || p_user_id::text, 0));
  select count(*) into recent_count
  from public.feedback_submissions
  where user_id = p_user_id
    and created_at >= now() - interval '24 hours';
  if recent_count >= 5 then
    return null;
  end if;

  insert into public.feedback_submissions(user_id, feedback_type, content, reply_email)
  values (p_user_id, p_feedback_type, p_content, p_reply_email)
  returning id into new_id;
  return new_id;
end;
$feedback$;

revoke all on function public.reserve_feedback_submission(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.reserve_feedback_submission(uuid, text, text, text) to service_role;


-- Atomically rate-limit and record masked failed-login identifiers.
create or replace function public.record_login_failure(p_identifier text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $login_failure$
declare
  recent_count integer;
begin
  if p_identifier is null
     or char_length(p_identifier) not between 3 and 254
     or p_identifier !~ '^[^@]+[*]{3}@[^@]+[.][^@]+
    raise exception 'Invalid masked login identifier';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('login-failure:' || p_identifier, 0));

  select count(*) into recent_count
  from public.login_security_events
  where event_type = 'login_failure'
    and details ->> 'identifier' = p_identifier
    and created_at >= now() - interval '1 hour';

  if recent_count >= 10 then
    return false;
  end if;

  insert into public.login_security_events(user_id, event_type, details)
  values (null, 'login_failure', jsonb_build_object('identifier', p_identifier));
  return true;
end;
$login_failure$;

revoke all on function public.record_login_failure(text) from public, anon, authenticated;
grant execute on function public.record_login_failure(text) to service_role;

-- Email approval challenges for protected GitHub code changes.
-- No client role receives access; only the Edge Function service role may read/write.
create table if not exists public.code_change_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  repository text not null,
  pull_request_number integer not null check (pull_request_number > 0),
  head_sha text not null check (head_sha ~ '^[0-9a-f]{40}$'),
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists code_change_otp_lookup_idx
  on public.code_change_otp_challenges(repository, pull_request_number, head_sha, created_at desc);
alter table public.code_change_otp_challenges enable row level security;
revoke all on public.code_change_otp_challenges from public, anon, authenticated;


-- Atomically enforce the per-PR OTP request limit and create its challenge.
create or replace function public.create_code_change_otp_challenge(
  p_id uuid,
  p_repository text,
  p_pull_request_number integer,
  p_head_sha text,
  p_code_hash text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $otp_create$
declare
  recent_count integer;
begin
  if p_repository is null or p_pull_request_number < 1
     or p_head_sha !~ '^[0-9a-f]{40}
create or replace function public.increment_code_change_otp_attempt(p_challenge_id uuid)
returns integer
language sql
security definer
set search_path = ''
as $otp$
  update public.code_change_otp_challenges
  set attempts = attempts + 1
  where id = p_challenge_id
    and consumed_at is null
    and expires_at > now()
    and attempts < 5
  returning attempts;
$otp$;

revoke all on function public.increment_code_change_otp_attempt(uuid) from public, anon, authenticated;
grant execute on function public.increment_code_change_otp_attempt(uuid) to service_role;
 or p_code_hash is null
     or p_expires_at <= now() then
    raise exception 'Invalid code approval challenge';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    p_repository || ':' || p_pull_request_number::text, 0
  ));
  select count(*) into recent_count
  from public.code_change_otp_challenges
  where repository = p_repository
    and pull_request_number = p_pull_request_number
    and created_at >= now() - interval '10 minutes';
  if recent_count >= 3 then
    return null;
  end if;

  insert into public.code_change_otp_challenges(
    id, repository, pull_request_number, head_sha, code_hash, expires_at
  ) values (
    p_id, p_repository, p_pull_request_number, p_head_sha, p_code_hash, p_expires_at
  );
  return p_id;
end;
$otp_create$;

revoke all on function public.create_code_change_otp_challenge(uuid, text, integer, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.create_code_change_otp_challenge(uuid, text, integer, text, text, timestamptz) to service_role;

-- Atomically consume one failed OTP attempt so concurrent requests cannot bypass the limit.
create or replace function public.increment_code_change_otp_attempt(p_challenge_id uuid)
returns integer
language sql
security definer
set search_path = ''
as $otp$
  update public.code_change_otp_challenges
  set attempts = attempts + 1
  where id = p_challenge_id
    and consumed_at is null
    and expires_at > now()
    and attempts < 5
  returning attempts;
$otp$;

revoke all on function public.increment_code_change_otp_attempt(uuid) from public, anon, authenticated;
grant execute on function public.increment_code_change_otp_attempt(uuid) to service_role;
 then
    raise exception 'Invalid masked login identifier';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('login-failure:' || p_identifier, 0));

  select count(*) into recent_count
  from public.login_security_events
  where event_type = 'login_failure'
    and details ->> 'identifier' = p_identifier
    and created_at >= now() - interval '1 hour';

  if recent_count >= 10 then
    return false;
  end if;

  insert into public.login_security_events(user_id, event_type, details)
  values (null, 'login_failure', jsonb_build_object('identifier', p_identifier));
  return true;
end;
$login_failure$;

revoke all on function public.record_login_failure(text) from public, anon, authenticated;
grant execute on function public.record_login_failure(text) to service_role;

-- Email approval challenges for protected GitHub code changes.
-- No client role receives access; only the Edge Function service role may read/write.
create table if not exists public.code_change_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  repository text not null,
  pull_request_number integer not null check (pull_request_number > 0),
  head_sha text not null check (head_sha ~ '^[0-9a-f]{40}$'),
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists code_change_otp_lookup_idx
  on public.code_change_otp_challenges(repository, pull_request_number, head_sha, created_at desc);
alter table public.code_change_otp_challenges enable row level security;
revoke all on public.code_change_otp_challenges from public, anon, authenticated;


-- Atomically enforce the per-PR OTP request limit and create its challenge.
create or replace function public.create_code_change_otp_challenge(
  p_id uuid,
  p_repository text,
  p_pull_request_number integer,
  p_head_sha text,
  p_code_hash text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $otp_create$
declare
  recent_count integer;
begin
  if p_repository is null or p_pull_request_number < 1
     or p_head_sha !~ '^[0-9a-f]{40}
create or replace function public.increment_code_change_otp_attempt(p_challenge_id uuid)
returns integer
language sql
security definer
set search_path = ''
as $otp$
  update public.code_change_otp_challenges
  set attempts = attempts + 1
  where id = p_challenge_id
    and consumed_at is null
    and expires_at > now()
    and attempts < 5
  returning attempts;
$otp$;

revoke all on function public.increment_code_change_otp_attempt(uuid) from public, anon, authenticated;
grant execute on function public.increment_code_change_otp_attempt(uuid) to service_role;
 or p_code_hash is null
     or p_expires_at <= now() then
    raise exception 'Invalid code approval challenge';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    p_repository || ':' || p_pull_request_number::text, 0
  ));
  select count(*) into recent_count
  from public.code_change_otp_challenges
  where repository = p_repository
    and pull_request_number = p_pull_request_number
    and created_at >= now() - interval '10 minutes';
  if recent_count >= 3 then
    return null;
  end if;

  insert into public.code_change_otp_challenges(
    id, repository, pull_request_number, head_sha, code_hash, expires_at
  ) values (
    p_id, p_repository, p_pull_request_number, p_head_sha, p_code_hash, p_expires_at
  );
  return p_id;
end;
$otp_create$;

revoke all on function public.create_code_change_otp_challenge(uuid, text, integer, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.create_code_change_otp_challenge(uuid, text, integer, text, text, timestamptz) to service_role;

-- Atomically consume one failed OTP attempt so concurrent requests cannot bypass the limit.
create or replace function public.increment_code_change_otp_attempt(p_challenge_id uuid)
returns integer
language sql
security definer
set search_path = ''
as $otp$
  update public.code_change_otp_challenges
  set attempts = attempts + 1
  where id = p_challenge_id
    and consumed_at is null
    and expires_at > now()
    and attempts < 5
  returning attempts;
$otp$;

revoke all on function public.increment_code_change_otp_attempt(uuid) from public, anon, authenticated;
grant execute on function public.increment_code_change_otp_attempt(uuid) to service_role;
