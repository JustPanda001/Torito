import { pageMetadata, jsonLd, faqJsonLd } from '@/lib/seo';
import pagesStrings from '@/lib/strings/pages';
import { freeCancelWindow } from '@/lib/cancelPolicy';

export const metadata = pageMetadata('FAQ', 'Answers to common questions about booking, gear, safety, weather and payments with MTANI.', '/faq');

// The same questions and answers the page shows (app/faq/page.js), in English
// since /faq has one URL, as FAQPage structured data. Keep FAQ_COUNT in step
// with the page.
const FAQ_COUNT = 8;
const en = pagesStrings.en;
const FAQ_PAIRS = Array.from({ length: FAQ_COUNT }, (_, i) => [en[`faq.q${i + 1}`], en[`faq.a${i + 1}`]])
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
