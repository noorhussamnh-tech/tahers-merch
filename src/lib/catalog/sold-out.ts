/** The sold-out wording, Egyptian Arabic. */

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)] ?? d);

export const SOLD_OUT = {
  title: "التذاكر خلصت.",
  line: "نشوفكم المقابلة الجاية.",
} as const;

/** Seats held by buyers who are paying right now; back on sale if unpaid. */
export function heldTitle(held: number): string {
  if (held <= 1) return "آخر تذكرة محجوزة مؤقتًا";
  if (held === 2) return "آخر تذكرتين محجوزين مؤقتًا";
  if (held <= 10) return `آخر ${toArabicDigits(held)} تذاكر محجوزة مؤقتًا`;
  return `آخر ${toArabicDigits(held)} تذكرة محجوزة مؤقتًا`;
}

export const HELD_LINE = "جرب تاني كمان ربع ساعة بالظبط";
