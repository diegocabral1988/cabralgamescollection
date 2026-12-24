import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { BadRequest } from "./validate";

export class DbNotConfigured extends Error {
  constructor() {
    super(
      "Banco não configurado: defina DATABASE_URL nas variáveis de ambiente do projeto (Vercel → Settings → Environment Variables) e refaça o deploy."
    );
  }
}

export function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DbNotConfigured();
  return neon(url);
}

export type Db = ReturnType<typeof sql>;

let schemaReady: Promise<unknown> | null = null;

/**
 * Cria as tabelas se ainda não existirem. Roda uma vez por instância, de modo
 * que um banco Neon vazio passa a funcionar sem migração manual. A trava evita
 * que duas instâncias iniciando juntas criem a mesma tabela ao mesmo tempo.
 */
export async function ensureSchema() {
  if (!schemaReady) {
    const db = sql();
    schemaReady = db
      .transaction([
        db`SELECT pg_advisory_xact_lock(4711)`,
        db`
        CREATE TABLE IF NOT EXISTS quotes (
          console_id text PRIMARY KEY,
          quote numeric NOT NULL DEFAULT 0,
          notes text NOT NULL DEFAULT '',
          updated_at timestamptz NOT NULL DEFAULT now()
        )`,
        db`
        CREATE TABLE IF NOT EXISTS purchases (
          id serial PRIMARY KEY,
          console_id text NOT NULL,
          items integer[] NOT NULL DEFAULT '{}',
          price numeric NOT NULL DEFAULT 0,
          note text NOT NULL DEFAULT '',
          purchased_at timestamptz NOT NULL DEFAULT now()
        )`,
        db`
        CREATE TABLE IF NOT EXISTS accessory_status (
          console_id text NOT NULL,
          accessory_index integer NOT NULL,
          owned boolean NOT NULL DEFAULT false,
          PRIMARY KEY (console_id, accessory_index)
        )`,
        db`
        CREATE TABLE IF NOT EXISTS frame_status (
          frame_id text PRIMARY KEY,
          owned boolean NOT NULL DEFAULT false
        )`,
        db`
        CREATE TABLE IF NOT EXISTS login_failures (
          client text NOT NULL,
          failed_at timestamptz NOT NULL DEFAULT now()
        )`,
      ])
      .catch((e) => {
        schemaReady = null;
        throw e;
      });
  }
  await schemaReady;
}

/**
 * Envolve um handler de rota: valida o pedido, garante o schema e transforma
 * falhas em resposta legível. O detalhe técnico fica só no log do servidor.
 */
export async function withDb<I, T>(
  parse: () => I | Promise<I>,
  run: (db: Db, input: I) => Promise<T>
) {
  try {
    const input = await parse();
    const db = sql();
    await ensureSchema();
    return NextResponse.json(await run(db, input));
  } catch (e) {
    if (e instanceof BadRequest) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    if (e instanceof DbNotConfigured) {
      return NextResponse.json({ error: e.message }, { status: 503 });
    }
    console.error("Falha de banco:", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: "O banco de dados não respondeu. Tente de novo em instantes; o motivo está nos logs da Vercel." },
      { status: 500 }
    );
  }
}
