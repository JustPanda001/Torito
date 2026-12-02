// Shared SEO constants and small helpers (server and client safe).
import { WHATSAPP_E164 } from './contact';
import { OG_LOCALE, SITE_LOCALES, languageAlternates, localizedPath } from './locale';

export const SITE_URL = 'https://www.mtani.ge';
export const SITE_NAME = 'MTANI';
// Google title and description for the home page (SEO-KEYWORDS.md, "Home page")
export const SITE_TITLE = 'MTANI | Ski & Snowboard Lessons, Gudauri & Bakuriani';
export const SITE_DESCRIPTION =
  'Certified ski and snowboard instructors in Gudauri and Bakuriani, plus tandem paragliding, freeride and ski touring. English, Russian, Georgian. Book online.';
export const OG_IMAGE = '/og-image.jpg';

// The home page in each site language: [title, description]
export const HOME_META = {
  en: [SITE_TITLE, SITE_DESCRIPTION],
  ru: [
    'МТАНИ | Инструктор по лыжам и сноуборду Гудаури, Бакуриани',
    'Сертифицированные инструкторы по горным лыжам и сноуборду в Гудаури и Бакуриани, полёты на параплане, фрирайд и ски-туры. Русский, английский, грузинский. Запись онлайн.',
  ],
  ka: [
    'MTANI | თხილამურებისა და სნოუბორდის გაკვეთილები გუდაურსა და ბაკურიანში',
    'სერტიფიცირებული თხილამურისა და სნოუბორდის ინსტრუქტორები გუდაურსა და ბაკურიანში, ტანდემ პარაგლაიდინგი, ფრირაიდი და სკი-ტურები. დაჯავშნეთ ონლაინ.',
  ],
  zh: [
    'MTANI | 古道里和巴库里亚尼滑雪与单板课程',
    '古道里和巴库里亚尼的持证滑雪与单板教练，另有双人滑翔伞、野雪和滑雪登山。可用英语、俄语和格鲁吉亚语授课。在线预订。',
  ],
};

/** Metadata for the home page in one language, with hreflang alternates. */
export function homeMetadata(lang = 'en') {
  const [title, description] = HOME_META[lang] ?? HOME_META.en;
  const url = localizedPath('/', lang);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: languageAlternates('/') },
    openGraph: {
      type: 'website', siteName: SITE_NAME, title, description, url,
      locale: OG_LOCALE[lang] ?? OG_LOCALE.en,
      alternateLocale: SITE_LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE] },
  };
}

// Pages that are public and worth indexing (English URLs; the home page also
// has /ka, /ru and /zh copies, added by app/sitemap.js).
export const STATIC_PATHS = ['/', '/activities', '/about', '/contact', '/faq', '/privacy', '/terms'];

// When the static pages' text last changed, for the sitemap. Move it on when
// they are edited.
export const STATIC_LAST_MODIFIED = '2026-12-01';

// Metadata for a simple static page. `title` gets the "· MTANI" template.
export function pageMetadata(title, description, path) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: `${title} · ${SITE_NAME}`, description, url: path, siteName: SITE_NAME, type: 'website', images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', title: `${title} · ${SITE_NAME}`, description, images: [OG_IMAGE] },
  };
}

export const NO_INDEX = { robots: { index: false, follow: false } };

// Social profiles for sameAs (tells Google these accounts are MTANI's). Add
// Facebook, the Google Business Profile, Yandex Maps … here when they exist.
export const SAME_AS = [
  'https://www.instagram.com/mtani_georgia',
  'https://www.tiktok.com/@mtani_georgia',
];

export const ORGANIZATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'TravelAgency',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/assets/mtani-logo.png`,
  image: `${SITE_URL}${OG_IMAGE}`,
  description: SITE_DESCRIPTION,
  telephone: WHATSAPP_E164,
  email: 'support@mtani.ge',
  sameAs: SAME_AS,
  address: { '@type': 'PostalAddress', addressCountry: 'GE' },
  areaServed: [
    { '@type': 'Country', name: 'Georgia' },
    { '@type': 'Place', name: 'Gudauri' },
    { '@type': 'Place', name: 'Bakuriani' },
    { '@type': 'Place', name: 'Svaneti' },
  ],
  availableLanguage: ['en', 'ka', 'ru'],
};

/** JSON for a <script type="application/ld+json">, safe inside HTML. */
export function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/** BreadcrumbList from [[name, path], ...] (paths relative to the site). */
export function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${path === '/' ? '' : path}`,
    })),
  };
}

/** FAQPage from [[question, answer], ...]. */
export function faqJsonLd(pairs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: pairs.map(([q, a]) => ({
      '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}
