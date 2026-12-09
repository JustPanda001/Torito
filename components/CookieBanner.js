'use client';

// Asks once for consent to analytics cookies. Google Analytics starts in
// consent mode "denied" (see app/layout.js): it sends cookieless pings until
// the visitor accepts, so visits are still counted roughly either way.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useT } from '@/lib/i18n';

export const CONSENT_KEY = 'cookie-consent';

export default function CookieBanner() {
  const { t } = useT();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) setShow(true);
    } catch {
      // storage blocked: nothing can be remembered, so don't nag
    }
    // footer "Cookie settings" link reopens the banner so a choice can be changed
    const reopen = () => setShow(true);
    window.addEventListener('cookie-settings', reopen);
    return () => window.removeEventListener('cookie-settings', reopen);
  }, []);

  const choose = (value) => {
    try { localStorage.setItem(CONSENT_KEY, value); } catch {}
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', { analytics_storage: value });
    }
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="cookie-banner" role="dialog" aria-live="polite" aria-label={t('consent.more')}>
      <p>
        {t('consent.text')} <Link href="/privacy">{t('consent.more')}</Link>
      </p>
      <div className="cookie-actions">
        <button type="button" className="cookie-btn cookie-btn--ghost" onClick={() => choose('denied')}>{t('consent.decline')}</button>
        <button type="button" className="cookie-btn" onClick={() => choose('granted')}>{t('consent.accept')}</button>
      </div>
    </div>
  );
}
