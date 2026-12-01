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
import { SITE_NAME, OG_IMAGE } from '@/lib/seo';
import { publishedTrip, hasPublishedTrips } from '@/lib/serverTours';
import { ServerTripProvider } from '@/components/ServerTrip';

// Title, description and first photo of the trip for search results and link
// previews. English only (trip translations happen in the browser). The static
// list only stands in when the database is unreachable or empty.
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const row = await publishedTrip(slug);
  const trip = row || (row === undefined || (await hasPublishedTrips()) === false
    ? TOURS.find((t) => t.slug === slug)
    : null);
  if (!trip) return {};
  const title = trip.title + (trip.subtitle ? ` — ${trip.subtitle}` : '');
  const text = (trip.summary || '').replace(/\s+/g, ' ').trim();
  const description = text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text || undefined;
  const photo = (trip.gallery && trip.gallery[0]) || trip.cover_image;
  const image = photo ? encodeURI(photo) : OG_IMAGE; // relative paths resolve against metadataBase
  const path = `/activities/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: SITE_NAME, title: `${title} · ${SITE_NAME}`, description, url: path, images: [image] },
    twitter: { card: 'summary_large_image', title: `${title} · ${SITE_NAME}`, description, images: [image] },
  };
}

export default async function TripLayout({ children, params }) {
  const { slug } = await params;
  const row = await publishedTrip(slug);
  // database unreachable: the client page asks again itself
  if (row === undefined) return children;
  if (row) return <ServerTripProvider value={{ row, empty: false }}>{children}</ServerTripProvider>;

  if (!TOURS.some((t) => t.slug === slug)) notFound();
  const any = await hasPublishedTrips();
  if (any) notFound();
  if (any === null) return children;
  return <ServerTripProvider value={{ row: null, empty: true }}>{children}</ServerTripProvider>;
}
