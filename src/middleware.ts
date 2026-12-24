import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, validSession } from "@/lib/auth";

const PUBLIC = new Set(["/login", "/api/login", "/api/health"]);

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.has(pathname)) return NextResponse.next();

  const password = process.env.SITE_PASSWORD;
  if (!password) {
    // Sem senha o site pode ser visto, mas ninguém grava em produção: senão
    // qualquer visitante apagaria a coleção.
    const writes = pathname.startsWith("/api/") && req.method !== "GET" && req.method !== "HEAD";
    if (writes && process.env.VERCEL_ENV === "production") {
      return NextResponse.json(
        {
          error:
            "Gravação bloqueada: defina SITE_PASSWORD nas variáveis de ambiente do projeto (Vercel → Settings → Environment Variables) e refaça o deploy.",
        },
        { status: 503 }
      );
    }
    return NextResponse.next();
  }

  if (await validSession(req.cookies.get(AUTH_COOKIE)?.value, password)) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sua sessão terminou. Entre de novo." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|opengraph-image).*)"],
};
