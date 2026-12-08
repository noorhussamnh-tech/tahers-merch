import { afterEach, describe, expect, it, vi } from "vitest";

import { customerSchema } from "@/lib/domain/validation";
import { bookingUrl, buildTicketEmail } from "./ticket-email.server";
import { ticketQrPng, verifyTicketPayload } from "@/lib/tickets/qr.server";
import jsQR from "jsqr";
// pngjs ships with qrcode but has no types of its own.
// @ts-expect-error -- untyped transitive dependency, used only to decode in this test
import { PNG } from "pngjs";

describe("ticket email", () => {
  const email = buildTicketEmail({
    orderNumber: "TC-AB12CD34",
    customerName: "Mona Ali",
    seats: 3,
  });

  it("names the booking in the subject and greets by first name", () => {
    expect(email.subject).toContain("TC-AB12CD34");
    expect(email.html).toContain("Hi Mona,");
    expect(email.html).toContain("Admits 3 people");
  });

  it("shows the QR inline and links back to the booking page", () => {
    expect(email.html).toContain('src="cid:ticket-qr"');
    expect(email.html).toContain(bookingUrl("TC-AB12CD34"));
    expect(email.text).toContain(bookingUrl("TC-AB12CD34"));
  });

  it("escapes what the customer typed", () => {
    const hostile = buildTicketEmail({
      orderNumber: "TC-AB12CD34",
      customerName: '<img src=x onerror="alert(1)">',
      seats: 1,
    });
    expect(hostile.html).not.toContain("<img src=x");
    expect(hostile.html).toContain("Admits 1 person");
  });
});

describe("ticket QR as PNG", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("scans back to a genuine ticket for that booking", async () => {
    vi.stubEnv("TICKET_SIGNING_SECRET", "test-secret-for-png");
    const png = await ticketQrPng("TC-AB12CD34");
    expect(png).not.toBeNull();
    const image = (
      PNG as { sync: { read(b: Buffer): { data: Buffer; width: number; height: number } } }
    ).sync.read(png!);
    const scanned = jsQR(new Uint8ClampedArray(image.data), image.width, image.height);
    expect(scanned).not.toBeNull();
    expect(await verifyTicketPayload(scanned!.data)).toBe("TC-AB12CD34");
  });

  it("is not issued without a signing secret", async () => {
    vi.stubEnv("TICKET_SIGNING_SECRET", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(await ticketQrPng("TC-AB12CD34")).toBeNull();
  });
});

describe("checkout email", () => {
  const base = { fullName: "Mona Ali", mobile: "01012345678" };

  it("is required, because the ticket is sent there", () => {
    expect(customerSchema.safeParse({ ...base, email: "" }).success).toBe(false);
    expect(customerSchema.safeParse(base).success).toBe(false);
  });

  it("accepts a valid address", () => {
    const parsed = customerSchema.safeParse({ ...base, email: " mona@example.com " });
    expect(parsed.success && parsed.data.email).toBe("mona@example.com");
  });
});
