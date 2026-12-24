import { NextResponse } from "next/server";
import { AUTH_COOKIE, SESSION_SECONDS, clientKey, createSession, samePassword } from "@/lib/auth";
import { Db, ensureSchema, sql } from "@/lib/db";

const MAX_FAILURES = 10;

/** Conta as tentativas no banco. Sem ele o login continua, só que sem limite. */
async function withAttempts<T>(run: (db: Db) => Promise<T>): Promise<T | null> {
  try {
    await ensureSchema();
    return await run(sql());
  } catch (e) {
    console.error("Falha ao contar tentativas:", e instanceof Error ? e.message : e);
    return null;
  }
}

export async function POST(req: Request) {
  const { origin } = new URL(req.url);
  const back = (erro: string) => NextResponse.redirect(new URL(`/login?erro=${erro}`, origin), 303);

  const expected = process.env.SITE_PASSWORD;
  if (!expected) return NextResponse.redirect(new URL("/", origin), 303);

  let given = "";
  try {
    given = String((await req.formData()).get("password") ?? "");
  } catch {
    return back("1");
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "desconhecido";
  const client = await clientKey(ip, expected);
  const failures = await withAttempts(
    (db) => db`
      SELECT count(*)::int AS n FROM login_failures
      WHERE client = ${client} AND failed_at > now() - interval '15 minutes'`
  );
  if (failures && failures[0].n >= MAX_FAILURES) return back("limite");

  if (!(await samePassword(given, expected))) {
    await withAttempts((db) =>
      db.transaction([
        db`DELETE FROM login_failures WHERE failed_at < now() - interval '1 day'`,
        db`INSERT INTO login_failures (client) VALUES (${client})`,
      ])
    );
    return back("1");
  }

  const res = NextResponse.redirect(new URL("/", origin), 303);
  res.cookies.set(AUTH_COOKIE, await createSession(expected), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: SESSION_SECONDS,
    path: "/",
  });
  return res;
}
