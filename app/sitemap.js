import { TOURS } from '@/lib/tours-data';
import { SITE_URL, STATIC_PATHS, STATIC_LAST_MODIFIED } from '@/lib/seo';
import { LANDINGS, SITE_LOCALES, HTML_LANG, localizedPath } from '@/lib/locale';

export const revalidate = 3600;

// Published trips from Supabase (anon key): [{ slug, created_at }], or null
// when unreachable. tours has no updated_at column, so created_at is the
// trip's last-modified date.
async function publishedTrips() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/tours?select=slug,created_at&published=eq.true`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows.filter((r) => r?.slug) : null;
  } catch {
    return null;
  }
}

const abs = (path) => (path === '/' ? SITE_URL : `${SITE_URL}${path}`);

// hreflang alternates for a path that has language copies
function alternates(path) {
  const languages = {};
  for (const l of SITE_LOCALES) languages[HTML_LANG[l]] = abs(localizedPath(path, l));
  languages['x-default'] = abs(path);
  return { languages };
}

export default async function sitemap() {
  // static pages' text date (lib/seo.js); never report anything older for a
  // page whose text changed then
  const fixed = new Date(STATIC_LAST_MODIFIED);
  const trips = (await publishedTrips()) ?? TOURS.map((t) => ({ slug: t.slug, created_at: null }));
  const tripDate = new Map(trips.map((t) => [t.slug, t.created_at ? new Date(t.created_at) : fixed]));
  const later = (d) => (d > fixed ? d : fixed);
  // the newest trip stands for the catalogue and the home page
  const newest = later(new Date(Math.max(0, ...[...tripDate.values()].map((d) => d.getTime()))));

  const pages = STATIC_PATHS.filter((p) => p !== '/').map((p) => ({
    url: abs(p),
    lastModified: p === '/activities' ? newest : fixed,
    changeFrequency: p === '/activities' ? 'weekly' : 'monthly',
    priority: p === '/activities' ? 0.9 : 0.5,
  }));

  // home and landing pages: one entry per language, each listing the others
  const localized = [
    { path: '/', lastModified: newest, priority: 1 },
    ...LANDINGS.map((l) => ({ path: `/${l.slug}`, lastModified: later(tripDate.get(l.trip) ?? fixed), priority: 0.9 })),
  ].flatMap(({ path, lastModified, priority }) => SITE_LOCALES.map((lang) => ({
    url: abs(localizedPath(path, lang)),
    lastModified,
    changeFrequency: 'weekly',
    priority: lang === 'en' ? priority : Math.round(priority * 9) / 10,
    alternates: alternates(path),
  })));

  const tripPages = [...tripDate.keys()].map((s) => ({
    url: `${SITE_URL}/activities/${s}`,
    lastModified: tripDate.get(s),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));
  return [...localized, ...pages, ...tripPages];
}
