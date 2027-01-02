// What a signed-out visitor picked in the booking dialog, kept in this browser
// while they sign in or create an account, so nothing is asked twice. One
// draft at a time, for a day; never sent anywhere from here.

const KEY = 'mtani-booking-draft';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function saveDraft(slug, draft) {
  try { localStorage.setItem(KEY, JSON.stringify({ slug, at: Date.now(), draft })); } catch { /* storage blocked */ }
}

/** The draft for this trip, or null when there is none or it is too old. */
export function readDraft(slug) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || saved.slug !== slug || !saved.draft || typeof saved.draft !== 'object') return null;
    if (!(Date.now() - saved.at < MAX_AGE_MS)) { localStorage.removeItem(KEY); return null; }
    return saved.draft;
  } catch { return null; }
}

export function clearDraft() {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
