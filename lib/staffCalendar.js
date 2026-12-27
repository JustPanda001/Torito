// The staff calendar's arithmetic (app/staff/page.js): which days a booking
// covers, what a period is worth, and what needs attention. No React, no
// database.

import { HOURS_ANSWER, DAYS_ANSWER } from './lessons';
import { disciplineOf } from './groups';
import { iso, addDays } from './season';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-28" -> a local midnight Date, the shape lib/season.js uses. */
export function dayOf(text) {
  const [y, m, d] = String(text).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

const toMinutes = (time) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(time ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const clock = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const whole = (v, cap) => (/^\d{1,2}$/.test(String(v ?? '')) ? Math.min(Math.max(Number(v), 1), cap) : 1);

/** Every day a booking covers, as "YYYY-MM-DD", first day first. */
export function bookingDays(b) {
  const first = String(b.wanted_date ?? '').slice(0, 10);
  if (!ISO_DAY.test(first)) return [];
  let count = whole(b.answers?.[DAYS_ANSWER], 31);
  const end = String(b.answers?.['End date'] ?? '');
  if (ISO_DAY.test(end) && end >= first) {
    count = Math.min(Math.round((dayOf(end) - dayOf(first)) / 86400000) + 1, 31);
  }
  return Array.from({ length: count }, (_, i) => iso(addDays(dayOf(first), i)));
}

/** A row from staff_bookings() with everything the page shows worked out. */
export function readBooking(row) {
  const start = toMinutes(row.lesson_time);
  const hours = whole(row.answers?.[HOURS_ANSWER], 12);
  const end = start == null ? null : start + hours * 60;
  return {
    ...row,
    days: bookingDays(row),
    start,
    end,
    // only a lesson has a length; a trip with a time shows when it starts
    timeText: start == null ? 'All day'
      : row.answers?.[HOURS_ANSWER] ? `${clock(start)} – ${clock(end)}` : clock(start),
    startText: start == null ? 'All day' : clock(start),
    discipline: disciplineOf(row.answers),
    people: Number(row.people) || 1,
    total: row.total == null ? null : Number(row.total),
  };
}

/** { "2027-01-06": [bookings…] }, each day in time order. */
export function byDay(bookings) {
  const map = {};
  for (const b of bookings) for (const d of b.days) (map[d] ??= []).push(b);
  for (const list of Object.values(map)) list.sort((a, b) => (a.start ?? -1) - (b.start ?? -1));
  return map;
}

/**
 * What the days from..to (inclusive) are worth. A booking's price covers all
 * its days, so the money counts once, on its first day, and no two periods
 * count it twice. Only confirmed bookings are money; the rest is `waiting`.
 */
export function totals(bookings, from, to) {
  const out = { bookings: 0, people: 0, expected: 0, received: 0, waiting: 0 };
  for (const b of bookings) {
    if (!b.days.some((d) => d >= from && d <= to)) continue;
    if (b.status !== 'confirmed') { out.waiting += 1; continue; }
    out.bookings += 1;
    out.people += b.people;
    if (b.days[0] < from || b.days[0] > to) continue;
    out.expected += b.total ?? 0;
    if (b.paid_at) out.received += b.total ?? 0;
  }
  return out;
}

/**
 * Things to sort out from `today` on: { type, day, ids, text }.
 *   overlap     one instructor has two bookings at the same time
 *   nobody      a lesson has no instructor
 *   unanswered  a request still waits for Confirm or Decline
 */
export function findWarnings(bookings, today) {
  const out = [];
  const flagged = new Set();
  const days = byDay(bookings);
  for (const day of Object.keys(days).sort()) {
    if (day < today) continue;
    const list = days[day];
    for (const b of list) {
      const firstShown = b.days.find((d) => d >= today) === day;
      if (!firstShown) continue;
      if (b.status === 'new') out.push({ type: 'unanswered', day, ids: [b.id], text: `${b.startText}: ${b.name || 'a customer'} is waiting for an answer` });
      if (b.kind === 'lesson' && !b.instructor_id) out.push({ type: 'nobody', day, ids: [b.id], text: `${b.startText}: lesson has no instructor` });
    }
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const [a, b] = [list[i], list[j]];
        if (!a.instructor_id || a.instructor_id !== b.instructor_id) continue;
        if (a.start == null || b.start == null) continue;
        if (a.start >= b.end || b.start >= a.end) continue;
        const key = `${day}:${a.id}:${b.id}`;
        if (flagged.has(key)) continue;
        flagged.add(key);
        out.push({ type: 'overlap', day, ids: [a.id, b.id], text: `${a.instructor_name} has two bookings at once: ${a.timeText} and ${b.timeText}` });
      }
    }
  }
  return out;
}

/** The digits wa.me needs: a Georgian mobile typed without +995 gets it. */
export function whatsappDigits(phone) {
  const raw = String(phone ?? '').trim();
  let digits = raw.replace(/\D/g, '');
  if (!raw.startsWith('+') && digits.startsWith('00')) digits = digits.slice(2);
  else if (!raw.startsWith('+') && /^0?5\d{8}$/.test(digits)) digits = `995${digits.replace(/^0/, '')}`;
  return digits.length >= 8 ? digits : '';
}

/**
 * One week of the month view: which row ("lane") each booking sits in, so one
 * over several days is a single bar in the same row on every day.
 * { "2027-01-06": [ { b, span } | { b, span: 0 } | null, … ] } where span is
 * how many days the bar runs from here, 0 is a day under a bar that began
 * earlier in the week, and null is an empty row above a used one.
 */
export function weekLanes(bookings, week) {
  const lanes = Object.fromEntries(week.map((d) => [d, []]));
  const parts = bookings
    .map((b) => ({ b, days: week.filter((d) => b.days.includes(d)) }))
    .filter((p) => p.days.length)
    // bars first, then the day's bookings in time order
    .sort((x, y) => (y.days.length > 1) - (x.days.length > 1)
      || x.days[0].localeCompare(y.days[0]) || (x.b.start ?? -1) - (y.b.start ?? -1));
  for (const { b, days } of parts) {
    let row = 0;
    while (days.some((d) => lanes[d][row])) row += 1;
    days.forEach((d, i) => {
      while (lanes[d].length < row) lanes[d].push(null);
      lanes[d][row] = { b, span: i === 0 ? days.length : 0 };
    });
  }
  return lanes;
}
