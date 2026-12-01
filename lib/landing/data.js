// Facts for a service landing page, read from the trip's database row on every
// request, so what the owner changes in admin (prices, included items, meeting
// point, season, translations) shows on the landing page too.
// Server only (plain fetch to Supabase REST as the anon user).

import { publishedTrip } from '@/lib/serverTours';
import { fromRow } from '@/lib/tours-data';
import { localizeTour } from '@/lib/trip-translations';
import { hourlyRates, groupRates, lessonHours, lessonDays, isTimeQuestion, isLesson } from '@/lib/lessons';
import { tourOptions } from '@/lib/options';
import { priceLabel } from '@/lib/pricing';
import { itineraryMode } from '@/lib/itinerary';
import { freeCancelWindow } from '@/lib/cancelPolicy';

const LANG_CODES = { EN: 'en', GE: 'ka', KA: 'ka', RU: 'ru', ZH: 'zh' };

/** Approved reviews for a trip: { count, avg } (RLS only returns approved rows to anon). */
export async function reviewSummary(slug) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { count: 0, avg: 0 };
  try {
    const res = await fetch(`${url}/rest/v1/tour_reviews?select=rating&tour_slug=eq.${encodeURIComponent(slug)}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { count: 0, avg: 0 };
    const rows = await res.json();
    const ratings = (Array.isArray(rows) ? rows : []).map((r) => Number(r.rating)).filter((n) => n >= 1 && n <= 5);
    if (!ratings.length) return { count: 0, avg: 0 };
    return { count: ratings.length, avg: ratings.reduce((a, b) => a + b, 0) / ratings.length };
  } catch {
    return { count: 0, avg: 0 };
  }
}

const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const minutes = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };

/**
 * Everything the landing page text needs, in `lang`. `ok` is false when the
 * trip could not be read (database down, or the trip unpublished): the page
 * then shows its general text without prices.
 */
export async function landingFacts(tripSlug, lang) {
  const row = await publishedTrip(tripSlug);
  const base = row ? fromRow(row) : null;
  if (!base) return { ok: false, slug: tripSlug, cancel: freeCancelWindow(lang) };
  const view = localizeTour(base, lang);
  const fields = Array.isArray(row.booking_fields) ? row.booking_fields : [];
  const timeQ = fields.find(isTimeQuestion);
  let times = null;
  if (timeQ) {
    const ms = timeQ.options.map(minutes).filter(Number.isFinite);
    if (ms.length) times = { from: hhmm(Math.min(...ms)), to: hhmm(Math.max(...ms) + 60) };
  }
  const languages = [...new Set(String(row.languages || '')
    .split(/[·,/|]/).map((s) => LANG_CODES[s.trim().toUpperCase()]).filter(Boolean))];
  const lesson = isLesson(row);
  const options = tourOptions(base);
  const viewOptions = tourOptions(view);
  return {
    ok: true,
    slug: tripSlug,
    row,
    name: view.full_title || view.title,
    summary: view.summary || '',
    included: view.included ?? [],
    excluded: view.excluded ?? [],
    itinerary: lesson ? [] : (view.itinerary ?? []),
    itineraryMode: itineraryMode(base),
    meeting: view.info?.departure_point || '',
    group: view.info?.group_size || '',
    season: view.season_text || '',
    duration: view.duration_long || view.duration || '',
    difficulty: view.difficulty || '',
    languages,
    rates: hourlyRates(row),
    hours: lesson ? lessonHours(row) : null,
    days: lesson ? lessonDays(row) : null,
    times,
    options: options.map((o, i) => ({ ...o, baseName: o.name, name: viewOptions[i]?.name || o.name, duration: viewOptions[i]?.duration || o.duration, note: viewOptions[i]?.note || o.note })),
    groupRates: groupRates(row),
    price: Number(row.price) || null,
    priceLabel: priceLabel(view) ?? priceLabel(row),
    photos: (() => {
      const g = Array.isArray(base.gallery) ? base.gallery : [];
      return base.cover_image && !g.includes(base.cover_image) ? [base.cover_image, ...g] : g;
    })(),
    cancel: freeCancelWindow(lang),
    createdAt: row.created_at || null,
  };
}
