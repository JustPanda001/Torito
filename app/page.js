// Home page, served at / and (through middleware.js) at /ka, /ru and /zh.
// The server side only picks the Google title, description, canonical URL and
// hreflang alternates for the language; the page itself is components/HomeView.

import { headers } from 'next/headers';
import HomeView from '@/components/HomeView';
import { homeMetadata } from '@/lib/seo';
import { LANG_HEADER, prefixLang } from '@/lib/locale';

export async function generateMetadata() {
  const lang = prefixLang((await headers()).get(LANG_HEADER)) ?? 'en';
  return homeMetadata(lang);
}

export default function HomePage() {
  return <HomeView />;
}
