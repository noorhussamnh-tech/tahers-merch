/**
 * Site copy.
 *
 * Two languages with one rule, from the brief: anything a customer *operates*
 * is English -- navigation, buttons, form labels, statuses -- and anything a
 * customer *reads* is Arabic. Keeping both here means the Arabic can be
 * proofread in one pass, and means no component invents a phrase of its own.
 *
 * Nothing in this file may be edited to add a joke, a tagline, or a line
 * attributed to Taher that he did not say.
 */

/**
 * Header navigation. English, never translated.
 */
export const NAV: readonly { label: string; to: "/" | "/about"; hash?: string }[] = [
  { label: "THE NIGHT", to: "/", hash: "night" },
  { label: "TICKETS", to: "/", hash: "tickets" },
  { label: "FAQ", to: "/", hash: "faq" },
  { label: "ABOUT TAHER", to: "/about" },
];

/** English functional labels. */
export const UI = {
  getTickets: "GET TICKETS",
  bookNow: "BOOK NOW",
  checkout: "CHECKOUT",
  continueShopping: "BACK TO THE EVENT",
  apply: "APPLY",
  placeOrder: "CONFIRM BOOKING",
  tryAgain: "TRY AGAIN",
  trackOrder: "FIND MY BOOKING",
  soldOut: "SOLD OUT",
  soldOutAr: "التذاكر خلصت",
  heldAr: "التذاكر خلصت حاليًا",
  heldNote:
    "A few seats are being paid for right now. If a payment does not go through, they come back on sale within 15 minutes: check again shortly.",
  remove: "REMOVE",
} as const;

/**
 * The event. The Arabic lines come from the poster and from the organisers
 * (time, venue, and the meet-and-greet and signing). Change a fact here and
 * it changes on the page, the ticket card, the confirmation and the
 * structured data together.
 *
 * The year is 2026: 26 December 2026 is a Saturday.
 */
export const EVENT = {
  title: "الحرب العالمية الثالثة",
  kicker: "ليلة كوميدية",
  occasion: "حفل إطلاق رواية «الحرب العالمية الثانية»",
  lineup: ["علاء يس", "طاهر المعتز بالله"] as const,
  dateLine: "السبت ٢٦ ديسمبر",
  /** ISO start, Cairo time (UTC+2), for structured data. */
  startDate: "2026-12-26T19:00:00+02:00",
  timeLine: "٧ مساءً",
  venue: "Kamelizer - District 5",
  /** Opens the venue in Google Maps (the app on a phone). */
  venueUrl:
    "https://www.google.com/maps/search/?api=1&query=Kamelizer%2C%20District%205%2C%20New%20Cairo",
  /** What happens on the night, in order. Shown in "The night". */
  programme: [
    { title: "ليلة كوميدية", detail: "علاء يس × طاهر المعتز بالله" },
    { title: "لقاء مع الكاتب", detail: "Meet & Greet مع طاهر المعتز بالله" },
    { title: "توقيع الرواية", detail: "توقيع رواية «الحرب العالمية الثانية»" },
  ] as const,
  /** The line on the tape across Taher's mouth, on the poster. */
  tape: "مش كاتبه لأمي!",
  ticker: [
    "٢٦ ديسمبر",
    "ليلة كوميدية",
    "علاء يس × طاهر المعتز بالله",
    "حفل إطلاق رواية «الحرب العالمية الثانية»",
    "لقاء مع الكاتب وتوقيع الرواية",
    "Kamelizer - District 5 · ٧ مساءً",
    "الأماكن محدودة",
  ] as const,
} as const;

/**
 * FAQ. English, so the section reads left to right.
 *
 * Each answer is a commitment a customer will hold the organisers to. The
 * refund answer in particular is a business decision: change it here AND in
 * the terms checkbox on the checkout and src/routes/privacy.tsx together.
 */
export const FAQ = [
  {
    id: "door",
    question: "WHAT DO I SHOW AT THE DOOR?",
    answer:
      "Your QR ticket, which appears on screen as soon as you pay. Screenshot it, or find it again any time under Find my booking. One booking covers everyone on it, up to six people. If your phone is dead, give us the mobile number you booked with.",
  },
  {
    id: "where",
    question: "WHERE AND WHEN?",
    answer:
      "Saturday 26 December at 7 PM, at Kamelizer, District 5. Tap the venue on this page to open it in Google Maps.",
  },
  {
    id: "pay",
    question: "HOW DO I PAY?",
    answer:
      "Online only, by InstaPay, on our payment provider's secure page. Your payment is confirmed once the transfer is matched, which can take a few minutes; your QR ticket then appears on your booking page and under Find my booking. There is no payment at the door.",
  },
  {
    id: "refund",
    question: "CAN I GET A REFUND?",
    answer: "Tickets are non-refundable.",
  },
] as const;

/** Empty checkout state. */
export const CART_EMPTY = {
  heading: "No tickets selected yet.",
  action: UI.getTickets,
} as const;

/**
 * The name, written the way it is printed on his book covers: Arabic first,
 * in full -- طاهر المعتز بالله -- with the English transliteration under it.
 * Never shortened to "Taher El Moataz": "El Moataz Bellah" is one name.
 */
export const BRAND = {
  nameAr: "طاهر المعتز بالله",
  name: "Taher El Moataz Bellah",
} as const;

/** Every tab reads "<page> | طاهر المعتز بالله". */
export function pageTitle(page: string): string {
  return `${page} | ${BRAND.nameAr}`;
}
