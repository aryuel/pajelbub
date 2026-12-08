create function private.generate_room_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(6);
  v_code text := '';
  v_idx int;
begin
  for v_idx in 0..5 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_idx) & 31) + 1, 1);
  end loop;
  return v_code;
end;
$$;

revoke execute on function private.generate_room_code() from public, anon, authenticated;

create function public.create_room(p_display_name text, p_color text)
returns table (room_id uuid, code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_active_rooms int;
  v_room_id uuid;
  v_code text;
  v_attempt int;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 20 or v_name ~ '[[:cntrl:]]' then
    raise exception 'invalid_input';
  end if;

  if coalesce(p_color, '') !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'invalid_input';
  end if;

  perform pg_advisory_xact_lock(hashtext('create:' || v_uid::text));

  select count(*) into v_active_rooms
  from public.rooms r
  where r.host_id = v_uid
    and r.expires_at > now();

  if v_active_rooms >= 5 then
    raise exception 'too_many_rooms';
  end if;

  for v_attempt in 1..5 loop
    v_code := private.generate_room_code();
    begin
      insert into public.rooms (code, host_id)
      values (v_code, v_uid)
      returning id into v_room_id;

      insert into public.room_members (room_id, user_id, display_name, color)
      values (v_room_id, v_uid, v_name, p_color);

      return query select v_room_id, v_code;
      return;
    exception
      when unique_violation then
        if v_attempt = 5 then
          raise;
        end if;
    end;
  end loop;
end;
$$;

revoke execute on function public.create_room(text, text) from public, anon;
grant execute on function public.create_room(text, text) to authenticated;

create function public.join_room(p_code text, p_display_name text, p_color text)
returns table (room_id uuid, error text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_attempts int;
  v_room_id uuid;
  v_member_count int;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 20 or v_name ~ '[[:cntrl:]]' then
    return query select null::uuid, 'invalid_input'::text;
    return;
  end if;

  if coalesce(p_color, '') !~ '^#[0-9a-fA-F]{6}$' then
    return query select null::uuid, 'invalid_input'::text;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext('join:' || v_uid::text));

  select count(*) into v_attempts
  from public.join_attempts ja
  where ja.user_id = v_uid
    and ja.attempted_at > now() - interval '1 minute';

  if v_attempts >= 10 then
    return query select null::uuid, 'too_many_attempts'::text;
    return;
  end if;

  insert into public.join_attempts (user_id) values (v_uid);

  select r.id into v_room_id
  from public.rooms r
  where r.code = v_code
    and r.expires_at > now()
  for update;

  if v_room_id is null then
    return query select null::uuid, 'room_not_found'::text;
    return;
  end if;

  if exists (
    select 1 from public.room_members m
    where m.room_id = v_room_id and m.user_id = v_uid
  ) then
    return query select v_room_id, null::text;
    return;
  end if;

  select count(*) into v_member_count
  from public.room_members m
  where m.room_id = v_room_id;

  if v_member_count >= 2 then
    return query select null::uuid, 'room_full'::text;
    return;
  end if;

  insert into public.room_members (room_id, user_id, display_name, color)
  values (v_room_id, v_uid, v_name, p_color);

  return query select v_room_id, null::text;
end;
$$;

revoke execute on function public.join_room(text, text, text) from public, anon;
grant execute on function public.join_room(text, text, text) to authenticated;
