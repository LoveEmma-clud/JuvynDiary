-- Repair the masked-login audit function for projects that already ran the
-- initial schema before the function-body integrity fix.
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
     or p_identifier !~ '^[^@]+[*]{3}@[^@]+[.][^@]+$' then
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
