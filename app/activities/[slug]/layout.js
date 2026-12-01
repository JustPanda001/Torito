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

import { notFound } from 'next/navigation';
import { TOURS } from '@/lib/tours-data';
import { SITE_NAME, SITE_URL, OG_IMAGE, jsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { priceLabel } from '@/lib/pricing';
import { hourlyRates, groupRates } from '@/lib/lessons';
import { tourOptions } from '@/lib/options';
import { isBookable } from '@/lib/bookable';
import { publishedTrip, hasPublishedTrips, reviewSummary } from '@/lib/serverTours';
import { tripSeo } from '@/lib/tripSeo';
import { ServerTripProvider } from '@/components/ServerTrip';

// Title, description and first photo of the trip for search results and link
// previews. English only (trip translations happen in the browser). The static
// list only stands in when the database is unreachable or empty.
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
  const seo = tripSeo(trip);
  // a keyword or admin title is the whole Google title (no " · MTANI" suffix added)
  const title = seo.title || trip.title + (trip.subtitle ? ` — ${trip.subtitle}` : '');
  const text = (trip.summary || '').replace(/\s+/g, ' ').trim();
  const description = seo.description || (text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text || undefined);
  const shareTitle = seo.absolute ? title : `${title} · ${SITE_NAME}`;
  const photo = (trip.gallery && trip.gallery[0]) || trip.cover_image;
  const image = photo ? encodeURI(photo) : OG_IMAGE; // relative paths resolve against metadataBase
  const path = `/activities/${slug}`;
  return {
    title: seo.absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: SITE_NAME, title: shareTitle, description, url: path, images: [image] },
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
    return { '@type': 'Offer', ...base, priceSpecification: { '@type': 'PriceSpecification', minPrice: p.min, maxPrice: p.max, priceCurrency: p.currency } };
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

async function tripJsonLd(row) {
  const path = `/activities/${row.slug}`;
  const url = `${SITE_URL}${path}`;
  const photos = [row.cover_image, ...(Array.isArray(row.gallery) ? row.gallery : [])]
    .filter(Boolean).filter((v, i, a) => a.indexOf(v) === i)
    .map((p) => (p.startsWith('http') ? p : `${SITE_URL}${encodeURI(p)}`));
  const trip = {
    '@context': 'https://schema.org',
    '@type': ['Product', 'TouristTrip'],
    name: row.title,
    description: (row.summary || '').replace(/\s+/g, ' ').trim().slice(0, 500) || undefined,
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
  const crumbs = breadcrumbJsonLd([['Home', '/'], ['Activities', '/activities'], [row.title, path]]);
  return [trip, crumbs];
}

export default async function TripLayout({ children, params }) {
  const { slug } = await params;
  const row = await publishedTrip(slug);
  // database unreachable: the client page asks again itself
  if (row === undefined) return children;
  if (row) {
    const data = await tripJsonLd(row);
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
