"use client";

import { useState } from "react";
import { CollectionState, GameConsole } from "@/data/consoles";
import { boughtSet, fmt, lotsOf, lotsTotal, parseMoney } from "@/lib/collection";

export default function PurchaseKit({
  c,
  state,
  ready,
  onAdd,
  onDelete,
}: {
  c: GameConsole;
  state: CollectionState;
  ready: boolean;
  onAdd: (items: number[], price: number, note: string) => Promise<boolean>;
  onDelete: (id: number) => Promise<boolean>;
}) {
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const bought = boughtSet(state, c.id);
  const lots = lotsOf(state, c.id);

  const toggle = (x: number) => {
    const next = new Set(sel);
    if (next.has(x)) next.delete(x);
    else next.add(x);
    setSel(next);
    setMessage(null);
  };

  const add = async () => {
    const p = parseMoney(price);
    if (!sel.size) {
      setMessage({ text: "Selecione ao menos um item do kit", error: true });
      return;
    }
    if (p === null) {
      setMessage({
        text: "Informe o valor pago, como 149,90 (use 0 se foi presente)",
        error: true,
      });
      return;
    }
    setBusy(true);
    setMessage(null);
    const ok = await onAdd(
      [...sel].sort((a, b) => a - b),
      p,
      note.trim()
    );
    setBusy(false);
    // só limpa o formulário quando o servidor confirmou
    if (!ok) return;
    setSel(new Set());
    setPrice("");
    setNote("");
    setMessage({ text: "Compra registrada" });
  };

  return (
    <div className="msec">
      <span className="ml">
        <span className="n">02</span> Registrar compra por kit
      </span>
      <p className="hint">
        Selecione os itens que vieram na compra — um item ou um kit com vários — informe o valor
        pago pelo conjunto e adicione. Foi presente? Use 0. Itens já comprados aparecem com ✓.
      </p>
      <div className="chips">
        {c.acc.map((a, x) => (
          <button
            key={x}
            type="button"
            className={`chip${bought.has(x) ? " bought" : ""}${sel.has(x) ? " sel" : ""}`}
            aria-pressed={sel.has(x)}
            onClick={() => toggle(x)}
          >
            {a}
          </button>
        ))}
      </div>
      <div className="inrow">
        <div className="inbox">
          <label htmlFor="lot-price">Valor pago pelo kit (R$)</label>
          <input
            id="lot-price"
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
        <div className="inbox wide">
          <label htmlFor="lot-note">Nota da compra — opcional</label>
          <input
            id="lot-note"
            type="text"
            placeholder="Ex: OLX, vendedor João, CIB"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </div>
      <button className="btn full" onClick={add} disabled={!ready || busy}>
        {busy ? "Registrando…" : "Adicionar compra"}
      </button>
      <p className={`feedback${message?.error ? " err" : ""}`} role="status">
        {message?.text}
      </p>
      <ul className="lots">
        {lots.map((l) => (
          <li key={l.id}>
            <div>
              <span className="lot-items">
                {l.items.map((x) => c.acc[x] ?? "Item removido").join(" + ")}
              </span>
              <span className="lot-meta">
                {new Date(l.purchased_at).toLocaleDateString("pt-BR")}
                {l.note ? ` · ${l.note}` : ""}
              </span>
            </div>
            <div className="lot-right">
              <span className="lot-price">R$ {fmt(Number(l.price) || 0)}</span>
              <button
                className="lot-del"
                title="Excluir compra"
                aria-label={`Excluir compra de R$ ${fmt(Number(l.price) || 0)}`}
                disabled={!ready || l.id < 0}
                onClick={() => {
                  if (confirm("Excluir esta compra? Os itens dela também serão desmarcados."))
                    onDelete(l.id);
                }}
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
      {lots.length > 0 && (
        <div className="subtotal">
          <span className="ml">Total investido neste console</span>
          <span className="v">R$ {fmt(lotsTotal(state, c.id))}</span>
        </div>
      )}
    </div>
  );
}
