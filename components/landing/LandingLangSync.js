'use client';

// A landing page's text comes from the server in the URL's language. When a
// visitor whose chosen language is Russian (saved, or their browser's) opens
// the English URL, send them to the Russian copy instead of showing English
// text inside a Russian header. Search engine crawlers have no saved choice
// and an English browser, so they stay on the URL they asked for.

import { useEffect } from 'react';
import { useT } from '@/lib/i18n';
import { localizedPath } from '@/lib/locale';

export default function LandingLangSync({ lang, path }) {
  const { lang: chosen } = useT();
  useEffect(() => {
    if (chosen === lang) return;
    const target = localizedPath(path, chosen);
    if (target !== window.location.pathname) window.location.replace(target + window.location.search);
  }, [chosen, lang, path]);
  return null;
}
