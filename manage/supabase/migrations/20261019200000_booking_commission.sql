alter table public.services
  add column if not exists commission numeric(10, 2) not null default 0;

alter table public.services drop constraint if exists services_commission_nonnegative;
alter table public.services
  add constraint services_commission_nonnegative check (commission >= 0);

alter table public.bookings
  add column if not exists commission numeric(10, 2) not null default 0;

alter table public.bookings drop constraint if exists bookings_commission_nonnegative;
alter table public.bookings
  add constraint bookings_commission_nonnegative check (commission >= 0);

update public.services
set commission = 200
where id = 'b0000000-0000-4000-8000-000000000060';

update public.services
set commission = 240
where id = 'b0000000-0000-4000-8000-000000000090';

update public.bookings as booking
set commission = service.commission
from public.services as service
where booking.service_id = service.id
  and booking.commission = 0
  and service.commission > 0;

create or replace function public.bookings_snapshot_commission()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.commission is null or new.commission = 0 then
    select coalesce(s.commission, 0) into new.commission
    from public.services s
    where s.id = new.service_id;
  end if;
  if new.commission is null then
    new.commission := 0;
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_snapshot_commission on public.bookings;
create trigger bookings_snapshot_commission
  before insert on public.bookings
  for each row execute function public.bookings_snapshot_commission();
