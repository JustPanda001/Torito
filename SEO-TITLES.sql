-- Google title and description for each trip page, editable in admin
-- ("Google search result" section). Empty = the site uses its default
-- (keyword title for the five main winter trips, the generic one for the rest).
-- Already applied to Supabase project zwmmgrrrryxaulrcuudy as migration
-- "tours_seo_title_description"; safe to run again.
alter table public.tours add column if not exists seo_title text;
alter table public.tours add column if not exists seo_description text;
