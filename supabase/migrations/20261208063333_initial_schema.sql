create table public.rooms (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  host_id     uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  difficulty  text not null default 'easy' check (difficulty in ('easy', 'medium', 'hard')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '24 hours'
);

create index rooms_host_expires_idx on public.rooms (host_id, expires_at);

create table public.room_members (
  room_id      uuid not null references public.rooms (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  color        text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  joined_at    timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index room_members_user_id_idx on public.room_members (user_id);

create table public.rounds (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references public.rooms (id) on delete cascade,
  round_no    int  not null check (round_no > 0),
  photo_key   text not null check (photo_key ~ '^[A-Za-z0-9._-]{1,120}$'),
  seed        bigint not null,
  difficulty  text not null check (difficulty in ('easy', 'medium', 'hard')),
  cols        int  not null check (cols > 0),
  rows        int  not null check (rows > 0),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  paused_ms   int  not null default 0 check (paused_ms >= 0),
  duration_ms int  check (duration_ms >= 0),
  snapshot    jsonb,
  snapshot_at timestamptz,
  unique (room_id, round_no)
);

create unique index rounds_one_active_per_room on public.rounds (room_id) where finished_at is null;

create table public.join_attempts (
  user_id      uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index join_attempts_user_time on public.join_attempts (user_id, attempted_at);

alter table public.rooms         enable row level security;
alter table public.room_members  enable row level security;
alter table public.rounds        enable row level security;
alter table public.join_attempts enable row level security;

create function public.is_member(p_room_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_member(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;

create policy rooms_select on public.rooms
  for select to authenticated using (public.is_member(id));

create policy members_select on public.room_members
  for select to authenticated using (public.is_member(room_id));

create policy rounds_select on public.rounds
  for select to authenticated using (public.is_member(room_id));

revoke all on public.rooms, public.room_members, public.rounds, public.join_attempts from public, anon, authenticated;
grant select on public.rooms, public.room_members, public.rounds to authenticated;
grant all on public.rooms, public.room_members, public.rounds, public.join_attempts to service_role;
