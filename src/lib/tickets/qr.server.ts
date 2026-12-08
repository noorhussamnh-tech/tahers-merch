/**
 * Ticket QR codes. SERVER ONLY: the signing secret never reaches a browser.
 *
 * The secret is TICKET_SIGNING_SECRET when set, otherwise it is derived from
 * the Supabase service-role key, which every deployment already has and keeps
 * secret. Rotating either one invalidates every QR already issued, so do not
 * change them between sales opening and the night.
 */
import QRCode from "qrcode";

import { signTicket, verifyTicket } from "./signature";

function secret(): string {
  return (
    process.env["TICKET_SIGNING_SECRET"] ||
    (process.env["SUPABASE_SERVICE_ROLE_KEY"]
      ? `derived:${process.env["SUPABASE_SERVICE_ROLE_KEY"]}`
      : "")
  );
}

export function ticketSigningConfigured(): boolean {
  return secret() !== "";
}

/** The QR for a booking, as SVG markup. Null when signing is not configured. */
export async function ticketQrSvg(orderNumber: string): Promise<string | null> {
  if (!ticketSigningConfigured()) return null;
  const payload = await signTicket(secret(), orderNumber);
  return QRCode.toString(payload, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: "#17130f", light: "#00000000" },
  });
}

/**
 * The same QR as a PNG, for email: most mail apps will not show SVG. Black on
 * white with a quiet zone, large enough to scan off a phone screen.
 */
export async function ticketQrPng(orderNumber: string): Promise<Buffer | null> {
  if (!ticketSigningConfigured()) return null;
  const payload = await signTicket(secret(), orderNumber);
  return QRCode.toBuffer(payload, {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 480,
    color: { dark: "#0c0606", light: "#ffffff" },
  });
}

export function verifyTicketPayload(payload: string): Promise<string | null> {
  return verifyTicket(secret(), payload);
}

/**
 * Whether a booking should carry a QR: a paid, live ticket booking. An unpaid
 * booking never holds anything that looks like a valid ticket.
 */
export function qrEligible(order: {
  paymentStatus: string;
  fulfilmentStatus: string;
  lines: readonly { slug?: string }[];
}): boolean {
  return (
    order.paymentStatus === "paid" &&
    order.fulfilmentStatus !== "cancelled" &&
    order.lines.some((line) => line.slug === "launch-ticket")
  );
}
