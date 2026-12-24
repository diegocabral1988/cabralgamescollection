"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DB } from "@/data/consoles";
import { markBackupSent, pendingBackup } from "@/lib/backup";
import { emptyState, isOwned, pad, quoteOf } from "@/lib/collection";
import { useCollection } from "@/lib/useCollection";
import type { BackupInput } from "@/lib/validate";
import Header from "./Header";
import Overview from "./Overview";
import Filters, { FilterState, initialFilters } from "./Filters";
import ConsoleCard from "./ConsoleCard";
import ConsoleModal from "./ConsoleModal";
import LegacyBanner from "./LegacyBanner";
import ProjectBoard from "./ProjectBoard";

// Carimbo do build: mostra no rodapé qual versão está no ar. Na Vercel vem o
// commit publicado; em desenvolvimento, "local".
const BUILD_ID = (process.env.NEXT_PUBLIC_BUILD_ID || "local").slice(0, 7);

/** Quantos cards entram por vez, para a página não virar uma rolagem sem fim. */
const PAGE = 24;

export default function CollectionApp() {
  const col = useCollection();
  const ready = !!col.state;
  const state = col.state ?? emptyState;
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [visible, setVisible] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [backup, setBackup] = useState<BackupInput | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => setBackup(pendingBackup()), []);

  const doImport = async () => {
    if (!backup) return;
    setImporting(true);
    if (await col.importBackup(backup)) {
      markBackupSent();
      setBackup(null);
    }
    setImporting(false);
  };

  const changeFilters = (f: FilterState) => {
    setFilters(f);
    setVisible(PAGE);
  };

  const filtered = useMemo(() => {
    const txt = filters.search.trim().toLowerCase();
    return DB.filter((c) => {
      if (filters.brand !== "all" && c.brand !== filters.brand) return false;
      if (filters.family !== "all" && c.family !== filters.family) return false;
      if (filters.decade !== "all" && Math.floor(c.year / 10) * 10 !== +filters.decade)
        return false;
      if (filters.type !== "all" && c.type !== filters.type) return false;
      if (txt && !`${c.name} ${c.brand} ${c.desc}`.toLowerCase().includes(txt)) return false;
      const owned = isOwned(state, c.id);
      const quoted = Number(quoteOf(state, c.id)?.quote) > 0;
      if (filters.status === "owned" && !owned) return false;
      if (filters.status === "quoted" && !(quoted && !owned)) return false;
      if (filters.status === "none" && (quoted || owned)) return false;
      if (filters.status === "fav" && !c.fav) return false;
      if (filters.status === "wall" && !c.wall) return false;
      return true;
    });
  }, [filters, state]);

  const openConsole = openId ? DB.find((c) => c.id === openId) : null;
  const close = useCallback(() => setOpenId(null), []);

  return (
    <main className="shell">
      <Header status={col.loadError ? "offline" : ready ? "online" : "loading"} />

      <nav className="jump" aria-label="Seções">
        <a href="#acervo">Acervo</a>
        <a href="#catalogo">Catálogo</a>
        <a href="#parede">Parede</a>
        <a href="#quadros">Quadros</a>
      </nav>

      {col.loadError && (
        <div className="data-alert" role="alert" id={ready ? undefined : "acervo"}>
          <p>
            <b>
              {ready
                ? "Os dados podem estar desatualizados."
                : "Não consegui carregar a sua coleção."}
            </b>{" "}
            {col.loadError}
            {!ready && " O catálogo abaixo funciona, mas os seus números e compras não aparecem."}
          </p>
          <button className="btn ghost" onClick={() => col.reload()}>
            Tentar de novo
          </button>
        </div>
      )}

      {ready && <Overview state={state} />}
      {!ready && !col.loadError && (
        <p className="data-wait" id="acervo">
          Carregando o seu acervo…
        </p>
      )}

      {ready && backup && (
        <div className="import-banner">
          <p>
            Encontramos dados do tracker antigo neste navegador: {backup.purchases.length} compras,{" "}
            {backup.quotes.length} cotações e {backup.accessories.length + backup.frames.length}{" "}
            itens marcados. Quer enviá-los para o banco online? O que já está no banco não muda.
          </p>
          <button className="btn ghost" onClick={doImport} disabled={importing}>
            {importing ? "Importando…" : "Importar meus dados locais"}
          </button>
        </div>
      )}

      {ready && <LegacyBanner state={state} onRemap={col.remap} />}

      <section id="catalogo" aria-label="Catálogo de consoles">
        <div className="sec-head">
          <h2>
            Catálogo
            <span className="underbar" />
          </h2>
          <span className="ml mono" role="status">
            {pad(filtered.length)} / {pad(DB.length)}
          </span>
        </div>

        <Filters filters={filters} onChange={changeFilters} />

        <div className="grid">
          {filtered.slice(0, visible).map((c, i) => (
            <ConsoleCard
              key={c.id}
              c={c}
              index={i}
              state={state}
              ready={ready}
              onOpen={setOpenId}
            />
          ))}
        </div>
        {filtered.length === 0 && <p className="data-wait">Nenhum console com esses filtros.</p>}
        {filtered.length > visible && (
          <button className="btn ghost full" onClick={() => setVisible((n) => n + PAGE)}>
            Mostrar mais {Math.min(PAGE, filtered.length - visible)} de {filtered.length - visible}
          </button>
        )}
      </section>

      <ProjectBoard
        state={state}
        ready={ready}
        onOpen={setOpenId}
        onToggleFrame={col.toggleFrame}
      />

      {openConsole && (
        <ConsoleModal
          // aberta antes de os dados chegarem, a ficha recomeça com a cotação e as
          // notas gravadas: salvar os campos vazios apagaria as duas
          key={`${openConsole.id}-${ready}`}
          c={openConsole}
          state={state}
          ready={ready}
          onClose={close}
          onSaveQuote={(q, n) => col.saveQuote(openConsole.id, q, n)}
          onAddPurchase={(items, price, note) =>
            col.addPurchase(openConsole.id, items, price, note)
          }
          onDeletePurchase={col.deletePurchase}
          onToggleAccessory={(x, owned) => col.toggleAccessory(openConsole.id, x, owned)}
        />
      )}

      {col.saveError && (
        <div className="save-alert" role="alert">
          <p>
            <b>A alteração não foi salva.</b> {col.saveError}
          </p>
          <button className="btn ghost" onClick={col.clearSaveError}>
            Fechar aviso
          </button>
        </div>
      )}

      <footer className="site">
        <span>Score: Cabral_Legacy</span>
        <span className="build mono">
          {DB.length} consoles · build {BUILD_ID}
        </span>
      </footer>
    </main>
  );
}
