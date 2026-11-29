-- One-time math challenges for the public booking form.
-- The answer stays in the database. The browser only receives a picture.

create table if not exists public.booking_challenges (
  id uuid primary key default gen_random_uuid(),
  answer integer not null,
  ip text not null default '',
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.booking_challenges enable row level security;
revoke all on table public.booking_challenges from public, anon, authenticated;

create or replace function public.issue_booking_challenge(p_answer integer, p_ip text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_ip text;
  v_count integer;
begin
  if p_answer is null or p_answer < 2 or p_answer > 40 then
    raise exception 'invalid booking';
  end if;

  v_ip := left(trim(coalesce(p_ip, '')), 64);
  if v_ip = '' then
    v_ip := '127.0.0.1';
  end if;

  delete from public.booking_challenges
  where expires_at < now() - interval '1 hour';

  select count(*) into v_count
  from public.booking_challenges
  where ip = v_ip
    and created_at > now() - interval '1 minute';

  if v_count >= 20 then
    raise exception 'rate limit';
  end if;

  insert into public.booking_challenges (answer, ip, expires_at)
  values (p_answer, v_ip, now() + interval '10 minutes')
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.consume_booking_challenge(p_id uuid, p_answer integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_answer integer;
begin
  update public.booking_challenges
  set used_at = now()
  where id = p_id
    and used_at is null
    and expires_at > now()
  returning answer into v_answer;

  if not found then
    return false;
  end if;

  return v_answer = p_answer;
end;
$$;

revoke all on function public.issue_booking_challenge(integer, text) from public, anon, authenticated;
revoke all on function public.consume_booking_challenge(uuid, integer) from public, anon, authenticated;
grant execute on function public.issue_booking_challenge(integer, text) to service_role;
grant execute on function public.consume_booking_challenge(uuid, integer) to service_role;
