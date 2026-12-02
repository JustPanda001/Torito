// The optional "Anything we should know?" box on every booking, and the
// weather note on flights.
//
// The text rides with the booking's answers under one fixed English label, so
// it shows up wherever answers already do: the admin bookings card, the
// request email, the Telegram alert and the Google Sheet. The label is fixed
// (not the translated one the visitor saw) so the team always reads the same
// word, whatever language the page was in.

export const NOTES_ANSWER = 'Anything we should know';
export const NOTES_MAX = 500;

/** The note as it is stored: trimmed, capped, or null when empty or not text. */
export function cleanNotes(value) {
  if (typeof value !== 'string') return null;
  return value.replace(/\r\n?/g, '\n').trim().slice(0, NOTES_MAX) || null;
}

/** True for a trip that flies, so the weather can cancel it. */
export const weatherDependent = (tour) => tour?.subtype === 'paragliding';

/** Trips whose days and length are settled with the guide (owner's note). */
export const flexibleLength = (tour) => tour?.slug === 'svaneti-ski-touring';
