'use client';

// Frequently asked questions. Placeholder answers — the owner will edit them.

import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { useT } from '@/lib/i18n';
import { freeCancelWindow } from '@/lib/cancelPolicy';

import { FAQ_GROUPS } from '@/lib/faqGroups';
// question n lives at faq.q<n>, its answer at faq.a<n>; topics in lib/faqGroups.js

export default function FaqPage() {
  const { t, lang } = useT();
  return (
    <div className="subpage-shell">
      <SiteHeader solid />
      <main className="info-page">
        <section className="info-body">
          <span className="tag">{t('faq.tag')}</span>
          <h1 className="info-title">{t('faq.title')}</h1>
          <p className="info-lead">{t('faq.lead')}</p>

          {FAQ_GROUPS.map((g) => (
            <section className="faq-group" key={g.title}>
              <h2 className="faq-group-title">{t(g.title)}</h2>
              <div className="faq-list">
                {g.ids.map((n) => (
                  <details className="faq-item" key={n}>
                    <summary>{t(`faq.q${n}`)}</summary>
                    <p>{t(`faq.a${n}`, { window: freeCancelWindow(lang) })}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}

          <div className="info-cta">
            <Link className="hot-btn" href="/contact">{t('faq.still')} <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
