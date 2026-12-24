-- StudyGarden Phase 3 Schema (Supabase / Postgres)
-- Run this in your Supabase SQL Editor.

create extension if not exists pgcrypto;

-- 1. Profiles (first sign-in asks only for display_name and avatar_plant)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 32),
  avatar_plant text not null default 'sunflower' check (avatar_plant in ('sunflower', 'lavender', 'monstera')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Private Solo Plants (synced across devices for signed-in users)
create table if not exists public.solo_plants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plant_type text not null check (plant_type in ('sunflower', 'lavender', 'monstera')),
  stage text not null check (stage in ('sprout', 'full')),
  outcome text not null check (outcome in ('completed', 'gave_up')),
  duration_seconds integer not null check (duration_seconds >= 0),
  completed_at timestamptz not null default now()
);

create index if not exists solo_plants_user_completed_idx
  on public.solo_plants (user_id, completed_at desc);

-- 3. Study Together Rooms (max 10 members, shared timer)
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 48),
  invite_code text not null unique check (invite_code ~ '^[0-9]{6}$'),
  host_id uuid not null references auth.users(id),
  timer_status text not null default 'idle' check (timer_status in ('idle', 'running')),
  timer_duration_seconds integer not null default 1500 check (timer_duration_seconds > 0),
  timer_started_at timestamptz,
  timer_end_at timestamptz,
  active_session_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists rooms_host_id_idx
  on public.rooms (host_id);

-- 4. Room Members
create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('host', 'member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists room_members_user_id_idx
  on public.room_members (user_id);

-- 5. Shared Room Garden Plants (one plant per member per group session)
create table if not exists public.room_plants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  session_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  plant_type text not null check (plant_type in ('sunflower', 'lavender', 'monstera')),
  stage text not null check (stage in ('sprout', 'full')),
  outcome text not null check (outcome in ('completed', 'gave_up')),
  duration_seconds integer not null check (duration_seconds >= 0),
  completed_at timestamptz not null default now(),
  unique (room_id, session_id, user_id)
);

create index if not exists room_plants_room_completed_idx
  on public.room_plants (room_id, completed_at desc);

create index if not exists room_plants_user_completed_idx
  on public.room_plants (user_id, completed_at desc);

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Helper: check whether the current authenticated user is a member of a room (avoids RLS recursion)
create or replace function private.is_room_member(p_room_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.room_members rm
    where rm.room_id = p_room_id
      and rm.user_id = (select auth.uid())
  );
$$;

-- Helper: check whether the current authenticated user shares any room with another user
create or replace function private.shares_room_with(p_other_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.room_members mine
    join public.room_members theirs on theirs.room_id = mine.room_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_other_user_id
  );
$$;

-- Helper: generate a unique 6-digit numeric invite code
create or replace function private.generate_invite_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  loop
    v_code := lpad(floor(random() * 1000000)::int::text, 6, '0');
    exit when not exists (select 1 from public.rooms where invite_code = v_code);
  end loop;
  return v_code;
end;
$$;

-- Server clock helper for late-joiner timer sync
create or replace function public.get_server_time()
returns timestamptz
language sql
stable
set search_path = public
as $$
  select now();
$$;

-- Create a room and add creator as host
create or replace function public.create_room(p_name text)
returns public.rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_name text := trim(coalesce(p_name, ''));
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Sign in required to create a room.';
  end if;

  if char_length(v_clean_name) < 1 or char_length(v_clean_name) > 48 then
    raise exception 'Room name must be between 1 and 48 characters.';
  end if;

  insert into public.rooms (name, invite_code, host_id)
  values (v_clean_name, private.generate_invite_code(), v_uid)
  returning * into v_room;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'host');

  return v_room;
end;
$$;

-- Join a room by 6-digit code (enforces 10-member limit atomically)
create or replace function public.join_room_by_code(p_code text)
returns public.rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_code text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g');
  v_room public.rooms;
  v_member_count integer;
begin
  if v_uid is null then
    raise exception 'Sign in required to join a room.';
  end if;

  if v_clean_code !~ '^[0-9]{6}$' then
    raise exception 'Please enter a valid 6-digit invite code.';
  end if;

  select * into v_room
  from public.rooms
  where invite_code = v_clean_code
  for update;

  if not found then
    raise exception 'No study room found for code %.', v_clean_code;
  end if;

  if exists (
    select 1 from public.room_members
    where room_id = v_room.id and user_id = v_uid
  ) then
    return v_room;
  end if;

  select count(*) into v_member_count
  from public.room_members
  where room_id = v_room.id;

  if v_member_count >= 10 then
    raise exception 'This room is full (10 members maximum).';
  end if;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'member');

  return v_room;
end;
$$;

-- Leave a room; if host leaves, pass host role to earliest remaining member or delete empty room
create or replace function public.leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_next_host uuid;
begin
  if v_uid is null then
    raise exception 'Sign in required.';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    return;
  end if;

  delete from public.room_members
  where room_id = p_room_id and user_id = v_uid;

  if v_room.host_id = v_uid then
    select user_id into v_next_host
    from public.room_members
    where room_id = p_room_id
    order by joined_at asc
    limit 1;

    if v_next_host is null then
      delete from public.rooms where id = p_room_id;
    else
      update public.rooms
      set host_id = v_next_host
      where id = p_room_id;

      update public.room_members
      set role = 'host'
      where room_id = p_room_id and user_id = v_next_host;
    end if;
  end if;
end;
$$;

-- Host removes a member from the room
create or replace function public.kick_room_member(p_room_id uuid, p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_host_id uuid;
begin
  if v_uid is null then
    raise exception 'Sign in required.';
  end if;

  select host_id into v_host_id
  from public.rooms
  where id = p_room_id;

  if v_host_id is null then
    raise exception 'Room not found.';
  end if;

  if v_host_id <> v_uid then
    raise exception 'Only the host can remove members.';
  end if;

  if p_target_user_id = v_uid then
    raise exception 'Use Leave Room to leave as host.';
  end if;

  delete from public.room_members
  where room_id = p_room_id and user_id = p_target_user_id;
end;
$$;

-- Host resets the 6-digit invite code
create or replace function public.reset_room_invite_code(p_room_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_host_id uuid;
  v_new_code text;
begin
  if v_uid is null then
    raise exception 'Sign in required.';
  end if;

  select host_id into v_host_id
  from public.rooms
  where id = p_room_id
  for update;

  if v_host_id is null then
    raise exception 'Room not found.';
  end if;

  if v_host_id <> v_uid then
    raise exception 'Only the host can reset the invite code.';
  end if;

  v_new_code := private.generate_invite_code();

  update public.rooms
  set invite_code = v_new_code
  where id = p_room_id;

  return v_new_code;
end;
$$;

-- Host starts the shared room timer
create or replace function public.start_room_timer(p_room_id uuid, p_duration_seconds integer)
returns public.rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Sign in required.';
  end if;

  if p_duration_seconds is null or p_duration_seconds < 5 or p_duration_seconds > 7200 then
    raise exception 'Timer duration must be between 5 seconds and 2 hours.';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found.';
  end if;

  if v_room.host_id <> v_uid then
    raise exception 'Only the host can start the group timer.';
  end if;

  update public.rooms
  set timer_status = 'running',
      timer_duration_seconds = p_duration_seconds,
      timer_started_at = v_now,
      timer_end_at = v_now + make_interval(secs => p_duration_seconds),
      active_session_id = gen_random_uuid()
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

-- Host resets/stops the shared timer back to idle
create or replace function public.stop_room_timer(p_room_id uuid)
returns public.rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Sign in required.';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found.';
  end if;

  if v_room.host_id <> v_uid then
    raise exception 'Only the host can reset the group timer.';
  end if;

  update public.rooms
  set timer_status = 'idle',
      timer_started_at = null,
      timer_end_at = null,
      active_session_id = null
  where id = p_room_id
  returning * into v_room;

  return v_room;
end;
$$;

-- Record one plant per member for a group session (completed or left early)
create or replace function public.record_room_plant(
  p_room_id uuid,
  p_session_id uuid,
  p_plant_type text,
  p_stage text,
  p_outcome text,
  p_duration_seconds integer
)
returns public.room_plants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.room_plants;
begin
  if v_uid is null then
    raise exception 'Sign in required.';
  end if;

  if not private.is_room_member(p_room_id) then
    raise exception 'You are not a member of this room.';
  end if;

  insert into public.room_plants (
    room_id, session_id, user_id, plant_type, stage, outcome, duration_seconds
  )
  values (
    p_room_id,
    p_session_id,
    v_uid,
    case when p_plant_type in ('sunflower', 'lavender', 'monstera') then p_plant_type else 'sunflower' end,
    case when p_stage = 'full' then 'full' else 'sprout' end,
    case when p_outcome = 'completed' then 'completed' else 'gave_up' end,
    greatest(0, coalesce(p_duration_seconds, 0))
  )
  on conflict (room_id, session_id, user_id) do nothing;

  select * into v_row
  from public.room_plants
  where room_id = p_room_id
    and session_id = p_session_id
    and user_id = v_uid;

  return v_row;
end;
$$;

-- Delete the currently authenticated user's account and all associated data
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
begin
  if v_uid is null then
    raise exception 'Sign in required.';
  end if;

  for v_room_id in
    select room_id from public.room_members where user_id = v_uid
  loop
    perform public.leave_room(v_room_id);
  end loop;

  delete from public.rooms where host_id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.solo_plants enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_plants enable row level security;

-- Profiles policies
drop policy if exists "Authenticated users can read profiles" on public.profiles;
drop policy if exists "Users can read own or room member profiles" on public.profiles;
create policy "Users can read own or room member profiles"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or private.shares_room_with(id));

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Solo plants policies
drop policy if exists "Users can read own solo plants" on public.solo_plants;
create policy "Users can read own solo plants"
  on public.solo_plants for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own solo plants" on public.solo_plants;
create policy "Users can insert own solo plants"
  on public.solo_plants for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own solo plants" on public.solo_plants;
create policy "Users can delete own solo plants"
  on public.solo_plants for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Room policies (read-only via RLS; writes go through validated RPCs above)
drop policy if exists "Room members can view rooms" on public.rooms;
create policy "Room members can view rooms"
  on public.rooms for select
  to authenticated
  using (private.is_room_member(id));

drop policy if exists "Room members can view membership" on public.room_members;
create policy "Room members can view membership"
  on public.room_members for select
  to authenticated
  using (private.is_room_member(room_id));

drop policy if exists "Room members can view shared plants" on public.room_plants;
create policy "Room members can view shared plants"
  on public.room_plants for select
  to authenticated
  using (private.is_room_member(room_id));

-- Lock down default PUBLIC execute privileges and grant explicitly
revoke all on function private.is_room_member(uuid) from public;
grant execute on function private.is_room_member(uuid) to authenticated;

revoke all on function private.shares_room_with(uuid) from public;
grant execute on function private.shares_room_with(uuid) to authenticated;

revoke all on function private.generate_invite_code() from public;

revoke all on function public.get_server_time() from public;
grant execute on function public.get_server_time() to anon, authenticated;

revoke all on function public.create_room(text) from public, anon;
grant execute on function public.create_room(text) to authenticated;

revoke all on function public.join_room_by_code(text) from public, anon;
grant execute on function public.join_room_by_code(text) to authenticated;

revoke all on function public.leave_room(uuid) from public, anon;
grant execute on function public.leave_room(uuid) to authenticated;

revoke all on function public.kick_room_member(uuid, uuid) from public, anon;
grant execute on function public.kick_room_member(uuid, uuid) to authenticated;

revoke all on function public.reset_room_invite_code(uuid) from public, anon;
grant execute on function public.reset_room_invite_code(uuid) to authenticated;

revoke all on function public.start_room_timer(uuid, integer) from public, anon;
grant execute on function public.start_room_timer(uuid, integer) to authenticated;

revoke all on function public.stop_room_timer(uuid) from public, anon;
grant execute on function public.stop_room_timer(uuid) to authenticated;

revoke all on function public.record_room_plant(uuid, uuid, text, text, text, integer) from public, anon;
grant execute on function public.record_room_plant(uuid, uuid, text, text, text, integer) to authenticated;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- Realtime replication
alter table public.rooms replica identity full;
alter table public.room_members replica identity full;
alter table public.room_plants replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_members'
  ) then
    alter publication supabase_realtime add table public.room_members;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_plants'
  ) then
    alter publication supabase_realtime add table public.room_plants;
  end if;
end $$;
