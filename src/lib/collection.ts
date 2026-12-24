import { CollectionState, GameConsole, Purchase } from "@/data/consoles";
import { LEGACY } from "./legacy";

export const fmt = (v: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const pad = (n: number) => String(n).padStart(2, "0");

export const emptyState: CollectionState = { quotes: [], purchases: [], accessories: [], frames: [] };

export function quoteOf(state: CollectionState, id: string) {
  return state.quotes.find((q) => q.console_id === id);
}

export function lotsOf(state: CollectionState, id: string): Purchase[] {
  return state.purchases.filter((p) => p.console_id === id);
}

export function lotsTotal(state: CollectionState, id: string) {
  return lotsOf(state, id).reduce((s, l) => s + (Number(l.price) || 0), 0);
}

export function ownedSet(state: CollectionState, id: string) {
  const s = new Set<number>();
  state.accessories.forEach((a) => {
    if (a.console_id === id && a.owned) s.add(a.accessory_index);
  });
  return s;
}

/**
 * O console está em casa? Vale a marca do próprio aparelho (item 0), que a
 * compra liga sozinha. Comprar só um controle não conta, e presente a R$ 0 conta.
 */
export function isOwned(state: CollectionState, id: string) {
  return state.accessories.some((a) => a.console_id === id && a.accessory_index === 0 && a.owned);
}

/** Fichas antigas que ainda têm registros esperando a escolha do modelo. */
export function pendingLegacy(state: CollectionState) {
  return LEGACY.filter((l) =>
    [state.purchases, state.quotes, state.accessories].some((rows) =>
      rows.some((r) => r.console_id === l.id)
    )
  );
}

/** Lê um valor digitado em reais; devolve null se não for um valor válido. */
export function parseMoney(text: string): number | null {
  const t = text.trim();
  if (!/^\d+([.,]\d{1,2})?$/.test(t)) return null;
  return Number(t.replace(",", "."));
}

export function boughtSet(state: CollectionState, id: string) {
  const s = new Set<number>();
  lotsOf(state, id).forEach((l) => l.items.forEach((x) => s.add(x)));
  return s;
}

export function accProgress(state: CollectionState, c: GameConsole) {
  const owned = ownedSet(state, c.id);
  const done = c.acc.filter((_, x) => owned.has(x)).length;
  return Math.round((done / c.acc.length) * 100);
}
