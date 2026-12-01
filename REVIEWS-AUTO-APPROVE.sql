-- MTANI — reviews of 4 and 5 stars go live on their own; 1 to 3 stars wait.
-- Already applied to the live database (migration reviews_auto_approve_4_plus).
-- Run it only on a fresh database, after REVIEWS-MODERATION.sql. Safe to re-run.
--
-- Decided in the database, not in the browser: the trigger sets the status
-- whatever the client sends.
--   * a new review: 4-5 stars -> 'approved', 1-3 stars -> 'pending'
--   * an author's edit to what the public sees: same rule again
--   * a review an admin rejected (hid) never comes back on its own: if its
--     author edits it, it goes to 'pending' for an admin to look at
--   * an admin can still reject (hide) any review at /admin/reviews
-- Reviews already in the table keep the status they have.

create or replace function public.moderate_tour_review()
returns trigger
language plpgsql
set search_path = public
as $function$
begin
  if auth.uid() is null or public.is_admin() then
    if tg_op = 'INSERT' and new.status is distinct from 'pending' then
      new.reviewed_at := now(); new.reviewed_by := auth.uid();
    elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
      new.reviewed_at := now(); new.reviewed_by := auth.uid();
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := case when new.rating >= 4 then 'approved' else 'pending' end;
    new.reviewed_at := null; new.reviewed_by := null;
    return new;
  end if;

  if new.rating is distinct from old.rating or new.body is distinct from old.body
     or new.recommend is distinct from old.recommend or new.author_name is distinct from old.author_name
     or new.tour_slug is distinct from old.tour_slug then
    new.status := case
      when old.status = 'rejected' then 'pending'
      when new.rating >= 4 then 'approved'
      else 'pending' end;
    new.reviewed_at := null; new.reviewed_by := null;
  else
    new.status := old.status; new.reviewed_at := old.reviewed_at; new.reviewed_by := old.reviewed_by;
  end if;
  return new;
end;
$function$;
