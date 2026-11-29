-- Public website booking. The anon key can read open times and insert a
-- pending row with source = 'website'. It cannot read other guests' bookings.
-- Run after the earlier booking migrations.

alter table public.bookings
  add column if not exists notes text not null default '';

alter table public.bookings
  add column if not exists source text not null default 'desk';

alter table public.bookings drop constraint if exists bookings_source_check;
alter table public.bookings
  add constraint bookings_source_check check (source in ('desk', 'website'));

create or replace function public.website_staff(p_duration integer)
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.name
  from public.staff s
  join public.staff_services ss on ss.staff_id = s.id
  join public.services sv on sv.id = ss.service_id
  where s.active
    and sv.active
    and sv.duration_minutes = p_duration
  order by s.name;
$$;

create or replace function public.website_open_slots(
  p_duration integer,
  p_day date,
  p_staff uuid
)
returns table (start_time text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_service_id uuid;
  v_cursor timestamptz;
  v_day_start timestamptz;
  v_close timestamptz;
  v_end timestamptz;
begin
  if p_duration not in (60, 90) or p_day is null or p_staff is null then
    return;
  end if;

  select sv.id into v_service_id
  from public.services sv
  join public.staff_services ss on ss.service_id = sv.id and ss.staff_id = p_staff
  where sv.active
    and sv.duration_minutes = p_duration
  order by sv.price, sv.id
  limit 1;

  if v_service_id is null then
    return;
  end if;

  v_day_start := p_day::timestamp at time zone 'Asia/Hong_Kong';
  v_cursor := v_day_start + interval '12 hours';
  v_close := v_day_start + interval '22 hours';

  while v_cursor + make_interval(mins => p_duration) <= v_close loop
    v_end := v_cursor + make_interval(mins => p_duration);
    if public.staff_is_free(p_staff, v_cursor, v_end) then
      start_time := to_char(v_cursor at time zone 'Asia/Hong_Kong', 'HH24:MI');
      return next;
    end if;
    v_cursor := v_cursor + interval '30 minutes';
  end loop;
end;
$$;

create or replace function public.website_full_dates(
  p_duration integer,
  p_staff uuid,
  p_year integer,
  p_month integer
)
returns table (day date)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_day date;
  v_last date;
  v_today date;
begin
  if p_duration not in (60, 90)
     or p_staff is null
     or p_month is null
     or p_month < 1
     or p_month > 12
     or p_year is null then
    return;
  end if;

  v_today := (timezone('Asia/Hong_Kong', now()))::date;
  v_day := make_date(p_year, p_month, 1);
  v_last := (v_day + interval '1 month' - interval '1 day')::date;

  while v_day <= v_last loop
    if v_day >= v_today
       and not exists (
         select 1 from public.website_open_slots(p_duration, v_day, p_staff)
       ) then
      day := v_day;
      return next;
    end if;
    v_day := v_day + 1;
  end loop;
end;
$$;

-- Insert only while the therapist row is locked and the slot is still free.
-- A second request for the same therapist waits, then writes zero rows.
create or replace function public.website_create_booking(
  p_guest_name text,
  p_guest_phone text,
  p_duration integer,
  p_staff uuid,
  p_day date,
  p_start_time text,
  p_notes text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service public.services%rowtype;
  v_start timestamptz;
  v_end timestamptz;
  v_local_start timestamp;
  v_local_end timestamp;
  v_id uuid;
  v_staff_name text;
begin
  if p_guest_name is null
     or char_length(trim(p_guest_name)) = 0
     or char_length(trim(p_guest_name)) > 100
     or p_guest_phone is null
     or char_length(trim(p_guest_phone)) < 6
     or char_length(trim(p_guest_phone)) > 30
     or p_duration not in (60, 90)
     or p_staff is null
     or p_day is null
     or p_start_time is null
     or p_start_time !~ '^\d{2}:\d{2}$' then
    raise exception 'invalid booking';
  end if;

  select sv.* into v_service
  from public.services sv
  join public.staff_services ss on ss.service_id = sv.id and ss.staff_id = p_staff
  join public.staff s on s.id = p_staff and s.active
  where sv.active
    and sv.duration_minutes = p_duration
  order by sv.price, sv.id
  limit 1;

  if not found then
    raise exception 'therapist cannot perform this service';
  end if;

  v_start := (p_day::timestamp + p_start_time::time) at time zone 'Asia/Hong_Kong';
  v_end := v_start + make_interval(mins => p_duration);
  v_local_start := v_start at time zone 'Asia/Hong_Kong';
  v_local_end := v_end at time zone 'Asia/Hong_Kong';

  if v_start < now() - interval '1 minute' then
    raise exception 'cannot book in the past';
  end if;

  if v_local_start::date <> v_local_end::date
     or v_local_start::time < time '12:00'
     or v_local_end::time > time '22:00'
     or extract(minute from v_local_start)::integer % 30 <> 0 then
    raise exception 'outside business hours';
  end if;

  perform 1 from public.staff where id = p_staff for update;

  begin
    insert into public.bookings (
      guest_name, guest_phone, service_id, staff_id,
      starts_at, ends_at, status, auto_assigned, created_by, notes, source
    )
    select
      trim(p_guest_name),
      trim(p_guest_phone),
      v_service.id,
      p_staff,
      v_start,
      v_end,
      'pending',
      false,
      null,
      left(trim(coalesce(p_notes, '')), 500),
      'website'
    where public.staff_is_free(p_staff, v_start, v_end)
    returning id into v_id;
  exception
    when exclusion_violation then
      raise exception 'slot taken';
  end;

  if v_id is null then
    raise exception 'slot taken';
  end if;

  select name into v_staff_name from public.staff where id = p_staff;

  return jsonb_build_object(
    'id', v_id,
    'staff_name', v_staff_name,
    'date', to_char(p_day, 'YYYY-MM-DD'),
    'start_time', p_start_time,
    'duration', p_duration,
    'name', trim(p_guest_name)
  );
end;
$$;

revoke all on function public.website_staff(integer) from public, anon, authenticated;
revoke all on function public.website_open_slots(integer, date, uuid) from public, anon, authenticated;
revoke all on function public.website_full_dates(integer, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.website_create_booking(text, text, integer, uuid, date, text, text) from public, anon, authenticated;

grant execute on function public.website_staff(integer) to anon, authenticated;
grant execute on function public.website_open_slots(integer, date, uuid) to anon, authenticated;
grant execute on function public.website_full_dates(integer, uuid, integer, integer) to anon, authenticated;
grant execute on function public.website_create_booking(text, text, integer, uuid, date, text, text) to anon, authenticated;
