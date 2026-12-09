/**
 * The buyer's ticket, by email. SERVER ONLY.
 *
 * Sent once a booking is paid: the signed QR (the same one /order/<code>
 * shows), the night's details, and a link back to the booking page. Sent over
 * Resend, like the organisers' notification.
 *
 * DELIVERY NEEDS A DOMAIN. Until a domain is verified in Resend and RESEND_FROM
 * is set to an address on it, Resend only delivers to the account owner's own
 * inbox; every other buyer's email is refused (and logged). The QR is still on
 * the booking page either way, so nobody loses their ticket over it.
 *
 * Once per booking: `tc_orders.ticket_emailed_at` is claimed before sending,
 * so a payment callback delivered three times sends one email. If the send
 * fails, the claim is released so a later callback, or the admin's "Email
 * ticket" button, can try again.
 *
 * Never throws: an email problem must not turn a paid booking into an error.
 */
import { EVENT } from "@/lib/catalog/copy";
import { SITE_ORIGIN } from "@/lib/seo/structured-data";
import { getServiceClient } from "@/lib/supabase/service.server";
import { qrEligible, ticketQrPng } from "@/lib/tickets/qr.server";

export interface TicketEmail {
  readonly orderNumber: string;
  readonly customerName: string;
  readonly seats: number;
}

export type TicketEmailResult =
  "sent" | "already_sent" | "no_email" | "not_eligible" | "not_configured" | "not_found" | "failed";

const QR_CID = "ticket-qr";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function bookingUrl(orderNumber: string): string {
  return `${SITE_ORIGIN}/order/${encodeURIComponent(orderNumber)}`;
}

/**
 * The email itself. Inline styles and tables only: email clients strip
 * stylesheets and most of them cannot show SVG, so the QR arrives as an
 * inline PNG (cid:) and the fonts fall back to Arial where Poppins is absent.
 */
export function buildTicketEmail(ticket: TicketEmail): {
  subject: string;
  html: string;
  text: string;
} {
  const name = escapeHtml(ticket.customerName.split(/\s+/)[0] || ticket.customerName);
  const code = escapeHtml(ticket.orderNumber);
  const url = bookingUrl(ticket.orderNumber);
  const seats = ticket.seats === 1 ? "1 person" : `${ticket.seats} people`;
  const sans = "'Poppins','Helvetica Neue',Arial,sans-serif";
  const arabic = "'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif";

  const detail = (label: string, value: string, rtl = false) =>
    `<tr>
       <td style="padding:12px 0;border-top:1px solid #e3d9d2;font-family:${sans};font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#706260;width:110px;vertical-align:top;">${label}</td>
       <td style="padding:12px 0;border-top:1px solid #e3d9d2;font-family:${rtl ? arabic : sans};font-size:15px;color:#0c0606;${rtl ? "direction:rtl;text-align:right;" : ""}">${value}</td>
     </tr>`;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>Your ticket</title></head>
<body style="margin:0;padding:0;background:#f2eae4;">
  <div style="display:none;max-height:0;overflow:hidden;">Your ticket for ${escapeHtml(EVENT.title)}, ${code}. Show the QR at the door.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2eae4;">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf7f4;border:1px solid #e3d9d2;">
        <tr><td style="background:#0c0606;padding:22px 28px;">
          <div style="font-family:${sans};font-size:15px;color:#f2eae4;"><b style="font-weight:700;">Taher</b> <span style="font-weight:300;">El Moataz Bellah</span></div>
        </td></tr>
        <tr><td style="padding:0;background:#0c0606;">
          <img src="${SITE_ORIGIN}/images/email/poster-640.jpg" width="520" alt="${escapeHtml(EVENT.title)}: ${escapeHtml(EVENT.lineup.join(" × "))}" style="display:block;width:100%;max-width:520px;height:auto;border:0;">
        </td></tr>
        <tr><td style="background:#9e1620;padding:16px 28px;direction:rtl;text-align:right;">
          <div style="font-family:${arabic};font-size:15px;font-weight:700;color:#ffffff;">${escapeHtml(EVENT.kicker)} · ${escapeHtml(EVENT.occasion)}</div>
        </td></tr>
        <tr><td style="padding:28px 28px 8px;font-family:${sans};font-size:15px;line-height:1.6;color:#0c0606;">
          Hi ${name}, you're in. This is your ticket. Show the QR at the door; one code admits everyone on the booking.
        </td></tr>
        <tr><td align="center" style="padding:20px 28px 8px;">
          <img src="cid:${QR_CID}" width="240" height="240" alt="Ticket QR code for ${code}" style="display:block;width:240px;height:240px;border:10px solid #ffffff;background:#ffffff;">
          <div style="font-family:${sans};font-size:13px;letter-spacing:.16em;color:#0c0606;margin-top:12px;"><b>${code}</b></div>
          <div style="font-family:${sans};font-size:12px;color:#706260;margin-top:4px;">Admits ${seats}</div>
        </td></tr>
        <tr><td style="padding:20px 28px 4px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${detail("Date", `${escapeHtml(EVENT.dateLine)} · ${escapeHtml(EVENT.timeLine)}`, true)}
            ${detail("Venue", `<a href="${EVENT.venueUrl}" style="color:#9e1620;">${escapeHtml(EVENT.venue)}</a>`)}
            ${detail("Booking", code)}
          </table>
        </td></tr>
        <tr><td align="center" style="padding:24px 28px 30px;">
          <a href="${url}" style="display:inline-block;background:#9e1620;color:#ffffff;font-family:${sans};font-size:12px;letter-spacing:.16em;text-transform:uppercase;text-decoration:none;padding:14px 26px;">Open my booking</a>
          <div style="font-family:${sans};font-size:12px;line-height:1.6;color:#706260;margin-top:16px;">
            Can't see the QR? Open your booking page; it is there too.<br>Please don't share this code: it is checked once at the door.
          </div>
        </td></tr>
      </table>
      <div style="font-family:${sans};font-size:11px;color:#706260;margin-top:14px;">${SITE_ORIGIN.replace("https://", "")}</div>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    `Hi ${ticket.customerName}, you're in.`,
    "",
    `${EVENT.title}: ${EVENT.occasion}`,
    `${EVENT.dateLine}, ${EVENT.timeLine}, ${EVENT.venue}`,
    `Booking ${ticket.orderNumber}, admits ${seats}.`,
    "",
    `Your QR ticket is attached and on your booking page: ${url}`,
    "Show it at the door. Please don't share it: it is checked once.",
  ].join("\n");

  return { subject: `Your ticket: ${EVENT.title}, ${ticket.orderNumber}`, html, text };
}

export function ticketEmailConfigured(): boolean {
  return Boolean(process.env["RESEND_API_KEY"]);
}

interface OrderRow {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string | null;
  payment_status: string;
  fulfilment_status: string;
  ticket_emailed_at: string | null;
  tc_order_items: { slug: string; quantity: number }[];
}

/**
 * Emails a paid booking its ticket. `force` re-sends even if it already went
 * (the admin's button); without it, a booking is emailed at most once.
 */
export async function sendTicketEmail(
  orderNumber: string,
  options: { force?: boolean } = {},
): Promise<TicketEmailResult> {
  try {
    const apiKey = process.env["RESEND_API_KEY"];
    if (!apiKey) return "not_configured";

    const supabase = getServiceClient();
    const { data, error } = await supabase
      .from("tc_orders")
      .select(
        "id, order_number, customer_name, customer_email, payment_status, fulfilment_status, ticket_emailed_at, tc_order_items(slug, quantity)",
      )
      .eq("order_number", orderNumber)
      .maybeSingle<OrderRow>();
    if (error) throw error;
    if (!data) return "not_found";

    const lines = data.tc_order_items ?? [];
    if (
      !qrEligible({
        paymentStatus: data.payment_status,
        fulfilmentStatus: data.fulfilment_status,
        lines,
      })
    ) {
      return "not_eligible";
    }
    const to = data.customer_email?.trim();
    if (!to) return "no_email";

    // Claim the send. Only one of several simultaneous callbacks gets a row.
    if (!options.force) {
      const { data: claimed, error: claimError } = await supabase
        .from("tc_orders")
        .update({ ticket_emailed_at: new Date().toISOString() })
        .eq("id", data.id)
        .is("ticket_emailed_at", null)
        .select("id");
      if (claimError) throw claimError;
      if (!claimed || claimed.length === 0) return "already_sent";
    }

    const png = await ticketQrPng(data.order_number);
    if (!png) {
      await release(data.id, options.force);
      return "not_configured";
    }

    const seats = lines
      .filter((line) => line.slug === "launch-ticket")
      .reduce((sum, line) => sum + line.quantity, 0);
    const { subject, html, text } = buildTicketEmail({
      orderNumber: data.order_number,
      customerName: data.customer_name,
      seats,
    });
    const from = process.env["RESEND_FROM"] ?? "Taher El Moataz Bellah <onboarding@resend.dev>";
    const replyTo = (process.env["ORDER_NOTIFICATION_EMAIL"] ?? "").split(",")[0]?.trim();

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        text,
        ...(replyTo ? { reply_to: replyTo } : {}),
        attachments: [
          {
            filename: `ticket-${data.order_number}.png`,
            content: png.toString("base64"),
            content_id: QR_CID,
          },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      console.error(
        "[tickets] ticket email rejected",
        data.order_number,
        response.status,
        (await response.text()).slice(0, 400),
      );
      await release(data.id, options.force);
      return "failed";
    }

    if (options.force) {
      await supabase
        .from("tc_orders")
        .update({ ticket_emailed_at: new Date().toISOString() })
        .eq("id", data.id);
    }
    return "sent";
  } catch (error) {
    console.error("[tickets] ticket email failed", orderNumber, error);
    return "failed";
  }
}

/** Gives the claim back so the next attempt can send. */
async function release(id: string, force: boolean | undefined): Promise<void> {
  if (force) return;
  try {
    await getServiceClient().from("tc_orders").update({ ticket_emailed_at: null }).eq("id", id);
  } catch (error) {
    console.error("[tickets] could not release the email claim", id, error);
  }
}
