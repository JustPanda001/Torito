'use client';

import { useT } from '@/lib/i18n';
import { whatsappUrl } from '@/lib/contact';

// "Chat on WhatsApp" link. `message` is a prefilled text key's value; when
// omitted the general greeting is used. `variant`: 'solid' | 'secondary' | 'footer'.
export default function WhatsAppButton({ message, label, variant = 'solid', className = '' }) {
  const { t } = useT();
  const text = message || t('contact.whatsappMsg');
  const cls = variant === 'footer' ? 'wa-footer' : `book-btn wa-btn${variant === 'secondary' ? ' secondary' : ''}`;
  return (
    <a className={`${cls} ${className}`.trim()} aria-label={variant === 'footer' ? 'WhatsApp' : undefined} href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer">
      <svg className="wa-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path fill="#25D366" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.86 9.86 0 0 0 12.04 2Zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.88 2.4 1 2.56c.12.17 1.74 2.65 4.21 3.72.59.25 1.05.4 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
      </svg>
      {variant !== 'footer' && <span>{label || t('contact.whatsappBtn')}</span>}
    </a>
  );
}
