import { describe, expect, it } from "vitest";

import type { AdminOrder, DoorCard } from "./api";
import { confirmedRows, eventSheetCsv, whatsappLink, whatsappNumber } from "./event-sheet";

const card = (over: Partial<DoorCard>): DoorCard => ({
  orderNumber: "TC-AAAA1111",
  customerName: "Mona Ali",
  customerMobile: "01012345678",
  paymentMethod: "paymob",
  paymentStatus: "paid",
  fulfilmentStatus: "confirmed",
  isTicket: true,
  seats: 2,
  admitted: 0,
  firstAdmittedAt: null,
  lastAdmittedAt: null,
  ...over,
});

const order = (code: string, total: number): AdminOrder =>
  ({
    orderNumber: code,
    total,
    placedAt: "2026-12-12T10:00:00Z",
    paymentReference: null,
    paymobOrderId: "REF-1",
    paymobTransactionId: null,
  }) as unknown as AdminOrder;

describe("event-day sheet", () => {
  it("keeps only paid, not-cancelled bookings, sorted by name", () => {
    const rows = confirmedRows(
      [
        card({ orderNumber: "TC-B", customerName: "Zeina" }),
        card({ orderNumber: "TC-A", customerName: "Ahmed" }),
        card({ orderNumber: "TC-C", paymentStatus: "pending" }),
        card({ orderNumber: "TC-D", paymentStatus: "cancelled" }),
        card({ orderNumber: "TC-E", fulfilmentStatus: "cancelled" }),
      ],
      [order("TC-A", 60000), order("TC-B", 120000)],
    );
    expect(rows.map((r) => r.card.orderNumber)).toEqual(["TC-A", "TC-B"]);
  });

  it("writes totals, a ticket link and a WhatsApp link", () => {
    const csv = eventSheetCsv(confirmedRows([card({})], [order("TC-AAAA1111", 120000)]));
    expect(csv).toContain("https://tahers-merch.vercel.app/order/TC-AAAA1111");
    expect(csv).toContain("https://wa.me/201012345678?text=");
    expect(csv).toContain("1 bookings,2,1200");
    expect(csv).toContain("not recorded");
  });

  it("defuses a name that would run as a spreadsheet formula", () => {
    const csv = eventSheetCsv(confirmedRows([card({ customerName: "=HYPERLINK(1)" })], []));
    expect(csv).toContain("'=HYPERLINK(1)");
  });

  it("shows seen / saved once tracking exists", () => {
    const csv = eventSheetCsv(
      confirmedRows(
        [
          card({
            ticketSeenAt: "2026-12-18T10:00:00Z",
            ticketSavedAt: "2026-12-18T10:01:00Z",
            ticketSavedCount: 2,
          }),
          card({
            orderNumber: "TC-X",
            customerName: "Omar",
            ticketSeenAt: null,
            ticketSavedAt: null,
            ticketSavedCount: 0,
          }),
        ],
        [],
      ),
    );
    expect(csv).toContain("yes ×2");
    expect(csv).toMatch(/TC-X,2,,,,no,no/);
  });

  it("builds WhatsApp numbers only for Egyptian mobiles", () => {
    expect(whatsappNumber("010 1234 5678")).toBe("201012345678");
    expect(whatsappNumber("+201012345678")).toBe("201012345678");
    expect(whatsappNumber("12345")).toBeNull();
    const link = whatsappLink(card({}));
    expect(decodeURIComponent(link)).toContain("رقم الحجز: TC-AAAA1111");
  });
});
