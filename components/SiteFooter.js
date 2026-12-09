'use client';

import Link from 'next/link';
import { useT } from '@/lib/i18n';
import MtaniLogo from './MtaniLogo';
import WhatsAppButton from './WhatsAppButton';
import { WHATSAPP_DISPLAY } from '@/lib/contact';

export default function SiteFooter() {
  const { t } = useT();
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <MtaniLogo tagline className="footer-logo" />
          <p>{t('footer.tagline')}</p>
        </div>
        <div><h4>{t('footer.explore')}</h4>
          <Link href="/activities?cat=ski">{t('cat.ski')}</Link><Link href="/activities?cat=hiking">{t('cat.hiking')}</Link>
          <Link href="/activities?cat=camping">{t('cat.camping')}</Link><Link href="/activities?cat=mountaineering">{t('cat.mountaineering')}</Link>
        </div>
        <div><h4>{t('nav.info')}</h4>
          <Link href="/">{t('nav.home')}</Link><Link href="/about">{t('nav.about')}</Link>
          <Link href="/faq">{t('nav.faq')}</Link><Link href="/contact">{t('nav.contact')}</Link>
          <Link href="/terms">{t('legal.terms.tag')}</Link><Link href="/privacy">{t('legal.privacy.tag')}</Link>
          <a href="#cookie-settings" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new Event('cookie-settings')); }}>{t('consent.settings')}</a>
        </div>
        <div><h4>{t('nav.contact')}</h4>
          <a href="mailto:support@mtani.ge">support@mtani.ge</a>
          <span>{WHATSAPP_DISPLAY}</span>
          <div className="footer-social">
            <WhatsAppButton variant="footer" />
            <a href="https://www.instagram.com/mtani_georgia" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2.2c3.2 0 3.58 0 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s0 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58 0-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.21 15.58 2.2 15.2 2.2 12s0-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.21 8.8 2.2 12 2.2Zm0 4.65a5.15 5.15 0 1 0 0 10.3 5.15 5.15 0 0 0 0-10.3Zm0 8.5a3.35 3.35 0 1 1 0-6.7 3.35 3.35 0 0 1 0 6.7Zm5.35-9.9a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z"/></svg>
            </a>
            <a href="https://www.tiktok.com/@mtani_georgia" target="_blank" rel="noopener noreferrer" aria-label="TikTok" title="TikTok">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.6 2h-3.3v13.4a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.2a6.3 6.3 0 1 0 5.3 6.2V8.6a7.9 7.9 0 0 0 4.4 1.4V6.7a4.5 4.5 0 0 1-4.4-4.7Z"/></svg>
            </a>
          </div>
          <span>{t('footer.location')}</span>
        </div>
      </div>
    </footer>
  );
}
