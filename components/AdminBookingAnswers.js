'use client';

// Admin bookings: the rest of what a booking row stores, beside the columns the
// card already shows — every answer to the trip's own booking questions, the
// kit the customer ticked as "I will bring it", and a pending auto-confirm.
// Admin pages are English-only. Renders <div><dt/><dd/></div> rows, so it sits
// inside the card's existing <dl className="ab-meta">.

// answers the card already shows in its "Wanted" line
const SHOWN_ELSEWHERE = new Set(['End date']);

const when = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
};

export default function AdminBookingAnswers({ booking }) {
  const answers = booking?.answers && typeof booking.answers === 'object' && !Array.isArray(booking.answers)
    ? Object.entries(booking.answers).filter(([label, value]) => !SHOWN_ELSEWHERE.has(label) && String(value ?? '').trim() !== '')
    : [];
  const items = Array.isArray(booking?.confirmed_items) ? booking.confirmed_items.filter(Boolean) : [];
  const autoAt = booking?.status === 'new' && booking?.auto_confirm_at ? when(booking.auto_confirm_at) : '';

  if (!answers.length && !items.length && !autoAt) return null;
  return (
    <>
      {answers.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{String(value)}</dd></div>
      ))}
      {items.length > 0 && (
        <div><dt>Will bring</dt><dd>{items.join(', ')}</dd></div>
      )}
      {autoAt && (
        <div><dt>Auto-confirm</dt><dd>{autoAt}</dd></div>
      )}
    </>
  );
}
