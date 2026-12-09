/**
 * Maestr payments. SERVER ONLY.
 *
 * The server creates a payment intent with the secret API key and sends the
 * buyer to the `checkout_url` Maestr returns. The buyer types their card on
 * Maestr's page; this site never sees a card number.
 *
 * MAESTR_API_KEY: from Maestr > Developers > API keys. A `mstr_test_` key
 * only makes simulated payments; a live key takes real money.
 */

export class MaestrNotConfiguredError extends Error {
  constructor() {
    super("MAESTR_API_KEY is not set. Online payment is unavailable.");
    this.name = "MaestrNotConfiguredError";
  }
}

export class MaestrError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "MaestrError";
    this.status = status;
  }
}

function apiBase(): string {
  return (process.env["MAESTR_API_URL"] ?? "https://pay.maestr.com").replace(/\/$/, "");
}

function apiKey(): string {
  const key = process.env["MAESTR_API_KEY"]?.trim();
  if (!key) throw new MaestrNotConfiguredError();
  return key;
}

export function maestrConfigured(): boolean {
  return Boolean(process.env["MAESTR_API_KEY"]?.trim());
}

/** Test keys start with mstr_test_; they never move real money. */
export function maestrTestMode(): boolean {
  return (process.env["MAESTR_API_KEY"] ?? "").trim().startsWith("mstr_test_");
}

export interface MaestrIntent {
  readonly id: string;
  readonly payment_reference?: string;
  readonly merchant_order_id: string;
  readonly status: "pending" | "success" | "failed" | "canceled" | "refunded" | string;
  readonly amount: number;
  readonly currency: string;
  readonly checkout_url?: string;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBase()}/api/v1${path}`, {
    ...init,
    headers: {
      "X-API-Key": apiKey(),
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  if (!response.ok) {
    // To the log only: the body can echo the buyer's details back.
    console.error("[maestr]", init.method ?? "GET", path, response.status, text.slice(0, 500));
    throw new MaestrError("Maestr request failed.", response.status);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    console.error("[maestr] non-JSON response", path, text.slice(0, 300));
    throw new MaestrError("Maestr returned an unreadable response.", 502);
  }
}

export interface CreateIntentRequest {
  readonly amountPiastres: number;
  readonly orderNumber: string;
  readonly customer: { fullName: string; mobile: string; email?: string | undefined };
  readonly description: string;
  readonly returnUrl: string;
}

/**
 * Creates (or, for the same order, reuses) a card payment.
 *
 * merchant_order_id and the Idempotency-Key are both the booking code, so a
 * retried request returns the same payment instead of a second one.
 */
export function createPaymentIntent(request: CreateIntentRequest): Promise<MaestrIntent> {
  return call<MaestrIntent>("/payment-intents", {
    method: "POST",
    headers: { "Idempotency-Key": `booking-${request.orderNumber}` },
    body: JSON.stringify({
      amount: request.amountPiastres,
      currency: "EGP",
      locale: "ar",
      merchant_order_id: request.orderNumber,
      customer: {
        name: request.customer.fullName,
        ...(request.customer.email ? { email: request.customer.email } : {}),
      },
      description: request.description,
      payment_methods: ["cards_mpgs"],
      success_url: request.returnUrl,
      cancel_url: request.returnUrl,
      redirect_delay: 3,
      metadata: { customer_reference: request.customer.mobile },
    }),
  });
}

/** The current state of a payment, straight from Maestr. */
export function getPaymentIntent(id: string): Promise<MaestrIntent> {
  return call<MaestrIntent>(`/payment-intents/${encodeURIComponent(id)}`);
}
