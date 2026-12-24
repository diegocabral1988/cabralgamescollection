import { DB } from "@/data/consoles";
import { FRAMES } from "@/data/projects";
import { LEGACY } from "./legacy";
import type { BackupInput } from "./validate";

/**
 * Marca de backup já enviado. O nome mudou de `cgc_imported` porque a versão
 * antiga gravava "done" mesmo quando o envio falhava.
 */
const DONE_KEY = "cgc_import_ok";

/** Lê os dados que o tracker antigo deixou no navegador (chaves `cgc_*`). */
export function readLocalBackup(store: Pick<Storage, "getItem">): BackupInput {
  const backup: BackupInput = { quotes: [], purchases: [], accessories: [], frames: [] };
  for (const c of [...LEGACY, ...DB]) {
    const quote = parseFloat(store.getItem(`cgc_quote_${c.id}`) ?? "");
    const notes = store.getItem(`cgc_notes_${c.id}`) ?? "";
    if (quote > 0 || notes) {
      backup.quotes.push({ console_id: c.id, quote: quote > 0 ? quote : 0, notes });
    }
    for (const lot of parseLots(store.getItem(`cgc_lots_${c.id}`))) {
      const items = (Array.isArray(lot.items) ? lot.items : [])
        .map(Number)
        .filter((i) => Number.isInteger(i) && i >= 0 && i < c.acc.length);
      if (!items.length) continue;
      const price = Number(lot.price);
      backup.purchases.push({
        console_id: c.id,
        items,
        price: price > 0 ? price : 0,
        note: String(lot.note ?? ""),
      });
    }
    c.acc.forEach((_, i) => {
      if (store.getItem(`cgc_acc_${c.id}_${i}`) === "true") {
        backup.accessories.push({ console_id: c.id, accessory_index: i, owned: true });
      }
    });
  }
  backup.frames = FRAMES.map((f) => f.id).filter((id) => store.getItem(`cgc_frame_${id}`) === "true");
  return backup;
}

function parseLots(raw: string | null): { items?: unknown; price?: unknown; note?: unknown }[] {
  try {
    const lots = JSON.parse(raw ?? "[]");
    return Array.isArray(lots) ? lots.filter((l) => l && typeof l === "object") : [];
  } catch {
    return [];
  }
}

export const backupSize = (b: BackupInput) =>
  b.quotes.length + b.purchases.length + b.accessories.length + b.frames.length;

/** Backup ainda não enviado, ou null. Navegador sem armazenamento não tem backup. */
export function pendingBackup(): BackupInput | null {
  try {
    if (localStorage.getItem(DONE_KEY) === "done") return null;
    const backup = readLocalBackup(localStorage);
    return backupSize(backup) ? backup : null;
  } catch {
    return null;
  }
}

export function markBackupSent() {
  try {
    localStorage.setItem(DONE_KEY, "done");
  } catch {}
}
