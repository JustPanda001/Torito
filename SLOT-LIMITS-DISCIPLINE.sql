-- Groups at the same time, per discipline (owner's decision, 2026-12-01).
-- Applied as the Supabase migration "per_discipline_slot_limits".
--
-- tours.slot_limits: null = one shared limit, tours.slot_limit, as before.
-- Otherwise {"SKI": 5, "SNOWBOARD": 5} (a number 1-9999 or "unlimited" each):
-- a SKI booking only counts against other SKI bookings of the same trip and
-- hour, a SNOWBOARD one against SNOWBOARD. The discipline is read from the
-- booking's answers by booking_discipline() (the "SKI OR SNOWBOARD" question).
-- A booking with no discipline still counts against slot_limit with everyone.
-- Edited in admin (Groups at the same time — Ski / Snowboard) when the trip
-- has a SKI / SNOWBOARD question.

create or replace function public.slot_limits_ok(p jsonb)
returns boolean language sql immutable set search_path = public as $$
  select p is null or (
    jsonb_typeof(p) = 'object'
    and not exists (
      select 1 from jsonb_each(p) e
      where e.key not in ('SKI', 'SNOWBOARD')
         or not (e.value #>> '{}') ~ '^(unlimited|[1-9][0-9]{0,3})$'
    )
  );
$$;

alter table public.tours add column if not exists slot_limits jsonb;
alter table public.tours drop constraint if exists tours_slot_limits_ok;
alter table public.tours add constraint tours_slot_limits_ok check (public.slot_limits_ok(slot_limits));

-- the insert / reactivate guard: same advisory lock per trip as before, the
-- count limited to the booking's own discipline when the trip has one for it
create or replace function public.bookings_capacity_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  lim text;
  lims jsonb;
  disc text;
  per boolean := false;
  cap integer;
  s integer;
  h integer;
  nd integer;
  d date;
  m integer;
  held integer;
begin
  if new.kind = 'waitlist' or new.wanted_date is null or new.status in ('declined', 'cancelled') then
    return new;
  end if;

  select t.slot_limit, t.slot_limits into lim, lims from public.tours t where t.slug = new.tour_slug;
  disc := upper(public.booking_discipline(new.answers));
  if disc is not null and jsonb_typeof(lims) = 'object' and lims ? disc then
    lim := lims ->> disc;
    per := true;
  end if;
  if lim = 'unlimited' then return new; end if;
  cap := case when lim ~ '^\s*[0-9]{1,4}\s*$' and btrim(lim)::integer > 0 then btrim(lim)::integer else 1 end;

  perform pg_advisory_xact_lock(hashtext('mtani.booking:' || new.tour_slug));

  s := public.time_minutes(new.lesson_time);
  if s is null then
    select count(*) into held
    from public.bookings o
    where o.tour_slug = new.tour_slug and o.kind <> 'waitlist'
      and o.id is distinct from new.id
      and o.status not in ('declined', 'cancelled')
      and (not per or upper(public.booking_discipline(o.answers)) = disc)
      and o.wanted_date <= new.wanted_date
      and o.wanted_date + (public.booking_days(o.answers) - 1) >= new.wanted_date;
    if held >= cap then
      raise exception 'slot_full: % on % is fully booked', new.tour_slug, new.wanted_date using errcode = 'P0001';
    end if;
    return new;
  end if;

  h := public.booking_hours(new.answers);
  nd := public.booking_days(new.answers);
  for k in 0 .. nd - 1 loop
    d := new.wanted_date + k;
    for j in 0 .. h - 1 loop
      m := s + j * 60;
      select count(*) into held
      from public.bookings o
      where o.tour_slug = new.tour_slug and o.kind <> 'waitlist'
        and o.id is distinct from new.id
        and o.status not in ('declined', 'cancelled')
        and (not per or upper(public.booking_discipline(o.answers)) = disc)
        and o.lesson_time is not null
        and o.wanted_date <= d
        and o.wanted_date + (public.booking_days(o.answers) - 1) >= d
        and public.time_minutes(o.lesson_time) <= m
        and public.time_minutes(o.lesson_time) + public.booking_hours(o.answers) * 60 > m;
      if held >= cap then
        raise exception 'slot_full: % at % on % is fully booked', new.tour_slug, new.lesson_time, d using errcode = 'P0001';
      end if;
    end loop;
  end loop;
  return new;
end;
$$;

-- what the booking calendar and the server check read: still no names,
-- emails or phones, now with the discipline (SKI / SNOWBOARD / null) so each
-- one can be counted on its own. The return type changes, so drop + create.
drop function if exists public.booked_slots(text);
create function public.booked_slots(p_slug text)
returns table(wanted_date text, lesson_time text, hours integer, people integer, bookings integer, discipline text)
language sql stable security definer set search_path = public as $$
  select to_char(b.wanted_date + d.k, 'YYYY-MM-DD'), b.lesson_time,
         case when (b.answers->>'Hours') ~ '^[0-9]{1,2}$'
              then greatest((b.answers->>'Hours')::integer, 1) else 1 end as hours,
         sum(b.people)::integer, count(*)::integer,
         upper(public.booking_discipline(b.answers)) as discipline
  from public.bookings b
  cross join lateral generate_series(
    0,
    case when (b.answers->>'Days') ~ '^[0-9]{1,2}$'
         then least(greatest((b.answers->>'Days')::integer, 1), 30) - 1 else 0 end
  ) as d(k)
  where b.tour_slug = p_slug
    and b.kind <> 'waitlist'
    and b.status not in ('declined', 'cancelled')
    and b.wanted_date + d.k >= current_date
  group by 1, 2, 3, 6;
$$;
grant execute on function public.booked_slots(text) to anon, authenticated, service_role;

-- Gudauri: 5 ski lessons and 5 snowboard lessons at the same time.
-- Bakuriani stays on its shared slot_limit until the owner sets it in admin.
update public.tours set slot_limits = '{"SKI": 5, "SNOWBOARD": 5}'::jsonb where slug = 'gudauri-lessons';
