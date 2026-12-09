/**
 * Maestr webhook: the only thing that marks a card booking paid.
 *
 * 1. Verify the signature (MAESTR_WEBHOOK_SECRET, from Maestr > Developers >
 *    Webhooks, shown once when the endpoint is added).
 * 2. Do not trust the event's contents for money: fetch the payment from
 *    Maestr's API and use its status, amount and order id. A forged or stale
 *    event can therefore never mark a booking paid.
 * 3. success -> tc_confirm_payment (checks the amount equals the booking
 *    total, idempotent per payment). failed/canceled -> release the seats.
 *    pending (including a retryable declined card) -> nothing yet.
 * 4. Email the ticket on success.
 *
 * Maestr retries anything that is not 2xx, up to 8 times, and may deliver an
 * event more than once or out of order; everything here is safe to repeat.
 */
import { getServiceClient } from "@/lib/supabase/service.server";
import { sendTicketEmail } from "@/lib/notify/ticket-email.server";
import { getPaymentIntent } from "./client.server";
import { verifyMaestrSignature } from "./signature";

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

interface MaestrEvent {
  event_reference?: string;
  type?: string;
  data?: { payment_intent_id?: string; merchant_order_id?: string; status?: string };
}

export type SettleResult = { status: number; body: Record<string, unknown> };

/**
 * Reads a payment from Maestr with our own key and applies it to the booking.
 * Used by the webhook and by the booking page (so a buyer who returns before
 * the webhook lands, or when it never does, still gets their ticket).
 */
export async function settleFromMaestr(
  intentId: string,
  event: unknown = null,
): Promise<SettleResult> {
  const intent = await getPaymentIntent(intentId);
  const orderNumber = intent.merchant_order_id;
  if (!orderNumber) return { status: 200, body: { result: "ignored_no_order" } };

  const supabase = getServiceClient();
  const payload = { event, intent } as unknown as Record<string, unknown>;

  if (intent.status === "success") {
    if (intent.currency !== "EGP" || !Number.isSafeInteger(intent.amount)) {
      console.error(
        "[maestr] unexpected currency/amount",
        orderNumber,
        intent.currency,
        intent.amount,
      );
      return { status: 200, body: { result: "ignored_bad_amount", orderNumber } };
    }
    const { data, error } = await supabase.rpc("tc_confirm_payment", {
      p_order_number: orderNumber,
      p_transaction_id: intent.payment_reference ?? intent.id,
      p_amount_piastres: intent.amount,
      // One event id per payment: every later "success" for it is a duplicate.
      p_event_id: `maestr:${intent.id}:success`,
      p_payload: payload,
    });
    if (error) {
      if (error.message.includes("amount_mismatch")) {
        console.error("[maestr] AMOUNT MISMATCH on", orderNumber, error.message);
        return { status: 200, body: { result: "amount_mismatch", orderNumber } };
      }
      if (error.message.includes("order_not_found")) {
        return { status: 200, body: { result: "order_not_found", orderNumber } };
      }
      console.error("[maestr] could not confirm payment", orderNumber, error.message);
      return { status: 500, body: { error: "confirm_failed" } };
    }
    const result = (data as { result?: string })?.result ?? "confirmed";
    const emailed = await sendTicketEmail(orderNumber);
    if (emailed !== "sent" && emailed !== "already_sent") {
      console.warn("[tickets] ticket not emailed", orderNumber, emailed);
    }
    return { status: 200, body: { result, orderNumber } };
  }

  if (intent.status === "failed" || intent.status === "canceled") {
    const { error } = await supabase.rpc("tc_fail_payment", {
      p_order_number: orderNumber,
      p_status: intent.status === "failed" ? "failed" : "cancelled",
      p_event_id: `maestr:${intent.id}:${intent.status}`,
      p_payload: payload,
    });
    if (error && !error.message.includes("order_not_found")) {
      console.error("[maestr] could not record", intent.status, orderNumber, error.message);
      return { status: 500, body: { error: "fail_not_recorded" } };
    }
    return { status: 200, body: { result: intent.status, orderNumber } };
  }

  // pending / refunded / anything new: nothing to do automatically.
  return { status: 200, body: { result: "noted", status: intent.status, orderNumber } };
}

export async function handleMaestrWebhook(request: Request): Promise<Response> {
  const secret = process.env["MAESTR_WEBHOOK_SECRET"]?.trim();
  if (!secret) {
    console.error("[maestr] MAESTR_WEBHOOK_SECRET is not set; webhook refused");
    return json(503, { error: "not_configured" });
  }

  const rawBody = await request.text();
  const valid = await verifyMaestrSignature({
    secret,
    timestamp: request.headers.get("x-maestr-timestamp"),
    signature: request.headers.get("x-maestr-signature"),
    rawBody,
  });
  if (!valid) {
    console.warn("[maestr] rejected a webhook with a bad or stale signature");
    return json(401, { error: "bad_signature" });
  }

  let event: MaestrEvent;
  try {
    event = JSON.parse(rawBody) as MaestrEvent;
  } catch {
    return json(400, { error: "invalid_json" });
  }

  // Maestr's "Send test event" button.
  if (event.type !== "payment.status_changed") {
    return json(200, { result: "ignored", type: event.type ?? null });
  }

  const intentId = event.data?.payment_intent_id;
  if (!intentId) return json(200, { result: "ignored_no_intent" });

  const settled = await settleFromMaestr(intentId, event);
  return json(settled.status, settled.body);
}
