-- "Book on WhatsApp only" per trip (admin checkbox). Applied to the live database 2026-12-21.
alter table public.tours add column if not exists whatsapp_only boolean not null default false;
grant select (whatsapp_only) on public.tours to anon, authenticated, service_role;
grant insert (whatsapp_only), update (whatsapp_only) on public.tours to authenticated, service_role;
