"use client";

import { useCallback, useState } from "react";
import useSWR from "swr";
import type { CollectionState } from "@/data/consoles";

/** Faz o pedido e, se falhar, lança um Error com o motivo que o servidor deu. */
async function request(url: string, init?: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error("Sem conexão com o servidor.");
  }
  if (res.status === 401) window.location.assign("/login");
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `O servidor respondeu com erro ${res.status}.`);
  return body;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

type Change = (s: CollectionState) => CollectionState;

/**
 * Dados da coleção e todas as gravações. Cada gravação aparece na tela na hora,
 * é desfeita se o servidor recusar e devolve `true` só depois que o servidor
 * confirmou — quem chama nunca deve mostrar "salvo" antes disso.
 */
export function useCollection() {
  const { data, error, mutate, isLoading } = useSWR<CollectionState, Error>("/api/state", request);
  const [saveError, setSaveError] = useState<string | null>(null);

  const save = useCallback(
    async (url: string, init: RequestInit, change?: Change): Promise<boolean> => {
      setSaveError(null);
      try {
        await mutate(
          async () => {
            await request(url, init);
            return undefined;
          },
          {
            optimisticData: change
              ? (current, shown) => {
                  const base = shown ?? current;
                  return (base ? change(base) : base) as CollectionState;
                }
              : undefined,
            populateCache: false,
            revalidate: true,
            rollbackOnError: true,
          }
        );
        return true;
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : String(e));
        return false;
      }
    },
    [mutate]
  );

  const saveQuote = (console_id: string, quote: number, notes: string) =>
    save("/api/quotes", json("PUT", { console_id, quote, notes }), (s) => ({
      ...s,
      quotes: [...s.quotes.filter((q) => q.console_id !== console_id), { console_id, quote, notes }],
    }));

  const markAccessories = (s: CollectionState, console_id: string, items: number[], owned: boolean) => [
    ...s.accessories.filter((a) => !(a.console_id === console_id && items.includes(a.accessory_index))),
    ...(owned ? items.map((accessory_index) => ({ console_id, accessory_index, owned: true })) : []),
  ];

  const addPurchase = (console_id: string, items: number[], price: number, note: string) =>
    save("/api/purchases", json("POST", { console_id, items, price, note }), (s) => ({
      ...s,
      purchases: [
        ...s.purchases,
        { id: -Date.now(), console_id, items, price, note, purchased_at: new Date().toISOString() },
      ],
      accessories: markAccessories(s, console_id, items, true),
    }));

  const deletePurchase = (id: number) =>
    save(`/api/purchases?id=${id}`, { method: "DELETE" }, (s) => {
      const gone = s.purchases.find((p) => p.id === id);
      if (!gone) return s;
      const purchases = s.purchases.filter((p) => p.id !== id);
      const still = new Set(
        purchases.filter((p) => p.console_id === gone.console_id).flatMap((p) => p.items)
      );
      const freed = gone.items.filter((i) => !still.has(i));
      return { ...s, purchases, accessories: markAccessories(s, gone.console_id, freed, false) };
    });

  const toggleAccessory = (console_id: string, accessory_index: number, owned: boolean) =>
    save("/api/accessories", json("PUT", { console_id, accessory_index, owned }), (s) => ({
      ...s,
      accessories: markAccessories(s, console_id, [accessory_index], owned),
    }));

  const toggleFrame = (frame_id: string, owned: boolean) =>
    save("/api/frames", json("PUT", { frame_id, owned }), (s) => ({
      ...s,
      frames: owned ? [...s.frames, frame_id] : s.frames.filter((f) => f !== frame_id),
    }));

  const importBackup = (backup: unknown) => save("/api/import", json("POST", backup));
  const remap = (from: string, to: string) => save("/api/remap", json("POST", { from, to }));

  return {
    state: data,
    loadError: error?.message ?? null,
    loading: isLoading,
    reload: () => mutate(),
    saveError,
    clearSaveError: () => setSaveError(null),
    saveQuote,
    addPurchase,
    deletePurchase,
    toggleAccessory,
    toggleFrame,
    importBackup,
    remap,
  };
}
