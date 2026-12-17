/**
 * The confirmation page's data. SERVER ONLY.
 *
 * Two ways a customer reaches /order/TC-XXXXXXXX:
 *
 *   1. Straight from checkout, in which case the browser already holds the
 *      full confirmation -- name, address, the lot -- because `placeOrder`
 *      returned it. Nothing is fetched.
 *   2. Back from the card payment page, on a fresh page load with only the order number in
 *      the URL. That is what this function is for, and it is why it returns
 *      no personal data at all: an order number in a browser history, a
 *      shared link or a referrer header must not be enough to learn who
 *      placed the order or where they live.
 *
 * Anyone wanting more than "did the payment go through" is sent to /track,
 * which asks for the mobile number too.
 */
import { createServerFn } from "@tanstack/react-start";
import { getRequestIP } from "@tanstack/react-start/server";

import { getServiceClient, toApiError } from "@/lib/supabase/service.server";
import { ApiError } from "@/lib/errors";
import { qrEligible, ticketQrSvg } from "@/lib/tickets/qr.server";
import { noteTicket } from "@/lib/tickets/note.server";
import { maestrConfigured } from "@/lib/maestr/client.server";
import { settleFromMaestr } from "@/lib/maestr/webhook.server";
import type {
  FulfilmentStatus,
  PaymentMethod,
  PaymentStatus,
  PricedLine,
} from "@/lib/domain/types";

export interface OrderStatus {
  readonly orderNumber: string;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly fulfilmentStatus: FulfilmentStatus;
  readonly subtotal: number;
  readonly shippingFee: number;
  readonly discount: number;
  readonly total: number;
  readonly placedAt: string;
  readonly lines: readonly PricedLine[];
  /** SVG markup of the entry QR. Present only on a paid ticket booking. */
  readonly ticketQr?: string | null;
}

const STATUS_LIMIT = 30;
const STATUS_WINDOW_SECONDS = 600;

export const getOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((input: { orderNumber: string }) => {
    const value = String(input?.orderNumber ?? "")
      .trim()
      .toUpperCase();
    if (!value || value.length > 32) {
      throw new ApiError("invalid_input", "That order number does not look right.");
    }
    return { orderNumber: value };
  })
  .handler(async ({ data }): Promise<OrderStatus | null> => {
    const supabase = getServiceClient();

    // Higher than tracking's limit, because a customer waiting on a payment
    // legitimately refreshes this page; still low enough that it is no use
    // for walking the order-number space.
    const { data: allowed } = await supabase.rpc("tc_check_rate_limit", {
      p_bucket: "order_status",
      p_identifier: getRequestIP({ xForwardedFor: true }) ?? "unknown",
      p_max: STATUS_LIMIT,
      p_window_seconds: STATUS_WINDOW_SECONDS,
    });

    if (allowed === false) {
      throw new ApiError("rate_limited", "Too many lookups. Please wait a few minutes.");
    }

    const { data: order, error } = await supabase.rpc("tc_order_status", {
      p_order_number: data.orderNumber,
    });

    if (error) throw toApiError(error, "getOrderStatus");
    let status = (order as OrderStatus | null) ?? null;

    /*
     * Back from Maestr before its webhook has landed (or if it never does),
     * including a payment that landed after the hold expired:
     * ask Maestr directly. settleFromMaestr reads the payment with our own key
     * and applies it exactly as the webhook would, so this cannot mark
     * anything paid that Maestr has not confirmed.
     */
    if (
      status &&
      // "cancelled"/"failed" too: a payment can land after its hold expired,
      // and the buyer must still get their ticket if Maestr's webhook is late.
      ["pending", "cancelled", "failed"].includes(status.paymentStatus) &&
      status.paymentMethod === "paymob" &&
      maestrConfigured()
    ) {
      const { data: row } = await supabase
        .from("tc_orders")
        .select("paymob_intention_id")
        .eq("order_number", status.orderNumber)
        .maybeSingle<{ paymob_intention_id: string | null }>();
      if (row?.paymob_intention_id) {
        try {
          const settled = await settleFromMaestr(row.paymob_intention_id);
          if (settled.status === 200) {
            const { data: fresh } = await supabase.rpc("tc_order_status", {
              p_order_number: status.orderNumber,
            });
            if (fresh) status = fresh as OrderStatus;
          }
        } catch (cause) {
          console.warn("[maestr] status check failed for", status.orderNumber, cause);
        }
      }
    }

    if (!status || !qrEligible(status)) return status;
    await noteTicket(status.orderNumber, "seen");
    return { ...status, ticketQr: await ticketQrSvg(status.orderNumber) };
  });

/** The Save ticket button reports a successful save, for the event-day sheet. */
export const noteTicketSaved = createServerFn({ method: "POST" })
  .inputValidator((input: { orderNumber: string }) => {
    const value = String(input?.orderNumber ?? "")
      .trim()
      .toUpperCase();
    if (!/^TC-[A-Z0-9]{4,16}$/.test(value)) {
      throw new ApiError("invalid_input", "That order number does not look right.");
    }
    return { orderNumber: value };
  })
  .handler(async ({ data }): Promise<void> => {
    await noteTicket(data.orderNumber, "saved");
  });
