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
