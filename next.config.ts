import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  env: {
    // Na Vercel, carimba o commit publicado; fora dela, fica "local".
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
  },
  async headers() {
    return [
      { source: "/", headers: [...SECURITY_HEADERS] },
      { source: "/:path*", headers: [...SECURITY_HEADERS] },
    ];
  },
};

export default nextConfig;
