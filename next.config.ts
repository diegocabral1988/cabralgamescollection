import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  env: {
    // Na Vercel, carimba o commit publicado; fora dela, fica "local".
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
  },
  async headers() {
    return [
      {
        // /:path* cobre / também nas versões atuais do Next, mas / fica explícito.
        source: "/",
        headers: securityHeaders(),
      },
      {
        source: "/:path*",
        headers: securityHeaders(),
      },
    ];
  },
};

export default nextConfig;
