import { describe, expect, it } from "vitest";

import { securityHeaders } from "./security-headers";

describe("securityHeaders", () => {
  it("lets our own pages use the camera, for the /door QR scanner", () => {
    const policy = securityHeaders()["permissions-policy"];
    expect(policy).toContain("camera=(self)");
    expect(policy).not.toContain("camera=()");
  });

  it("keeps the microphone and location denied", () => {
    const policy = securityHeaders()["permissions-policy"];
    expect(policy).toContain("microphone=()");
    expect(policy).toContain("geolocation=()");
  });

  it("never allows the site to be framed", () => {
    expect(securityHeaders()["content-security-policy"]).toContain("frame-ancestors 'none'");
  });
});
