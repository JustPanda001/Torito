// Trips read on the server, so a page's first paint already shows what the
// database holds instead of the placeholder list in lib/tours-data.js.
//
// Plain fetch to the Supabase REST endpoint as the anon user (only published
// rows come back). Next memoizes identical GET fetches within one request, so
// the trip layout and its generateMetadata share a single round trip.

// array of rows, or null when the database could not be reached
export async function restTours(query) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/tours?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** The published row for a slug: a row, null when there is none, undefined when the database could not be asked. */
export async function publishedTrip(slug) {
  const rows = await restTours(`select=*&published=eq.true&slug=eq.${encodeURIComponent(slug)}&limit=1`);
  if (rows === null) return undefined;
  return rows[0] ?? null;
}

/** Whether the database has any published trip: true / false, or null when it could not be asked. */
export async function hasPublishedTrips() {
  const rows = await restTours('select=slug&published=eq.true&limit=1');
  return rows === null ? null : rows.length > 0;
}
