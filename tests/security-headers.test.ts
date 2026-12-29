import { describe, expect, it } from "vitest";
import photos from "@/data/photos.json";
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from "@/lib/securityHeaders";

const header = (name: string) => SECURITY_HEADERS.find((h) => h.key === name)?.value;

describe("cabeçalhos de segurança", () => {
  it("aplica os cabeçalhos pedidos", () => {
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(header("Strict-Transport-Security")).toBe(
      "max-age=63072000; includeSubDomains; preload"
    );
    expect(header("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(header("Content-Security-Policy")).toBe(CONTENT_SECURITY_POLICY);
    expect(header("Content-Security-Policy-Report-Only")).toBeUndefined();
  });

  it("libera todo host de foto do Wikimedia usado no catálogo", () => {
    const hosts = new Set<string>();
    for (const photo of Object.values(photos)) {
      for (const url of [photo.photo, photo.photoLarge]) {
        hosts.add(new URL(url).origin);
      }
    }
    expect(hosts.size).toBeGreaterThan(0);
    expect(hosts.has("https://upload.wikimedia.org")).toBe(true);
    for (const origin of hosts) expect(CONTENT_SECURITY_POLICY, origin).toContain(origin);
  });

  it("a CSP de produção fica só com as origens que o site usa", () => {
    expect(CONTENT_SECURITY_POLICY).toContain("default-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("connect-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("frame-src 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'self'");
    expect(CONTENT_SECURITY_POLICY).not.toContain("unsafe-eval");
    expect(CONTENT_SECURITY_POLICY).not.toMatch(
      /google-analytics|googletagmanager|vercel\.live|doubleclick|adsbygoogle/
    );
    expect(CONTENT_SECURITY_POLICY).not.toMatch(
      /https:\/\/(?!thumb\.wikimedia\.org|upload\.wikimedia\.org)/
    );
  });
});
