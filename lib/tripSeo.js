// Google title and description for trip pages (server and client safe).
//
// The trip pages (/activities/<slug>) are the pages Google ranks. Five of them
// are the main winter services and get keyword titles from SEO-KEYWORDS.md;
// every other trip keeps the generic "<title> — <subtitle>" pattern.
//
// The owner can override either text per trip in admin ("Google search
// result": tours.seo_title / tours.seo_description, see SEO-TITLES.sql). An
// empty box means "use the default below". Prices in a default come from the
// trip's own row, so they follow what is changed in admin.

import { tourOptions } from './options';
import { priceLabel } from './pricing';

const money = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

// first word of an option's name: "Classic flight" -> "Classic"
const shortName = (name) => String(name || '').trim().split(/\s+/)[0];

// the cheapest number in a price typed as text, "$1,700 – $2,500 per person" -> "$1,700"
function lowestFromLabel(label) {
  const m = String(label || '').match(/([$€₾])\s*([\d][\d,.]*)/);
  return m ? `${m[1]}${m[2]}` : null;
}

const DEFAULTS = {
  'gudauri-lessons': () => ({
    title: 'Ski & Snowboard Lessons in Gudauri | Certified Instructors',
    description: 'Book certified ski and snowboard instructors in Gudauri. Private and small-group lessons for kids and adults in English, Russian or Georgian. Book online.',
  }),

  'bakuriani-lessons': () => ({
    title: 'Ski & Snowboard Lessons in Bakuriani | Instructors',
    description: 'Private and group ski or snowboard lessons in Bakuriani for beginners, kids and families. Certified instructors, English, Russian and Georgian. Book online.',
  }),

  'gudauri-paragliding': (row) => {
    const opts = tourOptions(row).filter((o) => Number(o.price) > 0);
    const from = opts.length ? Math.min(...opts.map((o) => Number(o.price))) : Number(row.price) || 0;
    let title = 'Tandem Paragliding in Gudauri | Certified Pilots';
    if (opts.length >= 2) {
      const named = `Tandem Paragliding in Gudauri | ${shortName(opts[0].name)} ${money(Number(opts[0].price))} GEL, ${shortName(opts[1].name)} ${money(Number(opts[1].price))}`;
      title = named.length <= 62 ? named : `Tandem Paragliding in Gudauri | From ${money(from)} GEL`;
    } else if (from > 0) {
      title = `Tandem Paragliding in Gudauri | From ${money(from)} GEL`;
    }
    const prices = opts.length
      ? ` ${opts.map((o) => `${o.name} ${money(Number(o.price))} GEL`).join(', ')}.`
      : from > 0 ? ` From ${money(from)} GEL.` : '';
    return {
      title,
      description: `Tandem paragliding over the Caucasus in Gudauri with a licensed pilot.${prices} Book online.`,
    };
  },

  'gudauri-freeride': () => ({
    title: 'Gudauri Freeride: 3-Day Guided Off-Piste Program | MTANI',
    description: 'Three days of guided freeride in Gudauri: powder and off-piste lines with an experienced local guide. Small groups. Enquire now.',
  }),

  'svaneti-ski-touring': (row) => {
    const days = String(row.duration || '').match(/(\d+)\s*days?/i)?.[1];
    const from = lowestFromLabel(priceLabel(row));
    const bits = [days ? `${days}-day trips` : 'Trips', from ? ` from ${from} per person` : ''].join('');
    return {
      title: 'Svaneti Ski Touring, Georgia | Guided Backcountry Trips',
      description: `Guided ski touring in Svaneti, Georgia: untouched Caucasus lines with a certified ski touring guide. ${bits}. Enquire now.`,
    };
  },
};

/** The keyword title and description for one of the five main trips, or null for any other. */
export function keywordSeo(row) {
  const make = DEFAULTS[row?.slug];
  return make ? make(row) : null;
}

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

/**
 * What Google shows for a trip: { title, description, absolute }.
 * `absolute` is true when the title already says everything (a keyword or admin
 * title), so the site's " · MTANI" suffix must not be added.
 * `title` / `description` are null when the generic pattern should be used.
 */
export function tripSeo(row) {
  const kw = keywordSeo(row);
  const title = clean(row?.seo_title) || kw?.title || null;
  const description = clean(row?.seo_description) || kw?.description || null;
  return { title, description, absolute: Boolean(title) };
}
