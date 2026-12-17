/**
 * The event-day sheet: every CONFIRMED booking, one row each, for the door.
 *
 * Opens in Google Sheets or Excel. Beyond who-and-how-many it carries what
 * the organisers need in the week before the night:
 *
 *   · whether the buyer ever opened / saved their ticket on the site (InstaPay
 *     buyers often close the payment page and never see their QR), and
 *   · a WhatsApp link per buyer that opens a chat with their ticket link
 *     already written, so the ones who never got it can be sent it in a tap.
 *
 * Plus blank "Arrived" and "Notes" columns for a printed copy at the door.
 */
import { escapeCsvField } from "./csv";
import type { AdminOrder, DoorCard } from "./api";
import { EVENT } from "@/lib/catalog/copy";
import { piastresToPounds } from "@/lib/domain/money";

const SITE = "https://tahers-merch.vercel.app";

export const EVENT_SHEET_HEADERS = [
  "#",
  "Name",
  "Mobile",
  "Booking code",
  "Seats",
  "Paid (EGP)",
  "Payment reference",
  "Booked on",
  "Opened ticket on site",
  "Saved ticket",
  "Ticket link",
  "Send ticket on WhatsApp",
  "Admitted so far",
  "Arrived ✓",
  "Notes",
] as const;

/** A buyer's field can start with = + - @ ; a spreadsheet would run it as a formula. */
function safe(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/** 01012345678 -> 201012345678 (the form wa.me wants). Null if it is not an Egyptian mobile. */
export function whatsappNumber(mobile: string): string | null {
  const digits = mobile.replace(/\D/g, "");
  if (/^01\d{9}$/.test(digits)) return `2${digits}`;
  if (/^201\d{9}$/.test(digits)) return digits;
  return null;
}

export function ticketLink(orderNumber: string): string {
  return `${SITE}/order/${encodeURIComponent(orderNumber)}`;
}

export function whatsappLink(card: {
  customerName: string;
  customerMobile: string;
  orderNumber: string;
}): string {
  const number = whatsappNumber(card.customerMobile);
  if (!number) return "";
  const first = card.customerName.trim().split(/\s+/)[0] ?? "";
  const text = [
    `أهلًا ${first} 👋`,
    `تذكرتك لـ«${EVENT.title}» جاهزة:`,
    `${EVENT.dateLine} · ${EVENT.timeLine} · ${EVENT.venue}`,
    "",
    `افتح الرابط واحفظ التذكرة (QR) على موبايلك:`,
    ticketLink(card.orderNumber),
    "",
    `رقم الحجز: ${card.orderNumber}`,
    "",
    `— فريق تنظيم «${EVENT.title}» · طاهر المعتز بالله`,
  ].join("\n");
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

function cairoDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function yesNo(at: string | null | undefined, recorded: boolean): string {
  if (at) return `yes (${cairoDate(at)})`;
  return recorded ? "no" : "not recorded";
}

export interface EventSheetRow {
  readonly card: DoorCard;
  readonly order: AdminOrder | undefined;
}

/** Confirmed = paid and not cancelled. Sorted by name, as a door list is read. */
export function confirmedRows(
  cards: readonly DoorCard[],
  orders: readonly AdminOrder[],
): EventSheetRow[] {
  const byCode = new Map(orders.map((order) => [order.orderNumber, order]));
  return cards
    .filter((card) => card.paymentStatus === "paid" && card.fulfilmentStatus !== "cancelled")
    .map((card) => ({ card, order: byCode.get(card.orderNumber) }))
    .sort((a, b) => a.card.customerName.localeCompare(b.card.customerName, "ar"));
}

export function eventSheetCsv(rows: readonly EventSheetRow[]): string {
  // Seen/saved tracking exists only once migration 0015 has run.
  const tracking = rows.some(({ card }) => card.ticketSavedCount !== undefined);
  const lines = [EVENT_SHEET_HEADERS.map(escapeCsvField).join(",")];

  rows.forEach(({ card, order }, index) => {
    const reference =
      order?.paymentReference ?? order?.paymobOrderId ?? order?.paymobTransactionId ?? "";
    const saved =
      card.ticketSavedAt && card.ticketSavedCount
        ? `yes ×${card.ticketSavedCount} (${cairoDate(card.ticketSavedAt)})`
        : yesNo(null, tracking);
    lines.push(
      [
        index + 1,
        safe(card.customerName),
        // Kept as text so the leading 0 survives.
        `'${card.customerMobile}`,
        card.orderNumber,
        card.seats,
        order ? piastresToPounds(order.total) : "",
        safe(reference),
        cairoDate(order?.placedAt),
        yesNo(card.ticketSeenAt, tracking),
        saved,
        ticketLink(card.orderNumber),
        whatsappLink(card),
        card.admitted,
        "",
        "",
      ]
        .map(escapeCsvField)
        .join(","),
    );
  });

  const seats = rows.reduce((sum, { card }) => sum + card.seats, 0);
  const paid = rows.reduce((sum, { order }) => sum + (order?.total ?? 0), 0);
  lines.push("");
  lines.push(
    ["", "TOTAL", "", `${rows.length} bookings`, seats, piastresToPounds(paid)]
      .map(escapeCsvField)
      .join(","),
  );
  return lines.join("\r\n");
}

export function downloadEventSheet(rows: readonly EventSheetRow[], now: Date = new Date()): void {
  const blob = new Blob(["\uFEFF" + eventSheetCsv(rows)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `event-day-guests-${now.toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
