// How many people and groups a trip takes (the owner's rule, 2026-11-15).
//
// Group size ("2 – 8 people") is how many people fit in ONE booking.
// "Groups at the same time" (the slot_limit column) is how many separate
// bookings one time (lessons, snowmobile, paragliding) or one departure date
// (trips) can take. There is no separate head-count capacity any more.
//
// A lesson can split that per discipline (2026-12-01): tours.slot_limits,
// e.g. {"SKI": 5, "SNOWBOARD": 5}, lets 5 ski lessons AND 5 snowboard lessons
// run at the same hour. A SKI booking is only counted against other SKI
// bookings, a SNOWBOARD one against SNOWBOARD. null = the one shared
// slot_limit, as before. The database enforces the same rule
// (bookings_capacity_guard, SLOT-LIMITS-DISCIPLINE.sql).

import { parseGroupSize } from './lessons';

// when a trip has no group size written, one booking may still not be huge
export const DEFAULT_GROUP_MAX = 20;

// the disciplines a trip can have its own limit for (keys of tours.slot_limits)
export const DISCIPLINES_LIMITED = ['SKI', 'SNOWBOARD'];

/** Most people one booking can bring. */
export function groupMax(tour) {
  return parseGroupSize(tour?.group_size)?.max ?? DEFAULT_GROUP_MAX;
}

/** 'ski' / 'snowboard' from a booking's answers (the same reading as the database's booking_discipline()). */
export function disciplineOf(answers) {
  const values = Object.values(answers && typeof answers === 'object' ? answers : {}).map((v) => String(v));
  if (values.some((v) => /^\s*snow\s*board/i.test(v))) return 'snowboard';
  if (values.some((v) => /^\s*ski(s|ing|er)?\s*$/i.test(v))) return 'ski';
  return null;
}

/** True when the trip asks SKI or SNOWBOARD: a choice question offering both. */
export function hasDisciplineQuestion(questions) {
  return (Array.isArray(questions) ? questions : []).some((q) => {
    if ((q?.type ?? 'choice') !== 'choice' || !Array.isArray(q?.options)) return false;
    const found = new Set(q.options.map((o) => disciplineOf({ o })));
    return found.has('ski') && found.has('snowboard');
  });
}

const parseLimit = (value) => {
  if (value === 'unlimited') return Infinity;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** How many separate bookings one time or date takes; Infinity for 'unlimited'.
 *  With a discipline ('ski' / 'SKI') and a limit for it, that discipline's own. */
export function groupsLimit(tour, discipline = null) {
  const own = discipline ? disciplineLimits(tour)?.[String(discipline).toUpperCase()] : undefined;
  if (own != null) return own;
  return tour?.slot_limit === 'unlimited' ? Infinity : (Number(tour?.slot_limit) || 1);
}

/** { SKI: n, SNOWBOARD: n } (Infinity for 'unlimited'), or null for one shared limit. */
export function disciplineLimits(tour) {
  const raw = tour?.slot_limits;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const shared = groupsLimit({ slot_limit: tour?.slot_limit });
  const out = {};
  for (const key of DISCIPLINES_LIMITED) {
    if (!(key in raw)) continue;
    out[key] = parseLimit(raw[key]) ?? shared;
  }
  return Object.keys(out).length ? out : null;
}

/**
 * The counts one booking is checked against, as [{ match(row), limit }], for
 * rows from booked_slots() (which carry `discipline`: 'SKI', 'SNOWBOARD' or null).
 * Something is taken when EVERY check is full:
 *   - a shared limit: one check, every row counts (as before);
 *   - a discipline with its own limit: only that discipline's rows count;
 *   - per-discipline limits and `picking` (the booking dialog, before SKI or
 *     SNOWBOARD is chosen): one check per discipline, so a time is only
 *     greyed out once no discipline has room.
 * A booking with no discipline, or one with no limit of its own, falls back
 * to the shared slot_limit, counting everyone (the database does the same).
 */
export function capacityChecks(tour, discipline = null, { picking = false } = {}) {
  const per = disciplineLimits(tour);
  const key = discipline ? String(discipline).toUpperCase() : null;
  const of = (k) => (r) => String(r?.discipline ?? '').toUpperCase() === k;
  if (per && key && key in per) return [{ match: of(key), limit: per[key] }];
  if (per && !key && picking) {
    // a discipline closed for now (a ticked "Closed for now" choice) cannot
    // be booked, so it cannot keep a time open either
    const closed = new Set((Array.isArray(tour?.booking_fields) ? tour.booking_fields : [])
      .flatMap((q) => (Array.isArray(q?.closed) ? q.closed : [])).map((c) => String(c).trim().toUpperCase()));
    const open = Object.keys(per).filter((k) => !closed.has(k));
    return (open.length ? open : Object.keys(per)).map((k) => ({ match: of(k), limit: per[k] }));
  }
  return [{ match: () => true, limit: groupsLimit(tour) }];
}
