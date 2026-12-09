import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signMaestr, verifyMaestrSignature } from "./signature";

const rpc = vi.fn();
const getPaymentIntent = vi.fn();
const sendTicketEmail = vi.fn();

vi.mock("@/lib/supabase/service.server", () => ({ getServiceClient: () => ({ rpc }) }));
vi.mock("./client.server", () => ({ getPaymentIntent: (id: string) => getPaymentIntent(id) }));
vi.mock("@/lib/notify/ticket-email.server", () => ({
  sendTicketEmail: (n: string) => sendTicketEmail(n),
}));

const { handleMaestrWebhook } = await import("./webhook.server");

const SECRET = "whsec_test_123";
const now = () => String(Math.floor(Date.now() / 1000));

async function signed(body: unknown, opts: { secret?: string; ts?: string } = {}) {
  const raw = JSON.stringify(body);
  const ts = opts.ts ?? now();
  return new Request("https://site.test/api/maestr/webhook", {
    method: "POST",
    body: raw,
    headers: {
      "content-type": "application/json",
      "x-maestr-timestamp": ts,
      "x-maestr-signature": await signMaestr(opts.secret ?? SECRET, ts, raw),
    },
  });
}

const event = {
  event_reference: "MWE-1",
  type: "payment.status_changed",
  data: { payment_intent_id: "pi_1", merchant_order_id: "TC-AAAA1111", status: "success" },
};

describe("Maestr signature", () => {
  it("accepts the documented scheme and rejects tampering", async () => {
    const ts = "1700000000";
    const sig = await signMaestr("s", ts, '{"a":1}');
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
    const base = { secret: "s", timestamp: ts, signature: sig, nowSeconds: 1700000010 };
    expect(await verifyMaestrSignature({ ...base, rawBody: '{"a":1}' })).toBe(true);
    expect(await verifyMaestrSignature({ ...base, rawBody: '{"a":2}' })).toBe(false);
    expect(await verifyMaestrSignature({ ...base, rawBody: '{"a":1}', secret: "x" })).toBe(false);
  });

  it("rejects a replay older than five minutes", async () => {
    const ts = "1700000000";
    const sig = await signMaestr("s", ts, "{}");
    expect(
      await verifyMaestrSignature({
        secret: "s",
        timestamp: ts,
        signature: sig,
        rawBody: "{}",
        nowSeconds: 1700000301,
      }),
    ).toBe(false);
  });
});

describe("Maestr webhook", () => {
  beforeEach(() => {
    vi.stubEnv("MAESTR_WEBHOOK_SECRET", SECRET);
    rpc.mockReset();
    getPaymentIntent.mockReset();
    sendTicketEmail.mockReset().mockResolvedValue("sent");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuses everything until the secret is set", async () => {
    vi.stubEnv("MAESTR_WEBHOOK_SECRET", "");
    expect((await handleMaestrWebhook(await signed(event))).status).toBe(503);
  });

  it("refuses a forged signature without touching the booking", async () => {
    const res = await handleMaestrWebhook(await signed(event, { secret: "wrong" }));
    expect(res.status).toBe(401);
    expect(getPaymentIntent).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers Maestr's test event", async () => {
    const res = await handleMaestrWebhook(await signed({ type: "endpoint.test" }));
    expect(res.status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("confirms using Maestr's own record, not the event, then emails the ticket", async () => {
    getPaymentIntent.mockResolvedValue({
      id: "pi_1",
      payment_reference: "MSTR-1",
      merchant_order_id: "TC-AAAA1111",
      status: "success",
      amount: 120000,
      currency: "EGP",
    });
    rpc.mockResolvedValue({ data: { result: "confirmed" }, error: null });
    const res = await handleMaestrWebhook(await signed(event));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith(
      "tc_confirm_payment",
      expect.objectContaining({
        p_order_number: "TC-AAAA1111",
        p_amount_piastres: 120000,
        p_event_id: "maestr:pi_1:success",
      }),
    );
    expect(sendTicketEmail).toHaveBeenCalledWith("TC-AAAA1111");
  });

  it("does not mark paid when the event says success but Maestr says pending", async () => {
    getPaymentIntent.mockResolvedValue({
      id: "pi_1",
      merchant_order_id: "TC-AAAA1111",
      status: "pending",
      amount: 120000,
      currency: "EGP",
    });
    const res = await handleMaestrWebhook(await signed(event));
    expect(res.status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
    expect(sendTicketEmail).not.toHaveBeenCalled();
  });

  it("releases the seats when the payment fails", async () => {
    getPaymentIntent.mockResolvedValue({
      id: "pi_1",
      merchant_order_id: "TC-AAAA1111",
      status: "failed",
      amount: 120000,
      currency: "EGP",
    });
    rpc.mockResolvedValue({ data: { result: "failed" }, error: null });
    await handleMaestrWebhook(await signed(event));
    expect(rpc).toHaveBeenCalledWith(
      "tc_fail_payment",
      expect.objectContaining({ p_status: "failed", p_order_number: "TC-AAAA1111" }),
    );
  });
});
