create table if not exists public.roster_weeks (
  staff_id uuid not null references public.staff (id) on delete cascade,
  week_start date not null,
  slots jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (staff_id, week_start),
  constraint roster_week_is_monday check (extract(isodow from week_start) = 1),
  constraint roster_slots_object check (jsonb_typeof(slots) = 'object')
);

alter table public.roster_weeks enable row level security;

drop policy if exists roster_weeks_select on public.roster_weeks;
create policy roster_weeks_select on public.roster_weeks
  for select to authenticated
  using (public.is_desk() or staff_id = public.my_staff_id());

revoke all on public.roster_weeks from public, anon, authenticated;
grant select on public.roster_weeks to authenticated;

create or replace function public.save_roster_week(
  p_week_start date,
  p_slots jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_staff uuid;
  v_key text;
  v_day date;
  v_time text;
  v_seen jsonb;
begin
  if public.my_role() is distinct from 'therapist' then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  v_staff := public.my_staff_id();
  if v_staff is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_week_start is null or extract(isodow from p_week_start)::integer <> 1 then
    raise exception 'week must start on monday';
  end if;

  if p_week_start < (timezone('Asia/Hong_Kong', now()))::date - 6 then
    raise exception 'past week cannot be changed';
  end if;

  if p_slots is null or jsonb_typeof(p_slots) <> 'object' then
    raise exception 'invalid roster';
  end if;

  for v_key in select jsonb_object_keys(p_slots)
  loop
    if v_key !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'invalid roster';
    end if;
    v_day := v_key::date;
    if v_day < p_week_start or v_day >= p_week_start + 7 then
      raise exception 'invalid roster';
    end if;
    if jsonb_typeof(p_slots -> v_key) <> 'array' then
      raise exception 'invalid roster';
    end if;
    v_seen := '[]'::jsonb;
    for v_time in select jsonb_array_elements_text(p_slots -> v_key)
    loop
      if v_time !~ '^(1[2-9]|2[0-1]):(00|30)$' then
        raise exception 'invalid roster';
      end if;
      if v_seen ? v_time then
        raise exception 'invalid roster';
      end if;
      v_seen := v_seen || to_jsonb(v_time);
    end loop;
  end loop;

  insert into public.roster_weeks (staff_id, week_start, slots)
  values (v_staff, p_week_start, p_slots)
  on conflict (staff_id, week_start) do update
    set slots = excluded.slots,
        updated_at = now();
end;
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
  v_week date;
  v_slots jsonb;
  v_day_slots jsonb;
  v_cursor timestamp;
begin
  if not exists (select 1 from public.staff where id = p_staff and active) then
    return false;
  end if;

  v_local_start := p_start at time zone 'Asia/Hong_Kong';
  v_local_end := p_end at time zone 'Asia/Hong_Kong';

  if v_local_start::date <> v_local_end::date or v_local_end <= v_local_start then
    return false;
  end if;

  v_week := v_local_start::date - (extract(isodow from v_local_start)::integer - 1);
  select rw.slots into v_slots
  from public.roster_weeks rw
  where rw.staff_id = p_staff
    and rw.week_start = v_week;

  if found then
    v_day_slots := v_slots -> to_char(v_local_start::date, 'YYYY-MM-DD');
    if v_day_slots is null or jsonb_typeof(v_day_slots) <> 'array' then
      return false;
    end if;
    if v_local_start <> date_trunc('minute', v_local_start)
       or v_local_end <> date_trunc('minute', v_local_end)
       or extract(minute from v_local_start)::integer % 30 <> 0
       or extract(minute from v_local_end)::integer % 30 <> 0 then
      return false;
    end if;
    v_cursor := v_local_start;
    while v_cursor < v_local_end loop
      if not (v_day_slots ? to_char(v_cursor, 'HH24:MI')) then
        return false;
      end if;
      v_cursor := v_cursor + interval '30 minutes';
    end loop;
    return true;
  end if;

  select weekly_schedule into v_sched
  from public.staff
  where id = p_staff and active;

  if v_sched is null then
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

revoke all on function public.save_roster_week(date, jsonb) from public;
grant execute on function public.save_roster_week(date, jsonb) to authenticated;
