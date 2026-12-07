/**
 * Verifies a scanned QR. The signing secret lives on the server, so the door
 * page sends what it scanned here and gets back the booking code, or null for
 * anything that is not a genuine ticket.
 *
 * Saying "genuine or not" reveals nothing worth protecting, so this needs no
 * sign-in; everything that matters -- who the booking belongs to, whether it
 * is paid, letting people in -- happens afterwards through the admin-only
 * database functions, with the door staff's own session.
 */
import { createServerFn } from "@tanstack/react-start";

import { verifyTicketPayload } from "@/lib/tickets/qr.server";

export const verifyScannedTicket = createServerFn({ method: "POST" })
  .inputValidator((input: { payload: string }) => ({
    payload: String(input?.payload ?? "").slice(0, 200),
  }))
  .handler(async ({ data }): Promise<{ orderNumber: string | null }> => ({
    orderNumber: await verifyTicketPayload(data.payload),
  }));
