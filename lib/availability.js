'use client';

// What is already booked, so the booking dialog can grey it out.
//
// Guests are not allowed to read the bookings table (it holds names and phone
// numbers), so this goes through booked_slots(): a database function that
// returns only date, time and head count for one trip. See
// OUTDOOR-RELAUNCH.sql. Until that function exists the answer is simply
// "nothing booked", and the dialog behaves as it did before.
//
// Timed products (lessons, snowmobile, paragliding) are counted in bookings:
// a 10:00 on 1 January is gone once it holds as many bookings as the trip's
// slot_limit allows (one by default, never for 'unlimited'). A day is greyed out
// once every slot on it is taken. Trips count groups the same way: a date is
// greyed out once it holds slot_limit bookings (see lib/groups.js).
//
// A lesson with its own limit per discipline (tours.slot_limits, e.g. 5 SKI +
// 5 SNOWBOARD) counts only bookings of the discipline picked in the dialog;
// before one is picked, a time is greyed out only when no discipline has room.

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { addDays, iso } from './season';
import { timeQuestion, slotTimeState, spanFull, fitsDay, lessonHours } from './lessons';
import { bookingQuestions } from './bookingQuestions';
import { capacityChecks } from './groups';

// discipline: 'ski' / 'snowboard' picked in the dialog, or null
export function useAvailability(tour, discipline = null) {
  const [rows, setRows] = useState([]);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc('booked_slots', { p_slug: tour.slug });
    if (!error && Array.isArray(data)) setRows(data);
  }, [tour.slug]);

  useEffect(() => { refresh(); }, [refresh]);

  const onDay = (date) => rows.filter((r) => r.wanted_date === iso(date));

  // how many separate bookings one time slot takes (admin only, never shown),
  // per discipline when the trip splits it; 'unlimited' means a slot never fills
  const checks = capacityChecks(tour, discipline, { picking: true });
  const full = (list, test) => checks.every(({ match, limit }) => test(list.filter(match), limit));

  // the times this service offers; the day closes the shortest lesson after the last one
  const offered = () => timeQuestion(tour, bookingQuestions(tour))?.options ?? [];

  /** True when a lesson of `hours` (default 1) starting at this slot would
   *  meet a full hour: every booked row holds each hour it covers, rows
   *  without hours (older booked_slots(), see SLOT-HOURS.sql) count as one.
   *  With no discipline picked yet: taken only when every discipline is. */
  const timeTaken = (date, slot, hours = 1, days = 1) => Boolean(date)
    && checks.every(({ match, limit }) => Array.from({ length: Math.max(1, days) }, (_, k) => addDays(date, k))
      .some((d) => spanFull(onDay(d).filter(match), slot, hours, limit)));

  /** True when a lesson of `hours` starting here would run past closing. */
  const tooLong = (slot, hours = 1) => !fitsDay(slot, hours, offered(), lessonHours(tour).min);

  /** People already booked on a trip's departure that day. */
  const bookedOn = (date) => onDay(date).reduce((sum, r) => sum + (r.people ?? 0), 0);

  /** Nothing left to book on this day: every slot is held, or (today, in
   *  Tbilisi time) has started or starts too soon to book online. */
  // `hours`: the lesson length being booked (1 for other timed services); a
  // day is full when no start time can hold a lesson that long
  // `days`: a lesson booked over several days needs the time free on each
  const dayFull = (date, timed, hours = 1, days = 1) => (timed
    ? offered()
      .every((slot) => tooLong(slot, hours) || timeTaken(date, slot, hours, days) || Boolean(slotTimeState(date, slot)))
    // a trip's date is full once it holds as many groups (bookings) as allowed;
    // booked_slots() gives one row per (time, hours) with a `bookings` count,
    // so the groups are the sum of the counts, not the number of rows
    : full(onDay(date), (list, limit) => list.reduce((n, r) => n + (Number(r.bookings) || 1), 0) >= limit));

  return { timeTaken, tooLong, bookedOn, dayFull, refresh };
}
