import { describe, expect, it } from "vitest";

import { signTicket, verifyTicket } from "./signature";

const SECRET = "test-secret";

describe("ticket signature", () => {
  it("round-trips a booking code", async () => {
    const payload = await signTicket(SECRET, "TC-ABCD1234");
    expect(payload).toMatch(/^TEB1\.TC-ABCD1234\.[\w-]{22}$/);
    expect(await verifyTicket(SECRET, payload)).toBe("TC-ABCD1234");
  });

  it("refuses a code with someone else's signature", async () => {
    const real = await signTicket(SECRET, "TC-ABCD1234");
    const forged = real.replace("TC-ABCD1234", "TC-ZZZZ9999");
    expect(await verifyTicket(SECRET, forged)).toBeNull();
  });

  it("refuses a payload signed with another secret", async () => {
    const payload = await signTicket("another-secret", "TC-ABCD1234");
    expect(await verifyTicket(SECRET, payload)).toBeNull();
  });

  it("refuses a bare booking code and other junk", async () => {
    expect(await verifyTicket(SECRET, "TC-ABCD1234")).toBeNull();
    expect(await verifyTicket(SECRET, "https://example.com")).toBeNull();
    expect(await verifyTicket(SECRET, "")).toBeNull();
    expect(await verifyTicket("", "TEB1.TC-ABCD1234.x")).toBeNull();
  });
});
