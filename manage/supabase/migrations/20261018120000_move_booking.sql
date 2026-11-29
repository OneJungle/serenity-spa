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

revoke all on function public.move_booking(uuid, uuid, timestamptz) from public;
grant execute on function public.move_booking(uuid, uuid, timestamptz) to authenticated;
