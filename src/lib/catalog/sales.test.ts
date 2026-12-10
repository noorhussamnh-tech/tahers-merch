import { describe, expect, it } from "vitest";

import { salesClosed } from "./sales";

describe("salesClosed", () => {
  it("is open before 7 PM Cairo on the night", () => {
    expect(salesClosed(Date.parse("2026-12-26T18:59:59+02:00"))).toBe(false);
  });
  it("closes at 7 PM Cairo on the night", () => {
    expect(salesClosed(Date.parse("2026-12-26T19:00:00+02:00"))).toBe(true);
    expect(salesClosed(Date.parse("2026-12-27T10:00:00+02:00"))).toBe(true);
  });
});
