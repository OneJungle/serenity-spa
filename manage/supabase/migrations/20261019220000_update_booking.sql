alter table public.bookings
  add column if not exists notes text not null default '';

create or replace function public.update_booking(
  p_booking_id uuid,
  p_guest_name text,
  p_guest_phone text,
  p_service_id uuid,
  p_staff_id uuid,
  p_starts_at timestamptz,
  p_notes text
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
  v_staff_name text;
  v_first uuid;
  v_second uuid;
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

  if v_booking.status = 'completed'
     and (
       p_staff_id is distinct from v_booking.staff_id
       or p_service_id is distinct from v_booking.service_id
       or p_starts_at is distinct from v_booking.starts_at
     ) then
    raise exception 'completed booking cannot be moved';
  end if;

  if p_starts_at is null then
    raise exception 'invalid time';
  end if;

  if p_starts_at is distinct from v_booking.starts_at
     and p_starts_at < now() - interval '1 minute' then
    raise exception 'cannot book in the past';
  end if;

  select * into v_service
  from public.services
  where id = p_service_id and active;

  if not found then
    raise exception 'service not found';
  end if;

  select name into v_staff_name
  from public.staff
  where id = p_staff_id and active;

  if v_staff_name is null then
    raise exception 'therapist is not available at that time';
  end if;

  if not exists (
    select 1
    from public.staff_services ss
    where ss.staff_id = p_staff_id
      and ss.service_id = p_service_id
  ) then
    raise exception 'therapist cannot perform this service';
  end if;

  v_end := p_starts_at + make_interval(mins => v_service.duration_minutes);
  v_local_start := p_starts_at at time zone 'Asia/Hong_Kong';
  v_local_end := v_end at time zone 'Asia/Hong_Kong';

  if v_local_start::date <> v_local_end::date
     or v_local_start::time < time '12:00'
     or v_local_end::time > time '22:00' then
    raise exception 'outside business hours';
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
    raise exception 'guest clash: %', v_staff_name;
  end if;

  perform set_config('app.moving_booking', 'on', true);

  update public.bookings
  set guest_name = trim(p_guest_name),
      guest_phone = trim(p_guest_phone),
      service_id = p_service_id,
      staff_id = p_staff_id,
      starts_at = p_starts_at,
      ends_at = v_end,
      notes = left(btrim(coalesce(p_notes, '')), 500),
      auto_assigned = false
  where id = p_booking_id
  returning * into v_booking;

  begin
    execute 'update public.bookings set commission = (select commission from public.services where id = $1) where id = $2'
      using p_service_id, p_booking_id;
  exception
    when undefined_column then
      null;
  end;

  return to_jsonb(v_booking);
exception
  when exclusion_violation then
    raise exception 'guest clash: %', coalesce(v_staff_name, '這位師傅');
end;
$$;

revoke all on function public.update_booking(uuid, text, text, uuid, uuid, timestamptz, text) from public;
grant execute on function public.update_booking(uuid, text, text, uuid, uuid, timestamptz, text) to authenticated;
