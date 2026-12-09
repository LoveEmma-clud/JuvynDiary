-- Tighten friend-request creation and transitions.
-- Clients may create pending requests only; only the intended receiver may
-- transition a pending request to accepted (through the RPC) or declined.

drop policy if exists "sender creates friend request" on public.friend_requests;
drop policy if exists "sender creates pending friend request" on public.friend_requests;
create policy "sender creates pending friend request" on public.friend_requests
for insert to authenticated
with check (sender_id = auth.uid() and status = 'pending');

create or replace function public.guard_friend_request_transition()
returns trigger
language plpgsql
set search_path = ''
as $guard$
begin
  if new.sender_id is distinct from old.sender_id
     or new.receiver_id is distinct from old.receiver_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Friend request participants and creation time are immutable';
  end if;

  if old.status <> 'pending'
     or new.status not in ('accepted', 'declined')
     or auth.uid() is distinct from old.receiver_id then
    raise exception 'Only the recipient may accept or decline a pending request';
  end if;

  new.updated_at := now();
  return new;
end;
$guard$;

drop trigger if exists guard_friend_request_transition_before_update on public.friend_requests;
create trigger guard_friend_request_transition_before_update
before update on public.friend_requests
for each row execute function public.guard_friend_request_transition();

revoke all on function public.guard_friend_request_transition() from public, anon, authenticated;


-- Prevent duplicate pending requests in either direction, including concurrent attempts.
create unique index if not exists friend_requests_pending_unordered_pair_idx
  on public.friend_requests(least(sender_id, receiver_id), greatest(sender_id, receiver_id))
  where status = 'pending';

create or replace function public.send_friend_request_by_identity(p_identity text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $send_friend_request$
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

  perform pg_advisory_xact_lock(hashtextextended(
    'friend-request:' || least(auth.uid(), target_id)::text || ':' ||
    greatest(auth.uid(), target_id)::text, 0
  ));
  if exists (
    select 1 from public.friendships f
    where f.user_low = least(auth.uid(), target_id)
      and f.user_high = greatest(auth.uid(), target_id)
  ) then
    raise exception 'Users are already friends';
  end if;
  if exists (
    select 1 from public.friend_requests fr
    where fr.status = 'pending'
      and ((fr.sender_id = auth.uid() and fr.receiver_id = target_id)
        or (fr.sender_id = target_id and fr.receiver_id = auth.uid()))
  ) then
    raise exception 'A pending request already exists';
  end if;

  insert into public.friend_requests(sender_id, receiver_id)
  values (auth.uid(), target_id)
  returning id into request_id;
  return request_id;
exception when unique_violation then
  raise exception 'A pending request already exists';
end;
$send_friend_request$;

revoke all on function public.send_friend_request_by_identity(text) from public, anon;
grant execute on function public.send_friend_request_by_identity(text) to authenticated;
