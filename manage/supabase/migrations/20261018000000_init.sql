-- One J Spa booking desk.
-- Run once in the Supabase SQL editor, then run supabase/seed.sql.
-- Re-running this file is safe: objects are created or replaced.

create extension if not exists btree_gist;

do $$ begin
  create type public.app_role as enum ('admin', 'therapist', 'receptionist');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.booking_status as enum ('pending', 'confirmed', 'completed', 'cancelled');
exception when duplicate_object then null;
end $$;

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10, 2) not null,
  duration_minutes integer not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint services_name_not_blank check (char_length(trim(name)) > 0),
  constraint services_price_nonnegative check (price >= 0),
  constraint services_duration_positive check (duration_minutes > 0)
);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  weekly_schedule jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint staff_name_not_blank check (char_length(trim(name)) > 0),
  constraint staff_schedule_object check (jsonb_typeof(weekly_schedule) = 'object')
);

create table if not exists public.staff_services (
  staff_id uuid not null references public.staff (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  primary key (staff_id, service_id)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  staff_id uuid references public.staff (id) on delete restrict,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  constraint therapist_has_staff check (
    (role = 'therapist' and staff_id is not null)
    or role <> 'therapist'
  )
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null,
  guest_phone text not null,
  service_id uuid not null references public.services (id),
  staff_id uuid not null references public.staff (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.booking_status not null default 'pending',
  auto_assigned boolean not null default false,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  constraint bookings_time_order check (ends_at > starts_at),
  constraint bookings_guest_name check (char_length(trim(guest_name)) > 0),
  constraint bookings_guest_phone check (char_length(trim(guest_phone)) >= 6)
);

create table if not exists public.time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  constraint time_off_order check (ends_at > starts_at)
);

create index if not exists bookings_starts_idx on public.bookings (starts_at);
create index if not exists bookings_staff_starts_idx on public.bookings (staff_id, starts_at);
create index if not exists time_off_staff_starts_idx on public.time_off (staff_id, starts_at);
create index if not exists profiles_staff_idx on public.profiles (staff_id);

-- Cancelled rows stay in the table but do not occupy the therapist.
do $$ begin
  alter table public.bookings
    add constraint bookings_no_staff_overlap
    exclude using gist (
      staff_id with =,
      tstzrange(starts_at, ends_at, '[)') with &&
    )
    where (status <> 'cancelled');
exception when duplicate_object then null;
end $$;

create or replace function public.my_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.my_staff_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select staff_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_desk()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.my_role() in ('admin', 'receptionist'), false)
$$;

create or replace function public.staff_on_shift(
  p_staff uuid,
  p_start timestamptz,
  p_end timestamptz
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sched jsonb;
  v_shift jsonb;
  v_local_start timestamp;
  v_local_end timestamp;
  v_dow integer;
  v_key text;
  v_shift_start timestamp;
  v_shift_end timestamp;
begin
  select weekly_schedule into v_sched
  from public.staff
  where id = p_staff and active;

  if v_sched is null then
    return false;
  end if;

  v_local_start := p_start at time zone 'Asia/Hong_Kong';
  v_local_end := p_end at time zone 'Asia/Hong_Kong';

  if v_local_start::date <> v_local_end::date then
    return false;
  end if;

  v_dow := extract(dow from v_local_start)::integer;
  v_key := (array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'])[v_dow + 1];
  v_shift := v_sched -> v_key;

  if v_shift is null or jsonb_typeof(v_shift) <> 'object' then
    return false;
  end if;

  if coalesce(v_shift->>'start', '') !~ '^\d{2}:\d{2}$'
     or coalesce(v_shift->>'end', '') !~ '^\d{2}:\d{2}$' then
    return false;
  end if;

  v_shift_start := v_local_start::date + (v_shift->>'start')::time;
  v_shift_end := v_local_start::date + (v_shift->>'end')::time;

  return v_local_start >= v_shift_start and v_local_end <= v_shift_end;
end;
$$;

create or replace function public.staff_is_free(
  p_staff uuid,
  p_start timestamptz,
  p_end timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.staff_on_shift(p_staff, p_start, p_end)
    and not exists (
      select 1
      from public.time_off t
      where t.staff_id = p_staff
        and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(p_start, p_end, '[)')
    )
    and not exists (
      select 1
      from public.bookings b
      where b.staff_id = p_staff
        and b.status <> 'cancelled'
        and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_start, p_end, '[)')
    );
$$;

create or replace function public.create_booking(
  p_guest_name text,
  p_guest_phone text,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_staff_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service public.services%rowtype;
  v_end timestamptz;
  v_staff uuid;
  v_row public.bookings%rowtype;
  v_pick record;
  v_local_start timestamp;
  v_local_end timestamp;
begin
  if not public.is_desk() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_guest_name is null
     or char_length(trim(p_guest_name)) = 0
     or char_length(trim(p_guest_name)) > 100
     or p_guest_phone is null
     or char_length(trim(p_guest_phone)) < 6
     or char_length(trim(p_guest_phone)) > 30 then
    raise exception 'invalid guest';
  end if;

  if p_starts_at is null or p_starts_at < now() - interval '1 minute' then
    raise exception 'cannot book in the past';
  end if;

  select * into v_service
  from public.services
  where id = p_service_id and active;

  if not found then
    raise exception 'service not found';
  end if;

  v_end := p_starts_at + make_interval(mins => v_service.duration_minutes);
  v_local_start := p_starts_at at time zone 'Asia/Hong_Kong';
  v_local_end := v_end at time zone 'Asia/Hong_Kong';

  if v_local_start::date <> v_local_end::date
     or v_local_start::time < time '12:00'
     or v_local_end::time > time '22:00' then
    raise exception 'outside business hours';
  end if;

  if p_staff_id is not null then
    if not exists (
      select 1
      from public.staff s
      join public.staff_services ss on ss.staff_id = s.id
      where s.id = p_staff_id
        and s.active
        and ss.service_id = p_service_id
    ) then
      raise exception 'therapist cannot perform this service';
    end if;

    perform 1 from public.staff where id = p_staff_id for update;

    if not public.staff_is_free(p_staff_id, p_starts_at, v_end) then
      raise exception 'therapist is not available at that time';
    end if;

    begin
      insert into public.bookings (
        guest_name, guest_phone, service_id, staff_id,
        starts_at, ends_at, status, auto_assigned, created_by
      ) values (
        trim(p_guest_name), trim(p_guest_phone), p_service_id, p_staff_id,
        p_starts_at, v_end, 'pending', false, auth.uid()
      )
      returning * into v_row;
    exception
      when exclusion_violation then
        raise exception 'therapist is not available at that time';
    end;

    return to_jsonb(v_row);
  end if;

  for v_pick in
    select s.id
    from public.staff s
    join public.staff_services ss
      on ss.staff_id = s.id and ss.service_id = p_service_id
    where s.active
      and public.staff_is_free(s.id, p_starts_at, v_end)
    order by (
      select count(*)
      from public.bookings b
      where b.staff_id = s.id
        and b.status <> 'cancelled'
        and (b.starts_at at time zone 'Asia/Hong_Kong')::date
            = (p_starts_at at time zone 'Asia/Hong_Kong')::date
    ), s.name
  loop
    v_staff := v_pick.id;
    perform 1 from public.staff where id = v_staff for update;

    if not public.staff_is_free(v_staff, p_starts_at, v_end) then
      continue;
    end if;

    begin
      insert into public.bookings (
        guest_name, guest_phone, service_id, staff_id,
        starts_at, ends_at, status, auto_assigned, created_by
      ) values (
        trim(p_guest_name), trim(p_guest_phone), p_service_id, v_staff,
        p_starts_at, v_end, 'pending', true, auth.uid()
      )
      returning * into v_row;
      return to_jsonb(v_row);
    exception
      when exclusion_violation then
        null;
    end;
  end loop;

  raise exception 'no therapist available at that time';
end;
$$;

create or replace function public.open_slots(
  p_service_id uuid,
  p_day date,
  p_staff_id uuid default null
)
returns table (
  starts_at timestamptz,
  staff_id uuid,
  staff_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_dur integer;
  v_cursor timestamptz;
  v_day_start timestamptz;
  v_close timestamptz;
  v_end timestamptz;
begin
  if not public.is_desk() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select duration_minutes into v_dur
  from public.services
  where id = p_service_id and active;

  if v_dur is null then
    raise exception 'service not found';
  end if;

  v_day_start := p_day::timestamp at time zone 'Asia/Hong_Kong';
  v_cursor := v_day_start + interval '12 hours';
  v_close := v_day_start + interval '22 hours';

  while v_cursor + make_interval(mins => v_dur) <= v_close loop
    v_end := v_cursor + make_interval(mins => v_dur);
    return query
      select v_cursor, s.id, s.name
      from public.staff s
      join public.staff_services ss
        on ss.staff_id = s.id and ss.service_id = p_service_id
      where s.active
        and (p_staff_id is null or s.id = p_staff_id)
        and public.staff_is_free(s.id, v_cursor, v_end)
      order by s.name;
    v_cursor := v_cursor + interval '30 minutes';
  end loop;
end;
$$;

create or replace function public.bookings_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_setting('app.moving_booking', true) = 'on' then
    return new;
  end if;

  if current_user in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  if not public.is_desk() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if (new.guest_name, new.guest_phone, new.service_id, new.staff_id, new.starts_at, new.ends_at, new.auto_assigned, new.created_by, new.created_at)
     is distinct from
     (old.guest_name, old.guest_phone, old.service_id, old.staff_id, old.starts_at, old.ends_at, old.auto_assigned, old.created_by, old.created_at)
  then
    raise exception 'only status can be changed';
  end if;

  return new;
end;
$$;

create or replace function public.guard_time_off()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then
    if not public.is_desk() then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  end if;

  if new.ends_at <= new.starts_at then
    raise exception 'invalid leave range';
  end if;

  perform 1 from public.staff where id = new.staff_id for update;

  if exists (
    select 1
    from public.bookings b
    where b.staff_id = new.staff_id
      and b.status in ('pending', 'confirmed')
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(new.starts_at, new.ends_at, '[)')
  ) then
    raise exception 'therapist has a booking during this leave';
  end if;

  return new;
end;
$$;

drop trigger if exists bookings_guard_update on public.bookings;
create trigger bookings_guard_update
  before update on public.bookings
  for each row execute function public.bookings_guard_update();

drop trigger if exists time_off_guard on public.time_off;
create trigger time_off_guard
  before insert or update on public.time_off
  for each row execute function public.guard_time_off();

alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.staff_services enable row level security;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.time_off enable row level security;

drop policy if exists services_select on public.services;
create policy services_select on public.services
  for select to authenticated
  using (true);

drop policy if exists staff_select on public.staff;
create policy staff_select on public.staff
  for select to authenticated
  using (public.is_desk() or id = public.my_staff_id());

drop policy if exists staff_services_select on public.staff_services;
create policy staff_services_select on public.staff_services
  for select to authenticated
  using (public.is_desk() or staff_id = public.my_staff_id());

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_desk());

drop policy if exists bookings_select on public.bookings;
create policy bookings_select on public.bookings
  for select to authenticated
  using (public.is_desk() or staff_id = public.my_staff_id());

drop policy if exists bookings_update on public.bookings;
create policy bookings_update on public.bookings
  for update to authenticated
  using (public.is_desk())
  with check (public.is_desk());

drop policy if exists time_off_select on public.time_off;
create policy time_off_select on public.time_off
  for select to authenticated
  using (public.is_desk() or staff_id = public.my_staff_id());

drop policy if exists time_off_insert on public.time_off;
create policy time_off_insert on public.time_off
  for insert to authenticated
  with check (public.is_desk());

drop policy if exists time_off_delete on public.time_off;
create policy time_off_delete on public.time_off
  for delete to authenticated
  using (public.is_desk());

revoke all on public.services, public.staff, public.staff_services, public.profiles, public.bookings, public.time_off from public, anon, authenticated;
grant select on public.services, public.staff, public.staff_services, public.profiles, public.bookings, public.time_off to authenticated;
grant update (status) on public.bookings to authenticated;
grant insert, delete on public.time_off to authenticated;

create or replace function public.move_booking(
  p_booking_id uuid,
  p_staff_id uuid,
  p_starts_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking public.bookings%rowtype;
  v_service public.services%rowtype;
  v_end timestamptz;
  v_local_start timestamp;
  v_local_end timestamp;
  v_first uuid;
  v_second uuid;
begin
  if not public.is_desk() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'booking not found';
  end if;

  if v_booking.status = 'cancelled' then
    raise exception 'cancelled booking cannot be moved';
  end if;

  if p_starts_at is null or p_starts_at < now() - interval '1 minute' then
    raise exception 'cannot book in the past';
  end if;

  select * into v_service
  from public.services
  where id = v_booking.service_id and active;

  if not found then
    raise exception 'service not found';
  end if;

  v_end := p_starts_at + make_interval(mins => v_service.duration_minutes);
  v_local_start := p_starts_at at time zone 'Asia/Hong_Kong';
  v_local_end := v_end at time zone 'Asia/Hong_Kong';

  if v_local_start::date <> v_local_end::date
     or v_local_start::time < time '12:00'
     or v_local_end::time > time '22:00' then
    raise exception 'outside business hours';
  end if;

  if not exists (
    select 1
    from public.staff s
    join public.staff_services ss on ss.staff_id = s.id
    where s.id = p_staff_id
      and s.active
      and ss.service_id = v_booking.service_id
  ) then
    raise exception 'therapist cannot perform this service';
  end if;

  if p_staff_id = v_booking.staff_id then
    perform 1 from public.staff where id = p_staff_id for update;
  else
    if p_staff_id < v_booking.staff_id then
      v_first := p_staff_id;
      v_second := v_booking.staff_id;
    else
      v_first := v_booking.staff_id;
      v_second := p_staff_id;
    end if;
    perform 1 from public.staff where id = v_first for update;
    perform 1 from public.staff where id = v_second for update;
  end if;

  if not public.staff_on_shift(p_staff_id, p_starts_at, v_end) then
    raise exception 'therapist is not available at that time';
  end if;

  if exists (
    select 1
    from public.time_off t
    where t.staff_id = p_staff_id
      and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(p_starts_at, v_end, '[)')
  ) then
    raise exception 'therapist is not available at that time';
  end if;

  if exists (
    select 1
    from public.bookings b
    where b.staff_id = p_staff_id
      and b.id <> p_booking_id
      and b.status <> 'cancelled'
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts_at, v_end, '[)')
  ) then
    raise exception 'booking overlap';
  end if;

  perform set_config('app.moving_booking', 'on', true);

  update public.bookings
  set staff_id = p_staff_id,
      starts_at = p_starts_at,
      ends_at = v_end,
      auto_assigned = false
  where id = p_booking_id
  returning * into v_booking;

  return to_jsonb(v_booking);
exception
  when exclusion_violation then
    raise exception 'booking overlap';
end;
$$;

revoke all on function public.staff_on_shift(uuid, timestamptz, timestamptz) from public;
revoke all on function public.staff_is_free(uuid, timestamptz, timestamptz) from public;
revoke all on function public.create_booking(text, text, uuid, timestamptz, uuid) from public;
revoke all on function public.open_slots(uuid, date, uuid) from public;
revoke all on function public.move_booking(uuid, uuid, timestamptz) from public;
revoke all on function public.my_role() from public;
revoke all on function public.my_staff_id() from public;
revoke all on function public.is_desk() from public;

grant execute on function public.my_role() to authenticated;
grant execute on function public.my_staff_id() to authenticated;
grant execute on function public.is_desk() to authenticated;
grant execute on function public.create_booking(text, text, uuid, timestamptz, uuid) to authenticated;
grant execute on function public.open_slots(uuid, date, uuid) to authenticated;
grant execute on function public.move_booking(uuid, uuid, timestamptz) to authenticated;
