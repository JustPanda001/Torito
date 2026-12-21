// Which categories can be booked right now. The team runs winter activities
// this season; everything else shows as unavailable. A single trip can also be
// closed from admin ("Booking closed"), e.g. while a guide is being found.
export const BOOKABLE_CATEGORIES = ['ski'];

/** True when customers may book or join the waitlist for this trip. */
export function isBookable(tour) {
  return Boolean(tour) && BOOKABLE_CATEGORIES.includes(tour.category) && tour.booking_closed !== true;
}

/**
 * True when the trip is open but arranged on WhatsApp (admin: "Book on WhatsApp
 * only"). The page stays normal; the booking button opens WhatsApp instead.
 */
export const whatsappOnly = (tour) => tour?.whatsapp_only === true;

/** True when the website itself may take a booking or a waitlist request. */
export const bookableOnline = (tour) => isBookable(tour) && !whatsappOnly(tour);
