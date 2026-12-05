// What a trip's database translations (tours.translations) are made of, and
// the small pure helpers around them. Used by the admin editor, by the import
// button and by localizeTour (lib/trip-translations.js).
//
// tours.translations = { ka: {...}, ru: {...}, zh: {...} } — see
// TRIP-TRANSLATIONS.sql for the exact shape. A field that is missing or empty
// shows the English text.

export const TRANSLATION_LANGS = [
  { code: 'ka', tab: 'ქა', name: 'Georgian' },
  { code: 'ru', tab: 'RU', name: 'Russian' },
  { code: 'zh', tab: '中', name: 'Chinese' },
];

// [key, label, multiline?]. `season` is stored under that name and shown on
// the page as season_text (see localizeTour).
export const TEXT_FIELDS = [
  ['title', 'Title'],
  ['full_title', 'Full title (page heading, optional)'],
  ['subtitle', 'Subtitle'],
  ['summary', 'Summary', true],
  ['duration', 'Duration'],
  ['difficulty', 'Difficulty'],
  ['stay', 'Accommodation'],
  ['region', 'Region'],
  ['season', 'Season'],
  ['elevation_gain', 'Elevation gain'],
  ['distance', 'Distance'],
  ['departure_point', 'Departure point'],
  ['departure_time', 'Departure time'],
  ['return_info', 'Return'],
  ['transport', 'Transport'],
  ['group_size', 'Group size'],
  ['walking_per_day', 'Walking per day'],
  ['price_label', 'Price shown as'],
];

// the fields the trip page reads out of its nested `info` object
export const INFO_KEYS = ['departure_point', 'departure_time', 'return_info', 'transport', 'group_size', 'walking_per_day'];

export const PAIR_LISTS = [
  ['itinerary', 'Where we go'],
  ['included', "What's included"],
  ['excluded', "What's not included"],
  ['guide', 'Guide sections'],
  ['faq', 'Questions and answers'],
];

/** A short stable fingerprint of some English text, to spot later edits. */
export function hashText(value) {
  const s = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

/** True when a value (string, list or object) holds any real text. */
export function hasText(v) {
  if (typeof v === 'string') return v.trim() !== '';
  if (Array.isArray(v)) return v.some(hasText);
  if (v && typeof v === 'object') return Object.entries(v).some(([k, x]) => !k.startsWith('_') && hasText(x));
  return false;
}

/** The language's translation object, or null when it has nothing in it. */
export function translationFor(translations, lang) {
  const tr = translations?.[lang];
  return tr && typeof tr === 'object' && hasText(tr) ? tr : null;
}

/** [title, note] whether the list holds pairs or {title, note} objects. */
export function pairOf(item) {
  return Array.isArray(item) ? [clean(item[0]), clean(item[1])] : [clean(item?.title), clean(item?.note)];
}

const trimDeep = (v) => {
  if (typeof v === 'string') return v.trim();
  if (Array.isArray(v)) return v.map(trimDeep);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trimDeep(x)]));
  return v;
};

/** What the admin stores: only rows with text, trimmed, empty fields dropped. */
export function cleanTranslations(translations) {
  const out = {};
  for (const [lang, tr] of Object.entries(translations ?? {})) {
    if (!tr || typeof tr !== 'object' || !hasText(tr)) continue;
    const next = {};
    for (const [key, value] of Object.entries(tr)) {
      if (key === '_h') continue;
      if (typeof value === 'string') { if (value.trim()) next[key] = value.trim(); continue; }
      if (hasText(value)) next[key] = trimDeep(value);
    }
    const h = Object.fromEntries(Object.entries(tr._h ?? {}).filter(([k]) => k in next));
    if (Object.keys(h).length) next._h = h;
    out[lang] = next;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Built-in text (lib/trip-translations.js) -> the stored shape.

// the unit word after a number in "55 km"
const KM = { ka: 'კმ', ru: 'км', zh: '公里' };

// which tours column holds the English for each translated field; a
// translation of a field the English leaves empty is dropped, so a field the
// admin has since cleared is not brought back in another language
const ENGLISH_COLUMN = { season: (r) => r.season || r.season_from, duration: (r) => r.duration };

/**
 * One language of the built-in text, turned into the stored shape and tidied
 * against the trip's English `row`: long duration and season become the
 * fields the database uses, lists whose length no longer matches the English
 * are left out (they would misalign), fields with no English are dropped.
 */
export function builtinToStored(tr, lang, row) {
  if (!tr) return null;
  const out = { ...tr };
  if (out.duration_long) out.duration = out.duration_long;
  delete out.duration_long;
  if (out.season_text) out.season = out.season_text;
  delete out.season_text;
  if (!out.distance && row?.distance) {
    const m = /^([\d.,\s–-]+)\s*km$/i.exec(String(row.distance).trim());
    if (m && KM[lang]) out.distance = `${m[1].trim()} ${KM[lang]}`;
  }
  for (const list of ['included', 'excluded']) {
    if (Array.isArray(out[list])) out[list] = out[list].map((x) => (Array.isArray(x) ? x : [x.title, x.note]));
  }
  if (row) {
    for (const [key] of TEXT_FIELDS) {
      if (key === 'title' || key === 'full_title' || key === 'subtitle' || key === 'summary') continue;
      const english = ENGLISH_COLUMN[key] ? ENGLISH_COLUMN[key](row) : row[key];
      if (!clean(english)) delete out[key];
    }
    for (const [key] of PAIR_LISTS) {
      const have = Array.isArray(row[key]) ? row[key].filter((x) => pairOf(x)[0]).length : 0;
      if (out[key] && have && out[key].length !== have) delete out[key];
    }
  }
  return out;
}

/**
 * The stored translations of a trip with the built-in text filled in for
 * whatever is missing, or null when that changes nothing. What is already
 * stored always wins.
 */
export function withBuiltin(row, builtinFor) {
  const have = row.translations && typeof row.translations === 'object' ? row.translations : {};
  let changed = false;
  const next = { ...have };
  for (const { code } of TRANSLATION_LANGS) {
    const built = builtinToStored(builtinFor(row.slug, code), code, row);
    if (!built) continue;
    const merged = { ...built, ...(have[code] ?? {}) };
    const before = Object.keys(have[code] ?? {}).length;
    if (Object.keys(merged).length !== before) { next[code] = merged; changed = true; }
  }
  return changed ? next : null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "06-01" + "10-31" -> "June – October" (what the trip page shows when Season is empty). */
export function seasonLabel(from, to) {
  const month = (mmdd) => {
    const n = Number(String(mmdd ?? '').slice(0, 2));
    return n >= 1 && n <= 12 ? MONTHS[n - 1] : null;
  };
  const a = month(from);
  const b = month(to);
  return a && b ? `${a} – ${b}` : '';
}
