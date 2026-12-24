"use client";

import { useEffect, useRef, useState } from "react";
import { CollectionState, GameConsole } from "@/data/consoles";
import { parseMoney, quoteOf } from "@/lib/collection";
import DevicePhoto from "./DevicePhoto";
import PurchaseKit from "./PurchaseKit";
import AccessoryChecklist from "./AccessoryChecklist";

export default function ConsoleModal({
  c,
  state,
  ready,
  onClose,
  onSaveQuote,
  onAddPurchase,
  onDeletePurchase,
  onToggleAccessory,
}: {
  c: GameConsole;
  state: CollectionState;
  /** Falso enquanto os dados da coleção não chegaram: sem eles não se grava. */
  ready: boolean;
  onClose: () => void;
  onSaveQuote: (quote: number, notes: string) => Promise<boolean>;
  onAddPurchase: (items: number[], price: number, note: string) => Promise<boolean>;
  onDeletePurchase: (id: number) => Promise<boolean>;
  onToggleAccessory: (index: number, owned: boolean) => void;
}) {
  const saved = quoteOf(state, c.id);
  const [quote, setQuote] = useState(
    saved && Number(saved.quote) > 0 ? String(saved.quote).replace(".", ",") : ""
  );
  const [notes, setNotes] = useState(saved?.notes ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "invalid">("idle");
  const dialog = useRef<HTMLDivElement>(null);

  // Ao abrir: foco dentro da ficha e página de trás parada. Ao fechar: devolve
  // o foco para o card de onde a pessoa veio.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !dialog.current) return;
      // o Tab circula só dentro da ficha
      const items = dialog.current.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href]"
      );
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === dialog.current)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = async () => {
    const value = quote.trim() ? parseMoney(quote) : 0;
    if (value === null) {
      setStatus("invalid");
      return;
    }
    setStatus("saving");
    setStatus((await onSaveQuote(value, notes)) ? "saved" : "idle");
  };

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={c.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" ref={dialog} tabIndex={-1}>
        <button className="close" onClick={onClose} aria-label="Fechar">
          ×
        </button>
        <DevicePhoto c={c} size="modal" />
        <h2>{c.name}</h2>
        <p className="m-meta">
          {c.brand} · {c.year} · {c.type} · {c.rarity}
        </p>
        <p className="lore">{c.desc}</p>

        {(c.gen || c.units || c.games || c.tip || c.wall || c.family) && (
          <div className="dossier">
            <div className="d-grid">
              {c.gen && (
                <div>
                  <span className="k">Geração</span>
                  <span className="v">{c.gen}ª</span>
                </div>
              )}
              {c.units && (
                <div>
                  <span className="k">Unidades vendidas</span>
                  <span className="v">{c.units}</span>
                </div>
              )}
              {c.family && (
                <div>
                  <span className="k">Família</span>
                  <span className="v">{c.family}</span>
                </div>
              )}
              <div>
                <span className="k">Acessórios mapeados</span>
                <span className="v">{c.acc.length}</span>
              </div>
              {c.wall && (
                <div>
                  <span className="k">Parede PlayStation</span>
                  <span className="v acc">Painel {c.wall}</span>
                </div>
              )}
            </div>
            {c.games && c.games.length > 0 && (
              <p className="d-games">
                <span className="k">Jogos-chave</span> {c.games.join(" · ")}
              </p>
            )}
            {c.tip && (
              <p className="d-tip">
                <span className="k">Dica de compra</span> {c.tip}
              </p>
            )}
          </div>
        )}

        {!ready && (
          <p className="data-wait">
            A sua coleção não está carregada, então não dá para gravar agora.
          </p>
        )}

        <div className="msec">
          <span className="ml">
            <span className="n">01</span> Cotação de referência
          </span>
          <div className="inrow">
            <div className="inbox">
              <label htmlFor="in-quote">Melhor cotação do conjunto (R$)</label>
              <input
                id="in-quote"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={quote}
                aria-invalid={status === "invalid"}
                onChange={(e) => {
                  setQuote(e.target.value);
                  setStatus("idle");
                }}
              />
            </div>
            <div className="inbox wide">
              <label htmlFor="in-notes">Notas — vendedor, estado, links</label>
              <textarea
                id="in-notes"
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setStatus("idle");
                }}
              />
            </div>
          </div>
          <button
            className="btn ghost full"
            onClick={save}
            disabled={!ready || status === "saving"}
          >
            {status === "saving" ? "Salvando…" : "Salvar cotação e notas"}
          </button>
          <p className={`feedback${status === "invalid" ? " err" : ""}`} role="status">
            {status === "saved" && "Salvo"}
            {status === "invalid" && "Digite um valor como 150 ou 149,90"}
          </p>
        </div>

        <PurchaseKit
          c={c}
          state={state}
          ready={ready}
          onAdd={onAddPurchase}
          onDelete={onDeletePurchase}
        />
        <AccessoryChecklist c={c} state={state} ready={ready} onToggle={onToggleAccessory} />
      </div>
    </div>
  );
}
