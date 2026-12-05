// Google title and description for trip pages (server and client safe).
//
// The trip pages (/activities/<slug>, and their /ka, /ru and /zh copies) are
// the pages Google ranks. Five of them are the main winter services and get
// keyword titles from SEO-KEYWORDS.md in every language; every other trip
// keeps the generic "<title> — <subtitle>" pattern, in the page's language.
//
// The owner can override either text per trip in admin ("Google search
// result": tours.seo_title / tours.seo_description, see SEO-TITLES.sql, and
// per language in tours.translations.<lang>.seo_title / seo_description). An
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

// The same five trips in Georgian, Russian and Chinese (the /ka, /ru and /zh
// trip URLs). Russian follows SEO-KEYWORDS.md ("инструктор" is the Russian
// head term); Georgian titles stay under about 55 characters.
const paraOpts = (row) => tourOptions(row).filter((o) => Number(o.price) > 0);
const paraFrom = (row, opts) => (opts.length ? Math.min(...opts.map((o) => Number(o.price))) : Number(row.price) || 0);

// "Classic 350 GEL, Acro 490" style title in a language, else the "from" one
// when that is too long, else the plain one when there is no price
function paraTitle(row, { base, unit, from, plain }) {
  const opts = paraOpts(row);
  const low = paraFrom(row, opts);
  if (opts.length >= 2) {
    const named = `${base} | ${shortName(opts[0].name)} ${money(Number(opts[0].price))} ${unit}, ${shortName(opts[1].name)} ${money(Number(opts[1].price))}`;
    if (named.length <= 62) return named;
  }
  return low > 0 ? `${base} | ${from(money(low))}` : plain;
}

// "Classic 350 лари, Acro 490 лари." or "От 350 лари." or ''
function paraPrices(row, unit, fromText, sep = ', ', end = '.') {
  const opts = paraOpts(row);
  const low = paraFrom(row, opts);
  if (opts.length) return `${opts.map((o) => `${o.name} ${money(Number(o.price))} ${unit}`).join(sep)}${end}`;
  return low > 0 ? `${fromText(money(low))}${end}` : '';
}

const ruDays = (n) => {
  const d = n % 10;
  const t = n % 100;
  const word = d === 1 && t !== 11 ? 'день' : d >= 2 && d <= 4 && (t < 12 || t > 14) ? 'дня' : 'дней';
  return `${n} ${word}`;
};

const touringFacts = (row) => ({
  days: Number(String(row.duration || '').match(/(\d+)\s*days?/i)?.[1]) || null,
  from: lowestFromLabel(priceLabel(row)),
});

const squash = (s) => s.replace(/\s+/g, ' ').trim();

const LOCAL = {
  ru: {
    'gudauri-lessons': () => ({
      title: 'Инструктор по горным лыжам и сноуборду в Гудаури | MTANI',
      description: 'Сертифицированные инструкторы в Гудаури: индивидуальные и групповые уроки горных лыж и сноуборда для детей и взрослых на русском, английском и грузинском. Запись онлайн.',
    }),
    'bakuriani-lessons': () => ({
      title: 'Инструктор по лыжам и сноуборду в Бакуриани | MTANI',
      description: 'Индивидуальные и групповые уроки горных лыж и сноуборда в Бакуриани для новичков, детей и семей. Сертифицированные инструкторы, русский, английский и грузинский. Запись онлайн.',
    }),
    'gudauri-paragliding': (row) => ({
      title: paraTitle(row, {
        base: 'Полёт на параплане в Гудаури',
        unit: 'лари',
        from: (n) => `от ${n} лари`,
        plain: 'Тандемный полёт на параплане в Гудаури | MTANI',
      }),
      description: squash(`Тандемный полёт на параплане над Кавказом в Гудаури с лицензированным пилотом. ${paraPrices(row, 'лари', (n) => `От ${n} лари`)} Запись онлайн.`),
    }),
    'gudauri-freeride': () => ({
      title: 'Фрирайд в Гудаури с гидом: программа на 3 дня | MTANI',
      description: 'Три дня фрирайда в Гудаури с опытным местным гидом: пухляк и линии вне трасс. Небольшие группы. Оставьте заявку.',
    }),
    'svaneti-ski-touring': (row) => {
      const { days, from } = touringFacts(row);
      const bits = `${days ? `Программы на ${ruDays(days)}` : 'Туры'}${from ? ` от ${from} с человека` : ''}`;
      return {
        title: 'Ски-тур в Сванетии с гидом | Бэккантри в Грузии',
        description: `Ски-туры в Сванетии с сертифицированным гидом: нетронутые склоны Кавказа. ${bits}. Оставьте заявку.`,
      };
    },
  },
  ka: {
    'gudauri-lessons': () => ({
      title: 'თხილამურისა და სნოუბორდის გაკვეთილები გუდაურში',
      description: 'სერტიფიცირებული თხილამურისა და სნოუბორდის ინსტრუქტორები გუდაურში. ინდივიდუალური და ჯგუფური გაკვეთილები ბავშვებისა და მოზრდილებისთვის ქართულ, ინგლისურ და რუსულ ენებზე. დაჯავშნეთ ონლაინ.',
    }),
    'bakuriani-lessons': () => ({
      title: 'თხილამურისა და სნოუბორდის გაკვეთილები ბაკურიანში',
      description: 'ინდივიდუალური და ჯგუფური თხილამურისა და სნოუბორდის გაკვეთილები ბაკურიანში დამწყებებისთვის, ბავშვებისა და ოჯახებისთვის. სერტიფიცირებული ინსტრუქტორები. დაჯავშნეთ ონლაინ.',
    }),
    'gudauri-paragliding': (row) => ({
      title: paraTitle(row, {
        base: 'ტანდემ პარაგლაიდინგი გუდაურში',
        unit: 'ლარი',
        from: (n) => `${n} ლარიდან`,
        plain: 'ტანდემ პარაგლაიდინგი გუდაურში | MTANI',
      }),
      description: squash(`ტანდემ პარაგლაიდინგი კავკასიონზე გუდაურში ლიცენზირებულ პილოტთან ერთად. ${paraPrices(row, 'ლარი', (n) => `ფასი ${n} ლარიდან`)} დაჯავშნეთ ონლაინ.`),
    }),
    'gudauri-freeride': () => ({
      title: 'ფრირაიდი გუდაურში: 3 დღე გიდთან ერთად | MTANI',
      description: 'სამდღიანი ფრირაიდი გუდაურში გამოცდილ ადგილობრივ გიდთან ერთად: ფხვიერი თოვლი და ტრასგარეშე ხაზები. მცირე ჯგუფები. გამოგვიგზავნეთ მოთხოვნა.',
    }),
    'svaneti-ski-touring': (row) => {
      const { days, from } = touringFacts(row);
      const bits = `${days ? `${days}-დღიანი ტურები` : 'ტურები'}${from ? ` ${from}-დან ერთ ადამიანზე` : ''}`;
      return {
        title: 'სკი-ტური სვანეთში გიდთან ერთად | MTANI',
        description: `სკი-ტური სვანეთში სერტიფიცირებულ გიდთან ერთად: კავკასიონის ხელუხლებელი ფერდობები. ${bits}. გამოგვიგზავნეთ მოთხოვნა.`,
      };
    },
  },
  zh: {
    'gudauri-lessons': () => ({
      title: '古道里滑雪与单板课程 | 持证教练 | MTANI',
      description: '在古道里预约持证滑雪和单板教练。为儿童和成人提供私教和小组课程，可用英语、俄语或格鲁吉亚语授课。在线预订。',
    }),
    'bakuriani-lessons': () => ({
      title: '巴库里亚尼滑雪与单板课程 | 持证教练 | MTANI',
      description: '巴库里亚尼私教和小组滑雪、单板课程，适合初学者、儿童和家庭。持证教练，可用英语、俄语和格鲁吉亚语授课。在线预订。',
    }),
    'gudauri-paragliding': (row) => ({
      title: paraTitle(row, {
        base: '古道里双人滑翔伞',
        unit: '拉里',
        from: (n) => `${n} 拉里起`,
        plain: '古道里双人滑翔伞 | 持证飞行员 | MTANI',
      }),
      description: `在古道里与持证飞行员一起乘双人滑翔伞飞越高加索山脉。${paraPrices(row, '拉里', (n) => `${n} 拉里起`, '，', '。')}在线预订。`,
    }),
    'gudauri-freeride': () => ({
      title: '古道里野雪：3天向导带队行程 | MTANI',
      description: '在古道里跟随经验丰富的本地向导畅滑三天野雪：粉雪与雪道外线路。小团出行。立即咨询。',
    }),
    'svaneti-ski-touring': (row) => {
      const { days, from } = touringFacts(row);
      const bits = `${days ? `${days}天行程` : '多日行程'}${from ? `，每人 ${from} 起` : ''}`;
      return {
        title: '斯瓦涅季滑雪登山 | 格鲁吉亚向导野雪行程',
        description: `在格鲁吉亚斯瓦涅季跟随持证向导滑雪登山，探索未经开发的高加索线路。${bits}。立即咨询。`,
      };
    },
  },
};

/**
 * The keyword title and description for one of the five main trips, or null
 * for any other. `lang` picks the /ka, /ru or /zh version; English by default.
 */
export function keywordSeo(row, lang = 'en') {
  const make = lang === 'en' ? DEFAULTS[row?.slug] : LOCAL[lang]?.[row?.slug];
  return make ? make(row) : null;
}

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

/**
 * What Google shows for a trip: { title, description, absolute }.
 * `absolute` is true when the title already says everything (a keyword or admin
 * title), so the site's " · MTANI" suffix must not be added.
 * `title` / `description` are null when the generic pattern should be used.
 */
export function tripSeo(row, lang = 'en') {
  const kw = keywordSeo(row, lang);
  // English boxes are tours.seo_title / seo_description; the /ka, /ru and /zh
  // boxes live in that language's translation (translations.<lang>.seo_title)
  const own = lang === 'en' ? row : row?.translations?.[lang];
  const title = clean(own?.seo_title) || kw?.title || null;
  const description = clean(own?.seo_description) || kw?.description || null;
  return { title, description, absolute: Boolean(title) };
}
