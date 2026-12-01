// Language-specific URLs (server and client safe, no React).
//
// English lives at the plain URLs. Georgian, Russian and Chinese copies of the
// home page and the service landing pages live under /ka, /ru and /zh:
//   /                      /ru                     /ka   /zh
//   /ski-lessons-gudauri   /ru/ski-lessons-gudauri ...
// middleware.js rewrites a prefixed URL to the plain route and passes the
// language on in the LANG_HEADER request header; the root layout reads it for
// <html lang> and the first language the page renders in, so a visitor who
// arrives on /ru/... sees Russian from the first paint (no English flash).
// Every other page keeps one URL and switches language in the browser.

export const SITE_LOCALES = ['en', 'ka', 'ru', 'zh'];
export const PREFIX_LOCALES = ['ka', 'ru', 'zh'];
export const DEFAULT_LOCALE = 'en';

// the request header middleware.js sets for a prefixed URL
export const LANG_HEADER = 'x-mtani-lang';

// <html lang> and hreflang codes (Chinese needs the script subtag)
export const HTML_LANG = { en: 'en', ka: 'ka', ru: 'ru', zh: 'zh-Hans' };
export const OG_LOCALE = { en: 'en_US', ka: 'ka_GE', ru: 'ru_RU', zh: 'zh_CN' };

// The service landing pages, in menu order, with the trip each one books.
export const LANDINGS = [
  { slug: 'ski-lessons-gudauri', trip: 'gudauri-lessons' },
  { slug: 'ski-lessons-bakuriani', trip: 'bakuriani-lessons' },
  { slug: 'paragliding-gudauri', trip: 'gudauri-paragliding' },
  { slug: 'freeride-gudauri', trip: 'gudauri-freeride' },
  { slug: 'ski-touring-svaneti', trip: 'svaneti-ski-touring' },
];
export const LANDING_SLUGS = LANDINGS.map((l) => l.slug);

/** The landing page that explains a trip, or null. */
export function landingForTrip(tripSlug) {
  return LANDINGS.find((l) => l.trip === tripSlug)?.slug ?? null;
}

// the plain paths that also exist under a language prefix
export const LOCALIZED_PATHS = ['/', ...LANDING_SLUGS.map((s) => `/${s}`)];

/** True for a landing page path such as "/ski-lessons-gudauri". */
export function isLandingPath(path) {
  return LANDING_SLUGS.includes(String(path || '').replace(/^\/+|\/+$/g, ''));
}

/** "/ski-lessons-gudauri" in a language: "/ru/ski-lessons-gudauri", "/ru" for home. */
export function localizedPath(path, lang) {
  const plain = path === '/' || !path ? '/' : `/${String(path).replace(/^\/+|\/+$/g, '')}`;
  if (!PREFIX_LOCALES.includes(lang)) return plain;
  return plain === '/' ? `/${lang}` : `/${lang}${plain}`;
}

/**
 * Splits a browser path into its language and plain path, for the paths that
 * have language copies: "/ru/freeride-gudauri" -> { lang: 'ru', path: '/freeride-gudauri' },
 * "/freeride-gudauri" -> { lang: 'en', path: '/freeride-gudauri' }. null for any
 * other path (including a prefix on a page that has no language copy).
 */
export function splitLocalePath(pathname) {
  const clean = `/${String(pathname || '').replace(/^\/+|\/+$/g, '')}`;
  const m = /^\/(ka|ru|zh)(\/.*)?$/.exec(clean);
  const lang = m ? m[1] : 'en';
  const path = m ? (m[2] || '/') : clean;
  return LOCALIZED_PATHS.includes(path) ? { lang, path } : null;
}

/** hreflang alternates for a plain path, for Next metadata (relative URLs). */
export function languageAlternates(path) {
  const languages = {};
  for (const l of SITE_LOCALES) languages[HTML_LANG[l]] = localizedPath(path, l);
  languages['x-default'] = localizedPath(path, 'en');
  return languages;
}

/** The language a header value names, or null (English / not prefixed). */
export function prefixLang(value) {
  return PREFIX_LOCALES.includes(value) ? value : null;
}
