-- Minimal Supabase-compatible PostgreSQL scaffolding for CI syntax/migration checks.
-- This is not a production Supabase schema and does not replace hosted RLS testing.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin;

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  created_at timestamptz not null default now(),
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  email_confirmed_at timestamptz
);

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create function auth.role()
returns text
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.role', true), '')
$$;

create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets(id),
  name text not null
);
alter table storage.objects enable row level security;

create function storage.foldername(p_name text)
returns text[]
language sql
immutable
as $$
  select case
    when strpos(p_name, '/') > 0 then array[split_part(p_name, '/', 1)]
    else array[]::text[]
  end
$$;

grant usage on schema auth, storage to anon, authenticated, service_role;
grant execute on function auth.role() to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated;
