import { afterEach, describe, expect, it, vi } from "vitest";
import photos from "@/data/photos.json";
import { contentSecurityPolicy, securityHeaders } from "@/lib/securityHeaders";

afterEach(() => vi.unstubAllEnvs());

describe("security headers", () => {
  it("enforce the headers the production site is missing", () => {
    const headers = Object.fromEntries(securityHeaders().map((h) => [h.key, h.value]));
    expect(headers["Content-Security-Policy"]).toBeTruthy();
    expect(headers["Content-Security-Policy-Report-Only"]).toBeUndefined();
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toBe("camera=(), microphone=(), geolocation=()");
    expect(headers["Strict-Transport-Security"]).toMatch(/max-age=\d+/);
  });

  it("allows every Wikimedia photo host the catalog uses", () => {
    const csp = contentSecurityPolicy();
    const hosts = new Set<string>();
    for (const photo of Object.values(photos)) {
      for (const url of [photo.photo, photo.photoLarge]) {
        hosts.add(new URL(url).origin);
      }
    }
    expect(hosts.size).toBeGreaterThan(0);
    for (const origin of hosts) expect(csp, origin).toContain(origin);
  });

  it("keeps the production policy free of unused third parties", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    const csp = contentSecurityPolicy();
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toMatch(/google-analytics|googletagmanager|vercel\.live|doubleclick|adsbygoogle/);
  });
});
