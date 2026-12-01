// The one place the owner's WhatsApp Business number lives. Change it here.
// Messages only, no calls: never link it with tel:.
export const WHATSAPP_DIGITS = '995511456655';
export const WHATSAPP_DISPLAY = '+995 511 45 66 55';
export const WHATSAPP_E164 = '+995511456655';

// wa.me link with an optional prefilled message (already in the visitor's language).
export function whatsappUrl(text) {
  const base = `https://wa.me/${WHATSAPP_DIGITS}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
