-- Runtime privilege and RLS assertions against the PostgreSQL schema loaded by CI.
-- This verifies database grants/catalog state, not hosted Supabase JWT behavior.

do $$
declare
  table_name text;
begin
  if has_table_privilege('anon', 'public.diary_entries', 'SELECT')
     or has_table_privilege('authenticated', 'public.diary_entries', 'SELECT') then
    raise exception 'Private diary table must not be directly readable';
  end if;

  if not has_table_privilege('anon', 'public.public_diary_feed', 'SELECT')
     or not has_table_privilege('authenticated', 'public.public_diary_feed', 'SELECT') then
    raise exception 'Public diary feed must be readable';
  end if;

  foreach table_name in array array[
    'user_profiles','account_security_events','admin_audit_log',
    'diary_reports','feedback_rate_limits','user_notifications'
  ] loop
    if has_table_privilege('anon', 'public.' || table_name, 'SELECT') then
      raise exception 'Anonymous direct SELECT unexpectedly granted on %', table_name;
    end if;
  end loop;

  if has_table_privilege('anon', 'public.user_profiles', 'SELECT')
     or has_table_privilege('anon', 'public.account_security_events', 'SELECT')
     or has_table_privilege('authenticated', 'public.account_security_events', 'SELECT')
     or has_table_privilege('authenticated', 'public.admin_audit_log', 'SELECT')
     or has_table_privilege('authenticated', 'public.diary_reports', 'SELECT')
     or has_table_privilege('authenticated', 'public.feedback_rate_limits', 'SELECT') then
    raise exception 'Sensitive tables must not be directly readable';
  end if;

  if has_function_privilege('anon', 'public.get_my_diary_entries()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.get_my_diary_entries()', 'EXECUTE') then
    raise exception 'Owner diary RPC grants are incorrect';
  end if;

  if has_function_privilege('anon', 'public.get_admin_security_events(integer)', 'EXECUTE')
     or has_function_privilege('anon', 'public.get_admin_moderation_queue(integer)', 'EXECUTE')
     or has_function_privilege('anon', 'public.get_admin_pending_public_entries(integer)', 'EXECUTE') then
    raise exception 'Anonymous users must not execute admin RPCs';
  end if;

  if has_function_privilege('authenticated', 'public.record_failed_login(text)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.record_failed_login(text)', 'EXECUTE') then
    raise exception 'Failed-login audit RPC must be service-role only';
  end if;

  if has_column_privilege('authenticated', 'public.diary_entries', 'moderation_status', 'INSERT')
     or has_column_privilege('authenticated', 'public.diary_entries', 'moderation_status', 'UPDATE') then
    raise exception 'Clients must not write moderation_status';
  end if;

  foreach table_name in array array[
    'user_profiles','friend_requests','friendships','diary_entries',
    'diary_likes','diary_favorites','account_security_events',
    'admin_audit_log','diary_reports','diary_comments',
    'user_notifications','feedback_rate_limits'
  ] loop
    if not exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname=table_name and c.relrowsecurity
    ) then
      raise exception 'Row-level security is not enabled on public.%', table_name;
    end if;
  end loop;

  if not exists (
    select 1 from pg_views
    where schemaname='public' and viewname='public_diary_feed'
      and definition ilike '%visibility = ''public''%'
      and definition ilike '%moderation_status = ''visible''%'
  ) then
    raise exception 'Public feed view must filter to visible public diaries';
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgname='diary_entries_public_review' and not tgisinternal
  ) then
    raise exception 'Public diary review trigger is missing';
  end if;
end
$$;



-- Private Storage must stay private and enforce per-user object paths.
do $
declare
  policy_record record;
begin
  if not exists (
    select 1 from storage.buckets
    where id='diary-photos' and name='diary-photos' and public=false
  ) then
    raise exception 'diary-photos bucket must exist and remain private';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects'
      and policyname='read own diary photos' and cmd='SELECT'
      and qual ilike '%diary-photos%'
      and qual ilike '%public_diary_feed%'
      and qual ilike '%foldername%'
  ) then
    raise exception 'Photo read policy must restrict private files to owner and approved public feed';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects'
      and policyname='upload own diary photos' and cmd='INSERT'
      and with_check ilike '%diary-photos%'
      and with_check ilike '%foldername%'
      and with_check ilike '%auth.uid%'
  ) then
    raise exception 'Photo upload policy must require the authenticated owner folder';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects'
      and policyname='update own diary photos' and cmd='UPDATE'
      and qual ilike '%diary-photos%'
      and qual ilike '%foldername%'
      and with_check ilike '%auth.uid%'
  ) then
    raise exception 'Photo update policy must enforce ownership before and after update';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects'
      and policyname='delete own diary photos' and cmd='DELETE'
      and qual ilike '%diary-photos%'
      and qual ilike '%foldername%'
      and qual ilike '%auth.uid%'
  ) then
    raise exception 'Photo delete policy must require the authenticated owner folder';
  end if;
end
$;

select 'Database privilege, RLS, and private Storage assertions passed.' as result;
