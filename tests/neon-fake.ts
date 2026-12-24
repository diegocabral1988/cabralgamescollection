import { PGlite } from "@electric-sql/pglite";

/**
 * Postgres em memória atrás do mesmo protocolo HTTP do Neon. O código do site
 * roda sem mudança: só o `fetch` para o host falso é desviado para cá.
 */
export const FAKE_URL = "postgresql://user:pass@ep-fake.neon.test/db";

type Query = { query: string; params: unknown[] };

export async function installFakeNeon() {
  const pg = new PGlite();
  await pg.waitReady;
  const raw = new Proxy({}, { get: () => (v: string) => v, has: () => true });

  const run = async (q: Query, exec: Pick<PGlite, "query">) => {
    const r = await exec.query<unknown[]>(q.query, q.params, { rowMode: "array", parsers: raw });
    return { fields: r.fields, rows: r.rows, rowCount: r.affectedRows ?? r.rows.length, command: "" };
  };

  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!new URL(url, "http://localhost").hostname.endsWith("neon.test")) return realFetch(input, init);
    const body = JSON.parse(String(init?.body)) as Query | { queries: Query[] };
    try {
      if (!("queries" in body)) return Response.json(await run(body, pg));
      const results = await pg.transaction(async (tx) => {
        const out = [];
        for (const q of body.queries) out.push(await run(q, tx as unknown as PGlite));
        return out;
      });
      return Response.json({ results });
    } catch (e) {
      return Response.json({ message: (e as Error).message }, { status: 400 });
    }
  }) as typeof fetch;
  return pg;
}
