import { pageMetadata, jsonLd, faqJsonLd } from '@/lib/seo';
import pagesStrings from '@/lib/strings/pages';
import { freeCancelWindow } from '@/lib/cancelPolicy';
import { FAQ_GROUPS } from '@/lib/faqGroups';

export const metadata = pageMetadata('FAQ', 'Answers to common questions about booking, gear, safety, weather and payments with MTANI.', '/faq');

// The same questions and answers the page shows (app/faq/page.js), in English
// since /faq has one URL, as FAQPage structured data. Questions come from
// FAQ_GROUPS, the same list the page renders.
const en = pagesStrings.en;
const FAQ_PAIRS = FAQ_GROUPS.flatMap((g) => g.ids).map((n) => [en[`faq.q${n}`], en[`faq.a${n}`]])
  .filter(([q, a]) => q && a)
  .map(([q, a]) => [q, a.replaceAll('{window}', freeCancelWindow('en'))]);

export default function Layout({ children }) {
  return (
    <>
      {children}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd(FAQ_PAIRS)) }} />
    </>
  );
}
