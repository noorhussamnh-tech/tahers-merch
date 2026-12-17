import { describe, expect, it } from "vitest";

import { heldTitle } from "./sold-out";

describe("heldTitle", () => {
  it("follows the real count", () => {
    expect(heldTitle(1)).toBe("آخر تذكرة محجوزة مؤقتًا");
    expect(heldTitle(2)).toBe("آخر تذكرتين محجوزين مؤقتًا");
    expect(heldTitle(3)).toBe("آخر ٣ تذاكر محجوزة مؤقتًا");
    expect(heldTitle(6)).toBe("آخر ٦ تذاكر محجوزة مؤقتًا");
    expect(heldTitle(12)).toBe("آخر ١٢ تذكرة محجوزة مؤقتًا");
  });
});
