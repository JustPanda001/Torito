'use client';

// Admin panel: add, edit and delete tours.
//
// The gate below only hides the UI — the row-level security rules in
// supabase-schema.sql are what actually stop a non-admin writing anything, so
// bypassing this page achieves nothing.

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import MtaniLogo from '@/components/MtaniLogo';
import SiteHeader from '@/components/SiteHeader';
import OptionSelect from '@/components/OptionSelect';
import PhotoManager from '@/components/PhotoManager';
import PairListEditor from '@/components/PairListEditor';
import InclusionEditor from '@/components/InclusionEditor';
import BookingQuestionsEditor from '@/components/BookingQuestionsEditor';
import OptionsEditor from '@/components/OptionsEditor';
import TranslationsEditor from '@/components/TranslationsEditor';
import PackageEditor, { packageEntryFrom } from '@/components/PackageEditor';
import { PACKAGE, packageSteps } from '@/lib/packageBuilder';
import PlaceSearch from '@/components/PlaceSearch';
import AdminNav from '@/components/AdminNav';
import { FIELD_BLOCK } from '@/components/AdminTripPreview';
import { isTimed, isTimeQuestion, defaultTimeQuestion } from '@/lib/lessons';
import { NO_TIMES, numberLimits } from '@/lib/bookingQuestions';
import { DISCIPLINES_LIMITED, hasDisciplineQuestion } from '@/lib/groups';
import { supabase, currentProfile, friendlyError } from '@/lib/supabaseClient';
import { slugify } from '@/lib/slug';
import {
  LESSON, HOURLY_RATES, SUGGESTED_HOURLY_RATES, LESSON_MAX_GROUP, LESSON_MIN_HOURS, LESSON_MAX_HOURS,
  parseGroupSize, formatGroupSize,
  HOURS_ROLE, PEOPLE_ROLE, lessonHours, isHoursQuestion, isPeopleQuestion, defaultHoursQuestion, defaultPeopleQuestion,
  DAYS_ROLE, isDaysQuestion,
  GROUP_RATES, GROUP_RATES_MAX,
} from '@/lib/lessons';

// the "Group size" dropdowns offer 1 to 30 people (tours run bigger groups
// than lessons; a lesson still shows at most LESSON_MAX_GROUP rate boxes)
const GROUP_SIZE_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);
// rate boxes a lesson shows before a group size is picked
const DEFAULT_LESSON_GROUP = 4;
import { ITINERARY_MODES, itineraryMode, stepLabel } from '@/lib/itinerary';
import { CATEGORIES, categoryOf, subtypeOf } from '@/lib/catalog';

// what the dropdowns show; the stored values stay short
const OPTION_LABELS = {
  ski: 'Winter (ski, snowboard, snowmobile, paragliding…)',
  hiking: 'Hiking',
  camping: 'Camping',
  mountaineering: 'Mountaineering',
  lessons: 'Instructors & schools (lessons)',
  freeride: 'Freeride',
  skitouring: 'Ski touring',
  freestyle: 'Freestyle',
  snowmobile: 'Snowmobile rides',
  paragliding: 'Paragliding',
  unlimited: '∞  Unlimited',
};
import { parseCoord, parsePair } from '@/lib/coords';
import { cardImage, onCardImageError } from '@/lib/cardImage';
import { TOURS, INCLUDED, EXCLUDED } from '@/lib/tours-data';
import { TRANSLATION_LANGS, cleanTranslations, hasText, seasonLabel, withBuiltin } from '@/lib/tripTranslationFields';
import { keywordSeo } from '@/lib/tripSeo';

// A demo trip from lib/tours-data.js (not shown on the site once the database
// has published trips) in the shape of a tours row, so the admin form can fill
// itself from it and "Add tour" stores it. What the page shows is kept: the
// long title and long duration become the columns the page reads.
function demoAsRow(t) {
  const info = t.info ?? {};
  return {
    id: null,
    slug: t.slug, title: t.full_title || t.title, subtitle: t.subtitle ?? null,
    category: t.category, subtype: t.subtype ?? null, region: t.region ?? null,
    cover_image: t.cover_image ?? null, gallery: t.gallery ?? [],
    distance: t.distance ?? null, duration: t.duration_long || t.duration || null,
    difficulty: t.difficulty ?? null, elevation_gain: t.elevation_gain ?? null,
    stay: t.stay ?? null, languages: t.languages ?? null,
    price: t.price ?? null, spots_left: t.spots_left ?? null, badge: t.badge || null,
    season: t.season_text ?? null, season_from: t.season_from ?? null, season_to: t.season_to ?? null,
    departure_point: info.departure_point ?? null, departure_time: info.departure_time ?? null,
    return_info: info.return_info ?? null, transport: info.transport ?? null,
    group_size: info.group_size ?? null, walking_per_day: info.walking_per_day ?? null,
    summary: t.summary ?? null, lat: t.lat ?? null, lng: t.lng ?? null, strava: t.strava ?? null,
    itinerary: t.itinerary ?? [], itinerary_mode: t.itinerary_mode ?? null,
    included: t.included ?? [], excluded: t.excluded ?? [], required_items: t.required_items ?? [],
    guide: t.guide ?? [], faq: t.faq ?? [],
    options: t.options ?? [], compare: t.compare ?? [], booking_fields: t.booking_fields ?? [],
    slot_limit: t.slot_limit ?? '1', published: true, booking_closed: false, whatsapp_only: false, auto_confirm: false, assign_instructors: false,
  };
}

// these render as dropdowns backed by tour_options, with a + to add a choice
const OPTION_FIELDS = [
  ['difficulty', 'Difficulty'],
  ['stay', 'Accommodation'],
  ['languages', 'Languages'],
  ['departure_point', 'Departure point'],
  ['transport', 'Transport'],
];

// the dropdown-backed fields a lesson keeps; the rest of OPTION_FIELDS is
// travel (difficulty, stay, transport) and is hidden and saved as null
const LESSON_OPTION_FIELDS = new Set(['languages', 'departure_point']);
const OPTION_HINTS = {
  languages: 'Shown as EN · GE · RU on the trip page. Pick a combination, + adds a new one, edit removes one.',
};

// name -> label; the name must match the tours table column exactly
// Fields a ski or snowboard lesson actually has. A lesson goes nowhere, so
// everything about distance, transport and the shape of a journey is dropped —
// see lib/lessons.js. Anything not listed here is hidden for that category and
// saved as null, rather than sitting empty on the trip page.
const LESSON_FIELDS = new Set([
  'title', 'slug', 'subtitle', 'category', 'subtype', 'region', 'price',
  'duration', 'spots_left', 'season', 'season_from', 'season_to',
  'badge', 'group_size', 'lat', 'lng', 'slot_limit',
]);

// [section title, note, field names] — the form is built from this, so the
// order here is the order of the page it produces
const SECTIONS = [
  ['The basics', 'Title and category decide everything else', ['title', 'category', 'subtype', 'slug', 'subtitle', 'price', 'price_label']],
  ['The facts panel', 'The list beside the photos on the trip page', ['distance', 'duration', 'difficulty', 'slot_limit', 'spots_left', 'elevation_gain', 'season', 'season_from', 'season_to', 'stay', 'languages', 'badge']],
  ['Getting there', 'The grid under "About this trip"', ['departure_point', 'departure_time', 'return_info', 'transport', 'group_size', 'walking_per_day']],
  ['On the map', 'Drives the little map and the weather tile', ['region', 'lat', 'lng', 'strava']],
];

const FIELDS = [
  ['title', 'Title *', { required: true, wide: true, placeholder: 'Mestia – Ushguli Trek' }],
  ['category', 'Category *', { required: true, wide: true, options: CATEGORIES }],
  // ski only: what the visitor is actually booking. A lesson has no journey,
  // so choosing it strips the form down the same way the category used to.
  ['subtype', 'Winter type *', { options: ['', 'lessons', 'skitouring', 'freeride', 'freestyle', 'snowmobile', 'paragliding'], wide: true, onlyFor: 'ski' }],
  ['slug', 'URL slug *', { required: true, wide: true, placeholder: 'mestia-ushguli-trek', hint: 'Fills itself from the title — edit it if you want a different address' }],
  ['subtitle', 'Subtitle', { wide: true, placeholder: '4 days' }],
  ['region', 'Region', { placeholder: 'Svaneti' }],
  ['lat', 'Latitude', { placeholder: `43.0451 or 43°02'42.4"N`, hint: 'Paste either form — or paste the whole pair here and the longitude fills itself' }],
  ['lng', 'Longitude', { placeholder: `42.7280 or 42°43'40.8"E` }],
  ['strava', 'Strava route', { wide: true, placeholder: 'https://www.strava.com/routes/123456789', hint: 'Optional. A public route or activity — its map and elevation replace the plain map' }],
  ['price', 'Price per person', { type: 'number', min: 0, placeholder: '890' }],
  // shown instead of a lari price; the trip is then booked as a request with
  // no total and the guide confirms the final price
  ['price_label', 'Price shown as (optional, e.g. $1,700 – $2,500)', { wide: true, placeholder: '$1,700 – $2,500 per person', hint: 'Leave empty for a normal price. When filled in, this text replaces the lari price on the trip page and in the booking window, no total is worked out, and the emails say your guide confirms the final price' }],
  ['distance', 'Distance', { placeholder: '58 km' }],
  ['duration', 'Duration', { placeholder: '4 days' }],
  // team-only: never shown on the trip page. How many separate bookings one
  // time slot takes — one per free instructor or pilot.
  ['slot_limit', 'Groups at the same time', { options: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '15', '20', 'unlimited'], hint: 'How many separate groups can book the same hour (lessons, snowmobile, paragliding) or the same date (trips). Team only' }],
  // Empty = open, no number shown. 0 = fully booked, only the waitlist is
  // offered. A number = shown as "N spots left" and caps one booking's size.
  ['spots_left', 'Spots left', {
    options: ['', '0', ...Array.from({ length: 20 }, (_, i) => String(i + 1))],
    labels: { '': 'Yes — open (no number shown)', 0: 'No — fully booked (waitlist only)' },
    hint: 'Pick a number only if you want customers to see "N spots left"',
  }],
  ['elevation_gain', 'Elevation gain', { placeholder: '2,400 m' }],
  ['season', 'Season', { placeholder: 'June – October', hint: 'Empty = built from Season starts / ends' }],
  ['season_from', 'Season starts', { placeholder: '06-01', hint: 'MM-DD — used by the date filter' }],
  ['season_to', 'Season ends', { placeholder: '10-31', hint: 'Winter seasons may wrap, e.g. 12-01 → 04-15' }],
  ['badge', 'Badge', { options: ['', 'top', 'new'] }],
  ['departure_time', 'Departure time', { placeholder: '07:00' }],
  ['return_info', 'Return', { placeholder: 'Day 4, ~21:00 Tbilisi' }],
  ['group_size', 'Group size', { group: true, hint: 'People in one group (one booking). The top number is the most one booking can bring' }],
  ['walking_per_day', 'Walking per day', { placeholder: '5 – 7 hours' }],
];

// the "Existing tours" filter: winter types first, then the other categories
const LIST_FILTERS = [
  ['all', 'All'],
  ['lessons', 'Lessons'],
  ['skitouring', 'Ski touring'],
  ['freeride', 'Freeride'],
  ['freestyle', 'Freestyle'],
  ['snowmobile', 'Snowmobile'],
  ['paragliding', 'Paragliding'],
  ['hiking', 'Hiking'],
  ['camping', 'Camping'],
  ['mountaineering', 'Mountaineering'],
];
function matchesListFilter(tour, key) {
  if (key === 'all') return true;
  if (['hiking', 'camping', 'mountaineering'].includes(key)) return categoryOf(tour) === key;
  return categoryOf(tour) === 'ski' && subtypeOf(tour) === key;
}

export default function AdminPage() {
  const [profile, setProfile] = useState(undefined);   // undefined = still checking
  const [tours, setTours] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [note, setNote] = useState(null);
  const [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [cover, setCover] = useState('');
  // drives which fields the form shows; lessons need far fewer
  const [category, setCategory] = useState('ski');
  const [itinerary, setItinerary] = useState([]);
  const [included, setIncluded] = useState([]);
  const [excluded, setExcluded] = useState([]);
  // the longer text under the trip page, and its questions and answers
  const [guide, setGuide] = useState([]);
  const [faq, setFaq] = useState([]);
  // what this trip's booking window asks, beyond a date and a headcount
  const [bookingFields, setBookingFields] = useState([]);
  // the page body, for the section navigator to read its headings from
  const pageRef = useRef(null);
  // versions of the service (10 min / 20 min flight) and the table comparing them
  const [options, setOptions] = useState([]);
  const [compare, setCompare] = useState([]);
  // the trip's Georgian / Russian / Chinese text: tours.translations as edited
  const [translations, setTranslations] = useState({});
  // lib/trip-translations.js's built-in text, loaded when the page opens; the
  // "Import built-in translations" button copies it into the database
  const [builtin, setBuiltin] = useState(null);
  const [importing, setImporting] = useState(false);
  // build-your-own package steps (empty = a normal trip)
  const [pkgSteps, setPkgSteps] = useState([]);
  // which kind of trip the "Existing tours" list shows
  const [listFilter, setListFilter] = useState('all');
  // set once a timed service's time question is removed on purpose, so the
  // default times are not put back when the trip is saved or reopened
  const [noTimes, setNoTimes] = useState(false);
  // "Groups at the same time" per discipline (tours.slot_limits), as
  // { SKI: '5', SNOWBOARD: '5' }; null = not set yet (the shared number is
  // shown). Only used while the trip has a SKI / SNOWBOARD question.
  const [slotLimits, setSlotLimits] = useState(null);
  const perDiscipline = hasDisciplineQuestion(bookingFields);
  function editQuestions(next) {
    if (bookingFields.some(isTimeQuestion) && !next.some(isTimeQuestion)) setNoTimes(true);
    if (next.some(isTimeQuestion)) setNoTimes(false);
    setBookingFields(next);
  }
  // a timed service shows its time picker here as an ordinary question, so it
  // can be edited or removed like any other
  function withTimeQuestion(list, cat, sub, optedOut, groupTop = DEFAULT_LESSON_GROUP) {
    let out = list;
    if (!optedOut && isTimed({ category: cat, subtype: sub }) && !out.some(isTimeQuestion)) {
      out = [defaultTimeQuestion(), ...out];
    }
    // a lesson's hours and people counters are questions here too, so their
    // wording and limits can be edited like everything else
    if (cat === 'ski' && sub === LESSON) {
      out = out.map((q) => (q.role ? q
        : isHoursQuestion(q) ? { ...q, role: HOURS_ROLE }
          : isDaysQuestion(q) ? { ...q, role: DAYS_ROLE }
            : isPeopleQuestion(q) ? { ...q, role: PEOPLE_ROLE } : q));
      if (!out.some((q) => q.role === HOURS_ROLE)) out = [...out, defaultHoursQuestion()];
      // "How many days?" (role days) lets a lesson run several days in a row;
      // it is optional: added on the lesson pages, removable like any question
      if (!out.some((q) => q.role === PEOPLE_ROLE)) out = [...out, defaultPeopleQuestion(groupTop)];
    }
    return out;
  }
  // kit the visitor brings themselves, ticked off before they can book
  const [requiredItems, setRequiredItems] = useState([]);
  // lessons only: price per hour for 1, 2, 3 and 4 people, as typed. All
  // empty = no rate table, so the lesson keeps the price-per-person rule.
  const noRates = () => Array.from({ length: LESSON_MAX_GROUP }, () => '');
  const [rates, setRates] = useState(noRates);
  const setRate = (i, value) => setRates((prev) => prev.map((r, j) => (j === i ? value : r)));
  // trips (not lessons): the TOTAL for 1, 2, 3 … people, as typed. Empty list =
  // off, so the trip keeps the price-per-person rule. Saved as a hidden
  // booking_fields entry { type: 'group_rates', rates: [...] }.
  const [groupPrices, setGroupPrices] = useState([]);
  const setGroupPrice = (i, value) => setGroupPrices((prev) => prev.map((r, j) => (j === i ? value : r)));
  // "Group size" as { min, max, note }, or null when none is set. A lesson
  // shows one rate box per group size up to max.
  const [group, setGroup] = useState(null);
  // an older free-text group size with no number in it ("Small groups"),
  // kept as typed until a size is picked, so saving never wipes it
  const [groupText, setGroupText] = useState('');
  const groupMax = Math.min(LESSON_MAX_GROUP, group?.max ?? DEFAULT_LESSON_GROUP);
  const pickGroup = (key, value) => setGroup((g) => {
    const n = Number(value);
    const next = { min: 1, max: DEFAULT_LESSON_GROUP, note: '', ...g, [key]: n };
    // keep From ≤ To whichever one moved
    if (next.min > next.max) { if (key === 'min') next.max = n; else next.min = n; }
    return next;
  });
  // whether the plan is counted in days or in places visited in one day
  const [itinMode, setItinMode] = useState('days');
  const dayTrip = itinMode === 'stops';
  // ski's second choice, which decides whether this is a lesson
  const [subtype, setSubtype] = useState('');
  const lessonForm = category === 'ski' && subtype === LESSON;
  // the hours a lesson can be booked for, as its hours question says
  const adminHours = lessonHours({ booking_fields: bookingFields });
  const form = useRef(null);
  // once the slug has been typed in by hand, the title stops overwriting it
  const slugTouched = useRef(false);
  // the form is uncontrolled, so the preview reads a copy of it after each change
  const [draft, setDraft] = useState({});
  const [focusField, setFocusField] = useState(null);
  // which block of the preview the focused field belongs to
  const [focusBlock, setFocusBlock] = useState(null);
  // edit() and the after-save reload fill the form from a saved row; the fields
  // a category adds only exist after the next render, so the fill waits for it
  const pendingFill = useRef(null);
  const [fillTick, setFillTick] = useState(0);
  const noteRef = useRef(null);
  const syncPreview = useCallback(() => {
    if (form.current) setDraft(Object.fromEntries(new FormData(form.current).entries()));
  }, []);
  // switching category adds and removes fields
  useEffect(syncPreview, [syncPreview, profile, category, subtype, group]);

  useEffect(() => {
    // ?mockuser=admin renders the panel without a real session so the form can
    // be checked locally. Dev only — never true in production.
    if (process.env.NODE_ENV !== 'production'
        && typeof window !== 'undefined'
        && new URLSearchParams(window.location.search).get('mockuser') === 'admin') {
      setProfile({ id: 'mock', full_name: 'Test Admin', email: 'admin@example.invalid', role: 'admin' });
      return;
    }
    currentProfile().then(setProfile).catch(() => setProfile(null));
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('tours').select('*').order('created_at', { ascending: false });
    if (error) { setNote({ error: true, text: friendlyError(error) }); return; }
    setTours(data ?? []);
  }, []);

  useEffect(() => { if (profile?.role === 'admin') load(); }, [profile, load]);

  // the built-in text is large, so it is fetched on its own rather than with the page
  useEffect(() => {
    if (profile?.role !== 'admin') return undefined;
    let live = true;
    import('@/lib/trip-translations').then((m) => { if (live) setBuiltin(() => m.builtinTranslation); });
    return () => { live = false; };
  }, [profile]);

  useEffect(() => {
    const job = pendingFill.current;
    if (!job) return;
    pendingFill.current = null;
    fillFormValues(job.tour);
    syncPreview();
    if (job.scrollY != null) {
      // after a save: stay where the save button is, with the note in view
      window.scrollTo({ top: job.scrollY });
      requestAnimationFrame(() => noteRef.current?.scrollIntoView({ block: 'nearest' }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fillTick]);

  if (profile === undefined) {
    return <Denied message="Checking your account…" />;
  }
  if (!profile) {
    return <Denied message="You are not signed in." />;
  }
  if (profile.role !== 'admin') {
    return <Denied message={`Signed in as ${profile.email}, but this account is not an admin.`} />;
  }

  function edit(tour, opts = {}) {
    setEditingId(tour.id);
    slugTouched.current = true;
    setCategory(tour.category ?? 'ski');
    const asPairs = (list) => (Array.isArray(list) ? list : []).map((item) => (
      Array.isArray(item) ? { title: item[0], note: item[1] } : item
    ));
    setItinerary(asPairs(tour.itinerary));
    // an empty list shows the category's standard lines on the trip page
    // (fromRow in lib/tours-data.js), so the form starts from those too
    const orDefaults = (list, defaults) => {
      const own = asPairs(list).filter((r) => r && (r.title ?? '').trim());
      return own.length ? own : asPairs(defaults[tour.category] ?? []);
    };
    setIncluded(orDefaults(tour.included, INCLUDED));
    setExcluded(orDefaults(tour.excluded, EXCLUDED));
    {
      const raw = Array.isArray(tour.booking_fields) ? tour.booking_fields : [];
      const optedOut = raw.some((q) => q?.type === NO_TIMES);
      setNoTimes(optedOut);
      // the rate table is a hidden entry in the same list; it is edited in its
      // own boxes, not as a question
      const saved = raw.find((q) => q?.type === HOURLY_RATES)?.rates;
      setRates(noRates().map((_, i) => (Array.isArray(saved) && saved[i] != null ? String(saved[i]) : '')));
      // the group price table is another hidden entry, edited in its own boxes
      const savedGroup = raw.find((q) => q?.type === GROUP_RATES)?.rates;
      setGroupPrices(Array.isArray(savedGroup) ? savedGroup.slice(0, GROUP_RATES_MAX).map((r) => String(r ?? '')) : []);
      // the package steps are another hidden entry, edited in PackageEditor
      setPkgSteps(packageSteps({ booking_fields: raw }) ?? []);
      setBookingFields(withTimeQuestion(
        raw.filter((q) => q?.type !== NO_TIMES && q?.type !== HOURLY_RATES && q?.type !== GROUP_RATES && q?.type !== PACKAGE),
        tour.category, tour.subtype, optedOut,
        Array.isArray(saved) && saved.length ? saved.length : (parseGroupSize(tour.group_size)?.max ?? DEFAULT_LESSON_GROUP),
      ));
    }
    setGroup(parseGroupSize(tour.group_size));
    setGroupText(parseGroupSize(tour.group_size) ? '' : String(tour.group_size ?? ''));
    setRequiredItems(asPairs(tour.required_items));
    setGuide(asPairs(tour.guide));
    setFaq(asPairs(tour.faq));
    setOptions(Array.isArray(tour.options) ? tour.options.map((o) => ({ ...o, price: o.price ?? '' })) : []);
    setCompare(Array.isArray(tour.compare) ? tour.compare : []);
    setTranslations(tour.translations && typeof tour.translations === 'object' ? tour.translations : {});
    setItinMode(itineraryMode({ ...tour, itinerary: asPairs(tour.itinerary) }));
    setSubtype(tour.subtype ?? '');
    setSlotLimits(tour.slot_limits && typeof tour.slot_limits === 'object' && !Array.isArray(tour.slot_limits)
      ? Object.fromEntries(DISCIPLINES_LIMITED.filter((k) => tour.slot_limits[k] != null).map((k) => [k, String(tour.slot_limits[k])]))
      : null);
    {
      // the order is the page order and the first photo is the cover; older
      // trips kept the cover separately, so it is moved to the front here
      // no gallery: the trip page shows the cover alone, so the form does too
      const g = Array.isArray(tour.gallery) && tour.gallery.length
        ? tour.gallery : [tour.cover_image].filter(Boolean);
      const c = tour.cover_image && g.includes(tour.cover_image) ? tour.cover_image : null;
      const ordered = c ? [c, ...g.filter((u) => u !== c)] : g;
      setPhotos(ordered);
      setCover(ordered[0] ?? tour.cover_image ?? '');
    }
    pendingFill.current = { tour, scrollY: opts.scrollY ?? null };
    setFillTick((n) => n + 1);
    if (opts.scrollY == null) {
      setNote(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // writes a saved row into the form's inputs
  function fillFormValues(tour) {
    for (const [key, value] of Object.entries(tour)) {
      const input = form.current?.elements[key];
      if (!input) continue;

      if (input.type === 'checkbox') { input.checked = Boolean(value); continue; }

      const v = value == null ? '' : String(value);
      // A dropdown can only take a value it already lists. A tour saved with an
      // option that has since been removed would otherwise blank the field on
      // edit and quietly wipe it on save, so add it back for this row.
      if (input.tagName === 'SELECT' && v !== ''
          && !Array.from(input.options).some((o) => o.value === v)) {
        const opt = document.createElement('option');
        opt.value = v;
        opt.textContent = v;
        input.appendChild(opt);
      }
      input.value = v;
    }
  }

  function onCoordInput(e) {
    const pair = parsePair(e.target.value);
    if (!pair) return;
    const [lat, lng] = pair;
    e.target.value = String(lat);
    const other = form.current?.elements.lng;
    if (other) other.value = String(lng);
  }

  function onTitleInput(e) {
    // an existing trip keeps its address: changing it would 404 every link
    // already shared, including the ones sitting in the chat inbox
    if (editingId || slugTouched.current) return;
    const slug = form.current?.elements.slug;
    if (slug) slug.value = slugify(e.target.value);
  }

  function resetForm() {
    setEditingId(null);
    setPhotos([]);
    setCover('');
    slugTouched.current = false;
    setCategory('ski');
    setSubtype('');
    setItinerary([]);
    setIncluded([]);
    setExcluded([]);
    setBookingFields([]);
    setNoTimes(false);
    setSlotLimits(null);
    setRequiredItems([]);
    setGuide([]);
    setFaq([]);
    setRates(noRates());
    setGroupPrices([]);
    setGroup(null);
    setGroupText('');
    setOptions([]);
    setCompare([]);
    setTranslations({});
    setPkgSteps([]);
    setItinMode('days');
    form.current?.reset();
    syncPreview();
    setNote(null);
  }

  async function remove(id, title) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    const { error } = await supabase.from('tours').delete().eq('id', id);
    if (error) setNote({ error: true, text: friendlyError(error) });
    else { setNote({ error: false, text: `Deleted "${title}".` }); load(); }
  }

  async function onSubmit(e) {
    e.preventDefault();
    const row = Object.fromEntries(new FormData(e.currentTarget).entries());

    row.published = e.currentTarget.elements.published.checked;
    // team-only booking switches (see app/api/bookings/route.js); a box the
    // form does not show for this category saves as off
    row.auto_confirm = Boolean(e.currentTarget.elements.auto_confirm?.checked);
    row.booking_closed = Boolean(e.currentTarget.elements.booking_closed?.checked);
    row.whatsapp_only = Boolean(e.currentTarget.elements.whatsapp_only?.checked);
    row.assign_instructors = Boolean(e.currentTarget.elements.assign_instructors?.checked);
    // the slug is the page address: capitals or a trailing space break the
    // link (a trip went to "Page not found" that way), so it is always cleaned
    row.slug = slugify(row.slug || row.title);
    if (!row.slug) {
      setNote({ error: true, text: 'URL slug: use letters or numbers, e.g. svaneti-ski-touring.' });
      return;
    }
    row.title = String(row.title ?? '').trim();
    row.spots_left = row.spots_left === '' ? null : Number(row.spots_left);
    row.price = row.price === '' ? null : Number(row.price);
    row.price_label = String(row.price_label ?? '').trim() || null;
    row.seo_title = String(row.seo_title ?? '').replace(/\s+/g, ' ').trim() || null;
    row.seo_description = String(row.seo_description ?? '').replace(/\s+/g, ' ').trim() || null;

    // options: drop half-written rows; the cheapest one becomes the service's
    // own price, so anything still reading tour.price shows "from" that
    row.options = options
      .filter((o) => String(o.price ?? '').trim() !== '')
      .map((o) => ({
        name: (o.name ?? '').trim(),
        price: Number(o.price),
        duration: (o.duration ?? '').trim(),
        note: (o.note ?? '').trim(),
      }))
      .filter((o) => o.name && o.price !== null && String(o.price) !== '' && Number.isFinite(o.price));
    row.compare = row.options.length
      ? compare
        .map((r) => ({
          feature: (r.feature ?? '').trim(),
          values: row.options.map((_, i) => String(r.values?.[i] ?? '').trim()),
        }))
        .filter((r) => r.feature)
      : [];
    if (row.options.length) row.price = Math.min(...row.options.map((o) => o.price));
    // empty means "no map on this trip", which is not the same as zero
    row.lat = parseCoord(row.lat);
    row.lng = parseCoord(row.lng);
    if (row.badge === '') row.badge = null;

    if (lessonForm) {
      for (const [name] of FIELDS) if (!LESSON_FIELDS.has(name)) row[name] = null;
      for (const [name] of OPTION_FIELDS) if (!LESSON_OPTION_FIELDS.has(name)) row[name] = null;
    }
    if (row.subtype === '') row.subtype = null;

    const pairs = (rows) => rows
      .filter((r) => (r.title ?? '').trim())
      .map((r) => [r.title.trim(), (r.note ?? '').trim()]);

    row.itinerary = pairs(itinerary);
    row.included = pairs(included);
    row.excluded = pairs(excluded);
    row.required_items = pairs(requiredItems);
    row.guide = pairs(guide);
    row.faq = pairs(faq);
    row.itinerary_mode = itinMode;
    row.translations = cleanTranslations(translations);

    // a question still being typed — no label yet, or a "pick one" with
    // nothing to pick from — is dropped rather than saved half-made
    row.booking_fields = bookingFields
      .map((q) => ({
        label: (q.label ?? '').trim(),
        type: q.type ?? 'choice',
        options: (q.options ?? []).map((o) => String(o).trim()).filter(Boolean),
        required: Boolean(q.required),
        hint: (q.hint ?? '').trim(),
        hintStrong: Boolean(q.hintStrong),
        ...((q.type ?? 'choice') === 'choice' && Array.isArray(q.closed) && q.closed.some((c) => (q.options ?? []).includes(c))
          ? { closed: q.closed.filter((c) => (q.options ?? []).includes(c)) } : {}),
        ...numberLimits({ ...q, type: q.type ?? 'choice' }),
        ...(q.role && (q.type ?? 'choice') === 'number' ? { role: q.role } : {}),
      }))
      .filter((q) => q.label && (q.type !== 'choice' || q.options.length > 0));
    if (noTimes && isTimed(row) && !row.booking_fields.some(isTimeQuestion)) {
      row.booking_fields.push({ label: 'no times', type: NO_TIMES });
    }
    if (!lessonForm) {
      const entry = packageEntryFrom(pkgSteps);
      if (entry) row.booking_fields.push(entry);
    }
    // a trip priced by group size: the total for 1, 2, 3 … people, every box
    // filled in with a number above 0 (a lesson uses the hourly table instead)
    if (!lessonForm && groupPrices.length > 0) {
      const typed = groupPrices.map((r) => String(r ?? '').trim());
      const nums = typed.map(Number);
      if (typed.some((r) => r === '') || !nums.every((n) => Number.isFinite(n) && n > 0)) {
        setNote({ error: true, text: `Price by group size: fill in all ${typed.length} totals with a number above 0, or switch it off.` });
        return;
      }
      row.booking_fields.push({ type: GROUP_RATES, rates: nums });
    }
    // a lesson's rate table: one rate per group size up to Group size's
    // maximum, all filled in, or none at all
    if (lessonForm) {
      const typed = rates.slice(0, groupMax).map((r) => String(r ?? '').trim());
      if (typed.some((r) => r !== '')) {
        const nums = typed.map(Number);
        if (typed.some((r) => r === '') || !nums.every((n) => Number.isFinite(n) && n > 0)) {
          setNote({ error: true, text: `Price per hour: fill in all ${groupMax} rates with a number above 0, or leave them all empty.` });
          return;
        }
        row.booking_fields.push({ type: HOURLY_RATES, rates: nums });
      }
    }

    // a trip asking SKI or SNOWBOARD: one "Groups at the same time" each,
    // counted apart; any other trip keeps the single shared number
    {
      const shared = row.slot_limit || '1';
      row.slot_limits = perDiscipline
        ? Object.fromEntries(DISCIPLINES_LIMITED.map((k) => {
          const v = slotLimits?.[k] || shared;
          return [k, v === 'unlimited' ? 'unlimited' : Number(v)];
        }))
        : null;
    }

    row.gallery = photos;
    // a starred photo wins; otherwise fall back to the first one
    // the first photo is the cover
    row.cover_image = photos[0] || cover || null;

    const scrollY = window.scrollY;
    const wasEditing = editingId;
    setSaving(true);
    const { error } = editingId
      ? await supabase.from('tours').update(row).eq('id', editingId)
      : await supabase.from('tours').insert(row);
    setSaving(false);

    if (error) { setNote({ error: true, text: friendlyError(error) }); return; }

    // stay on this trip: read the saved row back and put it in the form, so
    // what is on screen is what is stored (and a new trip becomes an edit)
    const fresh = wasEditing
      ? await supabase.from('tours').select('*').eq('id', wasEditing).maybeSingle()
      : await supabase.from('tours').select('*').eq('slug', row.slug).maybeSingle();
    load();
    if (fresh.error || !fresh.data) {
      setNote({ error: false, text: wasEditing ? 'Changes saved.' : `Added "${row.title}".` });
      return;
    }
    edit(fresh.data, { scrollY });
    setNote({ error: false, text: wasEditing ? 'Changes saved.' : `Added "${row.title}". You are now editing it.` });
  }

  // what the Translations section shows as the English: exactly what a save
  // would store, so the rows line up with the translated ones
  const pairRows = (rows) => rows.filter((r) => (r.title ?? '').trim()).map((r) => [r.title.trim(), (r.note ?? '').trim()]);
  const savedOptions = options
    .filter((o) => String(o.price ?? '').trim() !== '' && Number.isFinite(Number(o.price)) && (o.name ?? '').trim())
    .map((o) => ({ name: o.name.trim(), duration: (o.duration ?? '').trim(), note: (o.note ?? '').trim() }));
  const english = {
    fields: { ...draft, season: (draft.season ?? '').trim() || seasonLabel(draft.season_from, draft.season_to) },
    itinerary: lessonForm ? [] : pairRows(itinerary),
    included: pairRows(included),
    excluded: pairRows(excluded),
    guide: pairRows(guide),
    faq: pairRows(faq),
    options: savedOptions,
    compare: savedOptions.length
      ? compare
        .filter((r) => (r.feature ?? '').trim())
        .map((r) => ({ feature: r.feature.trim(), values: savedOptions.map((_, i) => String(r.values?.[i] ?? '').trim()) }))
      : [],
  };

  // trips with built-in text the database does not have yet
  const importable = builtin
    ? tours.map((t) => ({ t, next: withBuiltin(t, builtin) })).filter((x) => x.next)
    : [];

  async function importBuiltin() {
    setImporting(true);
    let done = 0;
    let failed = 0;
    for (const { t, next } of importable) {
      const { error } = await supabase.from('tours').update({ translations: next }).eq('id', t.id);
      if (error) failed += 1; else done += 1;
    }
    setImporting(false);
    // the trip open in the form keeps what has been typed and gains the rest
    if (editingId) {
      const open = importable.find((x) => x.t.id === editingId);
      const merged = open && withBuiltin({ ...open.t, translations }, builtin);
      if (merged) setTranslations(merged);
    }
    await load();
    setNote({
      error: failed > 0,
      text: failed
        ? `Imported ${done} trip${done === 1 ? '' : 's'}; ${failed} failed. Try again.`
        : `Imported the built-in translations of ${done} trip${done === 1 ? '' : 's'} into the database. They are editable here now.`,
    });
  }

  return (
    <div className="subpage-shell">
      <SiteHeader solid />
      <main className="detail-page admin-page" ref={pageRef}>
        <div className="listing-head">
          <h1>Manage tours</h1>
          <p className="listing-count">{tours.length} tours</p>
        </div>

        {importable.length > 0 && (
          <p className="form-note">
            {importable.length} trip{importable.length === 1 ? ' has' : 's have'} Georgian, Russian or Chinese text built
            into the site that is not in the database yet. The site already shows it, but it cannot be edited here
            until it is imported.{' '}
            <button type="button" className="chip" disabled={importing} onClick={importBuiltin}>
              {importing ? 'Importing…' : 'Import built-in translations'}
            </button>
          </p>
        )}

        {/* the section list down the left, the form beside it */}
        <div className="admin-layout">
        <AdminNav rootRef={pageRef} />
        <div className="admin-main">

        <section className="detail-block">
          <h2>{editingId ? 'Editing tour' : 'Add a tour'}</h2>
          {lessonForm && (
            <p className="form-note">
              Lessons ask the visitor for the day, time, how many of them there
              are, their skill level and the kind of lesson when they book, so
              none of that is set here. The travel fields are hidden too, since
              a lesson goes nowhere — set those on a freeride week instead.
            </p>
          )}

          <div className="admin-edit no-preview">
          <form
            className="admin-form"
            ref={form}
            onSubmit={onSubmit}
            onChange={syncPreview}
            onFocus={(e) => {
              const el = e.target;
              const sec = el.closest?.('[data-pv]');
              // fields inside the list editors only pick the preview block
              setFocusField(sec ? (el.name === 'summary' ? 'summary' : null) : (el.name || null));
              const b = sec?.dataset.pv || FIELD_BLOCK[el.name];
              if (b) setFocusBlock(b);
            }}
            onBlur={() => setFocusField(null)}
          >
            {SECTIONS.map(([sectionTitle, sectionHint, names]) => {
              const fields = FIELDS
                .filter(([name]) => names.includes(name))
                .filter(([, , opts = {}]) => !opts.onlyFor || opts.onlyFor === category)
                .filter(([name]) => !lessonForm || LESSON_FIELDS.has(name));

              // the dropdown-backed fields sit in whichever section names them
              const options = OPTION_FIELDS
                .filter(([name]) => names.includes(name))
                .filter(([name]) => !lessonForm || LESSON_OPTION_FIELDS.has(name));

              // a section whose every field belongs to another category would
              // otherwise render as a heading over nothing
              if (!fields.length && !options.length) return null;

              return (
                <section className="admin-section" key={sectionTitle}>
                  <div className="admin-section-head">
                    <h3>{sectionTitle}</h3>
                    <span className="field-hint">{sectionHint}</span>
                  </div>
                  {sectionTitle === 'On the map' && (
                    <PlaceSearch
                      onPick={({ lat, lng, name }) => {
                        const el = form.current?.elements;
                        if (!el) return;
                        el.lat.value = lat;
                        el.lng.value = lng;
                        // picking a place is a deliberate choice, so it sets the region
                        // too; it can still be typed over afterwards
                        if (el.region) el.region.value = name;
                      }}
                    />
                  )}
                  <div className="admin-grid">
                    {fields.map(([name, label, opts = {}]) => (
                <label className={`field${opts.wide ? ' wide' : ''}`} key={name}>
                  <span className="field-label">{label}</span>
                  {opts.group ? (
                    <span className="group-size-pick">
                      {/* the column keeps its "1 – 5 people" text; the dropdowns write it */}
                      <input type="hidden" name={name} value={group ? formatGroupSize(group) : groupText} readOnly />
                      <select aria-label="Group size from" value={group?.min ?? ''} onChange={(e) => pickGroup('min', e.target.value)}>
                        {!group && <option value="">From</option>}
                        {GROUP_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <span aria-hidden="true">–</span>
                      <select aria-label="Group size to" value={group?.max ?? ''} onChange={(e) => pickGroup('max', e.target.value)}>
                        {!group && <option value="">To</option>}
                        {GROUP_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <span>people</span>
                      {group && (
                        <button type="button" className="chip" onClick={() => { setGroup(null); setGroupText(''); }}>Clear</button>
                      )}
                      {!group && groupText && <span className="field-hint">Now: “{groupText}”</span>}
                    </span>
                  ) : opts.options ? (
                    <>
                    <select
                      name={name}
                      required={opts.required}
                      defaultValue=""
                      // per discipline, the shared number stays in the form
                      // (saved as before, used by a booking with no ski /
                      // snowboard answer) but is not shown
                      hidden={name === 'slot_limit' && perDiscipline}
                      onChange={
                        name === 'category' ? (e) => { setCategory(e.target.value); setSubtype(''); }
                          : name === 'subtype' ? (e) => {
                            setSubtype(e.target.value);
                            setBookingFields((list) => withTimeQuestion(list, category, e.target.value, noTimes, groupMax));
                          }
                            : undefined
                      }
                    >
                      {opts.options.map((o) => (
                        <option value={o} key={o || 'none'}>{opts.labels?.[o] ?? OPTION_LABELS[o] ?? (o === '' ? 'None' : o)}</option>
                      ))}
                    </select>
                    {name === 'slot_limit' && perDiscipline && (
                      <span className="group-size-pick">
                        {DISCIPLINES_LIMITED.map((k) => (
                          <span key={k} className="group-size-pick">
                            <span>{k === 'SKI' ? 'Ski:' : 'Snowboard:'}</span>
                            <select
                              aria-label={`Groups at the same time, ${k.toLowerCase()}`}
                              value={slotLimits?.[k] || draft.slot_limit || '1'}
                              onChange={(e) => {
                                const v = e.target.value;
                                setSlotLimits((prev) => ({
                                  ...Object.fromEntries(DISCIPLINES_LIMITED.map((d) => [d, prev?.[d] || draft.slot_limit || '1'])),
                                  [k]: v,
                                }));
                              }}
                            >
                              {opts.options.map((o) => (
                                <option value={o} key={o}>{OPTION_LABELS[o] ?? o}</option>
                              ))}
                            </select>
                          </span>
                        ))}
                      </span>
                    )}
                    </>
                  ) : (
                    <input
                      name={name}
                      type={opts.type || 'text'}
                      min={opts.min}
                      step={opts.step}
                      required={opts.required}
                      placeholder={opts.placeholder}
                      defaultValue={opts.defaultValue}
                      onChange={
                        name === 'title' ? onTitleInput
                          : name === 'slug' ? () => { slugTouched.current = true; }
                            : name === 'lat' ? onCoordInput
                              : undefined
                      }
                    />
                  )}
                  {name === 'slot_limit' && perDiscipline
                    ? <span className="field-hint">This trip asks SKI or SNOWBOARD, so each has its own number: how many ski lessons and how many snowboard lessons can run in the same hour, counted apart. Team only</span>
                    : opts.hint && <span className="field-hint">{opts.hint}</span>}
                </label>
                    ))}

                    {options.map(([name, label]) => (
                      <OptionSelect
                        key={name}
                        name={name}
                        field={name}
                        label={name === 'departure_point' && lessonForm ? 'Meeting point' : label}
                        hint={name === 'departure_point' && lessonForm
                          ? 'Where the instructor meets the group. Shown as MEETING POINT on the lesson page.'
                          : OPTION_HINTS[name]}
                      />
                    ))}
                  </div>
                </section>
              );
            })}

            {lessonForm && (
              <section className="admin-section" data-pv="facts">
                <div className="admin-section-head">
                  <h3>Price per hour</h3>
                  <span className="field-hint">
                    Customers pick {adminHours.min} to {adminHours.max} hours (set in the hours question below) and up to {groupMax} people (set by Group size).
                    Total = rate for the group × hours. Leave all empty to use the price per person instead.
                  </span>
                </div>
                <div className="admin-grid">
                  {rates.slice(0, groupMax).map((value, i) => (
                    <label className="field" key={i}>
                      <span className="field-label">{i + 1} {i === 0 ? 'person' : 'people'} — ₾ per hour</span>
                      {/* no name: these are saved into booking_fields, not as columns */}
                      <input
                        type="number"
                        min={1}
                        inputMode="decimal"
                        value={value}
                        placeholder={String(SUGGESTED_HOURLY_RATES[i])}
                        onChange={(e) => setRate(i, e.target.value)}
                      />
                      {Number(value) > 0 && (
                        <span className="field-hint">{adminHours.min} h = {Number(value) * adminHours.min} ₾</span>
                      )}
                    </label>
                  ))}
                </div>
                {rates.slice(0, groupMax).every((r) => String(r).trim() === '') && (
                  <button
                    type="button"
                    className="chip"
                    onClick={() => setRates(noRates().map((_, i) => (i < groupMax ? String(SUGGESTED_HOURLY_RATES[i]) : '')))}
                  >
                    Fill in {SUGGESTED_HOURLY_RATES.slice(0, groupMax).join(' / ')} ₾
                  </button>
                )}
              </section>
            )}

            {!lessonForm && (
              <section className="admin-section" data-pv="facts">
                <div className="admin-section-head">
                  <h3>Price by group size (total for the whole group)</h3>
                  <span className="field-hint">
                    One flat total per group size, not per person and not per hour (e.g. 1 person 1350 ₾, 2 people 1560 ₾, 3 people 1890 ₾).
                    The number of boxes is the most people one booking can bring (Group size still caps it).
                    While this is on, it replaces Price per person and the options' prices for the total.
                  </span>
                </div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={groupPrices.length > 0}
                    onChange={(e) => setGroupPrices(e.target.checked ? [''] : [])}
                  />
                  <span>Price this trip by group size</span>
                </label>
                {groupPrices.length > 0 && (
                  <>
                    <div className="admin-grid">
                      {groupPrices.map((value, i) => (
                        <label className="field" key={i}>
                          <span className="field-label">{i + 1} {i === 0 ? 'person' : 'people'} — total ₾</span>
                          {/* no name: these are saved into booking_fields, not as columns */}
                          <input
                            type="number"
                            min={1}
                            inputMode="decimal"
                            value={value}
                            placeholder={i === 0 ? '1350' : ''}
                            onChange={(e) => setGroupPrice(i, e.target.value)}
                          />
                          {Number(value) > 0 && (
                            <span className="field-hint">{Math.round(Number(value) / (i + 1))} ₾ per person</span>
                          )}
                        </label>
                      ))}
                    </div>
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="chip"
                        disabled={groupPrices.length >= GROUP_RATES_MAX}
                        onClick={() => setGroupPrices((prev) => [...prev, ''])}
                      >
                        + Add group size ({groupPrices.length + 1} people)
                      </button>
                      {groupPrices.length > 1 && (
                        <button
                          type="button"
                          className="chip danger"
                          onClick={() => setGroupPrices((prev) => prev.slice(0, -1))}
                        >
                          Remove {groupPrices.length} people
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}

            <section className="admin-section" data-pv="photos">
              <div className="admin-section-head">
                <h3>Photos</h3>
                <span className="field-hint">The first is the cover, shown on the listing card</span>
              </div>
              <PhotoManager
                photos={photos}
                cover={cover}
                onChange={({ photos: p, cover: c }) => { setPhotos(p); setCover(c); }}
              />
            </section>

            <section className="admin-section" data-pv="about">
              <div className="admin-section-head">
                <h3>About this trip</h3>
                <span className="field-hint">The paragraph under the photos</span>
              </div>
              <label className="field">
                <span className="field-label">Summary</span>
                <textarea name="summary" rows={3} placeholder="What the trip is, in a couple of sentences." />
              </label>
            </section>

            {/* what Google shows for this trip page; empty = the site's default (shown in grey) */}
            <section className="admin-section" data-pv="about">
              <div className="admin-section-head">
                <h3>Google search result</h3>
                <span className="field-hint">The title and text Google shows for this trip page. Leave empty to use the default</span>
              </div>
              {(() => {
                const def = keywordSeo({
                  slug: (draft.slug ?? '').trim(), price: draft.price, price_label: draft.price_label,
                  duration: draft.duration, options: options.map((o) => ({ ...o, price: o.price === '' ? NaN : Number(o.price) })),
                }) ?? { title: `${(draft.title ?? '').trim()}${draft.subtitle ? ` — ${draft.subtitle}` : ''} · MTANI`, description: 'The first sentences of the summary above.' };
                return (
                  <>
                    <label className="field">
                      <span className="field-label">Google title</span>
                      <input name="seo_title" maxLength={70} placeholder={def.title} />
                      <span className="field-hint">About 60 characters fit. Put the main words first, e.g. "Ski &amp; Snowboard Lessons in Gudauri | Certified Instructors"</span>
                    </label>
                    <label className="field">
                      <span className="field-label">Google description</span>
                      <textarea name="seo_description" rows={3} maxLength={200} placeholder={def.description} />
                      <span className="field-hint">About 150 characters fit</span>
                    </label>
                    {/* the same two boxes for the /ka, /ru and /zh pages; kept in
                        the trip's translations, so no extra columns */}
                    {[['ka', 'Georgian'], ['ru', 'Russian'], ['zh', 'Chinese']].map(([code, name]) => {
                      const tr = translations?.[code] ?? {};
                      const local = keywordSeo({
                        slug: (draft.slug ?? '').trim(), price: draft.price, price_label: draft.price_label,
                        duration: draft.duration, options: options.map((o) => ({ ...o, price: o.price === '' ? NaN : Number(o.price) })),
                      }, code);
                      const setTr = (key, value) => setTranslations((prev) => ({
                        ...prev, [code]: { ...(prev?.[code] ?? {}), [key]: value },
                      }));
                      return (
                        <div className="seo-lang" key={code}>
                          <label className="field">
                            <span className="field-label">Google title · {name}</span>
                            <input
                              maxLength={70}
                              value={tr.seo_title ?? ''}
                              onChange={(e) => setTr('seo_title', e.target.value)}
                              placeholder={local?.title ?? `Uses the ${name} trip title`}
                            />
                          </label>
                          <label className="field">
                            <span className="field-label">Google description · {name}</span>
                            <textarea
                              rows={2}
                              maxLength={200}
                              value={tr.seo_description ?? ''}
                              onChange={(e) => setTr('seo_description', e.target.value)}
                              placeholder={local?.description ?? `Uses the ${name} summary`}
                            />
                          </label>
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </section>

            {!lessonForm && (
              <section className="admin-section" data-pv="about">
                <PairListEditor
                  label="Where we go"
                  hint={dayTrip
                    ? 'One row per place, in the order you reach them'
                    : 'One row per day, in order'}
                  rows={itinerary}
                  onChange={setItinerary}
                  titleLabel={dayTrip ? 'Jvari Pass' : 'Tbilisi → Mestia'}
                  notePlaceholder={dayTrip ? 'What you see there' : 'What happens that day'}
                  numberLabel={(i) => stepLabel(itinMode, i)}
                  addLabel={dayTrip ? 'Add a place' : 'Add a day'}
                  headExtra={(
                    <div className="pair-mode">
                      {ITINERARY_MODES.map(([value, label, note]) => (
                        <button
                          key={value}
                          type="button"
                          title={note}
                          className={`chip small${itinMode === value ? ' active' : ''}`}
                          onClick={() => setItinMode(value)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                />
              </section>
            )}

            <section className="admin-section" data-pv="included">
              <InclusionEditor kind="included" category={category} rows={included} onChange={setIncluded} />
            </section>

            <section className="admin-section" data-pv="included">
              <InclusionEditor kind="excluded" category={category} rows={excluded} onChange={setExcluded} />
            </section>

            <section className="admin-section" data-pv="guide">
              <PairListEditor
                label="Guide sections"
                hint="Longer text for visitors and Google, shown under the trip as sections that open on a tap. A heading and a paragraph each."
                rows={guide}
                onChange={setGuide}
                titleLabel="What a lesson looks like"
                notePlaceholder="A paragraph or two. Line breaks are kept."
                addLabel="Add a section"
                longNote
                emptyText="No guide sections — the page shows none."
              />
            </section>

            <section className="admin-section" data-pv="faq">
              <PairListEditor
                label="Questions and answers"
                hint="Shown on the trip page and sent to Google as an FAQ. Only real answers; Google penalises text visitors cannot see."
                rows={faq}
                onChange={setFaq}
                titleLabel="Do I need a lift pass?"
                notePlaceholder="The answer"
                addLabel="Add a question"
                longNote
                emptyText="No questions — the page shows no FAQ."
              />
            </section>

            <section className="admin-section" data-pv="bring">
              <PairListEditor
                label="What they must bring"
                hint="Kit without which they cannot come. Shown on the trip page, and every line has to be ticked before the booking window will send a request."
                rows={requiredItems}
                onChange={setRequiredItems}
                titleLabel="Sleeping bag"
                notePlaceholder="Rated to −5 °C — the huts are cold in September"
                addLabel="Add an item"
              />
            </section>

            <section className="admin-section" data-pv="facts">
              <OptionsEditor
                options={options}
                compare={compare}
                onChange={(o, c) => { setOptions(o); setCompare(c); }}
              />
            </section>

            <section className="admin-section" data-pv="about">
              <TranslationsEditor english={english} value={translations} onChange={setTranslations} />
            </section>

            {!lessonForm && (
              <section className="admin-section" data-pv="booking">
                <PackageEditor steps={pkgSteps} onChange={setPkgSteps} />
              </section>
            )}

            <section className="admin-section" data-pv="booking">
              <BookingQuestionsEditor rows={bookingFields} onChange={editQuestions} />
            </section>

            <label className="check">
              <input type="checkbox" name="published" defaultChecked />
              <span>Published (visible on the site)</span>
            </label>

            <label className="check">
              <input type="checkbox" name="booking_closed" />
              <span>Booking closed (the trip stays visible but cannot be booked)</span>
            </label>

            <label className="check">
              <input type="checkbox" name="whatsapp_only" />
              <span>Book on WhatsApp only (the booking button opens a WhatsApp chat with you; the website takes no bookings for this trip)</span>
            </label>

            <label className="check">
              <input type="checkbox" name="auto_confirm" />
              <span>Confirm bookings automatically (about 40 seconds after the request, with the same confirmation email as pressing Confirm). Team only</span>
            </label>

            {lessonForm && (
              <label className="check">
                <input type="checkbox" name="assign_instructors" />
                <span>
                  Assign instructors from the <Link className="auth-link" href="/admin/instructors">instructor roster</Link>
                  {' '}(needs a SKI / SNOWBOARD question). Team only
                </span>
              </label>
            )}

            <div className="admin-actions">
              <button className="auth-btn" type="submit" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add tour'}
              </button>
              {editingId && (
                <button className="auth-btn google" type="button" onClick={resetForm}>Cancel edit</button>
              )}
            </div>

            {note && <p ref={noteRef} className={`form-note${note.error ? ' error' : ''}`}>{note.text}</p>}
          </form>

          </div>
        </section>

        <section className="detail-block">
          <h2>Existing tours</h2>
          {/* filter by what the trip is: the winter types, then the summer categories */}
          <div className="admin-filter" role="group" aria-label="Show">
            {LIST_FILTERS.map(([key, label]) => {
              const n = tours.filter((t) => matchesListFilter(t, key)).length;
              if (key !== 'all' && n === 0) return null;
              return (
                <button type="button" key={key} className={`chip${listFilter === key ? ' active' : ''}`} onClick={() => setListFilter(key)}>
                  {label} <span className="admin-filter-n">{n}</span>
                </button>
              );
            })}
          </div>
          {tours.length === 0 && <p className="form-note">No tours yet. Add one above.</p>}
          {tours.filter((t) => matchesListFilter(t, listFilter)).map((t) => (
            <div className="admin-row" key={t.id}>
              <Link className="admin-row-link" href={`/activities/${t.slug}`} target="_blank" rel="noreferrer">
                <img src={cardImage(t.cover_image) || '/assets/hero.svg'} onError={onCardImageError(t.cover_image)} alt="" />
                <div className="admin-row-main">
                  <strong>{t.title}</strong>
                  <span>
                    {t.region || '—'} · {t.duration || '—'}{t.group_size ? ` · ${t.group_size}` : ''}
                    {!t.published && ' · draft'}
                    {(() => {
                      const langs = TRANSLATION_LANGS.filter((l) => hasText(t.translations?.[l.code])).map((l) => l.tab);
                      return langs.length ? ` · ${langs.join(' ')}` : '';
                    })()}
                  </span>
                </div>
              </Link>
              <div className="admin-row-btns">
                <Link className="chip" href={`/activities/${t.slug}`} target="_blank" rel="noreferrer">View</Link>
                <button className="chip" type="button" onClick={() => edit(t)}>Edit</button>
                <button className="chip danger" type="button" onClick={() => remove(t.id, t.title)}>Delete</button>
              </div>
            </div>
          ))}
          {(() => {
            // demo trips from lib/tours-data.js the database has no row for. The
            // site does not show them while the database has published trips;
            // copying one in makes it a real, editable trip
            const have = new Set(tours.map((t) => t.slug));
            const demos = TOURS.filter((t) => t.demo && !have.has(t.slug) && matchesListFilter(t, listFilter));
            if (!demos.length) return null;
            return (
              <>
                <p className="form-note">
                  Built-in demo trips, not in the database and not shown on the site. Copy one into the form
                  and press Add tour to put it on the site as an editable trip.
                </p>
                {demos.map((t) => (
                  <div className="admin-row" key={t.slug}>
                    <Link className="admin-row-link" href={`/activities/${t.slug}`} target="_blank" rel="noreferrer">
                      <img src={cardImage(t.cover_image) || '/assets/hero.svg'} onError={onCardImageError(t.cover_image)} alt="" />
                      <div className="admin-row-main">
                        <strong>{t.full_title || t.title}</strong>
                        <span>{t.region || '—'} · {t.duration || '—'} · demo, not in the database</span>
                      </div>
                    </Link>
                    <div className="admin-row-btns">
                      <Link className="chip" href={`/activities/${t.slug}`} target="_blank" rel="noreferrer">View</Link>
                      <button
                        className="chip"
                        type="button"
                        onClick={() => {
                          edit(demoAsRow(t));
                          setNote({ error: false, text: `Copied "${t.full_title || t.title}" into the form. Check it, then press Add tour.` });
                        }}
                      >
                        Copy to edit
                      </button>
                    </div>
                  </div>
                ))}
              </>
            );
          })()}
        </section>
        </div>
        </div>
      </main>
    </div>
  );
}

function Denied({ message }) {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link className="auth-logo" href="/">
          <MtaniLogo className="auth-logo-mark" />
        </Link>
        <h1>Admins only</h1>
        <p className="form-note">{message}</p>
        <p className="auth-foot">
          <Link className="auth-link" href="/login">Sign in</Link> · <Link className="auth-link" href="/">Back to site</Link>
        </p>
      </div>
    </main>
  );
}
