-- The public website key may insert a booking and read open times.
-- It must not select, update, or delete bookings, and it must not
-- receive other guests' names or phone numbers.

revoke all on table public.bookings from anon;
revoke all on table public.services from anon;
revoke all on table public.staff from anon;
revoke all on table public.staff_services from anon;
revoke all on table public.profiles from anon;
revoke all on table public.time_off from anon;

do $$
begin
  if to_regclass('public.roster_weeks') is not null then
    execute 'revoke all on table public.roster_weeks from anon';
  end if;
end $$;

alter table public.bookings force row level security;

do $$
declare
  policy_name text;
begin
  for policy_name in
    select p.polname
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'bookings'
      and (
        cardinality(p.polroles) = 0
        or exists (
          select 1
          from pg_roles role
          where role.rolname = 'anon'
            and role.oid = any (p.polroles)
        )
      )
  loop
    execute format('drop policy %I on public.bookings', policy_name);
  end loop;
end $$;

do $$
declare
  signature text;
begin
  foreach signature in array array[
    'public.create_booking(text, text, uuid, timestamptz, uuid)',
    'public.open_slots(uuid, date, uuid)',
    'public.move_booking(uuid, uuid, timestamptz)',
    'public.update_booking(uuid, text, text, uuid, uuid, timestamptz, text)',
    'public.staff_is_free(uuid, timestamptz, timestamptz)',
    'public.staff_on_shift(uuid, timestamptz, timestamptz)'
  ]
  loop
    begin
      execute format('revoke all on function %s from public, anon', signature);
    exception
      when undefined_function then
        null;
    end;
  end loop;
end $$;
