// Server side of the trip page: reads the trip from the database before
// anything is sent, so
//  - an unknown slug gets a real 404 instead of a 200 page that says "not
//    found" after loading, and
//  - the first paint is the database row (handed to the client page through
//    ServerTripProvider), never the placeholder copy in lib/tours-data.js that
//    used to show first and then swap to the real photos, text and price.
//
// Rules (they mirror the catalogue in app/activities/page.js, which shows the
// published database rows, or the static list only when the database has
// nothing published):
//  - a published database row exists        -> show it
//  - no row, the database has published trips -> 404 (removed or unpublished
//                                              in admin; the static copy of
//                                              it must not come back)
//  - no row, the database has none          -> the static trip, if there is one
//  - database unreachable / not configured  -> render; the client page asks the
//                                              database itself and only then
//                                              falls back to the static list
// The request runs as the anon user, so only published rows can come back.

import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { TOURS } from '@/lib/tours-data';
import { SITE_NAME, SITE_URL, OG_IMAGE, jsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { LANG_HEADER, OG_LOCALE, SITE_LOCALES, prefixLang, tripPath, localizedPath, languageAlternates } from '@/lib/locale';
import { localizeTour } from '@/lib/trip-translations';
import { pairOf } from '@/lib/tripTranslationFields';
import tripStrings from '@/lib/strings/trip';
import { priceLabel } from '@/lib/pricing';
import { hourlyRates, groupRates } from '@/lib/lessons';
import { tourOptions } from '@/lib/options';
import { isBookable } from '@/lib/bookable';
import { publishedTrip, hasPublishedTrips, reviewSummary } from '@/lib/serverTours';
import { tripSeo } from '@/lib/tripSeo';
import { ServerTripProvider } from '@/components/ServerTrip';

// The language of this request: /ka, /ru and /zh trip URLs are rewritten to
// this route by middleware.js, which names the language in a header.
async function pageLang() {
  return prefixLang((await headers()).get(LANG_HEADER)) ?? 'en';
}

// Title, description and first photo of the trip for search results and link
// previews, in the URL's language (/activities/<slug> English, /ru/activities/
// <slug> Russian and so on: the trip's translations, see localizeTour), with
// a canonical per language and hreflang links to all four. The static list
// only stands in when the database is unreachable or empty.
// The trip pages are what Google ranks: the five main winter trips get keyword
// titles (lib/tripSeo.js), admin can set its own title and description per trip
// (tours.seo_title / seo_description), and any other trip keeps the generic
// "<title> — <subtitle>" pattern.
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const row = await publishedTrip(slug);
  const trip = row || (row === undefined || (await hasPublishedTrips()) === false
    ? TOURS.find((t) => t.slug === slug)
    : null);
  if (!trip) return {};
  const lang = await pageLang();
  const seo = tripSeo(trip, lang);
  // the page's own language for the generic title and the summary
  const view = localizeTour(trip, lang);
  // a keyword or admin title is the whole Google title (no " · MTANI" suffix added)
  // the subtitle only when it adds something ("Koruldi Lakes Camp — Koruldi
  // lakes camp" repeated itself)
  const same = (a, b) => a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const sub = view.subtitle && !same(view.title).includes(same(view.subtitle)) ? view.subtitle : '';
  const title = seo.title || view.title + (sub ? ` — ${sub}` : '');
  const text = (view.summary || '').replace(/\s+/g, ' ').trim();
  // cut at a word, not mid-word, to stay inside Google's ~155 characters
  const cut = (s) => (s.length > 155 ? `${s.slice(0, 152).replace(/\s+\S*$/, '').replace(/[,;:.\-–—]+$/, '')}…` : s);
  const description = seo.description ? cut(seo.description) : (text ? cut(text) : undefined);
  const shareTitle = seo.absolute ? title : `${title} · ${SITE_NAME}`;
  const photo = (trip.gallery && trip.gallery[0]) || trip.cover_image;
  const image = photo ? encodeURI(photo) : OG_IMAGE; // relative paths resolve against metadataBase
  const plain = `/activities/${slug}`;
  const path = tripPath(slug, lang);
  return {
    // the " · MTANI" suffix is added here: app/activities/layout.js sets its own
    // title, which stops the root '%s · MTANI' template reaching this page
    title: { absolute: seo.absolute ? title : `${title} · ${SITE_NAME}` },
    description,
    alternates: { canonical: path, languages: languageAlternates(plain) },
    openGraph: {
      type: 'website', siteName: SITE_NAME, title: shareTitle, description, url: path, images: [image],
      locale: OG_LOCALE[lang],
      alternateLocale: SITE_LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
    },
    twitter: { card: 'summary_large_image', title: shareTitle, description, images: [image] },
  };
}

// ---- structured data (JSON-LD) for search engines ----

// "$1,700 – $2,500 per person" -> { min: 1700, max: 2500, currency: 'USD' }, or null
function parseLabel(label) {
  const text = String(label || '');
  const currency = text.includes('$') ? 'USD' : text.includes('€') ? 'EUR' : text.includes('₾') || /GEL|lari/i.test(text) ? 'GEL' : null;
  const nums = (text.match(/\d[\d,.]*/g) || []).map((n) => Number(n.replace(/,/g, ''))).filter((n) => n > 0);
  if (!currency || !nums.length) return null;
  return { min: Math.min(...nums), max: Math.max(...nums), currency };
}

function offerFor(row, url) {
  // off-season or closed in admin: not bookable now (lib/bookable.js)
  const availability = !isBookable(row) ? 'https://schema.org/OutOfStock'
    : row.spots_left === 0 ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock';
  const base = { url, availability, seller: { '@id': `${SITE_URL}/#organization` } };
  const label = priceLabel(row);
  if (label) {
    // a range typed in admin: a price specification, never a made-up single price
    const p = parseLabel(label);
    if (!p) return null;
    // a range (Svaneti "$1,700 – $2,500"): lowest and highest price, which
    // Google accepts for a product without one fixed price
    if (p.max > p.min) {
      return { '@type': 'AggregateOffer', ...base, lowPrice: p.min, highPrice: p.max, priceCurrency: p.currency };
    }
    return { '@type': 'Offer', ...base, price: p.min, priceCurrency: p.currency };
  }
  const hourly = hourlyRates(row);
  if (hourly) {
    return {
      '@type': 'Offer', ...base, price: hourly[0], priceCurrency: 'GEL',
      priceSpecification: { '@type': 'UnitPriceSpecification', price: hourly[0], priceCurrency: 'GEL', unitCode: 'HUR', unitText: 'hour, one person' },
    };
  }
  const group = groupRates(row);
  const prices = group ?? tourOptions(row).map((o) => o.price);
  if (prices.length > 1) {
    return { '@type': 'AggregateOffer', ...base, lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length, priceCurrency: 'GEL' };
  }
  const price = prices[0] ?? Number(row.price);
  return price > 0 ? { '@type': 'Offer', ...base, price, priceCurrency: 'GEL' } : null;
}

// in the URL's language: the trip's translated name and summary, the language
// URL, and the breadcrumb in the page's words (English keeps its own)
async function tripJsonLd(row, lang = 'en') {
  const path = tripPath(row.slug, lang);
  const url = `${SITE_URL}${path}`;
  const view = localizeTour(row, lang);
  // a translated title can be the short card name ("Гудаури"); the page
  // heading's full title names the trip properly. English keeps its title.
  const name = (lang !== 'en' && view.full_title) || view.title;
  const photos = [row.cover_image, ...(Array.isArray(row.gallery) ? row.gallery : [])]
    .filter(Boolean).filter((v, i, a) => a.indexOf(v) === i)
    .map((p) => (p.startsWith('http') ? p : `${SITE_URL}${encodeURI(p)}`));
  const trip = {
    '@context': 'https://schema.org',
    '@type': ['Product', 'TouristTrip'],
    name,
    description: (view.summary || '').replace(/\s+/g, ' ').trim().slice(0, 500) || undefined,
    url,
    image: photos.length ? photos : undefined,
    brand: { '@type': 'Brand', name: SITE_NAME },
    provider: { '@id': `${SITE_URL}/#organization` },
    touristType: row.category === 'ski' ? 'Winter sports' : undefined,
  };
  const offer = offerFor(row, url);
  if (offer) trip.offers = offer;
  const reviews = await reviewSummary(row.slug);
  if (reviews.count > 0) {
    trip.aggregateRating = { '@type': 'AggregateRating', ratingValue: Number(reviews.avg.toFixed(1)), reviewCount: reviews.count, bestRating: 5, worstRating: 1 };
  }
  const words = lang === 'en' ? null : tripStrings[lang];
  const crumbs = breadcrumbJsonLd([
    [words?.['trip.crumbHome'] ?? 'Home', localizedPath('/', lang)],
    [words?.['trip.crumbCatalog'] ?? 'Activities', '/activities'],
    [name, path],
  ]);
  // the questions shown on the page, as Google's FAQ type (same text, never more)
  const faq = (Array.isArray(view.faq) ? view.faq : []).map(pairOf).filter(([q, ans]) => q && ans);
  if (!faq.length) return [trip, crumbs];
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })),
  };
  return [trip, crumbs, faqLd];
}

export default async function TripLayout({ children, params }) {
  const { slug } = await params;
  const row = await publishedTrip(slug);
  // database unreachable: the client page asks again itself
  if (row === undefined) return children;
  if (row) {
    const data = await tripJsonLd(row, await pageLang());
    return (
      <ServerTripProvider value={{ row, empty: false }}>
        {children}
        {data.map((d, i) => (
          <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(d) }} />
        ))}
      </ServerTripProvider>
    );
  }

  if (!TOURS.some((t) => t.slug === slug)) notFound();
  const any = await hasPublishedTrips();
  if (any) notFound();
  if (any === null) return children;
  return <ServerTripProvider value={{ row: null, empty: true }}>{children}</ServerTripProvider>;
}
