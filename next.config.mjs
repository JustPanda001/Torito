// old landing URL -> the trip page that replaced it
const LANDING_REDIRECTS = {
  'ski-lessons-gudauri': 'gudauri-lessons',
  'ski-lessons-bakuriani': 'bakuriani-lessons',
  'paragliding-gudauri': 'gudauri-paragliding',
  'freeride-gudauri': 'gudauri-freeride',
  'ski-touring-svaneti': 'svaneti-ski-touring',
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The trip photos are plain files in /public and are already sized for the
  // layout, so the image optimiser is not doing anything useful here.
  images: { unoptimized: true },
  // The catalogue moved from /tours to /activities; old links and shared
  // trip URLs keep working.
  async redirects() {
    return [
      { source: '/tours', destination: '/activities', permanent: true },
      { source: '/tours/:slug', destination: '/activities/:slug', permanent: true },
      // The five winter service pages that used to be separate landing pages
      // now live on their trip pages, which are the pages Google ranks. The old
      // URLs (and their /ka, /ru and /zh copies) redirect for good, so links
      // and search results that still point at them keep working. Redirects in
      // next.config run before middleware.js, so the language prefix is matched
      // here: a /ru landing URL goes to the Russian trip URL, and so on.
      ...Object.entries(LANDING_REDIRECTS).flatMap(([from, trip]) => [
        { source: `/:lang(ka|ru|zh)/${from}`, destination: `/:lang/activities/${trip}`, permanent: true },
        { source: `/${from}`, destination: `/activities/${trip}`, permanent: true },
      ]),
    ];
  },
  // Security headers on every page (SEC-05). The Content-Security-Policy is
  // enforced since 2026-12-05 (it ran report-only first with no warnings); a
  // new outside script, frame or API must be added to the list below.
  async headers() {
    const csp = [
      "default-src 'self'",
      // the dev server (npm run dev) needs eval for hot reload; production never gets it
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"} https://accounts.google.com https://strava-embeds.com https://www.googletagmanager.com`,
      "style-src 'self' 'unsafe-inline' https://accounts.google.com",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.open-meteo.com https://archive-api.open-meteo.com https://photon.komoot.io https://accounts.google.com https://api.pwnedpasswords.com https://api.languagetool.org https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com",
      "frame-src https://accounts.google.com https://www.strava.com https://strava-embeds.com https://www.openstreetmap.org",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ');
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // nobody may show the site inside their own page (stops click tricks on /admin)
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        { key: 'Content-Security-Policy', value: csp },
      ],
    }];
  },
};

export default nextConfig;
