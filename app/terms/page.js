'use client';

// terms page. All text lives in lib/strings/legal.js (en, ka, ru, zh).

import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { useT } from '@/lib/i18n';
import { freeCancelWindow } from '@/lib/cancelPolicy';

// Change the company name here (one place per page).
const COMPANY = 'MTANI';
const EMAIL = 'support@mtani.ge';
const ENTITY = {
  en: 'MTANI, Georgia. Email support@mtani.ge, WhatsApp +995 511 45 66 55.',
  ka: 'MTANI, საქართველო. ელფოსტა: support@mtani.ge, WhatsApp: +995 511 45 66 55.',
  ru: 'MTANI, Грузия. Эл. почта: support@mtani.ge, WhatsApp: +995 511 45 66 55.',
  zh: 'MTANI，格鲁吉亚。电子邮件 support@mtani.ge，WhatsApp +995 511 45 66 55。',
};
const RETENTION = {
  en: 'Booking data is kept as long as needed for the booking and as required by law.',
  ka: 'დაჯავშნის მონაცემები ინახება იმ ვადით, რაც საჭიროა დაჯავშნისთვის და რასაც კანონი მოითხოვს.',
  ru: 'Данные бронирования хранятся столько, сколько нужно для бронирования и требуется по закону.',
  zh: '预订数据会在预订所需以及法律要求的期限内保存。',
};
const LAW = {
  en: 'These terms are governed by the laws of Georgia, and any dispute is heard by the courts of Georgia.',
  ka: 'ამ პირობებზე გამოიყენება საქართველოს კანონმდებლობა, ხოლო დავას განიხილავს საქართველოს სასამართლო.',
  ru: 'К этим условиям применяется законодательство Грузии, а споры рассматриваются судами Грузии.',
  zh: '本条款适用格鲁吉亚法律，任何争议由格鲁吉亚法院管辖。',
};

const SECTIONS = 9;

export default function LegalPage() {
  const { t, lang } = useT();
  const fill = (s) => s
    .replaceAll('{company}', COMPANY)
    .replaceAll('{email}', EMAIL)
    .replaceAll('{entity}', ENTITY[lang] || ENTITY.en)
    .replaceAll('{retentionTodo}', RETENTION[lang] || RETENTION.en)
    .replaceAll('{law}', LAW[lang] || LAW.en)
    .replaceAll('{window}', freeCancelWindow(lang));
  const k = (id) => fill(t(`legal.terms.${id}`));

  return (
    <div className="subpage-shell">
      <SiteHeader solid />
      <main className="info-page">
        <section className="info-body">
          <span className="tag">{k('tag')}</span>
          <h1 className="info-title">{k('title')}</h1>
          <p className="info-lead">{k('lead')}</p>
          <p className="legal-updated">{t('legal.updated')}</p>

          {Array.from({ length: SECTIONS }, (_, i) => (
            <div className="legal-sec" key={i}>
              <h2>{k(`s${i + 1}h`)}</h2>
              {k(`s${i + 1}p`).split('\n\n').map((para, j) => <p key={j}>{para}</p>)}
            </div>
          ))}

          <div className="info-cta">
            <Link className="hot-btn" href="/">{t('legal.back')} <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
