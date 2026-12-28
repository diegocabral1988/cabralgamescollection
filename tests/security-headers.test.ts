import { describe, expect, it } from "vitest";
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from "@/lib/securityHeaders";

const header = (name: string) => SECURITY_HEADERS.find((h) => h.key === name)?.value;

describe("cabeçalhos de segurança", () => {
  it("aplica os cabeçalhos pedidos", () => {
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(header("Strict-Transport-Security")).toBe("max-age=63072000");
    expect(header("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(header("Content-Security-Policy")).toBe(CONTENT_SECURITY_POLICY);
  });

  it("a CSP só libera as origens que o site usa", () => {
    expect(CONTENT_SECURITY_POLICY).toContain("default-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("https://thumb.wikimedia.org");
    expect(CONTENT_SECURITY_POLICY).toContain("https://upload.wikimedia.org");
    expect(CONTENT_SECURITY_POLICY).toContain("connect-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("frame-src 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'self'");
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https:\/\/(?!thumb\.wikimedia\.org|upload\.wikimedia\.org)/);
  });
});
