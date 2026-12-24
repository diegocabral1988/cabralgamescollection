"use client";

import { useState } from "react";
import { CollectionState, DB } from "@/data/consoles";
import { fmt, lotsOf, pendingLegacy } from "@/lib/collection";

/**
 * Registros de fichas que foram divididas por modelo: pede para escolher em
 * qual modelo eles ficam. Some quando não há mais nada pendente.
 */
export default function LegacyBanner({
  state,
  onRemap,
}: {
  state: CollectionState;
  onRemap: (from: string, to: string) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);

  const choose = async (from: string, to: string) => {
    setBusy(true);
    await onRemap(from, to);
    setBusy(false);
  };

  return pendingLegacy(state).map((l) => {
    const lots = lotsOf(state, l.id);
    const total = lots.reduce((s, p) => s + Number(p.price), 0);
    return (
      <div className="import-banner" key={l.id}>
        <p>
          <b>{l.name}</b> agora tem uma ficha por modelo.{" "}
          {lots.length > 0
            ? `Você tem ${lots.length === 1 ? "1 compra" : `${lots.length} compras`} (R$ ${fmt(total)}) na ficha antiga.`
            : "Você tem anotações na ficha antiga."}{" "}
          Qual é o seu modelo?
        </p>
        <div className="banner-actions">
          {l.models.map((id) => (
            <button key={id} className="btn ghost" disabled={busy} onClick={() => choose(l.id, id)}>
              {DB.find((c) => c.id === id)?.name}
            </button>
          ))}
        </div>
      </div>
    );
  });
}
