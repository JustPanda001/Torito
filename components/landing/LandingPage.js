// A service landing page (/ski-lessons-gudauri, /ru/ski-lessons-gudauri …),
// rendered on the server as real HTML: keyword heading, text built from the
// trip's database row, prices, what is included, how booking works, FAQ (with
// FAQPage and BreadcrumbList structured data), photos and a link to the trip
// page where it is booked. Text: lib/landing/content.js. Facts: lib/landing/data.js.

import Link from 'next/link';
import { headers } from 'next/headers';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import WhatsAppButton from '@/components/WhatsAppButton';
import LandingLangSync from './LandingLangSync';
import { LANDING_PAGES, SHARED, labelText } from '@/lib/landing/content';
import { landingFacts } from '@/lib/landing/data';
import { LANDINGS, LANG_HEADER, prefixLang, localizedPath, languageAlternates, OG_LOCALE, SITE_LOCALES } from '@/lib/locale';
import { SITE_NAME, OG_IMAGE, jsonLd, breadcrumbJsonLd, faqJsonLd } from '@/lib/seo';
import { money } from '@/lib/season';
import seoStrings from '@/lib/strings/seo';

const DAY_WORD = { en: ['Day', 'Step'], ka: ['დღე', 'ეტაპი'], ru: ['День', 'Шаг'], zh: ['第{n}天', '第{n}步'] };

async function requestLang() {
  return prefixLang((await headers()).get(LANG_HEADER)) ?? 'en';
}

/** Google title, description, canonical and hreflang alternates for a landing page. */
export async function landingMetadata(key) {
  const lang = await requestLang();
  const page = LANDING_PAGES[key];
  const F = await landingFacts(page.trip, lang);
  const [title, description] = page.meta[lang](F);
  const path = `/${key}`;
  const url = localizedPath(path, lang);
  const image = F.photos?.[0] ? encodeURI(F.photos[0]) : OG_IMAGE;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      type: 'website', siteName: SITE_NAME, title, description, url,
      locale: OG_LOCALE[lang], alternateLocale: SITE_LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

function PriceTable({ F, S, lang }) {
  if (!F.ok) return null;
  let rows = null;
  let note = null;
  if (F.priceLabel) {
    rows = [[labelText(F.priceLabel, lang), '']];
    note = S.labelNote;
  } else if (F.rates) {
    rows = F.rates.map((r, i) => [S.people(i + 1), `${money(r)} ${S.perHour}`]);
    note = S.hoursNote(F);
  } else if (F.groupRates) {
    rows = F.groupRates.map((r, i) => [S.people(i + 1), `${money(r)} ${S.total}`]);
    note = `${S.groupNote}${F.duration ? ` ${F.duration}.` : ''}`;
  } else if (F.options?.length) {
    rows = F.options.map((o) => [`${o.name}${o.duration ? ` · ${o.duration}` : ''}`, money(o.price)]);
    note = S.perPersonNote;
  } else if (F.price) {
    rows = [[F.name, money(F.price)]];
    note = S.perPersonNote;
  }
  if (!rows) return null;
  return (
    <section className="detail-block land-block" aria-labelledby="land-prices">
      <h2 id="land-prices">{S.prices}</h2>
      <table className="land-price">
        <tbody>
          {rows.map(([a, b]) => (
            <tr key={a}><th scope="row">{a}</th>{b ? <td>{b}</td> : null}</tr>
          ))}
        </tbody>
      </table>
      {note && <p className="land-note">{note}</p>}
    </section>
  );
}

export default async function LandingPage({ landing }) {
  const lang = await requestLang();
  const page = LANDING_PAGES[landing];
  const S = SHARED[lang];
  const F = await landingFacts(page.trip, lang);
  const T = page.text[lang](F);
  const h1 = page.h1[lang];
  const path = `/${landing}`;
  const tripHref = `/activities/${page.trip}`;
  const photos = (F.photos ?? []).slice(0, 4);
  const [dayWord, stepWord] = DAY_WORD[lang];
  const label = (n) => {
    const w = F.itineraryMode === 'stops' ? stepWord : dayWord;
    return w.includes('{n}') ? w.replace('{n}', n) : `${w} ${n}`;
  };
  const others = LANDINGS.filter((l) => l.slug !== landing);

  const crumbs = [[S.home, localizedPath('/', lang)], [h1, localizedPath(path, lang)]];

  return (
    <div className="subpage-shell">
      <SiteHeader solid />
      <LandingLangSync lang={lang} path={path} />
      <main className="info-page land-page">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href={localizedPath('/', lang)}>{S.home}</Link><span>/</span>
          <Link href="/activities?cat=ski">{S.catalog}</Link><span>/</span>
          <span className="here">{h1}</span>
        </nav>

        <header className="land-head">
          <h1 className="info-title">{h1}</h1>
          {T.intro.map((p) => <p className="info-lead" key={p.slice(0, 40)}>{p}</p>)}
          <div className="land-cta">
            <Link className="book-btn land-book" href={tripHref}>{S.book}</Link>
            <WhatsAppButton variant="secondary" message={S.wa(F.name || h1)} className="land-wa" />
          </div>
        </header>

        {photos.length > 0 && (
          <div className="land-photos">
            {photos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt={S.photo(page.photo[lang], i + 1)} loading={i ? 'lazy' : 'eager'} decoding="async" />
            ))}
          </div>
        )}

        {F.ok && (F.summary || F.itinerary.length > 0) && (
          <section className="detail-block land-block" aria-labelledby="land-program">
            <h2 id="land-program">{S.program}</h2>
            {F.summary && <p className="lead trip-summary">{F.summary}</p>}
            {F.itinerary.length > 0 && (
              <ol className="itinerary">
                {F.itinerary.map(([title, text], i) => (
                  <li key={`${i}-${title}`}>
                    <span className="day">{label(i + 1)}</span>
                    <div><strong>{title}</strong><p>{text}</p></div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        <PriceTable F={F} S={S} lang={lang} />

        {F.ok && (F.included.length > 0 || F.excluded.length > 0) && (
          <section className="detail-block land-block" aria-labelledby="land-included">
            <h2 id="land-included">{S.included}</h2>
            <div className="included-grid">
              {F.included.map((x) => (
                <div className="inc-item yes" key={`y-${x.title}`}>
                  <span className="mark" aria-hidden="true">✓</span><div><strong>{x.title}</strong><span>{x.note}</span></div>
                </div>
              ))}
              {F.excluded.map((x) => (
                <div className="inc-item no" key={`n-${x.title}`}>
                  <span className="mark" aria-label={S.notIncluded}>×</span><div><strong>{x.title}</strong><span>{x.note}</span></div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="detail-block land-block" aria-labelledby="land-who">
          <h2 id="land-who">{S.who}</h2>
          {T.who.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
        </section>

        <section className="detail-block land-block" aria-labelledby="land-how">
          <h2 id="land-how">{S.how}</h2>
          <ol className="land-steps">
            {S.steps(F).map((s) => <li key={s.slice(0, 40)}>{s}</li>)}
          </ol>
          <p className="land-note">{S.waLead}</p>
          <div className="land-cta">
            <Link className="book-btn land-book" href={tripHref}>{S.book}</Link>
            <WhatsAppButton variant="secondary" message={S.wa(F.name || h1)} className="land-wa" />
          </div>
        </section>

        <section className="detail-block land-block" aria-labelledby="land-faq">
          <h2 id="land-faq">{S.faq}</h2>
          <div className="faq-list">
            {T.faq.map(([q, a]) => (
              <details className="faq-item" key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="detail-block land-block land-more" aria-labelledby="land-more">
          <h2 id="land-more">{S.more}</h2>
          <ul>
            {others.map((l) => (
              <li key={l.slug}><Link className="link-more" href={localizedPath(`/${l.slug}`, lang)}>{seoStrings[lang][`land.${l.slug}`]} →</Link></li>
            ))}
            <li><Link className="link-more" href="/activities?cat=ski">{S.allWinter} →</Link></li>
          </ul>
        </section>
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd(T.faq)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd(crumbs)) }} />
    </div>
  );
}
