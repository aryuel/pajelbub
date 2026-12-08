create function private.is_member_by_topic(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_topic ~ '(^|:)room:[A-HJ-NP-Z2-9]{6}$'
    and exists (
      select 1
      from public.rooms r
      join public.room_members m on m.room_id = r.id
      where r.code = right(p_topic, 6)
        and r.expires_at > now()
        and m.user_id = (select auth.uid())
    );
$$;

revoke execute on function private.is_member_by_topic(text) from public, anon;
grant execute on function private.is_member_by_topic(text) to authenticated;

create policy room_members_receive on realtime.messages
  for select to authenticated
  using (
    extension in ('broadcast', 'presence')
    and private.is_member_by_topic((select realtime.topic()))
  );

create policy room_members_send on realtime.messages
  for insert to authenticated
  with check (
    extension in ('broadcast', 'presence')
    and private.is_member_by_topic((select realtime.topic()))
  );
