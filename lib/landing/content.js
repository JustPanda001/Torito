// Text of the service landing pages (/ski-lessons-gudauri and friends), in the
// four site languages. Keywords, titles and FAQ questions follow SEO-KEYWORDS.md.
//
// Facts come from the trip's database row (lib/landing/data.js, argument `F`):
// prices, hours, meeting point, what is included, languages, season. The text
// here only says what the site's own rules say (booking is a request we
// confirm, payment in person on the day, free cancellation up to
// FREE_CANCEL_HOURS before the start, no transfers unless the trip includes
// them). Where the site has no rule (a child's minimum age, weight limits),
// the answer asks the visitor to tell us instead of inventing one.
// Georgian uses the formal "თქვენ".

import { money } from '@/lib/season';

// ---------- small language helpers ----------

const LANG_NAMES = {
  en: { en: 'English', ka: 'Georgian', ru: 'Russian', zh: 'Chinese' },
  ka: { en: 'ინგლისური', ka: 'ქართული', ru: 'რუსული', zh: 'ჩინური' },
  ru: { en: 'английский', ka: 'грузинский', ru: 'русский', zh: 'китайский' },
  zh: { en: '英语', ka: '格鲁吉亚语', ru: '俄语', zh: '中文' },
};
const OR = { en: 'or', ka: 'ან', ru: 'или', zh: '或' };
const AND = { en: 'and', ka: 'და', ru: 'и', zh: '和' };

/** "A, B or C" in the language. */
export function joinList(items, lang, word = OR) {
  const list = items.filter(Boolean);
  if (lang === 'zh') return list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join('、')}${word.zh}${list[list.length - 1]}`;
  if (list.length < 2) return list[0] ?? '';
  return `${list.slice(0, -1).join(', ')} ${word[lang]} ${list[list.length - 1]}`;
}

const languagesText = (F, lang) => joinList((F.languages ?? []).map((l) => LANG_NAMES[lang][l]), lang);
const lowerFirst = (s, lang) => (lang === 'en' || lang === 'ru') && s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
const titles = (list, lang) => joinList((list ?? []).map((x) => lowerFirst(x.title, lang)), lang, AND);
const m = money;

// hourly lesson rates as a sentence: "130 ₾ an hour for one person, 175 ₾ for two …"
function ratesText(F, lang) {
  const r = F.rates;
  if (!r) return null;
  if (lang === 'en') return r.map((v, i) => (i === 0 ? `${m(v)} an hour for one person` : `${m(v)} for ${i + 1}`)).join(', ');
  if (lang === 'ru') return r.map((v, i) => (i === 0 ? `${m(v)} в час за одного человека` : `${m(v)} за группу из ${i + 1}`)).join(', ');
  if (lang === 'ka') return r.map((v, i) => (i === 0 ? `საათში ${m(v)} ერთი ადამიანისთვის` : `${m(v)} — ${i + 1} ადამიანისთვის`)).join(', ');
  return r.map((v, i) => `${i + 1}人每小时${m(v)}`).join('，');
}

const hoursText = (F, lang) => {
  if (!F.hours) return null;
  const { min, max } = F.hours;
  return { en: `${min} to ${max} hours`, ru: `от ${min} до ${max} часов`, ka: `${min}-დან ${max} საათამდე`, zh: `${min}至${max}小时` }[lang];
};
const daysText = (F, lang) => {
  if (!F.days || F.days.max <= 1) return '';
  const n = F.days.max;
  return { en: `, on up to ${n} days in a row`, ru: `, до ${n} дней подряд`, ka: `, ზედიზედ ${n} დღემდე`, zh: `，最多可连续${n}天` }[lang];
};
const timesText = (F, lang) => {
  if (!F.times) return '';
  const { from, to } = F.times;
  return { en: ` between ${from} and ${to}`, ru: ` с ${from} до ${to}`, ka: ` ${from}-დან ${to}-მდე`, zh: `，时间在${from}至${to}之间` }[lang];
};

const NO_PRICE = {
  en: 'Current prices are shown on the booking page.',
  ru: 'Актуальные цены указаны на странице бронирования.',
  ka: 'მიმდინარე ფასები მითითებულია დაჯავშნის გვერდზე.',
  zh: '最新价格请见预订页面。',
};

const PER_PERSON = { en: 'per person', ru: 'с человека', ka: 'ერთ ადამიანზე', zh: '每人' };
/** The admin's price label ("$1,700 – $2,500 per person") in the language. */
export function labelText(label, lang) {
  return String(label || '').replace(/\s*(?:per person|\/\s*person)\s*$/i, ` ${PER_PERSON[lang]}`);
}

// ---------- text shared by every landing page ----------

export const SHARED = {
  en: {
    home: 'Home', catalog: 'Activities',
    prices: 'Prices', included: 'What is included', notIncluded: 'Not included',
    program: 'What you will do', who: 'Who it is for', how: 'How booking works', faq: 'Frequently asked questions',
    more: 'More winter activities in Georgia', book: 'See dates and book', allWinter: 'All winter activities',
    photo: (name, n) => `${name}, photo ${n}`,
    perHour: 'per hour', people: (n) => (n === 1 ? '1 person' : `${n} people`), total: 'total for the group',
    groupNote: 'One price for the whole group, not per person.',
    hoursNote: (F) => `Price per hour for the whole group. Book ${hoursText(F, 'en')}${daysText(F, 'en')}.`,
    perPersonNote: 'Price per person.',
    labelNote: 'The final price is agreed with your guide before the trip.',
    wa: (name) => `Hi MTANI! I'd like to ask about “${name}”.`,
    waLead: 'Questions before you book? Message us on WhatsApp (messages only).',
    steps: (F) => [
      `Open the booking page, pick your date${F.times ? ' and start time' : ''} and send a request. You need a free MTANI account to book.`,
      F.priceLabel
        ? 'We check the dates with the guide, who plans the trip with you and confirms the final price. You can follow your booking in My bookings.'
        : 'We check availability and confirm your booking. You can follow it in My bookings.',
      'You pay in person on the day, before the activity starts (cash, or as we accept). Nothing is paid online and no card details are asked for.',
      `Plans changed? Cancel free of charge in My bookings up to ${F.cancel} before the start. After that, write to us as early as you can.`,
    ],
  },
  ka: {
    home: 'მთავარი', catalog: 'აქტივობები',
    prices: 'ფასები', included: 'რა შედის ფასში', notIncluded: 'არ შედის',
    program: 'რას გააკეთებთ', who: 'ვისთვისაა', how: 'როგორ დავჯავშნოთ', faq: 'ხშირად დასმული კითხვები',
    more: 'სხვა ზამთრის აქტივობები საქართველოში', book: 'ნახეთ თარიღები და დაჯავშნეთ', allWinter: 'ყველა ზამთრის აქტივობა',
    photo: (name, n) => `${name}, ფოტო ${n}`,
    perHour: 'საათში', people: (n) => `${n} ადამიანი`, total: 'ჯამში მთელი ჯგუფისთვის',
    groupNote: 'ერთი ფასი მთელი ჯგუფისთვის და არა ერთ ადამიანზე.',
    hoursNote: (F) => `ფასი ერთ საათში მთელი ჯგუფისთვის. დაჯავშნა შესაძლებელია ${hoursText(F, 'ka')}${daysText(F, 'ka')}.`,
    perPersonNote: 'ფასი ერთ ადამიანზე.',
    labelNote: 'საბოლოო ფასს გიდთან ერთად შეათანხმებთ მოგზაურობამდე.',
    wa: (name) => `გამარჯობა MTANI! მსურს გკითხოთ „${name}“-ის შესახებ.`,
    waLead: 'დაჯავშნამდე კითხვები გაქვთ? მოგვწერეთ WhatsApp-ზე (მხოლოდ შეტყობინებები).',
    steps: (F) => [
      `გახსენით დაჯავშნის გვერდი, აირჩიეთ თარიღი${F.times ? ' და დაწყების დრო' : ''} და გამოგვიგზავნეთ მოთხოვნა. დასაჯავშნად საჭიროა უფასო MTANI ანგარიში.`,
      F.priceLabel
        ? 'თარიღებს გიდთან ერთად ვამოწმებთ; გიდი თქვენთან ერთად დაგეგმავს ტურს და დაადასტურებს საბოლოო ფასს. ჯავშნის სტატუსს „ჩემს ჯავშნებში“ ნახავთ.'
        : 'ვამოწმებთ თავისუფალ დროს და ვადასტურებთ ჯავშანს. მის სტატუსს „ჩემს ჯავშნებში“ ნახავთ.',
      'გადახდა ხდება ადგილზე, იმავე დღეს, აქტივობის დაწყებამდე (ნაღდი ფულით ან ჩვენთვის მისაღები სხვა გზით). ონლაინ არაფერს იხდით და ბარათის მონაცემებს არ გთხოვთ.',
      `გეგმები შეგეცვალათ? „ჩემს ჯავშნებში“ ჯავშნის გაუქმება უფასოა დაწყებამდე ${F.cancel} ადრე. ამის შემდეგ მოგვწერეთ რაც შეიძლება ადრე.`,
    ],
  },
  ru: {
    home: 'Главная', catalog: 'Активности',
    prices: 'Цены', included: 'Что входит в стоимость', notIncluded: 'Не входит',
    program: 'Что вас ждёт', who: 'Для кого', how: 'Как забронировать', faq: 'Частые вопросы',
    more: 'Другие зимние активности в Грузии', book: 'Выбрать дату и забронировать', allWinter: 'Все зимние активности',
    photo: (name, n) => `${name}, фото ${n}`,
    perHour: 'в час', people: (n) => `${n} ${n === 1 ? 'человек' : n < 5 ? 'человека' : 'человек'}`, total: 'за всю группу',
    groupNote: 'Одна цена за всю группу, а не с человека.',
    hoursNote: (F) => `Цена за час для всей группы. Бронь ${hoursText(F, 'ru')}${daysText(F, 'ru')}.`,
    perPersonNote: 'Цена с человека.',
    labelNote: 'Итоговую цену вы согласуете с гидом до поездки.',
    wa: (name) => `Здравствуйте, MTANI! Хочу спросить про «${name}».`,
    waLead: 'Есть вопросы до бронирования? Напишите нам в WhatsApp (только сообщения).',
    steps: (F) => [
      `Откройте страницу бронирования, выберите дату${F.times ? ' и время начала' : ''} и отправьте заявку. Для бронирования нужен бесплатный аккаунт MTANI.`,
      F.priceLabel
        ? 'Мы согласуем даты с гидом: он спланирует тур вместе с вами и подтвердит итоговую цену. Статус брони виден в «Моих бронированиях».'
        : 'Мы проверяем свободное время и подтверждаем бронь. Её статус виден в «Моих бронированиях».',
      'Оплата лично при встрече, в день активности, до её начала (наличными или другим принятым у нас способом). Онлайн ничего не оплачивается, данные карты не нужны.',
      `Планы изменились? Отмените бронь бесплатно в «Моих бронированиях» не позднее чем за ${F.cancel} до начала. Позже напишите нам как можно раньше.`,
    ],
  },
  zh: {
    home: '首页', catalog: '活动',
    prices: '价格', included: '费用包含', notIncluded: '费用不含',
    program: '活动内容', who: '适合谁', how: '如何预订', faq: '常见问题',
    more: '格鲁吉亚更多冬季活动', book: '查看日期并预订', allWinter: '全部冬季活动',
    photo: (name, n) => `${name}，照片 ${n}`,
    perHour: '每小时', people: (n) => `${n}人`, total: '全组总价',
    groupNote: '整组一个价格，不按人计算。',
    hoursNote: (F) => `价格为全组每小时费用。可预订${hoursText(F, 'zh')}${daysText(F, 'zh')}。`,
    perPersonNote: '价格按人计算。',
    labelNote: '最终价格会在出发前与向导商定。',
    wa: (name) => `您好 MTANI！我想咨询“${name}”。`,
    waLead: '预订前有问题？请通过 WhatsApp 给我们留言（仅限消息）。',
    steps: (F) => [
      `打开预订页面，选择日期${F.times ? '和开始时间' : ''}并提交申请。预订需要一个免费的 MTANI 账户。`,
      F.priceLabel
        ? '我们与向导核对日期，向导会和您一起规划行程并确认最终价格。您可以在“我的预订”中查看状态。'
        : '我们核对可用时间并确认您的预订。您可以在“我的预订”中查看状态。',
      '活动当天、开始前当面付款（现金，或我们接受的其他方式）。网站不在线收款，也不收取银行卡信息。',
      `计划有变？开始前${F.cancel}以上，可在“我的预订”中免费取消。之后请尽早联系我们。`,
    ],
  },
};

// ---------- general answers reused by several pages ----------

const WEATHER = {
  en: 'Safety comes first: if wind or snow makes it unsafe, we move it to another time or day, or give you your money back.',
  ru: 'Безопасность прежде всего: если из-за ветра или снега это небезопасно, мы переносим занятие на другое время или день либо возвращаем деньги.',
  ka: 'უსაფრთხოება პირველ რიგშია: თუ ქარი ან თოვა მას სახიფათოს ხდის, სხვა დროზე ან სხვა დღეზე გადავიტანთ, ან თანხას დაგიბრუნებთ.',
  zh: '安全第一：如果大风或降雪导致不安全，我们会改到其他时间或日期，或者为您退款。',
};
const CANCEL = {
  en: (F) => `You can cancel free of charge in My bookings up to ${F.cancel} before the start.`,
  ru: (F) => `Бесплатно отменить бронь можно в «Моих бронированиях» не позднее чем за ${F.cancel} до начала.`,
  ka: (F) => `ჯავშნის უფასოდ გაუქმება „ჩემს ჯავშნებში“ შეგიძლიათ დაწყებამდე ${F.cancel} ადრე.`,
  zh: (F) => `开始前${F.cancel}以上，可在“我的预订”中免费取消。`,
};
const GEAR_RENT = {
  en: 'Skis, boards, boots and helmets are hired in the resort, and we can help you arrange it.',
  ru: 'Лыжи, сноуборд, ботинки и шлем берутся в прокат на курорте, мы поможем всё организовать.',
  ka: 'თხილამურები, სნოუბორდი, ფეხსაცმელი და ჩაფხუტი კურორტზე ქირავდება და ქირაობაში დაგეხმარებით.',
  zh: '雪板、雪鞋和头盔可在雪场租用，我们可以帮您安排。',
};
const KIDS = {
  en: 'Yes, lessons are for children and adults. Write the child\'s age and level in your request, or ask us on WhatsApp first, and we will confirm that the lesson suits them before the day.',
  ru: 'Да, занятия проводятся для детей и взрослых. Укажите возраст и уровень ребёнка в заявке или сначала спросите нас в WhatsApp, и мы заранее подтвердим, что занятие подходит.',
  ka: 'დიახ, გაკვეთილები ბავშვებისთვისაც და უფროსებისთვისაც არის. მოთხოვნაში მიუთითეთ ბავშვის ასაკი და დონე, ან ჯერ WhatsApp-ზე მოგვწერეთ, და წინასწარ დაგიდასტურებთ, შეეფერება თუ არა გაკვეთილი.',
  zh: '可以，课程面向儿童和成人。请在申请中写明孩子的年龄和水平，或先通过 WhatsApp 询问，我们会提前确认课程是否合适。',
};
const INCLUDED_ANSWER = {
  en: (F) => `The price covers ${titles(F.included, 'en')}. Not included: ${titles(F.excluded, 'en')}.`,
  ru: (F) => `В стоимость входит: ${titles(F.included, 'ru')}. Не входит: ${titles(F.excluded, 'ru')}.`,
  ka: (F) => `ფასში შედის: ${titles(F.included, 'ka')}. არ შედის: ${titles(F.excluded, 'ka')}.`,
  zh: (F) => `费用包含：${titles(F.included, 'zh')}。不含：${titles(F.excluded, 'zh')}。`,
};
const includedAnswer = (F, lang) => (F.ok ? INCLUDED_ANSWER[lang](F) : '');

// ---------- the lesson pages (Gudauri and Bakuriani share the shape) ----------

function lessonPrice(F, lang, place) {
  const rates = ratesText(F, lang);
  if (!rates) return NO_PRICE[lang];
  return {
    en: `A lesson in ${place.en} costs ${rates}; the price is per hour for the whole group, not per person. You book ${hoursText(F, 'en')}${daysText(F, 'en')}.`,
    ru: `Занятие в ${place.ruIn} стоит ${rates}; цена указана за час для всей группы, а не с человека. Бронь ${hoursText(F, 'ru')}${daysText(F, 'ru')}.`,
    ka: `გაკვეთილი ${place.kaIn} ღირს ${rates}; ფასი ერთ საათზეა მთელი ჯგუფისთვის და არა ერთ ადამიანზე. დაჯავშნა შეგიძლიათ ${hoursText(F, 'ka')}${daysText(F, 'ka')}.`,
    zh: `${place.zh}的课程价格：${rates}；价格为全组每小时费用，不按人计算。可预订${hoursText(F, 'zh')}${daysText(F, 'zh')}。`,
  }[lang];
}

function lessonLanguages(F, lang) {
  const list = languagesText(F, lang);
  if (!list) return {
    en: 'Tell us your language in the request and we will match you with an instructor who speaks it.',
    ru: 'Укажите язык в заявке, и мы подберём инструктора, который на нём говорит.',
    ka: 'მოთხოვნაში მიუთითეთ ენა და შესაბამის ინსტრუქტორს შეგირჩევთ.',
    zh: '请在申请中注明语言，我们会为您安排会说该语言的教练。',
  }[lang];
  return {
    en: `Yes. Lessons are given in ${list}. Say which language you want in your request.`,
    ru: `Да. Занятия проводятся на таких языках: ${list}. Укажите нужный язык в заявке.`,
    ka: `დიახ. გაკვეთილები ტარდება შემდეგ ენებზე: ${list}. სასურველი ენა მოთხოვნაში მიუთითეთ.`,
    zh: `可以。授课语言：${list}。请在申请中注明您需要的语言。`,
  }[lang];
}

function lessonLength(F, lang) {
  const h = hoursText(F, lang);
  if (!h) return {
    en: 'Lessons are booked by the hour. Two hours is a comfortable length for a first lesson.',
    ru: 'Занятия бронируются по часам. Для первого занятия удобно взять два часа.',
    ka: 'გაკვეთილები საათობრივად იჯავშნება. პირველი გაკვეთილისთვის ორი საათი კომფორტული ხანგრძლივობაა.',
    zh: '课程按小时预订。第一次上课，两小时是比较舒适的时长。',
  }[lang];
  return {
    en: `You choose ${h}${timesText(F, 'en')}${daysText(F, 'en')}. Two hours is a comfortable length for a first lesson; many beginners book the same time on two or three days in a row, so each day builds on the last.`,
    ru: `Вы выбираете ${h}${timesText(F, 'ru')}${daysText(F, 'ru')}. Для первого занятия удобно взять два часа; многие новички бронируют одно и то же время на два-три дня подряд, чтобы закреплять навыки.`,
    ka: `თქვენ ირჩევთ ${h}${timesText(F, 'ka')}${daysText(F, 'ka')}. პირველი გაკვეთილისთვის ორი საათი კომფორტული ხანგრძლივობაა; ბევრი დამწყები ერთსა და იმავე დროს ორ-სამ დღეს ზედიზედ ჯავშნის, რომ ყოველი დღე წინას დაეფუძნოს.`,
    zh: `可选择${h}${timesText(F, 'zh')}${daysText(F, 'zh')}。第一次上课，两小时是比较舒适的时长；很多初学者会连续两三天预订同一时间，循序渐进。`,
  }[lang];
}

function lessonMeeting(F, lang) {
  const where = F.meeting;
  return {
    en: `${where ? `You meet your instructor at ${where}; the exact spot is confirmed with your booking. ` : ''}${WEATHER.en} ${CANCEL.en(F)}`,
    ru: `${where ? `Встреча с инструктором: ${where}; точное место подтверждается вместе с бронью. ` : ''}${WEATHER.ru} ${CANCEL.ru(F)}`,
    ka: `${where ? `ინსტრუქტორს შეხვდებით აქ: ${where}; ზუსტ ადგილს ჯავშნის დადასტურებისას შეგატყობინებთ. ` : ''}${WEATHER.ka} ${CANCEL.ka(F)}`,
    zh: `${where ? `与教练的见面地点：${where}；具体位置会在确认预订时告知。` : ''}${WEATHER.zh}${CANCEL.zh(F)}`,
  }[lang];
}

function lessonGear(F, lang) {
  return `${includedAnswer(F, lang)} ${GEAR_RENT[lang]}`.trim();
}

const GUDAURI = { en: 'Gudauri', ruIn: 'Гудаури', kaIn: 'გუდაურში', zh: '古道里' };
const BAKURIANI = { en: 'Bakuriani', ruIn: 'Бакуриани', kaIn: 'ბაკურიანში', zh: '巴库里亚尼' };

// ---------- the five pages ----------

export const LANDING_PAGES = {
  'ski-lessons-gudauri': {
    trip: 'gudauri-lessons',
    h1: {
      en: 'Ski and snowboard lessons in Gudauri',
      ru: 'Инструкторы по горным лыжам и сноуборду в Гудаури',
      ka: 'თხილამურისა და სნოუბორდის გაკვეთილები გუდაურში',
      zh: '古道里滑雪与单板课程',
    },
    meta: {
      en: () => ['Ski & Snowboard Lessons in Gudauri | Private Instructors', 'Book certified ski and snowboard instructors in Gudauri. Private and group lessons for kids and adults in English, Russian or Georgian. Book online.'],
      ru: () => ['Инструктор по лыжам и сноуборду в Гудаури | MTANI', 'Сертифицированные инструкторы в Гудаури: индивидуальные и групповые уроки для детей и взрослых на русском и английском. Запись онлайн.'],
      ka: () => ['თხილამურის გაკვეთილები გუდაურში | ინსტრუქტორები', 'სერტიფიცირებული თხილამურისა და სნოუბორდის ინსტრუქტორები გუდაურში: ინდივიდუალური და ჯგუფური გაკვეთილები ბავშვებისა და უფროსებისთვის. დაჯავშნეთ ონლაინ.'],
      zh: () => ['古道里滑雪与单板课程 | 私人教练 | MTANI', '在古道里预订持证滑雪与单板教练：面向儿童和成人的私教和小组课，可用英语、俄语或格鲁吉亚语授课。在线预订。'],
    },
    photo: { en: 'Ski lesson in Gudauri', ru: 'Урок катания в Гудаури', ka: 'თხილამურის გაკვეთილი გუდაურში', zh: '古道里滑雪课' },
    text: {
      en: (F) => ({
        intro: [
          'Gudauri (Гудаури, გუდაური) is Georgia\'s biggest ski resort, two hours north of Tbilisi on the Georgian Military Road, with wide, treeless slopes that suit a first week on snow as well as fast carving and powder days. MTANI books private and small-group ski and snowboard lessons here with certified instructors, on the slope you are already on.',
          `Each lesson is planned around you: first turns and stopping, linking turns on blue runs, park basics, or riding off-piste safely. You tell us the day, the time, how many of you there are${F.group ? ` (${F.group})` : ''}, whether you ski or ride a board, and what you want to work on. If you were searching for a Gudauri ski school, the difference is that you get one instructor for your own group instead of a large class.`,
        ],
        who: [
          'Complete beginners, children and adults, families who want to learn together, and confident skiers or snowboarders who want a private ski instructor in Gudauri to fix technique, start in the park or take their first off-piste lines. Couples and friends of a similar level can share one instructor and split the hourly price.',
        ],
        faq: [
          ['How much does a ski lesson in Gudauri cost?', lessonPrice(F, 'en', GUDAURI)],
          ['Can I take a lesson in English, Russian or Georgian?', lessonLanguages(F, 'en')],
          ['How long is a lesson, and what is best for beginners?', lessonLength(F, 'en')],
          ['Do you teach kids?', KIDS.en],
          ['Are the lift pass and equipment included?', lessonGear(F, 'en')],
          ['Where do we meet, and what if the weather is bad?', lessonMeeting(F, 'en')],
          ['What qualifications do your instructors have?', 'Lessons are taught by certified ski and snowboard instructors who work in Gudauri every season. If you want to know more about your instructor before the day, ask us on WhatsApp.'],
        ],
      }),
      ru: (F) => ({
        intro: [
          'Гудаури (Gudauri, გუდაური) — крупнейший горнолыжный курорт Грузии, в двух часах езды к северу от Тбилиси по Военно-Грузинской дороге. Широкие склоны без леса подходят и для первой недели на снегу, и для быстрого карвинга, и для пухляка. MTANI организует индивидуальные и групповые занятия по горным лыжам и сноуборду с сертифицированными инструкторами прямо на вашем склоне.',
          `Каждое занятие строится вокруг вас: первые повороты и торможение, связанные повороты на синих трассах, основы парка или безопасное катание вне трасс. Вы указываете день, время, сколько вас${F.group ? ` (${F.group})` : ''}, лыжи или сноуборд и над чем хотите поработать. Если вы искали горнолыжную школу в Гудаури, разница в том, что у вашей группы будет свой инструктор, а не большая общая группа.`,
        ],
        who: [
          'Полным новичкам, детям и взрослым, семьям, которые хотят учиться вместе, и уверенным лыжникам и сноубордистам, которым нужен частный инструктор в Гудаури, чтобы поставить технику, начать кататься в парке или пройти первые линии вне трасс. Пары и друзья одного уровня могут заниматься с одним инструктором и разделить почасовую цену.',
        ],
        faq: [
          ['Сколько стоит занятие с инструктором в Гудаури?', lessonPrice(F, 'ru', GUDAURI)],
          ['Можно заниматься на русском, английском или грузинском?', lessonLanguages(F, 'ru')],
          ['Сколько длится занятие и что лучше выбрать новичку?', lessonLength(F, 'ru')],
          ['Вы занимаетесь с детьми?', KIDS.ru],
          ['Входят ли ски-пасс и снаряжение?', lessonGear(F, 'ru')],
          ['Где встреча и что будет при плохой погоде?', lessonMeeting(F, 'ru')],
          ['Какая квалификация у ваших инструкторов?', 'Занятия ведут сертифицированные инструкторы по горным лыжам и сноуборду, которые каждый сезон работают в Гудаури. Если хотите узнать об инструкторе больше до занятия, спросите нас в WhatsApp.'],
        ],
      }),
      ka: (F) => ({
        intro: [
          'გუდაური (Gudauri, Гудаури) საქართველოს უდიდესი სათხილამურო კურორტია, თბილისიდან ორი საათის სავალზე, საქართველოს სამხედრო გზაზე. მისი ფართო, უტყეო ფერდობები შესაფერისია როგორც თოვლზე პირველი კვირისთვის, ისე სწრაფი კარვინგისა და ფხვიერი თოვლის დღეებისთვის. MTANI აქ გთავაზობთ ინდივიდუალურ და მცირე ჯგუფურ გაკვეთილებს სერტიფიცირებულ ინსტრუქტორებთან, იმ ფერდობზე, სადაც უკვე იმყოფებით.',
          `ყოველი გაკვეთილი თქვენზეა მორგებული: პირველი მოხვევები და გაჩერება, მოხვევების შეერთება ლურჯ ტრასებზე, პარკის საფუძვლები ან უსაფრთხო სრიალი ტრასის გარეთ. თქვენ გვატყობინებთ დღეს, დროს, რამდენი ხართ${F.group ? ` (${F.group})` : ''}, თხილამური გაქვთ თუ სნოუბორდი და რაზე გსურთ მუშაობა. თუ გუდაურის სათხილამურო სკოლას ეძებდით, განსხვავება ისაა, რომ თქვენს ჯგუფს საკუთარი ინსტრუქტორი ჰყავს და არა დიდი საერთო ჯგუფი.`,
        ],
        who: [
          'სრულიად დამწყებებისთვის, ბავშვებისა და უფროსებისთვის, ოჯახებისთვის, რომელთაც ერთად სწავლა სურთ, და გამოცდილი მოთხილამურეებისა და სნოუბორდისტებისთვის, რომელთაც გუდაურში პირადი ინსტრუქტორი სჭირდებათ ტექნიკის გასაუმჯობესებლად, პარკში დასაწყებად ან ტრასის გარეთ პირველი ხაზებისთვის. ერთი დონის წყვილებსა და მეგობრებს შეუძლიათ ერთ ინსტრუქტორთან ივარჯიშონ და საათობრივი ფასი გაიყონ.',
        ],
        faq: [
          ['რა ღირს თხილამურის გაკვეთილი გუდაურში?', lessonPrice(F, 'ka', GUDAURI)],
          ['შეიძლება გაკვეთილი ქართულად, რუსულად ან ინგლისურად?', lessonLanguages(F, 'ka')],
          ['რამდენ ხანს გრძელდება გაკვეთილი და რა ჯობია დამწყებისთვის?', lessonLength(F, 'ka')],
          ['ასწავლით ბავშვებს?', KIDS.ka],
          ['შედის ფასში საბაგიროს ბილეთი და აღჭურვილობა?', lessonGear(F, 'ka')],
          ['სად ვხვდებით და რა ხდება ცუდი ამინდის დროს?', lessonMeeting(F, 'ka')],
          ['რა კვალიფიკაცია აქვთ თქვენს ინსტრუქტორებს?', 'გაკვეთილებს ატარებენ სერტიფიცირებული თხილამურისა და სნოუბორდის ინსტრუქტორები, რომლებიც ყოველ სეზონს გუდაურში მუშაობენ. თუ გაკვეთილამდე ინსტრუქტორის შესახებ მეტის გაგება გსურთ, მოგვწერეთ WhatsApp-ზე.'],
        ],
      }),
      zh: (F) => ({
        intro: [
          '古道里（Gudauri）是格鲁吉亚最大的滑雪度假村，位于第比利斯以北约两小时车程的格鲁吉亚军用公路旁。宽阔、没有树林的雪坡既适合第一次上雪的一周，也适合高速刻滑和粉雪日。MTANI 在这里提供持证教练的私教和小组滑雪、单板课程，就在您所在的雪道上课。',
          `每节课都围绕您来安排：第一次转弯和刹停、在蓝道上连续转弯、公园入门，或者安全地滑野雪。您告诉我们日期、时间、人数${F.group ? `（${F.group}）` : ''}、双板还是单板，以及想练什么。如果您在找古道里滑雪学校，区别在于您的小组有自己的教练，而不是大班课。`,
        ],
        who: [
          '零基础的儿童和成人、想一起学习的家庭，以及想在古道里请私人教练纠正技术、开始玩公园或第一次尝试野雪的熟练滑雪者和单板爱好者。水平相近的情侣和朋友可以共用一位教练，分摊每小时费用。',
        ],
        faq: [
          ['古道里滑雪课多少钱？', lessonPrice(F, 'zh', GUDAURI)],
          ['可以用英语、俄语或格鲁吉亚语上课吗？', lessonLanguages(F, 'zh')],
          ['一节课多长时间？初学者怎么选？', lessonLength(F, 'zh')],
          ['你们教小孩吗？', KIDS.zh],
          ['费用包含缆车票和装备吗？', lessonGear(F, 'zh')],
          ['在哪里见面？天气不好怎么办？', lessonMeeting(F, 'zh')],
          ['你们的教练有什么资质？', '课程由每个雪季都在古道里工作的持证滑雪和单板教练授课。如果想在上课前进一步了解您的教练，请通过 WhatsApp 询问我们。'],
        ],
      }),
    },
  },

  'ski-lessons-bakuriani': {
    trip: 'bakuriani-lessons',
    h1: {
      en: 'Ski and snowboard lessons in Bakuriani',
      ru: 'Обучение горным лыжам и сноуборду в Бакуриани',
      ka: 'თხილამურისა და სნოუბორდის გაკვეთილები ბაკურიანში',
      zh: '巴库里亚尼滑雪与单板课程',
    },
    meta: {
      en: () => ['Ski & Snowboard Lessons in Bakuriani | Instructors', 'Private and group ski or snowboard lessons in Bakuriani for beginners, kids and families. Certified instructors, English, Russian and Georgian. Book online.'],
      ru: () => ['Инструктор по лыжам и сноуборду в Бакуриани | MTANI', 'Индивидуальные и групповые занятия на лыжах и сноуборде в Бакуриани для новичков, детей и семей. Сертифицированные инструкторы. Запись онлайн.'],
      ka: () => ['თხილამურის გაკვეთილები ბაკურიანში | ინსტრუქტორები', 'ინდივიდუალური და ჯგუფური გაკვეთილები ბაკურიანში დამწყებებისთვის, ბავშვებისა და ოჯახებისთვის. სერტიფიცირებული ინსტრუქტორები. დაჯავშნეთ ონლაინ.'],
      zh: () => ['巴库里亚尼滑雪与单板课程 | 持证教练 | MTANI', '巴库里亚尼的私教和小组滑雪、单板课程，适合初学者、儿童和家庭。持证教练，可用英语、俄语和格鲁吉亚语授课。在线预订。'],
    },
    photo: { en: 'Ski lesson in Bakuriani', ru: 'Занятие на склоне в Бакуриани', ka: 'თხილამურის გაკვეთილი ბაკურიანში', zh: '巴库里亚尼滑雪课' },
    text: {
      en: (F) => ({
        intro: [
          'Bakuriani (Бакуриани, ბაკურიანი) is Georgia\'s classic family ski resort, in a pine forest above Borjomi in the Lesser Caucasus. Its gentle, wide slopes make it one of the easiest places in the country to learn, and MTANI books private and small-group ski and snowboard lessons here with certified instructors.',
          `${F.meeting ? `Lessons start at one of the resort's areas (${F.meeting}), whichever suits you. ` : ''}Tell us the day and time, how many of you there are, skis or snowboard, and your level, from first time on snow to advanced, and the instructor builds the lesson around that.`,
        ],
        who: [
          'Beginners and kids first of all: families who want a patient instructor for the children while the adults ski, or the whole family in one group. Bakuriani ski lessons also suit returning skiers who want a refresher on easy slopes, and snowboarders who want to get past the first falling-leaf days quickly.',
        ],
        faq: [
          ['Is Bakuriani good for beginners and families?', 'Yes. Bakuriani has many gentle, wide slopes and a relaxed pace, and it is popular with Georgian families learning to ski. With a private instructor, a first-timer is usually linking simple turns much sooner than on their own.'],
          ['How much are lessons in Bakuriani?', lessonPrice(F, 'en', BAKURIANI)],
          ['Can I get an English or Russian-speaking instructor?', lessonLanguages(F, 'en')],
          ['How far is Bakuriani from Tbilisi and Kutaisi? Do you arrange a transfer?', 'Bakuriani is roughly three hours by road from Tbilisi, through Borjomi, and a similar drive from Kutaisi. Transfers are not included: you make your own way to the meeting spot, and we can suggest how to get there.'],
          ['Where do I rent equipment and buy lift passes?', lessonGear(F, 'en')],
          ['Do you take children?', KIDS.en],
        ],
      }),
      ru: (F) => ({
        intro: [
          'Бакуриани (Bakuriani, ბაკურიანი) — классический семейный горнолыжный курорт Грузии в сосновом лесу над Боржоми, на Малом Кавказе. Пологие широкие склоны делают его одним из самых удобных мест в стране, чтобы научиться кататься, и MTANI организует здесь индивидуальные и групповые занятия на лыжах и сноуборде с сертифицированными инструкторами.',
          `${F.meeting ? `Занятия начинаются в одной из зон курорта (${F.meeting}), как вам удобнее. ` : ''}Укажите день и время, сколько вас, лыжи или сноуборд и ваш уровень — от первого раза на снегу до продвинутого, и инструктор построит занятие под вас.`,
        ],
        who: [
          'Прежде всего новичкам и детям: семьям, которым нужен терпеливый инструктор для детей, пока взрослые катаются, или всей семье в одной группе. Обучение в Бакуриани подойдёт и тем, кто давно не катался и хочет освежить навыки на простых склонах, и сноубордистам, которые хотят быстрее пройти первые дни «листиком».',
        ],
        faq: [
          ['Подходит ли Бакуриани для новичков и семей с детьми?', 'Да. В Бакуриани много пологих широких склонов и спокойная атмосфера, курорт любят грузинские семьи, которые учатся кататься. С личным инструктором новичок обычно гораздо быстрее начинает связывать простые повороты, чем самостоятельно.'],
          ['Сколько стоят занятия в Бакуриани?', lessonPrice(F, 'ru', BAKURIANI)],
          ['Можно ли занятия с русскоязычным или англоязычным инструктором?', lessonLanguages(F, 'ru')],
          ['Как далеко Бакуриани от Тбилиси и Кутаиси? Есть ли трансфер?', 'Бакуриани примерно в трёх часах езды от Тбилиси через Боржоми, из Кутаиси дорога занимает примерно столько же. Трансфер не входит: до места встречи вы добираетесь сами, а мы подскажем, как удобнее.'],
          ['Где взять снаряжение в прокат и купить ски-пасс?', lessonGear(F, 'ru')],
          ['Вы берёте детей?', KIDS.ru],
        ],
      }),
      ka: (F) => ({
        intro: [
          'ბაკურიანი (Bakuriani, Бакуриани) საქართველოს კლასიკური საოჯახო სათხილამურო კურორტია, ფიჭვნარში, ბორჯომის ზემოთ, მცირე კავკასიონზე. მისი დამრეცი, ფართო ფერდობები სწავლისთვის ერთ-ერთი ყველაზე მოსახერხებელი ადგილია ქვეყანაში, და MTANI აქ გთავაზობთ ინდივიდუალურ და მცირე ჯგუფურ გაკვეთილებს სერტიფიცირებულ ინსტრუქტორებთან.',
          `${F.meeting ? `გაკვეთილი იწყება კურორტის ერთ-ერთ ზონაში (${F.meeting}), როგორც თქვენთვის არის მოსახერხებელი. ` : ''}მოგვწერეთ დღე და დრო, რამდენი ხართ, თხილამური თუ სნოუბორდი და თქვენი დონე — თოვლზე პირველი დღიდან გამოცდილამდე — და ინსტრუქტორი გაკვეთილს თქვენზე მოარგებს.`,
        ],
        who: [
          'უპირველეს ყოვლისა დამწყებებისა და ბავშვებისთვის: ოჯახებისთვის, რომელთაც ბავშვებისთვის მომთმენი ინსტრუქტორი სჭირდებათ, სანამ უფროსები სრიალებენ, ან მთელი ოჯახისთვის ერთ ჯგუფში. ბაკურიანში გაკვეთილები შეეფერება მათაც, ვისაც დიდი ხანია არ უსრიალია და მარტივ ფერდობებზე უნარების აღდგენა სურს, და სნოუბორდისტებს, რომელთაც პირველი დღეების სწრაფად გავლა სურთ.',
        ],
        faq: [
          ['კარგია ბაკურიანი დამწყებებისა და ოჯახებისთვის?', 'დიახ. ბაკურიანში ბევრი დამრეცი, ფართო ფერდობია და მშვიდი გარემო, ამიტომ მას ხშირად ირჩევენ ოჯახები, რომლებიც სრიალს სწავლობენ. პირად ინსტრუქტორთან დამწყები, ჩვეულებრივ, მარტივი მოხვევების შეერთებას გაცილებით სწრაფად სწავლობს, ვიდრე დამოუკიდებლად.'],
          ['რა ღირს გაკვეთილები ბაკურიანში?', lessonPrice(F, 'ka', BAKURIANI)],
          ['შეიძლება ინგლისურენოვანი ან რუსულენოვანი ინსტრუქტორი?', lessonLanguages(F, 'ka')],
          ['რა მანძილია ბაკურიანამდე თბილისიდან და ქუთაისიდან? აწყობთ ტრანსფერს?', 'ბაკურიანი თბილისიდან ბორჯომის გავლით დაახლოებით სამი საათის სავალზეა, ქუთაისიდანაც დაახლოებით ამდენივე. ტრანსფერი ფასში არ შედის: შეხვედრის ადგილამდე თავად მოდიხართ, ჩვენ კი გირჩევთ, როგორ ჯობია მოსვლა.'],
          ['სად ვიქირაო აღჭურვილობა და ვიყიდო საბაგიროს ბილეთი?', lessonGear(F, 'ka')],
          ['იღებთ ბავშვებს?', KIDS.ka],
        ],
      }),
      zh: (F) => ({
        intro: [
          '巴库里亚尼（Bakuriani）是格鲁吉亚经典的家庭滑雪度假村，位于小高加索山脉博尔若米上方的松林中。平缓宽阔的雪坡让这里成为全国最容易学滑雪的地方之一，MTANI 在这里提供持证教练的私教和小组滑雪、单板课程。',
          `${F.meeting ? `课程可在度假村的任一区域开始（${F.meeting}），看您方便。` : ''}告诉我们日期和时间、人数、双板还是单板，以及您的水平（从第一次上雪到高级），教练会据此安排课程。`,
        ],
        who: [
          '首先适合初学者和孩子：希望在大人滑雪时有耐心的教练带孩子的家庭，或者全家一起上课。巴库里亚尼的课程也适合多年没滑、想在简单雪道上找回感觉的人，以及想尽快度过单板入门阶段的初学者。',
        ],
        faq: [
          ['巴库里亚尼适合初学者和家庭吗？', '适合。巴库里亚尼有很多平缓宽阔的雪坡，氛围轻松，很受学滑雪的格鲁吉亚家庭欢迎。有私人教练指导，初学者通常比自己摸索更快学会连续的简单转弯。'],
          ['巴库里亚尼的课程多少钱？', lessonPrice(F, 'zh', BAKURIANI)],
          ['可以安排说英语或俄语的教练吗？', lessonLanguages(F, 'zh')],
          ['巴库里亚尼离第比利斯和库塔伊西多远？提供接送吗？', '从第比利斯经博尔若米开车到巴库里亚尼约三小时，从库塔伊西出发时间也差不多。费用不含接送：您需自行前往见面地点，我们可以告诉您怎么去比较方便。'],
          ['在哪里租装备、买缆车票？', lessonGear(F, 'zh')],
          ['你们接收儿童吗？', KIDS.zh],
        ],
      }),
    },
  },

  'paragliding-gudauri': {
    trip: 'gudauri-paragliding',
    h1: {
      en: 'Tandem paragliding in Gudauri',
      ru: 'Тандемный полёт на параплане в Гудаури',
      ka: 'ტანდემ პარაგლაიდინგი გუდაურში',
      zh: '古道里双人滑翔伞',
    },
    meta: {
      en: (F) => [
        optPrices(F) ? `Tandem Paragliding in Gudauri | ${optPrices(F, ' GEL', ', ')}` : 'Tandem Paragliding in Gudauri | MTANI',
        `Fly tandem over the Caucasus in Gudauri${optPrices(F) ? `: ${optPrices(F, ' GEL', ', ')}` : ''}. Licensed pilots, photos and video included. Book online, free cancellation.`,
      ],
      ru: (F) => [
        optPrices(F) ? `Полёт на параплане в Гудаури: ${optPrices(F, ' лари', ', ')}` : 'Полёт на параплане в Гудаури | MTANI',
        `Тандемный полёт над Кавказом в Гудаури${optPrices(F) ? `: ${optPrices(F, ' лари', ', ')}` : ''}. Пилоты с лицензией, фото и видео включены. Запись онлайн, бесплатная отмена.`,
      ],
      ka: (F) => [
        'პარაგლაიდინგი გუდაურში | ტანდემ ფრენა',
        `ტანდემ ფრენა კავკასიონის თავზე გუდაურში${optPrices(F) ? `: ${optPrices(F, ' ლარი', ', ')}` : ''}. ლიცენზირებული პილოტები, ფოტო და ვიდეო ფასშია. დაჯავშნეთ ონლაინ.`,
      ],
      zh: (F) => [
        '古道里双人滑翔伞 | MTANI',
        `在古道里乘双人滑翔伞飞越高加索${optPrices(F) ? `：${optPrices(F, ' 拉里', '，')}` : ''}。持照飞行员，含照片和视频。在线预订，可免费取消。`,
      ],
    },
    photo: { en: 'Tandem paragliding flight in Gudauri', ru: 'Полёт на параплане в Гудаури', ka: 'ტანდემ ფრენა პარაპლანით გუდაურში', zh: '古道里双人滑翔伞飞行' },
    text: {
      en: (F) => ({
        intro: [
          'A tandem paragliding flight in Gudauri takes off from the top of the ski lifts and glides over the snow bowls toward the valley, with the main ridge of the Caucasus around you. You fly in a two-seat harness with a licensed pilot who does all the flying: you run a few steps on the snow and sit back.',
          `${flightChoice(F, 'en')} Photos and video from the wingtip camera are part of the flight, so you do not need to hold a phone.`,
        ],
        who: [
          'Anyone who wants to see Gudauri from the air, with no experience needed: skiers taking a day off the slopes, non-skiing partners and friends, and thrill-seekers who want the Acro flight. Each flyer has their own pilot, so a group of friends can take off one after another.',
        ],
        faq: [
          ['How much does paragliding in Gudauri cost?', optAnswer(F, 'en')],
          ['How long is the flight?', durAnswer(F, 'en')],
          ['Is it safe? Who are the pilots?', 'You fly with a licensed tandem pilot with hundreds of flights in Gudauri, on a tandem wing with a reserve parachute and a helmet. The pilot decides on the day whether the wind and visibility are right for flying.'],
          ['Do I need experience? Are there weight or age limits?', 'No experience is needed: a five-minute briefing covers what to do, mostly running a few steps at take-off. Limits for weight and age depend on the pilot and the conditions, so write each flyer\'s weight and age in your request and we will confirm.'],
          ['Can I fly in winter, and what if it is windy?', `${F.season ? `Yes, the flights run ${F.season}. ` : ''}${WEATHER.en}`],
          ['Is video included? Is hotel transfer included?', `${includedAnswer(F, 'en')} Transfers from your hotel are not included; we meet at the lift.`],
          ['What is the difference between Classic and Acro?', classicVsAcro(F, 'en')],
        ],
      }),
      ru: (F) => ({
        intro: [
          'Тандемный полёт на параплане в Гудаури начинается с вершины подъёмников и проходит над снежными цирками в сторону долины, вокруг — Главный Кавказский хребет. Вы летите в двухместной подвесной системе с пилотом с лицензией, который полностью управляет крылом: вам нужно лишь сделать несколько шагов по снегу и сесть.',
          `${flightChoice(F, 'ru')} Фото и видео с камеры на крыле входят в полёт, так что держать телефон не нужно.`,
        ],
        who: [
          'Всем, кто хочет увидеть Гудаури с высоты, опыт не нужен: лыжникам, которые решили отдохнуть от склона, тем, кто не катается, и любителям острых ощущений, выбирающим акробатический полёт. У каждого свой пилот, поэтому компания друзей может взлетать друг за другом.',
        ],
        faq: [
          ['Сколько стоит полёт на параплане в Гудаури?', optAnswer(F, 'ru')],
          ['Сколько длится полёт?', durAnswer(F, 'ru')],
          ['Это безопасно? Кто пилоты?', 'Вы летите с лицензированным тандем-пилотом, у которого сотни полётов в Гудаури, на тандемном крыле с запасным парашютом и в шлеме. Пилот в день полёта решает, подходят ли ветер и видимость.'],
          ['Нужен ли опыт? Есть ли ограничения по весу и возрасту?', 'Опыт не нужен: пятиминутный инструктаж объясняет, что делать, — в основном пробежать несколько шагов на взлёте. Ограничения по весу и возрасту зависят от пилота и условий, поэтому укажите вес и возраст каждого в заявке, и мы подтвердим.'],
          ['Можно летать зимой? Что если ветрено?', `${F.season ? `Да, полёты проходят в сезон: ${F.season}. ` : ''}${WEATHER.ru}`],
          ['Входит ли видео? Есть ли трансфер из отеля?', `${includedAnswer(F, 'ru')} Трансфер из отеля не входит, встречаемся у подъёмника.`],
          ['Чем Classic отличается от Acro?', classicVsAcro(F, 'ru')],
        ],
      }),
      ka: (F) => ({
        intro: [
          'ტანდემ ფრენა პარაპლანით გუდაურში საბაგიროების თავიდან იწყება და თოვლიანი ფერდობების თავზე ხეობისკენ მიემართება, ირგვლივ კი კავკასიონის მთავარი ქედია. თქვენ დაფრინავთ ორადგილიან სავარძელში ლიცენზირებულ პილოტთან ერთად, რომელიც მთლიანად მართავს ფრენას: თქვენ მხოლოდ რამდენიმე ნაბიჯს გადადგამთ თოვლზე და დაჯდებით.',
          `${flightChoice(F, 'ka')} ფრთაზე დამაგრებული კამერის ფოტოები და ვიდეო ფრენაში შედის, ასე რომ ტელეფონის დაჭერა არ დაგჭირდებათ.`,
        ],
        who: [
          'ყველასთვის, ვისაც გუდაურის ზემოდან ნახვა სურს, გამოცდილება საჭირო არ არის: მოთხილამურეებისთვის, რომლებიც ფერდობიდან ისვენებენ, მათთვის, ვინც არ სრიალებს, და ადრენალინის მოყვარულებისთვის, რომლებიც აკრობატულ ფრენას ირჩევენ. ყველას საკუთარი პილოტი ჰყავს, ამიტომ მეგობრებს შეუძლიათ ერთმანეთის მიყოლებით აფრინდნენ.',
        ],
        faq: [
          ['რა ღირს პარაგლაიდინგი გუდაურში?', optAnswer(F, 'ka')],
          ['რამდენ ხანს გრძელდება ფრენა?', durAnswer(F, 'ka')],
          ['უსაფრთხოა? ვინ არიან პილოტები?', 'დაფრინავთ ლიცენზირებულ ტანდემ პილოტთან, რომელსაც გუდაურში ასობით ფრენა აქვს, სათადარიგო პარაშუტიან ტანდემ ფრთაზე და ჩაფხუტით. ფრენის დღეს პილოტი წყვეტს, შესაფერისია თუ არა ქარი და ხილვადობა.'],
          ['საჭიროა გამოცდილება? არის წონის ან ასაკის შეზღუდვა?', 'გამოცდილება საჭირო არ არის: ხუთწუთიანი ინსტრუქტაჟი აგიხსნით, რა უნდა გააკეთოთ — ძირითადად აფრენისას რამდენიმე ნაბიჯის გარბენა. წონისა და ასაკის შეზღუდვა პილოტსა და პირობებზეა დამოკიდებული, ამიტომ მოთხოვნაში მიუთითეთ თითოეულის წონა და ასაკი და დაგიდასტურებთ.'],
          ['შეიძლება ზამთარში ფრენა? რა ხდება ქარიან ამინდში?', `${F.season ? `დიახ, ფრენები ტარდება სეზონზე: ${F.season}. ` : ''}${WEATHER.ka}`],
          ['ვიდეო ფასშია? სასტუმროდან ტრანსფერი შედის?', `${includedAnswer(F, 'ka')} სასტუმროდან ტრანსფერი არ შედის, ვხვდებით საბაგიროსთან.`],
          ['რით განსხვავდება Classic და Acro?', classicVsAcro(F, 'ka')],
        ],
      }),
      zh: (F) => ({
        intro: [
          '古道里的双人滑翔伞从缆车顶端起飞，飞越雪碗滑向山谷，四周是大高加索主山脊。您坐在双人吊带里，由持照飞行员全程操控：您只需在雪上跑几步，然后坐好。',
          `${flightChoice(F, 'zh')}翼尖相机拍摄的照片和视频包含在飞行中，您不需要自己拿手机。`,
        ],
        who: [
          '任何想从空中看古道里的人，无需经验：想休息一天的滑雪者、不滑雪的同伴和朋友，以及想体验特技飞行的刺激爱好者。每位乘客都有自己的飞行员，朋友们可以一个接一个起飞。',
        ],
        faq: [
          ['古道里滑翔伞多少钱？', optAnswer(F, 'zh')],
          ['飞行多长时间？', durAnswer(F, 'zh')],
          ['安全吗？飞行员是谁？', '您将与在古道里飞过数百次的持照双人飞行员一起飞行，使用带备用伞的双人伞翼并佩戴头盔。飞行员会在当天判断风力和能见度是否适合飞行。'],
          ['需要经验吗？有体重或年龄限制吗？', '不需要经验：五分钟的讲解会告诉您该做什么，主要是起飞时跑几步。体重和年龄限制取决于飞行员和当天条件，请在申请中写明每位乘客的体重和年龄，我们会确认。'],
          ['冬天可以飞吗？有风怎么办？', `${F.season ? `可以，飞行季节：${F.season}。` : ''}${WEATHER.zh}`],
          ['包含视频吗？包含酒店接送吗？', `${includedAnswer(F, 'zh')}不含酒店接送，我们在缆车处见面。`],
          ['Classic 和 Acro 有什么区别？', classicVsAcro(F, 'zh')],
        ],
      }),
    },
  },

  'freeride-gudauri': {
    trip: 'gudauri-freeride',
    h1: {
      en: 'Guided freeride in Gudauri: 3-day program',
      ru: 'Фрирайд в Гудаури: 3 дня с гидом',
      ka: 'ფრირაიდი გუდაურში: 3-დღიანი პროგრამა გიდთან ერთად',
      zh: '古道里野雪：三天向导带滑',
    },
    meta: {
      en: () => ['Gudauri Freeride: 3-Day Guided Off-Piste Program | MTANI', 'Three days of guided freeride in Gudauri with an experienced local guide: Chrdili, Bidara, El Classico and a Sadzele tour. Private, 1 to 3 riders. Book online.'],
      ru: () => ['Фрирайд в Гудаури с гидом: программа на 3 дня', 'Три дня фрирайда в Гудаури с опытным местным гидом: Чрдили, Бидара, Эль Классико и подъём на Садзеле. Индивидуально, от 1 до 3 райдеров. Запись онлайн.'],
      ka: () => ['ფრირაიდი გუდაურში: 3 დღე გიდთან ერთად | MTANI', 'სამი დღე ფრირაიდი გუდაურში გამოცდილ ადგილობრივ გიდთან ერთად: ჩრდილი, ბიდარა, El Classico და სადზელე. ინდივიდუალურად, 1-3 რაიდერი. დაჯავშნეთ ონლაინ.'],
      zh: () => ['古道里野雪：三天向导带滑 | MTANI', '古道里三天野雪，由经验丰富的当地向导带领：Chrdili、Bidara、El Classico 和 Sadzele 登山滑降。私人小组，1至3人。在线预订。'],
    },
    photo: { en: 'Freeride skiing off-piste in Gudauri', ru: 'Фрирайд вне трасс в Гудаури', ka: 'ფრირაიდი ტრასის გარეთ გუდაურში', zh: '古道里雪道外野雪' },
    text: {
      en: (F) => ({
        intro: [
          'Gudauri is one of the best freeride areas in the Caucasus: open, treeless faces above the resort, reached by the lifts, with powder after every storm. This three-day program puts you with an experienced local freeride guide who knows these mountains well and picks the lines each day for the snow, the weather and your level.',
          'It is private, for one to three riders, so the pace fits your group. The second and third days build on the first, and the program ends with a ski-touring ascent, so you also get a taste of earning your turns.',
        ],
        who: [
          'Confident skiers and snowboarders who already ride off-piste and want a Gudauri off-piste guide rather than exploring alone. You should be comfortable on steep, ungroomed snow in any conditions. It is not a lesson for learning powder basics: for that, book a freeride lesson with an instructor on the ski lessons page.',
        ],
        faq: [
          ['What level do I need?', `You need to be a strong off-piste skier or snowboarder: comfortable on steep slopes, in deep and variable snow, and able to stop where the guide asks.`],
          ['What safety gear is required, and can I rent it?', 'Every rider needs an avalanche transceiver, a probe and a shovel; they are not included in the price, and rental is available on request. For the touring day you also need touring skis or a splitboard with skins. On day one the guide checks the kit and runs through companion rescue with you.'],
          ['How is avalanche risk managed? Is the guide certified?', 'Your guide is an experienced local freeride guide who rides these faces every season. Lines are chosen each day from the snow, the weather and the avalanche conditions, and the plan changes when they do. Ask us on WhatsApp if you want details about the guide before you book.'],
          ['When is the best time for powder in Gudauri?', `${F.season ? `The program runs ${F.season}. ` : ''}Mid-winter usually brings the most regular snowfalls; spring days can give good corn snow on the sunny faces.`],
          ['What is included: guide, lift pass, transfer, insurance?', `${includedAnswer(F, 'en')} Transfers to Gudauri are not included.`],
          ['What happens if conditions are unsafe on a day?', `The guide chooses safer terrain or a different day. ${WEATHER.en}`],
          ['Is heli-skiing available?', 'Heli-skiing is not part of this program. It is a lift-accessed freeride program with one ski-touring day.'],
        ],
      }),
      ru: (F) => ({
        intro: [
          'Гудаури — одна из лучших фрирайд-зон Кавказа: открытые склоны без леса над курортом, доступные с подъёмников, и свежий пухляк после каждого снегопада. В этой трёхдневной программе вы катаетесь с опытным местным фрирайд-гидом, который хорошо знает эти горы и каждый день выбирает линии под снег, погоду и ваш уровень.',
          'Программа индивидуальная, для одного-трёх райдеров, поэтому темп подстраивается под вашу группу. Второй и третий дни продолжают первый, а завершает программу скитурный подъём — вы попробуете и катание «с набором».',
        ],
        who: [
          'Уверенным лыжникам и сноубордистам, которые уже катаются вне трасс и хотят кататься с гидом в Гудаури, а не исследовать склоны в одиночку. Нужно уверенно чувствовать себя на крутом неподготовленном снегу в любых условиях. Это не урок для освоения основ пухляка: для этого есть занятие по фрирайду с инструктором на странице уроков.',
        ],
        faq: [
          ['Какой уровень нужен?', `Нужно уверенно кататься вне трасс на лыжах или сноуборде: на крутых склонах, в глубоком и разном снегу, и останавливаться там, где скажет гид.`],
          ['Какое снаряжение безопасности нужно и можно ли его арендовать?', 'Каждому нужны лавинный датчик, щуп и лопата; они не входят в стоимость, аренда возможна по запросу. Для скитурного дня нужны также скитурные лыжи или сплитборд с камусами. В первый день гид проверяет снаряжение и отрабатывает с вами спасение напарника.'],
          ['Как учитывается лавинная опасность? Гид сертифицирован?', 'Ваш гид — опытный местный фрирайд-гид, который катается на этих склонах каждый сезон. Линии выбираются каждый день исходя из снега, погоды и лавинной обстановки, и план меняется вместе с ними. Если хотите узнать о гиде больше до бронирования, напишите нам в WhatsApp.'],
          ['Когда лучше всего ехать за пухляком в Гудаури?', `${F.season ? `Программа проводится в сезон: ${F.season}. ` : ''}В середине зимы снегопады обычно самые регулярные, а весной на солнечных склонах бывает хороший фирн.`],
          ['Что входит: гид, ски-пасс, трансфер, страховка?', `${includedAnswer(F, 'ru')} Трансфер до Гудаури не входит.`],
          ['Что будет, если в какой-то день небезопасно?', `Гид выберет более безопасный рельеф или другой день. ${WEATHER.ru}`],
          ['Есть ли хели-ски?', 'Хели-ски не входит в эту программу. Это фрирайд с подъёмников и одним скитурным днём.'],
        ],
      }),
      ka: (F) => ({
        intro: [
          'გუდაური კავკასიონის ერთ-ერთი საუკეთესო ფრირაიდის ზონაა: ღია, უტყეო ფერდობები კურორტის ზემოთ, სადაც საბაგიროებით ახვალთ და ყოველი თოვის შემდეგ ფხვიერ თოვლს იპოვით. ამ სამდღიან პროგრამაში გამოცდილ ადგილობრივ ფრირაიდ გიდთან ერთად სრიალებთ, რომელიც ამ მთებს კარგად იცნობს და ყოველდღე თოვლის, ამინდისა და თქვენი დონის მიხედვით ირჩევს ხაზებს.',
          'პროგრამა ინდივიდუალურია, ერთიდან სამ რაიდერამდე, ამიტომ ტემპი თქვენს ჯგუფს ერგება. მეორე და მესამე დღე პირველს აგრძელებს, პროგრამა კი სკი-ტურით სრულდება, ასე რომ ფერდობზე საკუთარი ძალით ასვლასაც გასინჯავთ.',
        ],
        who: [
          'გამოცდილი მოთხილამურეებისა და სნოუბორდისტებისთვის, რომლებიც უკვე სრიალებენ ტრასის გარეთ და გუდაურში გიდთან ერთად სურთ სრიალი და არა მარტო. თავისუფლად უნდა გრძნობდეთ თავს ციცაბო, მოუმზადებელ თოვლზე ნებისმიერ პირობებში. ეს არ არის ფხვიერ თოვლზე სრიალის საფუძვლების გაკვეთილი: ამისთვის გაკვეთილების გვერდზე ინსტრუქტორთან ფრირაიდის გაკვეთილი დაჯავშნეთ.',
        ],
        faq: [
          ['რა დონე მჭირდება?', `თავისუფლად უნდა სრიალებდეთ ტრასის გარეთ თხილამურით ან სნოუბორდით: ციცაბო ფერდობებზე, ღრმა და ცვალებად თოვლში, და შეგეძლოთ გაჩერება იქ, სადაც გიდი გეტყვით.`],
          ['რა უსაფრთხოების აღჭურვილობაა საჭირო და შეიძლება მისი ქირაობა?', 'ყველას სჭირდება ზვავის ტრანსივერი, ზონდი და ნიჩაბი; ისინი ფასში არ შედის, ქირაობა შესაძლებელია მოთხოვნით. სკი-ტურის დღისთვის ასევე საჭიროა სკი-ტურის თხილამურები ან სპლიტბორდი კამუსებით. პირველ დღეს გიდი ამოწმებს აღჭურვილობას და თქვენთან ერთად ამუშავებს პარტნიორის გადარჩენას.'],
          ['როგორ ითვალისწინებთ ზვავის საფრთხეს? გიდი სერტიფიცირებულია?', 'თქვენი გიდი გამოცდილი ადგილობრივი ფრირაიდ გიდია, რომელიც ამ ფერდობებზე ყოველ სეზონს სრიალებს. ხაზები ყოველდღე თოვლის, ამინდისა და ზვავსაშიშროების მიხედვით შეირჩევა და გეგმაც მათთან ერთად იცვლება. თუ დაჯავშნამდე გიდის შესახებ მეტის გაგება გსურთ, მოგვწერეთ WhatsApp-ზე.'],
          ['როდის არის საუკეთესო დრო ფხვიერი თოვლისთვის გუდაურში?', `${F.season ? `პროგრამა ტარდება სეზონზე: ${F.season}. ` : ''}შუა ზამთარში, ჩვეულებრივ, ყველაზე რეგულარულად თოვს, გაზაფხულზე კი მზიან ფერდობებზე კარგი ფირნი გხვდებათ.`],
          ['რა შედის: გიდი, საბაგიროს ბილეთი, ტრანსფერი, დაზღვევა?', `${includedAnswer(F, 'ka')} გუდაურამდე ტრანსფერი არ შედის.`],
          ['რა ხდება, თუ რომელიმე დღეს სახიფათოა?', `გიდი უფრო უსაფრთხო რელიეფს ან სხვა დღეს აირჩევს. ${WEATHER.ka}`],
          ['არის ჰელი-სკი?', 'ჰელი-სკი ამ პროგრამაში არ შედის. ეს არის ფრირაიდი საბაგიროებით და ერთი სკი-ტურის დღით.'],
        ],
      }),
      zh: (F) => ({
        intro: [
          '古道里是高加索地区最好的野雪区域之一：度假村上方开阔、没有树林的山坡，乘缆车即可到达，每场降雪后都有粉雪。这个三天的项目由一位熟悉这片山的经验丰富的当地野雪向导带领，每天根据雪况、天气和您的水平选择线路。',
          '项目为私人小组，1至3人，节奏完全适合您的团队。第二、三天在第一天的基础上推进，最后以一次滑雪登山结束，让您也体验一下靠自己爬升再滑下的乐趣。',
        ],
        who: [
          '已经会滑雪道外、希望在古道里有向导带领而不是独自探索的熟练双板和单板滑雪者。您需要能在各种条件下自如应对陡峭的未压雪面。这不是学习粉雪基础的课程：如需入门，请在滑雪课程页面预订教练的野雪课。',
        ],
        faq: [
          ['需要什么水平？', `您需要是熟练的雪道外双板或单板滑雪者：能应对陡坡、深雪和多变的雪况，并能在向导要求的位置停下。`],
          ['需要哪些安全装备？可以租吗？', '每位滑雪者都需要雪崩信标、探杆和雪铲；这些不包含在价格中，可按需租用。滑雪登山那天还需要登山滑雪板或带止滑带的分体单板。第一天向导会检查装备，并和您一起练习同伴救援。'],
          ['如何应对雪崩风险？向导有认证吗？', '您的向导是经验丰富的当地野雪向导，每个雪季都在这些山坡上滑雪。线路每天根据雪况、天气和雪崩情况选择，计划会随之调整。如果想在预订前进一步了解向导，请通过 WhatsApp 询问我们。'],
          ['古道里什么时候粉雪最好？', `${F.season ? `项目季节：${F.season}。` : ''}隆冬时节降雪通常最稳定；春季阳坡常有不错的春雪。`],
          ['包含什么：向导、缆车票、接送、保险？', `${includedAnswer(F, 'zh')}不含前往古道里的接送。`],
          ['如果某天条件不安全怎么办？', `向导会选择更安全的地形或改到其他日期。${WEATHER.zh}`],
          ['有直升机滑雪吗？', '本项目不含直升机滑雪。这是一个乘缆车的野雪项目，外加一天滑雪登山。'],
        ],
      }),
    },
  },

  'ski-touring-svaneti': {
    trip: 'svaneti-ski-touring',
    h1: {
      en: 'Ski touring in Svaneti, Georgia',
      ru: 'Ски-тур в Сванетии',
      ka: 'სკი-ტური სვანეთში',
      zh: '格鲁吉亚斯瓦涅季滑雪登山',
    },
    meta: {
      en: (F) => ['Svaneti Ski Touring, Georgia | Guided Backcountry Trips', `Guided ski touring in Svaneti, Georgia: Tetnuldi couloirs, Ushguli and the Chaladi glacier with GMGA-certified guides. ${F.duration ? `${F.duration}, ` : ''}from Kutaisi.${F.priceLabel ? ` ${labelText(F.priceLabel, 'en')}.` : ''}`],
      ru: (F) => ['Ски-тур в Сванетии с гидом | Бэккантри в Грузии', `Ски-тур в Сванетии с гидами GMGA: кулуары Тетнульди, Ушгули и ледник Чалади. Старт и финиш в Кутаиси.${F.priceLabel ? ` ${labelText(F.priceLabel, 'ru')}.` : ''}`],
      ka: (F) => ['სკი-ტური სვანეთში | გიდთან ერთად | MTANI', `სკი-ტური სვანეთში GMGA-ს სერტიფიცირებულ გიდებთან: თეთნულდის კულუარები, უშგული და ჩალადის მყინვარი. ქუთაისიდან და უკან.${F.priceLabel ? ` ${labelText(F.priceLabel, 'ka')}.` : ''}`],
      zh: (F) => ['格鲁吉亚斯瓦涅季滑雪登山 | 向导带队 | MTANI', `由 GMGA 认证向导带领的斯瓦涅季滑雪登山：Tetnuldi 雪沟、乌什古利和 Chaladi 冰川，往返库塔伊西。${F.priceLabel ? `${labelText(F.priceLabel, 'zh')}。` : ''}`],
    },
    photo: { en: 'Ski touring in Svaneti', ru: 'Ски-тур в Сванетии', ka: 'სკი-ტური სვანეთში', zh: '斯瓦涅季滑雪登山' },
    text: {
      en: (F) => ({
        intro: [
          'Svaneti (Сванетия, სვანეთი) is the high corner of the Greater Caucasus around Mestia, with Shkhara, Ushba and Tetnuldi above medieval stone towers, and some of the least-skied backcountry in Europe. This guided ski touring trip spends its days on skins and in untracked snow, from the couloirs of Tetnuldi to the Chaladi glacier.',
          `${F.duration ? `The trip runs ${F.duration}, ` : 'The trip starts '}from Kutaisi airport and back, in a small group with GMGA-certified ski touring and freeride guides. Routes are chosen each day for the snow, the weather and the group, and Ushguli days depend on the weather.`,
        ],
        who: [
          'Skiers and splitboarders who are comfortable off-piste and fit enough for several hours of climbing a day, whether you are new to touring and want to learn from a guide or an experienced tourer looking for Georgia\'s best backcountry without the logistics. The price and the plan are tailored to your group, your experience and the conditions.',
        ],
        faq: [
          ['What is included in the price?', `${F.priceLabel ? `The trip costs ${labelText(F.priceLabel, 'en')}; the final price is confirmed with your guide after a consultation. ` : ''}${includedAnswer(F, 'en')}`.trim()],
          ['What fitness and skiing level is needed?', `${F.difficulty ? `The trip is for ${lowerFirst(F.difficulty, 'en')} skiers. ` : ''}You should ski confidently off-piste and be able to climb on skins for several hours a day; the guide adjusts the routes to the group.`],
          ['When is the best time for ski touring in Svaneti?', `${F.season ? `Trips run ${F.season}. ` : ''}The exact days and routes follow the snow and avalanche conditions of the season.`],
          ['How do I get to Mestia?', 'You fly to Kutaisi (KUT). The van transfer from Kutaisi airport to Mestia and back, and 4x4 vans around Mestia, are part of the trip; flights are not.'],
          ['Do I need my own touring gear?', 'Bring your own touring setup and avalanche kit if you have them. Equipment can be arranged, and your guide sends you the equipment list before the trip.'],
          ['How big are the groups, and what is the safety plan?', `${F.group ? `Groups are small (${lowerFirst(F.group, 'en')}). ` : ''}You tour with GMGA-certified guides who choose each day's route for the snow, the weather and mountain safety, and change the plan when conditions require it. Travel insurance that covers ski touring, off-piste and rescue is required.`],
          ['Is it suitable for splitboarders?', 'Tell us you ride a splitboard when you send your request, and the guide will confirm which routes suit it before the trip.'],
        ],
      }),
      ru: (F) => ({
        intro: [
          'Сванетия (Svaneti, სვანეთი) — высокогорный уголок Большого Кавказа вокруг Местиа: Шхара, Ушба и Тетнульди над средневековыми сванскими башнями и одни из самых нетронутых склонов для бэккантри в Европе. В этом ски-туре с гидом вы проводите дни на камусах и в нетронутом снегу — от кулуаров Тетнульди до ледника Чалади.',
          `${F.duration ? `Тур длится ${F.duration}, ` : 'Тур начинается '}от аэропорта Кутаиси и обратно, в небольшой группе с сертифицированными GMGA гидами по ски-туру и фрирайду. Маршруты выбираются каждый день под снег, погоду и группу, а дни в Ушгули зависят от погоды.`,
        ],
        who: [
          'Лыжникам и сплитбордистам, уверенно катающимся вне трасс и готовым несколько часов в день подниматься на камусах, — и тем, кто только начинает ходить в ски-туры и хочет учиться у гида, и опытным скитуристам, которым нужен лучший бэккантри Грузии без хлопот с логистикой. Цена и план подбираются под вашу группу, опыт и условия.',
        ],
        faq: [
          ['Что входит в стоимость?', `${F.priceLabel ? `Стоимость тура: ${labelText(F.priceLabel, 'ru')}; итоговая цена подтверждается с гидом после консультации. ` : ''}${includedAnswer(F, 'ru')}`.trim()],
          ['Какая нужна физическая форма и уровень катания?', `${F.difficulty ? `Уровень по описанию тура: ${F.difficulty}. ` : ''}Нужно уверенно кататься вне трасс и выдерживать несколько часов подъёма на камусах в день; гид подстраивает маршруты под группу.`],
          ['Когда лучше ехать в ски-тур в Сванетию?', `${F.season ? `Туры проводятся в сезон: ${F.season}. ` : ''}Конкретные дни и маршруты зависят от снега и лавинной обстановки в сезоне.`],
          ['Как добраться до Местиа?', 'Вы прилетаете в Кутаиси (KUT). Трансфер на микроавтобусе из аэропорта Кутаиси в Местиа и обратно, а также поездки на внедорожниках по округе входят в тур; авиаперелёт не входит.'],
          ['Нужно ли своё скитурное снаряжение?', 'Если у вас есть своё скитурное снаряжение и лавинный набор, берите их. Снаряжение можно организовать, а список снаряжения гид пришлёт вам до поездки.'],
          ['Какого размера группы и как обеспечивается безопасность?', `${F.group ? `Группы небольшие (${lowerFirst(F.group, 'ru')}). ` : ''}Вы идёте с сертифицированными GMGA гидами, которые каждый день выбирают маршрут с учётом снега, погоды и безопасности в горах и меняют план, когда этого требуют условия. Нужна страховка, покрывающая ски-тур, катание вне трасс и спасательные работы.`],
          ['Подходит ли тур сплитбордистам?', 'Укажите в заявке, что вы катаетесь на сплитборде, и гид до поездки подтвердит, какие маршруты подойдут.'],
        ],
      }),
      ka: (F) => ({
        intro: [
          'სვანეთი (Svaneti, Сванетия) დიდი კავკასიონის მაღალმთიანი კუთხეა მესტიის გარშემო: შხარა, უშბა და თეთნულდი შუასაუკუნეების სვანური კოშკების თავზე და ევროპის ერთ-ერთი ყველაზე ხელუხლებელი ფერდობები ბექქანთრისთვის. ამ სკი-ტურში გიდთან ერთად დღეებს კამუსებზე და ხელუხლებელ თოვლში ატარებთ — თეთნულდის კულუარებიდან ჩალადის მყინვარამდე.',
          `${F.duration ? `ტური გრძელდება ${F.duration}, ` : 'ტური იწყება '}ქუთაისის აეროპორტიდან და იქვე სრულდება, მცირე ჯგუფში, GMGA-ს სერტიფიცირებულ სკი-ტურისა და ფრირაიდის გიდებთან ერთად. მარშრუტები ყოველდღე თოვლის, ამინდისა და ჯგუფის მიხედვით შეირჩევა, უშგულის დღეები კი ამინდზეა დამოკიდებული.`,
        ],
        who: [
          'მოთხილამურეებისა და სპლიტბორდისტებისთვის, რომლებიც თავისუფლად სრიალებენ ტრასის გარეთ და დღეში რამდენიმე საათს კამუსებით ასვლას შეძლებენ — როგორც მათთვის, ვინც სკი-ტურს ახლა იწყებს და გიდისგან სწავლა სურს, ისე გამოცდილებისთვის, ვისაც საქართველოს საუკეთესო ბექქანთრი სურს ლოჯისტიკის საზრუნავის გარეშე. ფასი და გეგმა თქვენს ჯგუფს, გამოცდილებასა და პირობებს მოერგება.',
        ],
        faq: [
          ['რა შედის ფასში?', `${F.priceLabel ? `ტურის ფასია ${labelText(F.priceLabel, 'ka')}; საბოლოო ფასი გიდთან კონსულტაციის შემდეგ დადასტურდება. ` : ''}${includedAnswer(F, 'ka')}`.trim()],
          ['რა ფიზიკური მომზადება და სრიალის დონეა საჭირო?', `${F.difficulty ? `ტურის აღწერაში მითითებული დონე: ${F.difficulty}. ` : ''}თავისუფლად უნდა სრიალებდეთ ტრასის გარეთ და დღეში რამდენიმე საათს კამუსებით ასვლა შეგეძლოთ; გიდი მარშრუტებს ჯგუფს მოარგებს.`],
          ['როდის ჯობია სკი-ტური სვანეთში?', `${F.season ? `ტურები ტარდება სეზონზე: ${F.season}. ` : ''}კონკრეტული დღეები და მარშრუტები სეზონის თოვლსა და ზვავსაშიშროებაზეა დამოკიდებული.`],
          ['როგორ ჩავიდე მესტიაში?', 'მოფრინდით ქუთაისში (KUT). ტრანსფერი ქუთაისის აეროპორტიდან მესტიაში და უკან, ასევე 4x4 მანქანები მესტიის გარშემო ტურში შედის; ავიაბილეთი არ შედის.'],
          ['საკუთარი სკი-ტურის აღჭურვილობა მჭირდება?', 'თუ საკუთარი სკი-ტურის აღჭურვილობა და ზვავის ნაკრები გაქვთ, წამოიღეთ. აღჭურვილობის მოწყობა შესაძლებელია, გიდი კი მოგზაურობამდე აღჭურვილობის სიას გამოგიგზავნით.'],
          ['რამდენი ადამიანია ჯგუფში და როგორ არის უზრუნველყოფილი უსაფრთხოება?', `${F.group ? `ჯგუფები მცირეა (${F.group}). ` : ''}სრიალებთ GMGA-ს სერტიფიცირებულ გიდებთან, რომლებიც ყოველდღე თოვლის, ამინდისა და მთის უსაფრთხოების მიხედვით ირჩევენ მარშრუტს და გეგმას ცვლიან, როცა პირობები ამას მოითხოვს. საჭიროა დაზღვევა, რომელიც ფარავს სკი-ტურს, ტრასის გარეთ სრიალს და სამაშველო ოპერაციას.`],
          ['შეეფერება ტური სპლიტბორდისტებს?', 'მოთხოვნაში მიუთითეთ, რომ სპლიტბორდით სრიალებთ, და გიდი მოგზაურობამდე დაგიდასტურებთ, რომელი მარშრუტები შეგეფერებათ.'],
        ],
      }),
      zh: (F) => ({
        intro: [
          '斯瓦涅季（Svaneti）是大高加索山脉梅斯蒂亚周边的高山地区，Shkhara、Ushba 和 Tetnuldi 等雪峰耸立在中世纪石塔之上，这里也是欧洲最少被滑过的野雪区域之一。在这次向导带队的滑雪登山之旅中，您将每天踩着止滑带攀登、在无人滑过的雪中滑降，从 Tetnuldi 的雪沟到 Chaladi 冰川。',
          `${F.duration ? `行程为${F.duration}，` : ''}往返库塔伊西机场，小团出行，由 GMGA 认证的滑雪登山和野雪向导带领。线路每天根据雪况、天气和团队情况选择，乌什古利的行程取决于天气。`,
        ],
        who: [
          '能熟练滑雪道外、每天能踩止滑带攀登几个小时的双板和分体单板滑雪者——无论是刚接触滑雪登山、想跟向导学习的人，还是想省去后勤麻烦、体验格鲁吉亚最佳野雪的资深玩家。价格和行程会根据您的团队、经验和条件量身定制。',
        ],
        faq: [
          ['价格包含什么？', `${F.priceLabel ? `行程价格：${labelText(F.priceLabel, 'zh')}；最终价格在与向导沟通后确认。` : ''}${includedAnswer(F, 'zh')}`],
          ['需要什么体能和滑雪水平？', `${F.difficulty ? `行程标注的水平：${F.difficulty}。` : ''}您需要能熟练滑雪道外，并能每天踩止滑带攀登几个小时；向导会根据团队调整线路。`],
          ['斯瓦涅季滑雪登山什么时候最好？', `${F.season ? `行程季节：${F.season}。` : ''}具体日期和线路取决于当季的雪况和雪崩情况。`],
          ['怎么去梅斯蒂亚？', '请飞往库塔伊西（KUT）。从库塔伊西机场到梅斯蒂亚的往返面包车接送，以及梅斯蒂亚周边的四驱车都包含在行程中；不含机票。'],
          ['需要自带滑雪登山装备吗？', '如果有自己的滑雪登山装备和雪崩套装，请带上。装备也可以安排，向导会在出发前把装备清单发给您。'],
          ['团队多大？安全如何保障？', `${F.group ? `小团出行（${F.group}）。` : ''}您将与 GMGA 认证向导同行，他们每天根据雪况、天气和山地安全选择线路，并在条件需要时调整计划。需要购买涵盖滑雪登山、雪道外滑雪和救援的旅行保险。`],
          ['适合分体单板吗？', '请在申请中注明您使用分体单板，向导会在出发前确认哪些线路适合。'],
        ],
      }),
    },
  },
};

// ---------- paragliding helpers (prices and durations from the trip's options) ----------

function optPrices(F, unit = '', sep = ', ') {
  if (!F?.options?.length) return '';
  return F.options.map((o) => `${(o.baseName || o.name).replace(/\s*flight$/i, '')} ${o.price.toLocaleString('en-US')}${unit}`).join(sep);
}

function flightChoice(F, lang) {
  const opts = F.options ?? [];
  if (!opts.length) return { en: 'There are different flight options to choose from.', ru: 'Есть несколько вариантов полёта.', ka: 'შეგიძლიათ აირჩიოთ ფრენის სხვადასხვა ვარიანტი.', zh: '有多种飞行方案可选。' }[lang];
  const parts = opts.map((o) => `${o.name}${o.duration ? ` (${o.duration})` : ''}${o.note ? ` — ${lowerFirst(o.note, lang)}` : ''}`);
  return {
    en: `Choose between ${joinList(parts, 'en', AND)}.`,
    ru: `На выбор: ${parts.join('; ')}.`,
    ka: `აირჩიეთ: ${parts.join('; ')}.`,
    zh: `可选：${parts.join('；')}。`,
  }[lang];
}

function optAnswer(F, lang) {
  const opts = F.options ?? [];
  if (!opts.length) return F.price ? { en: `A flight costs ${m(F.price)} per person.`, ru: `Полёт стоит ${m(F.price)} с человека.`, ka: `ფრენა ღირს ${m(F.price)} ერთ ადამიანზე.`, zh: `每人${m(F.price)}。` }[lang] : NO_PRICE[lang];
  const list = opts.map((o) => `${o.name} — ${m(o.price)}`);
  return {
    en: `${joinList(list, 'en', AND)} per person. Each flyer has their own pilot, so a group pays the price once per person. Photos, video and the lift ticket to the take-off are included.`,
    ru: `${list.join('; ')} с человека. У каждого свой пилот, поэтому группа платит эту цену за каждого. Фото, видео и подъём к месту старта входят в стоимость.`,
    ka: `${list.join('; ')} ერთ ადამიანზე. ყველას საკუთარი პილოტი ჰყავს, ამიტომ ჯგუფში ფასი თითოეულზე ითვლება. ფოტო, ვიდეო და საბაგიროს ბილეთი აფრენის ადგილამდე ფასში შედის.`,
    zh: `${list.join('；')}，按人计费。每位乘客都有自己的飞行员，团体按人数计费。照片、视频和前往起飞点的缆车票均已包含。`,
  }[lang];
}

function durAnswer(F, lang) {
  const opts = (F.options ?? []).filter((o) => o.duration);
  if (!opts.length) return F.duration || { en: 'It depends on the wind on the day.', ru: 'Это зависит от ветра в день полёта.', ka: 'ეს ფრენის დღის ქარზეა დამოკიდებული.', zh: '取决于当天的风况。' }[lang];
  const list = opts.map((o) => `${o.name}: ${o.duration}`);
  return {
    en: `${list.join('; ')}. With the lift ride up, the briefing and the landing, plan on about an hour in total.`,
    ru: `${list.join('; ')}. С подъёмом, инструктажем и приземлением закладывайте около часа.`,
    ka: `${list.join('; ')}. საბაგიროთი ასვლის, ინსტრუქტაჟისა და დაშვების ჩათვლით გამოყავით დაახლოებით ერთი საათი.`,
    zh: `${list.join('；')}。加上乘缆车上山、讲解和降落，总共预留约一小时。`,
  }[lang];
}

function classicVsAcro(F, lang) {
  const opts = F.options ?? [];
  if (opts.length < 2) return flightChoice(F, lang);
  return flightChoice(F, lang);
}
