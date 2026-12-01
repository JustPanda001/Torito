// What a booking costs, and what it is called.
//
// One place, used by BOTH the booking dialog (to show the visitor the total)
// and the bookings API (to work out the total it actually stores). Keeping the
// rule here means the two can never drift: the browser's total is only ever a
// preview, the server's is the record.
//
// The rule is deliberately plain: the price of the chosen option (or the
// trip's own price when it has no options), times the number of people.
// Snowmobile, paragliding, trips and transfers all price this way, and so do
// lessons without a rate table.
//
// A lesson WITH a rate table (see hourlyRates() in lib/lessons.js) is priced
// as the hourly rate for its group size times the hours booked instead.

import { tourOptions } from './options';
import { hourlyRates, groupRates, validHours, validDays } from './lessons';
import { packageSteps, packageExtra } from './packageBuilder';

// what goes between the trip's name and the chosen option's name
const OPTION_JOINER = ' — ';

/**
 * The text the trip shows instead of a GEL price ("$1,700 – $2,500 per
 * person"), or null. A trip with one is a price-on-request trip: no total is
 * worked out or stored, and the guide confirms the final price. Set in admin
 * ("Price shown as"), column tours.price_label.
 */
export function priceLabel(tour) {
  const label = typeof tour?.price_label === 'string' ? tour.price_label.trim() : '';
  return label || null;
}

/**
 * The label as shown to a visitor: a trailing "per person" is worded in the
 * visitor's language (t is the i18n function); the rest is shown as typed.
 */
export function priceLabelText(label, t) {
  return label.replace(/\s*(?:per person|\/\s*person)\s*$/i, ` ${t('trip.perPersonSuffix')}`);
}

/** Price for one person: the picked option's, or the trip's own. */
export function unitPrice(tour, option = null) {
  return option ? option.price : tour.price;
}

/**
 * Per-hour price for this group on a lesson with a rate table, or null (no
 * table, or a group size the table does not cover).
 */
export function hourlyRate(tour, people) {
  const rates = hourlyRates(tour);
  return rates && Number.isInteger(people) && people >= 1 && people <= rates.length
    ? rates[people - 1]
    : null;
}

/**
 * Flat total for this group on a trip with a group price table (see
 * groupRates() in lib/lessons.js), or null (no table, or a group size the
 * table does not cover).
 */
export function groupTotal(tour, people) {
  const rates = groupRates(tour);
  return rates && Number.isInteger(people) && people >= 1 && people <= rates.length
    ? rates[people - 1]
    : null;
}

/**
 * What the booking costs in total. `hours` only matters for a lesson with a
 * rate table; there an out-of-range group or hours gives null, not a guess.
 * A trip with a group price table costs that table's flat total for the group
 * size, whatever the option or hours.
 */
export function bookingTotal(tour, option, people, hours = null, pkg = null, days = 1) {
  if (hourlyRates(tour)) {
    const rate = hourlyRate(tour, people);
    // a lesson over several days: the same hours each day
    return rate != null && validHours(hours, tour) && validDays(days, tour) ? rate * hours * days : null;
  }
  // priced by group size: one flat total for the whole booking
  if (groupRates(tour)) return groupTotal(tour, people);
  // a build-your-own package adds the picked options on top of the base week
  const steps = packageSteps(tour);
  if (!steps) return unitPrice(tour, option) * people;
  const extra = packageExtra(steps, pkg, people);
  return extra == null ? null : Number(unitPrice(tour, option) || 0) * people + extra;
}

/** The trip's name as the team sees it, with the option when one was picked. */
export function bookingTitle(tour, option = null) {
  return `${tour.full_title || tour.title}${option ? `${OPTION_JOINER}${option.name}` : ''}`;
}

/**
 * Which of the trip's options a request is for, or null.
 *
 * `name` is the option's name when the caller sent it. Older callers sent only
 * the title ("Trip — Option"), so when there is no name the end of the title is
 * read instead; the longest matching name wins so "Flight" never shadows
 * "Acro Flight". Only the NAME is taken from the request — the price always
 * comes from the trip's own option.
 */
export function findOption(tour, name, title) {
  const options = tourOptions(tour);
  if (typeof name === 'string' && name.trim()) {
    const wanted = name.trim();
    return options.find((o) => o.name === wanted) ?? null;
  }
  if (typeof title === 'string') {
    const text = title.trim();
    const hit = [...options]
      .sort((a, b) => b.name.length - a.name.length)
      .find((o) => text.endsWith(`${OPTION_JOINER}${o.name}`));
    if (hit) return hit;
  }
  return null;
}
