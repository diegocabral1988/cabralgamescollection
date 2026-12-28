/**
 * Cabeçalhos de segurança aplicados em todas as rotas via next.config headers().
 *
 * Inventário do que o app realmente carrega:
 * - scripts: bundles em /_next/static e scripts inline do Next.js (hidratação/RSC)
 *   mais o script de tema em src/app/layout.tsx. Sem analytics, anúncios ou CDNs.
 * - styles: CSS em /_next/static e atributos style do React.
 * - fonts: Figtree, Chakra Petch e JetBrains Mono, empacotadas pelo @fontsource.
 * - images: ícone local, data: URI no CSS e fotos em thumb.wikimedia.org /
 *   upload.wikimedia.org.
 * - frames: nenhum iframe e nenhum embed de jogo.
 * - connect: só /api/* na mesma origem. O Neon fica no servidor.
 * - camera, microphone e geolocation: o app não usa.
 */

const WIKIMEDIA_IMG = ["https://thumb.wikimedia.org", "https://upload.wikimedia.org"];

function vercelPreviewSources() {
  // A toolbar da Vercel só entra no preview; produção fica só com o que o app usa.
  if (process.env.VERCEL_ENV !== "preview") {
    return {
      script: [] as string[],
      style: [] as string[],
      img: [] as string[],
      font: [] as string[],
      connect: [] as string[],
      frame: [] as string[],
    };
  }
  return {
    script: ["https://vercel.live"],
    style: ["https://vercel.live"],
    img: ["https://vercel.live", "https://vercel.com", "blob:"],
    font: ["https://vercel.live", "https://assets.vercel.com"],
    connect: ["https://vercel.live", "wss://ws-us3.pusher.com"],
    frame: ["https://vercel.live"],
  };
}

export function contentSecurityPolicy(): string {
  const isDev = process.env.NODE_ENV === "development";
  const preview = vercelPreviewSources();

  const scriptSrc = ["'self'", "'unsafe-inline'", ...preview.script];
  // next dev usa eval no refresh; o build de produção não precisa.
  if (isDev) scriptSrc.push("'unsafe-eval'");

  const connectSrc = ["'self'", ...preview.connect];
  if (isDev) connectSrc.push("ws:", "wss:");

  const frameSrc = preview.frame.length > 0 ? preview.frame : ["'none'"];

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    `style-src ${["'self'", "'unsafe-inline'", ...preview.style].join(" ")}`,
    `img-src ${["'self'", "data:", ...WIKIMEDIA_IMG, ...preview.img].join(" ")}`,
    `font-src ${["'self'", ...preview.font].join(" ")}`,
    `connect-src ${connectSrc.join(" ")}`,
    `frame-src ${frameSrc.join(" ")}`,
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export function securityHeaders(): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy() },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    },
  ];
}
