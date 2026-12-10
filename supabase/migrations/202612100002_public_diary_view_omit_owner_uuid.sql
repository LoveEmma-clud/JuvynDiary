-- The public diary feed needs the display name, not the owner's internal auth UUID.
-- Drop/recreate is required because CREATE OR REPLACE VIEW cannot remove an existing column.
drop view if exists public.public_diaries;

create view public.public_diaries
with (security_barrier = true, security_invoker = false)
as
select d.id, d.title, d.body, d.tags, d.photo_paths, d.created_at,
       coalesce(p.display_name, 'Juvyn 用户') as author_name
from public.diaries d
left join public.public_profile_names p on p.user_id = d.user_id
where d.visibility = 'public';

grant select on public.public_diaries to anon, authenticated;
