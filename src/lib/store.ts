import { CollectionState, GameConsole } from "@/data/consoles";
import type { Db } from "./db";
import { LegacyConsole, translateItem } from "./legacy";
import type { AccessoryInput, BackupInput, PurchaseInput, QuoteInput } from "./validate";

/**
 * Todas as leituras e gravações da coleção. Cada gravação que toca mais de uma
 * linha roda em uma transação: ou tudo entra, ou nada entra.
 */

export async function readState(db: Db): Promise<CollectionState> {
  const [quotes, purchases, accessories, frames] = await db.transaction(
    [
      db`SELECT console_id, quote::float8 AS quote, notes FROM quotes`,
      db`SELECT id, console_id, items, price::float8 AS price, note, purchased_at FROM purchases ORDER BY purchased_at, id`,
      db`SELECT console_id, accessory_index, owned FROM accessory_status WHERE owned`,
      db`SELECT frame_id FROM frame_status WHERE owned`,
    ],
    { readOnly: true }
  );
  return { quotes, purchases, accessories, frames: frames.map((f) => f.frame_id) } as CollectionState;
}

export async function saveQuote(db: Db, q: QuoteInput) {
  await db`
    INSERT INTO quotes (console_id, quote, notes, updated_at)
    VALUES (${q.console_id}, ${q.quote}, ${q.notes}, now())
    ON CONFLICT (console_id)
    DO UPDATE SET quote = EXCLUDED.quote, notes = EXCLUDED.notes, updated_at = now()`;
  return { ok: true };
}

const markOwned = (db: Db, consoleId: string, items: number[]) => db`
  INSERT INTO accessory_status (console_id, accessory_index, owned)
  SELECT ${consoleId}, i, true FROM unnest(${items}::int[]) AS i
  ON CONFLICT (console_id, accessory_index) DO UPDATE SET owned = true`;

/** Registra a compra e marca os itens dela como possuídos. */
export async function addPurchase(db: Db, p: PurchaseInput) {
  await db.transaction([
    db`
      INSERT INTO purchases (console_id, items, price, note)
      VALUES (${p.console_id}, ${p.items}::int[], ${p.price}, ${p.note})`,
    markOwned(db, p.console_id, p.items),
  ]);
  return { ok: true };
}

/** Apaga a compra e desmarca os itens que nenhuma outra compra do console cobre. */
export async function deletePurchase(db: Db, id: number) {
  await db.transaction([
    db`
      UPDATE accessory_status a SET owned = false
      FROM purchases p
      WHERE p.id = ${id}
        AND a.console_id = p.console_id
        AND a.accessory_index = ANY(p.items)
        AND NOT EXISTS (
          SELECT 1 FROM purchases o
          WHERE o.console_id = p.console_id AND o.id <> p.id AND a.accessory_index = ANY(o.items)
        )`,
    db`DELETE FROM purchases WHERE id = ${id}`,
  ]);
  return { ok: true };
}

export async function setAccessory(db: Db, a: AccessoryInput) {
  await db`
    INSERT INTO accessory_status (console_id, accessory_index, owned)
    VALUES (${a.console_id}, ${a.accessory_index}, ${a.owned})
    ON CONFLICT (console_id, accessory_index) DO UPDATE SET owned = EXCLUDED.owned`;
  return { ok: true };
}

export async function setFrame(db: Db, f: { frame_id: string; owned: boolean }) {
  await db`
    INSERT INTO frame_status (frame_id, owned) VALUES (${f.frame_id}, ${f.owned})
    ON CONFLICT (frame_id) DO UPDATE SET owned = EXCLUDED.owned`;
  return { ok: true };
}

/**
 * Traz o backup do navegador. Pode ser repetido sem duplicar nada: de cada
 * compra igual (console, itens, valor e nota) só entram as que ainda faltam.
 * O que já está no banco vence, porque é mais novo que o backup.
 */
export async function importBackup(db: Db, b: BackupInput) {
  const lots = new Map<string, PurchaseInput & { copies: number }>();
  for (const p of b.purchases) {
    const key = JSON.stringify([p.console_id, p.items, p.price, p.note]);
    const lot = lots.get(key);
    if (lot) lot.copies += 1;
    else lots.set(key, { ...p, copies: 1 });
  }
  await db.transaction([
    db`SELECT pg_advisory_xact_lock(4712)`,
    ...b.quotes.map(
      (q) => db`
        INSERT INTO quotes (console_id, quote, notes, updated_at)
        VALUES (${q.console_id}, ${q.quote}, ${q.notes}, now())
        ON CONFLICT (console_id) DO NOTHING`
    ),
    ...[...lots.values()].flatMap((p) => [
      db`
        INSERT INTO accessory_status (console_id, accessory_index, owned)
        SELECT ${p.console_id}, i, true FROM unnest(${p.items}::int[]) AS i
        ON CONFLICT (console_id, accessory_index) DO NOTHING`,
      db`
        INSERT INTO purchases (console_id, items, price, note)
        SELECT ${p.console_id}, ${p.items}::int[], ${p.price}, ${p.note}
        FROM generate_series(1, ${p.copies}::int - (
          SELECT count(*)::int FROM purchases
          WHERE console_id = ${p.console_id} AND items = ${p.items}::int[]
            AND price = ${p.price}::numeric AND note = ${p.note}
        ))`,
    ]),
    ...b.accessories.map(
      (a) => db`
        INSERT INTO accessory_status (console_id, accessory_index, owned)
        VALUES (${a.console_id}, ${a.accessory_index}, ${a.owned})
        ON CONFLICT (console_id, accessory_index) DO NOTHING`
    ),
    ...b.frames.map(
      (id) => db`
        INSERT INTO frame_status (frame_id, owned) VALUES (${id}, true)
        ON CONFLICT (frame_id) DO NOTHING`
    ),
  ]);
  return { ok: true };
}

/**
 * Passa tudo de uma ficha antiga para o modelo escolhido. Itens que a ficha
 * nova não tem vão para a nota da compra; os marcados sem compra, para as notas
 * do console.
 */
export async function remapLegacy(
  db: Db,
  { legacy, to }: { legacy: LegacyConsole; to: GameConsole }
) {
  const map = legacy.acc.map((name, i) => ({ i, name, to: translateItem(legacy, to.acc, i) }));
  const kept = map.filter((m) => m.to !== null);
  const lost = map.filter((m) => m.to === null);
  const from = kept.map((m) => m.i);
  const dest = kept.map((m) => m.to as number);
  const lostItems = lost.map((m) => m.i);
  const lostNames = lost.map((m) => m.name);
  await db.transaction([
    db`
      INSERT INTO quotes (console_id, notes)
      SELECT ${legacy.id}, 'Também tem: ' || string_agg(l.name, ', ' ORDER BY l.src)
      FROM accessory_status a
      JOIN unnest(${lostItems}::int[], ${lostNames}::text[]) AS l(src, name) ON l.src = a.accessory_index
      WHERE a.console_id = ${legacy.id} AND a.owned AND NOT EXISTS (
        SELECT 1 FROM purchases p WHERE p.console_id = ${legacy.id} AND l.src = ANY(p.items)
      )
      HAVING count(*) > 0
      ON CONFLICT (console_id) DO UPDATE SET
        notes = concat_ws(E'\n', NULLIF(quotes.notes, ''), EXCLUDED.notes)`,
    db`
      UPDATE purchases p SET
        console_id = ${to.id},
        items = ARRAY(
          SELECT DISTINCT m.dest FROM unnest(${from}::int[], ${dest}::int[]) AS m(src, dest)
          WHERE m.src = ANY(p.items) ORDER BY m.dest
        ),
        note = concat_ws(' · ', NULLIF(p.note, ''), (
          SELECT 'Também veio: ' || string_agg(l.name, ', ' ORDER BY l.src)
          FROM unnest(${lostItems}::int[], ${lostNames}::text[]) AS l(src, name)
          WHERE l.src = ANY(p.items)
        ))
      WHERE p.console_id = ${legacy.id}`,
    db`
      INSERT INTO accessory_status (console_id, accessory_index, owned)
      SELECT DISTINCT ${to.id}, m.dest, true
      FROM accessory_status a
      JOIN unnest(${from}::int[], ${dest}::int[]) AS m(src, dest) ON m.src = a.accessory_index
      WHERE a.console_id = ${legacy.id} AND a.owned
      ON CONFLICT (console_id, accessory_index) DO UPDATE SET owned = true`,
    db`DELETE FROM accessory_status WHERE console_id = ${legacy.id}`,
    db`
      INSERT INTO quotes (console_id, quote, notes, updated_at)
      SELECT ${to.id}, quote, notes, updated_at FROM quotes WHERE console_id = ${legacy.id}
      ON CONFLICT (console_id) DO UPDATE SET
        quote = CASE WHEN quotes.quote > 0 THEN quotes.quote ELSE EXCLUDED.quote END,
        notes = concat_ws(E'\n', NULLIF(quotes.notes, ''), NULLIF(EXCLUDED.notes, ''))`,
    db`DELETE FROM quotes WHERE console_id = ${legacy.id}`,
  ]);
  return { ok: true };
}
