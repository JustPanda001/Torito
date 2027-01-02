-- Staff calendar (/staff). Safe to run more than once.
--
-- Two kinds of people may open it, by profiles.role:
--   admin  sees every booking and marks them paid
--   staff  sees every booking, changes nothing
-- A role can only be set by an admin or in the SQL editor (guard_role_change,
-- and "insert own profile" only accepts role 'user').
--
-- Staff get no policy on the bookings table itself: they read through
-- staff_bookings(), which leaves out the customer's email and account id.

alter table public.bookings add column if not exists paid_at timestamptz;
alter table public.bookings add column if not exists paid_by uuid references auth.users(id) on delete set null;

-- no_show_at: the customer did not come. reminder_sent_at: the message 3 days
-- before went out; the WhatsApp job (WHATSAPP-REMINDERS.sql) uses the same
-- column, so a booking messaged by hand is never messaged again by the job.
alter table public.bookings add column if not exists no_show_at timestamptz;
alter table public.bookings add column if not exists reminder_sent_at timestamptz;

-- which login is which instructor, so a person's own lessons stand out
alter table public.instructors add column if not exists user_id uuid references auth.users(id) on delete set null;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'staff')
  );
$$;

-- Live bookings whose first day is up to 30 days before p_from, so a booking
-- over several days that reaches into the range is included.
drop function if exists public.staff_bookings(date, date);
create function public.staff_bookings(p_from date, p_to date)
returns table (
  id uuid, tour_slug text, tour_title text, kind text, status text,
  wanted_date date, lesson_time text, people integer, total numeric,
  skill_level text, lesson_type text, answers jsonb,
  name text, phone text, instructor_id uuid, instructor_name text,
  mine boolean, paid_at timestamptz,
  no_show_at timestamptz, reminder_sent_at timestamptz
)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_staff() then
    raise exception 'staff_only' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 100 then
    raise exception 'bad_range' using errcode = '22023';
  end if;
  return query
    select b.id, b.tour_slug, b.tour_title, b.kind, b.status,
           b.wanted_date, b.lesson_time, b.people, b.total,
           b.skill_level, b.lesson_type, b.answers,
           b.name, b.phone, b.instructor_id, i.name,
           coalesce(i.user_id = auth.uid(), false), b.paid_at,
           b.no_show_at, b.reminder_sent_at
    from public.bookings b
    left join public.instructors i on i.id = b.instructor_id
    where b.status in ('new', 'confirmed')
      and b.kind <> 'waitlist'
      and b.wanted_date between p_from - 30 and p_to
    order by b.wanted_date, b.lesson_time nulls first, b.created_at;
end;
$$;

-- Admin only: the cash for a confirmed booking has been received (or not).
create or replace function public.set_booking_paid(p_booking uuid, p_paid boolean)
returns timestamptz language plpgsql security definer set search_path to 'public' as $$
declare v_paid timestamptz;
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  update public.bookings
     set paid_at = case when p_paid then coalesce(paid_at, now()) end,
         paid_by = case when p_paid then coalesce(paid_by, auth.uid()) end
   where bookings.id = p_booking and status = 'confirmed'
   returning paid_at into v_paid;
  if not found then
    raise exception 'not_confirmed' using errcode = 'P0002';
  end if;
  return v_paid;
end;
$$;

-- Admin only: 'no_show' (the customer did not come) or 'reminded' (the message
-- 3 days before was sent) on a confirmed booking, on or off.
create or replace function public.set_booking_mark(p_booking uuid, p_mark text, p_on boolean)
returns timestamptz language plpgsql security definer set search_path to 'public' as $$
declare v_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if p_mark = 'no_show' then
    update public.bookings
       set no_show_at = case when p_on then coalesce(no_show_at, now()) end
     where bookings.id = p_booking and status = 'confirmed'
     returning no_show_at into v_at;
  elsif p_mark = 'reminded' then
    update public.bookings
       set reminder_sent_at = case when p_on then coalesce(reminder_sent_at, now()) end
     where bookings.id = p_booking and status = 'confirmed'
     returning reminder_sent_at into v_at;
  else
    raise exception 'bad_mark' using errcode = '22023';
  end if;
  if not found then
    raise exception 'not_confirmed' using errcode = 'P0002';
  end if;
  return v_at;
end;
$$;

revoke all on function public.set_booking_mark(uuid, text, boolean) from public, anon;
grant execute on function public.set_booking_mark(uuid, text, boolean) to authenticated;
revoke all on function public.is_staff() from public, anon;
revoke all on function public.staff_bookings(date, date) from public, anon;
revoke all on function public.set_booking_paid(uuid, boolean) from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.staff_bookings(date, date) to authenticated;
grant execute on function public.set_booking_paid(uuid, boolean) to authenticated;
