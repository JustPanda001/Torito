import './globals.css';
import './styles/header.css';
import './styles/chat.css';
import './styles/catalog.css';
import './styles/footer.css';
import './styles/reviews.css';
import './styles/booking.css';
import './styles/trip.css';
import './styles/contrast.css';
import './styles/layout.css';
import './styles/admin.css';
import './styles/palette.css';
import './styles/seo.css';
import { headers } from 'next/headers';
import { Noto_Sans_Georgian } from 'next/font/google';
import OfflineBanner from '@/components/OfflineBanner';
import AccountPrompt from '@/components/AccountPrompt';
import ChatWidget from '@/components/ChatWidget';
import CookieBanner from '@/components/CookieBanner';
import { LanguageProvider } from '@/lib/i18n';
import { FavoritesProvider } from '@/lib/favorites';
import { RatingsProvider } from '@/lib/ratings';
import { SITE_URL, SITE_NAME, SITE_TITLE, SITE_DESCRIPTION, OG_IMAGE, ORGANIZATION_JSON_LD, jsonLd } from '@/lib/seo';
import { HTML_LANG, LANG_HEADER, prefixLang } from '@/lib/locale';

// Georgian letters only: the font's @font-face carries the Georgian unicode-range,
// so Latin and Cyrillic text keeps the fonts it had. No size-adjusted fallback
// face either, as that one would have no range and replace them.
const georgian = Noto_Sans_Georgian({
  subsets: ['georgian'],
  weight: 'variable',
  display: 'swap',
  variable: '--font-georgian',
  adjustFontFallback: false,
  preload: false,
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: '%s · MTANI' },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  // no site-wide canonical: each indexable page sets its own (a '/' here was
  // inherited by every page that did not)
  icons: {
    icon: [
      { url: '/assets/mtani-favicon.png?v=7', sizes: '64x64', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: '/',
    locale: 'en_US',
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: 'MTANI — ski, hikes, camping and climbs in Georgia' }],
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESCRIPTION, images: [OG_IMAGE] },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  // lets the phone chat sheet pad itself clear of the iPhone home bar
  viewportFit: 'cover',
};

// Runs before the first paint, so a dark-theme visitor never sees a white
// flash. It cannot be a component: React renders too late for that.
// First-time visitors always start in light mode, whatever their device uses;
// dark is only applied once they have picked it with the toggle.
const THEME_SCRIPT = `
(function(){
  try {
    if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  } catch (e) {}
})();`;

const GA_ID = 'G-56EE4GS6VN';
const GA_SCRIPT = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
// consent mode: no analytics cookies until the visitor accepts (CookieBanner)
gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
try { if (localStorage.getItem('cookie-consent') === 'granted') gtag('consent', 'update', { analytics_storage: 'granted' }); } catch (e) {}
gtag('js', new Date());
gtag('config', '${GA_ID}');`;

export default async function RootLayout({ children }) {
  // /ka, /ru and /zh URLs (middleware.js): the language is known on the
  // server, so <html lang> and the first paint are already right
  const urlLang = prefixLang((await headers()).get(LANG_HEADER));
  return (
    <html lang={HTML_LANG[urlLang ?? 'en']} className={`js ${georgian.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ORGANIZATION_JSON_LD) }} />
        {/* Google Analytics 4 (property "MTANI") */}
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
        <script dangerouslySetInnerHTML={{ __html: GA_SCRIPT }} />
      </head>
      {/*
        Browser extensions (ColorZilla, Grammarly and friends) add attributes to
        <body> before React hydrates, which React then reports as a mismatch.
        Nothing we render differs between server and client, so silence it here
        rather than chasing an error the page cannot cause.
      */}
      <body suppressHydrationWarning>
        <LanguageProvider urlLang={urlLang}>
          <FavoritesProvider>
            <RatingsProvider>
              {children}
              <ChatWidget />
              <AccountPrompt />
              <OfflineBanner />
              <CookieBanner />
            </RatingsProvider>
          </FavoritesProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
