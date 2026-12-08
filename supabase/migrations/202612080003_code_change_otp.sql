-- Bootstrap-only database objects for the owner email OTP merge gate.
-- This migration is intentionally independent of the application schema so the
-- approval service can be enabled before the main application PR is merged.

create table if not exists public.code_change_otp_challenges (
  id uuid primary key,
  repository text not null,
  pull_request_number integer not null check (pull_request_number > 0),
  head_sha text not null check (head_sha ~ '^[0-9a-f]{40}$'),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists code_change_otp_lookup_idx
  on public.code_change_otp_challenges(repository, pull_request_number, head_sha, created_at desc);

alter table public.code_change_otp_challenges enable row level security;
revoke all on public.code_change_otp_challenges from public, anon, authenticated;
grant select, insert, update on public.code_change_otp_challenges to service_role;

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
  if p_id is null
     or p_repository is null
     or p_repository <> 'LoveEmma-clud/JuvynDiary'
     or p_pull_request_number is null or p_pull_request_number < 1
     or p_head_sha is null or p_head_sha !~ '^[0-9a-f]{40}$'
     or p_code_hash is null or p_code_hash !~ '^[0-9a-f]{64}$'
     or p_expires_at is null
     or p_expires_at <= now()
     or p_expires_at > now() + interval '10 minutes' then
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
