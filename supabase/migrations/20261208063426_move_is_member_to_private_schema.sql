create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.is_member(p_room_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.user_id = (select auth.uid())
  );
$$;

revoke execute on function private.is_member(uuid) from public, anon;
grant execute on function private.is_member(uuid) to authenticated;

drop policy rooms_select on public.rooms;
drop policy members_select on public.room_members;
drop policy rounds_select on public.rounds;

create policy rooms_select on public.rooms
  for select to authenticated using (private.is_member(id));

create policy members_select on public.room_members
  for select to authenticated using (private.is_member(room_id));

create policy rounds_select on public.rounds
  for select to authenticated using (private.is_member(room_id));

drop function public.is_member(uuid);
