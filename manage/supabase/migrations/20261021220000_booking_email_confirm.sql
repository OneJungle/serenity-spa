-- Website bookings stay pending until the guest opens the email link.
-- The row holds the therapist for 24 hours, then expires and frees the slot.

alter table public.bookings
  add column if not exists guest_email text;

alter table public.bookings
  add column if not exists confirm_token uuid;

alter table public.bookings
  add column if not exists hold_expires_at timestamptz;

alter table public.bookings
  add column if not exists source text not null default 'desk';

alter table public.bookings drop constraint if exists bookings_source_check;
alter table public.bookings
  add constraint bookings_source_check check (source in ('desk', 'website'));

create unique index if not exists bookings_confirm_token_idx
  on public.bookings (confirm_token)
  where confirm_token is not null;

create index if not exists bookings_guest_email_created_idx
  on public.bookings (guest_email, created_at);

create table if not exists public.booking_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  created_at timestamptz not null default now()
);

create index if not exists booking_attempts_ip_created_idx
  on public.booking_attempts (ip, created_at desc);

alter table public.booking_attempts enable row level security;
revoke all on table public.booking_attempts from public, anon, authenticated;

-- A pending website hold blocks the slot only until hold_expires_at.
-- Confirmed and completed bookings always block. Desk pending rows have no expiry.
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
        and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_start, p_end, '[)')
        and (
          b.status in ('confirmed', 'completed')
          or (
            b.status = 'pending'
            and (b.hold_expires_at is null or b.hold_expires_at > now())
          )
        )
    );
$$;

create or replace function public.expire_unconfirmed_bookings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.bookings
  set status = 'cancelled',
      confirm_token = null
  where status = 'pending'
    and source = 'website'
    and hold_expires_at is not null
    and hold_expires_at <= now();

  get diagnostics v_count = row_count;

  delete from public.booking_attempts
  where created_at < now() - interval '1 day';

  return v_count;
end;
$$;

create or replace function public.note_booking_attempt(p_ip text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ip text;
  v_count integer;
begin
  v_ip := left(trim(coalesce(p_ip, '')), 64);
  if v_ip = '' then
    raise exception 'rate limit';
  end if;

  insert into public.booking_attempts (ip) values (v_ip);

  select count(*) into v_count
  from public.booking_attempts
  where ip = v_ip
    and created_at > now() - interval '1 minute';

  if v_count > 3 then
    raise exception 'rate limit';
  end if;
end;
$$;

create or replace function public.bookings_clear_tokens()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status is distinct from 'pending' then
    new.confirm_token := null;
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_clear_tokens on public.bookings;
create trigger bookings_clear_tokens
  before update of status on public.bookings
  for each row execute function public.bookings_clear_tokens();

drop function if exists public.website_create_booking(text, text, integer, uuid, date, text, text);

create or replace function public.website_create_booking(
  p_guest_name text,
  p_guest_phone text,
  p_guest_email text,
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
  v_token uuid;
  v_staff_name text;
  v_email text;
  v_day_start timestamptz;
  v_count integer;
begin
  v_email := lower(trim(coalesce(p_guest_email, '')));

  if v_email !~ '^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$' or char_length(v_email) > 200 then
    raise exception 'invalid email';
  end if;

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

  v_day_start := (timezone('Asia/Hong_Kong', now()))::date::timestamp at time zone 'Asia/Hong_Kong';
  select count(*) into v_count
  from public.bookings
  where lower(guest_email) = v_email
    and source = 'website'
    and created_at >= v_day_start;

  if v_count >= 2 then
    raise exception 'email limit';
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

  update public.bookings
  set status = 'cancelled',
      confirm_token = null
  where staff_id = p_staff
    and status = 'pending'
    and source = 'website'
    and hold_expires_at is not null
    and hold_expires_at <= now();

  v_token := gen_random_uuid();

  begin
    insert into public.bookings (
      guest_name, guest_phone, guest_email, service_id, staff_id,
      starts_at, ends_at, status, auto_assigned, created_by, notes, source,
      confirm_token, hold_expires_at
    )
    select
      trim(p_guest_name),
      trim(p_guest_phone),
      v_email,
      v_service.id,
      p_staff,
      v_start,
      v_end,
      'pending',
      false,
      null,
      left(trim(coalesce(p_notes, '')), 500),
      'website',
      v_token,
      now() + interval '24 hours'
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
    'confirm_token', v_token,
    'staff_name', v_staff_name,
    'date', to_char(p_day, 'YYYY-MM-DD'),
    'start_time', p_start_time,
    'duration', p_duration,
    'name', trim(p_guest_name),
    'email', v_email
  );
end;
$$;

create or replace function public.website_discard_booking(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.bookings
  where id = p_id
    and status = 'pending'
    and source = 'website';
end;
$$;

create or replace function public.website_confirm_booking(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.bookings%rowtype;
  v_staff text;
begin
  if p_token is null then
    raise exception 'link used';
  end if;

  select * into v
  from public.bookings
  where confirm_token = p_token
  for update;

  if not found or v.status <> 'pending' then
    raise exception 'link used';
  end if;

  if v.hold_expires_at is not null and v.hold_expires_at <= now() then
    update public.bookings
    set status = 'cancelled',
        confirm_token = null
    where id = v.id;
    raise exception 'link expired';
  end if;

  update public.bookings
  set status = 'confirmed',
      confirm_token = null
  where id = v.id;

  select name into v_staff from public.staff where id = v.staff_id;

  return jsonb_build_object(
    'status', 'confirmed',
    'name', v.guest_name,
    'date', to_char(v.starts_at at time zone 'Asia/Hong_Kong', 'YYYY-MM-DD'),
    'start_time', to_char(v.starts_at at time zone 'Asia/Hong_Kong', 'HH24:MI'),
    'staff_name', coalesce(v_staff, '')
  );
end;
$$;

create or replace function public.website_cancel_booking(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.bookings%rowtype;
  v_staff text;
begin
  if p_token is null then
    raise exception 'link used';
  end if;

  select * into v
  from public.bookings
  where confirm_token = p_token
  for update;

  if not found or v.status <> 'pending' then
    raise exception 'link used';
  end if;

  update public.bookings
  set status = 'cancelled',
      confirm_token = null
  where id = v.id;

  select name into v_staff from public.staff where id = v.staff_id;

  return jsonb_build_object(
    'status', 'cancelled',
    'name', v.guest_name,
    'date', to_char(v.starts_at at time zone 'Asia/Hong_Kong', 'YYYY-MM-DD'),
    'start_time', to_char(v.starts_at at time zone 'Asia/Hong_Kong', 'HH24:MI'),
    'staff_name', coalesce(v_staff, '')
  );
end;
$$;

revoke all on function public.note_booking_attempt(text) from public, anon, authenticated;
revoke all on function public.expire_unconfirmed_bookings() from public, anon, authenticated;
revoke all on function public.website_create_booking(text, text, text, integer, uuid, date, text, text) from public, anon, authenticated;
revoke all on function public.website_discard_booking(uuid) from public, anon, authenticated;
revoke all on function public.website_confirm_booking(uuid) from public, anon, authenticated;
revoke all on function public.website_cancel_booking(uuid) from public, anon, authenticated;

grant execute on function public.note_booking_attempt(text) to service_role;
grant execute on function public.expire_unconfirmed_bookings() to service_role, authenticated;
grant execute on function public.website_create_booking(text, text, text, integer, uuid, date, text, text) to service_role;
grant execute on function public.website_discard_booking(uuid) to service_role;
grant execute on function public.website_confirm_booking(uuid) to anon, authenticated;
grant execute on function public.website_cancel_booking(uuid) to anon, authenticated;

do $$
begin
  perform cron.unschedule('expire-unconfirmed-bookings');
exception when others then
  null;
end $$;

do $$
begin
  perform cron.schedule(
    'expire-unconfirmed-bookings',
    '*/5 * * * *',
    $cron$select public.expire_unconfirmed_bookings();$cron$
  );
exception when others then
  raise notice 'pg_cron schedule skipped: %', sqlerrm;
end $$;
