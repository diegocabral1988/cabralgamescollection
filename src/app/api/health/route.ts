import { NextResponse } from "next/server";
import { DbNotConfigured, ensureSchema } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico: diz se o banco está configurado e acessível. É a primeira página
 * a abrir quando salvar falha. Fica fora da senha, por isso não mostra nada da
 * coleção nem o erro bruto do banco (esse vai para os logs).
 */
export async function GET() {
  const status = {
    database_url: !!process.env.DATABASE_URL,
    site_password: !!process.env.SITE_PASSWORD,
  };
  try {
    await ensureSchema();
    return NextResponse.json({ ...status, db: "ok" });
  } catch (e) {
    console.error("Falha de banco:", e instanceof Error ? e.message : e);
    return NextResponse.json({
      ...status,
      db: "erro",
      detalhe:
        e instanceof DbNotConfigured
          ? e.message
          : "O banco não respondeu. Confira o valor de DATABASE_URL; o motivo está nos logs da Vercel.",
    });
  }
}
