// The free-cancellation rule, in one place. A customer may cancel from My
// bookings up to FREE_CANCEL_HOURS before the service starts; inside that time
// the cancel button is replaced by a "write to us" note and the API refuses.
//
// Change the number here and everything follows: the cancel route
// (app/api/bookings/cancel), My bookings, the booking dialog, the FAQ and the
// terms (their text takes {window} from freeCancelWindow()).
//
// Site-wide on purpose. If an owner ever needs a different window per trip it
// would be a tours column read by both the route and My bookings.
//
// No server-only imports: the browser and the server both use this file.

export const FREE_CANCEL_HOURS = 72;
export const FREE_CANCEL_MS = FREE_CANCEL_HOURS * 60 * 60 * 1000;

/**
 * When the service starts, as milliseconds, or null without a usable date.
 * Georgia is UTC+4 all year, so "2026-12-28" + "10:00" is 2026-12-28T10:00+04:00
 * whatever the visitor's own zone is. No time means 00:00 that day.
 */
export function serviceStartMs(wantedDate, lessonTime) {
  const day = /^(\d{4}-\d{2}-\d{2})/.exec(String(wantedDate ?? ''))?.[1];
  if (!day) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(String(lessonTime ?? '').trim());
  const hh = m ? String(Math.min(Number(m[1]), 23)).padStart(2, '0') : '00';
  const mm = m ? m[2] : '00';
  const start = new Date(`${day}T${hh}:${mm}:00+04:00`).getTime();
  return Number.isNaN(start) ? null : start;
}

/** True while a customer may still cancel for free. */
export function canCancelFree(startMs, now = Date.now()) {
  return startMs - now >= FREE_CANCEL_MS;
}

// the window as a whole number of days when it is one, otherwise of hours
const WINDOW_DAYS = FREE_CANCEL_HOURS % 24 === 0 ? FREE_CANCEL_HOURS / 24 : null;
const WINDOW_N = WINDOW_DAYS ?? FREE_CANCEL_HOURS;

const WORDS = {
  // [one, few, other] per unit; the Georgian and Chinese forms do not change
  en: { day: ['day', 'days', 'days'], hour: ['hour', 'hours', 'hours'] },
  ru: { day: ['день', 'дня', 'дней'], hour: ['час', 'часа', 'часов'] },
};

/**
 * The window as it reads in a sentence, in the visitor's language:
 * "3 days", "3 дня", "3 დღით" (the Georgian form fits "… before the start"),
 * "3 天". Used for {window} in the FAQ, terms and booking strings.
 */
export function freeCancelWindow(lang = 'en') {
  const unit = WINDOW_DAYS ? 'day' : 'hour';
  const n = WINDOW_N;
  if (lang === 'ka') return `${n} ${unit === 'day' ? 'დღით' : 'საათით'}`;
  if (lang === 'zh') return `${n} ${unit === 'day' ? '天' : '小时'}`;
  const words = WORDS[lang === 'ru' ? 'ru' : 'en'][unit];
  let form = 2;
  if (lang === 'ru') {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) form = 0;
    else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) form = 1;
  } else if (n === 1) {
    form = 0;
  }
  return `${n} ${words[form]}`;
}
