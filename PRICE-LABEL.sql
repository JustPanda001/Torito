-- A trip priced as a range or "on request". The text replaces the lari price on
-- the trip page and in the booking window; the booking is stored with no total
-- and the guide confirms the final price. Edited in admin as "Price shown as".
-- (Already applied to the live database as migration tours_price_label.)
alter table public.tours add column if not exists price_label text;

update public.tours
   set price_label = '$1,700 – $2,500 per person'
 where slug = 'svaneti-ski-touring';
