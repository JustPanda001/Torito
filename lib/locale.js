// Language-specific URLs (server and client safe, no React).
//
// English lives at the plain URLs. Georgian, Russian and Chinese copies of the
// home page and of every trip page live under /ka, /ru and /zh:
//   /                      /ru                      /ka  /zh
//   /activities/<slug>     /ru/activities/<slug>    /ka/activities/<slug>  ...
// middleware.js rewrites a prefixed URL to the plain route and passes the
// language on in the LANG_HEADER request header; the root layout reads it for
// <html lang> and the first language the page renders in, so a visitor who
// arrives on /ru/... sees Russian from the first paint (no English flash).
// Every other page (the catalogue included) keeps one URL and switches
// language in the browser.

export const SITE_LOCALES = ['en', 'ka', 'ru', 'zh'];
export const PREFIX_LOCALES = ['ka', 'ru', 'zh'];
export const DEFAULT_LOCALE = 'en';

// the request header middleware.js sets for a prefixed URL
export const LANG_HEADER = 'x-mtani-lang';

// <html lang> and hreflang codes (Chinese needs the script subtag)
export const HTML_LANG = { en: 'en', ka: 'ka', ru: 'ru', zh: 'zh-Hans' };
export const OG_LOCALE = { en: 'en_US', ka: 'ka_GE', ru: 'ru_RU', zh: 'zh_CN' };

// the plain paths that also exist under a language prefix: the home page and
// the trip pages (one path segment after /activities/)
export const LOCALIZED_PATHS = ['/'];
const LOCALIZED_PATTERNS = [/^\/activities\/[^/]+$/];

/** True for a plain path that has /ka, /ru and /zh copies. */
export function hasLanguageCopies(path) {
  return LOCALIZED_PATHS.includes(path) || LOCALIZED_PATTERNS.some((re) => re.test(path));
}

/** A plain path in a language: "/" -> "/ru", "/activities/x" -> "/ru/activities/x". */
export function localizedPath(path, lang) {
  const plain = path === '/' || !path ? '/' : `/${String(path).replace(/^\/+|\/+$/g, '')}`;
  if (!PREFIX_LOCALES.includes(lang)) return plain;
  return plain === '/' ? `/${lang}` : `/${lang}${plain}`;
}

/** A trip page's URL in a language: ("gudauri-lessons", "ru") -> "/ru/activities/gudauri-lessons". */
export function tripPath(slug, lang) {
  return localizedPath(`/activities/${slug}`, lang);
}

/**
 * Splits a browser path into its language and plain path, for the paths that
 * have language copies: "/ru" -> { lang: 'ru', path: '/' }, "/" -> { lang: 'en', path: '/' },
 * "/ka/activities/x" -> { lang: 'ka', path: '/activities/x' }.
 * null for any other path (including a prefix on a page that has no language copy).
 */
export function splitLocalePath(pathname) {
  const clean = `/${String(pathname || '').replace(/^\/+|\/+$/g, '')}`;
  const m = /^\/(ka|ru|zh)(\/.*)?$/.exec(clean);
  const lang = m ? m[1] : 'en';
  const path = m ? (m[2] || '/') : clean;
  return hasLanguageCopies(path) ? { lang, path } : null;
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
