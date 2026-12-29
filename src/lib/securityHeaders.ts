/**
 * Cabeçalhos de segurança aplicados a todas as rotas.
 *
 * A CSP foi montada a partir do que o site realmente carrega:
 * scripts e estilos do próprio Next, fontes empacotadas, fotos do Wikimedia
 * e chamadas só para as APIs deste domínio. Não há analytics, CDN de script
 * nem iframe de jogo.
 *
 * `unsafe-inline` em script e style é necessário: o App Router injeta scripts
 * inline de hidratação que mudam a cada build, o tema inicial é um script
 * inline, e o React usa atributos style. Sem nonce (que exigiria renderização
 * dinâmica em todas as páginas), a CSP quebraria o site.
 *
 * HSTS mantém includeSubDomains e preload, que a produção já envia.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://thumb.wikimedia.org https://upload.wikimedia.org",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src 'none'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

export const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
] as const;
