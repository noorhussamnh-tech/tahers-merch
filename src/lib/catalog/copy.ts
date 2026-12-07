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
export const NAV: readonly { label: string; to: "/" | "/track"; hash?: string }[] = [
  { label: "THE NIGHT", to: "/", hash: "night" },
  { label: "TICKETS", to: "/", hash: "tickets" },
  { label: "FAQ", to: "/", hash: "faq" },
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
  remove: "REMOVE",
} as const;

/**
 * The event. Every Arabic line here is taken from the poster; nothing is
 * invented. Venue and doors time are not known yet -- when they are, set them
 * here and they appear on the page, the ticket card and the confirmation.
 *
 * The year is 2026: 26 December 2026 is a Saturday.
 */
export const EVENT = {
  title: "الحرب العالمية الثالثة",
  kicker: "ليلة كوميدية",
  occasion: "حفل إطلاق رواية «الحرب العالمية الثانية»",
  lineup: ["علاء يس", "طاهر المعتز بالله"] as const,
  dateLine: "السبت ٢٦ ديسمبر",
  /** ISO date for structured data and the countdown. Local Cairo time. */
  startDate: "2026-12-26",
  /** Null until confirmed. The page says "يُعلن قريبًا" in their place. */
  venue: null as string | null,
  doors: null as string | null,
  /** The line on the tape across Taher's mouth, on the poster. */
  tape: "مش كاتبه لأمي!",
  ticker: [
    "٢٦ ديسمبر",
    "ليلة كوميدية",
    "علاء يس × طاهر المعتز بالله",
    "حفل إطلاق رواية «الحرب العالمية الثانية»",
    "الأماكن محدودة",
  ] as const,
} as const;

export const TBA = "يُعلن قريبًا";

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
      "Your booking code (it starts with TC-) and the mobile number you booked with. One booking covers everyone on it, up to six people.",
  },
  {
    id: "where",
    question: "WHERE AND WHEN?",
    answer:
      "Saturday 26 December. The venue and doors time will be announced here and on Taher's Instagram, @taherelmoataz.",
  },
  {
    id: "pay",
    question: "HOW DO I PAY?",
    answer:
      "By card, through Paymob, or by InstaPay transfer. A card booking is confirmed the moment the payment goes through; an InstaPay booking once we have checked the transfer arrived.",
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

export const BRAND = {
  /** The wordmark. English everywhere, set in the heavy italic display face. */
  name: "Taher El Moataz",
} as const;
