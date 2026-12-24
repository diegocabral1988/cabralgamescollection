import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CollectionState, DB } from "@/data/consoles";
import photos from "@/data/photos.json";
import { FRAMES, WALL } from "@/data/projects";
import { createSession, validSession } from "@/lib/auth";
import { backupSize, readLocalBackup } from "@/lib/backup";
import { emptyState, isOwned, parseMoney, pendingLegacy } from "@/lib/collection";
import { computeProgress } from "@/lib/gamification";
import { LEGACY, translateItem } from "@/lib/legacy";
import { parseBackup } from "@/lib/validate";
import { middleware } from "@/middleware";

const having = (...ids: string[]): CollectionState => ({
  ...emptyState,
  accessories: ids.map((console_id) => ({ console_id, accessory_index: 0, owned: true })),
});

afterEach(() => vi.unstubAllEnvs());

describe("catálogo", () => {
  it("tem ids únicos e o próprio aparelho como primeiro item", () => {
    expect(new Set(DB.map((c) => c.id)).size).toBe(DB.length);
    for (const c of DB) expect(c.acc[0], c.id).toMatch(/^(Console|Unidade)/);
  });
  it("toda foto tem console, autor, licença livre e endereço do Wikimedia", () => {
    const ids = new Set(DB.map((c) => c.id));
    for (const id of Object.keys(photos)) expect(ids.has(id), id).toBe(true);
    for (const { id, photo } of DB) {
      if (!photo) continue;
      expect(photo.author, id).toBeTruthy();
      expect(photo.license, id).toMatch(/^(domínio público|CC0|CC BY(-SA)? \d\.\d)$/);
      for (const url of [photo.photo, photo.photoLarge]) {
        expect(url, id).toMatch(/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//);
      }
    }
    expect(DB.filter((c) => !c.photo).map((c) => c.id).sort()).toEqual(["md3", "msevolution"]);
  });
  it("está em ordem de lançamento", () => {
    const years = DB.map((c) => c.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });
  it("projetos e fichas antigas apontam para consoles que existem", () => {
    const ids = new Set(DB.map((c) => c.id));
    for (const id of [
      ...WALL.map((w) => w.consoleId),
      ...FRAMES.flatMap((f) => f.consoleId ?? []),
      ...LEGACY.flatMap((l) => l.models),
    ]) {
      expect(ids.has(id), id).toBe(true);
    }
    for (const l of LEGACY) expect(ids.has(l.id)).toBe(false);
  });
});

describe("console em casa e XP", () => {
  it("só o aparelho conta, não um acessório", () => {
    const s: CollectionState = {
      ...emptyState,
      accessories: [{ console_id: "nes", accessory_index: 1, owned: true }],
    };
    expect(isOwned(s, "nes")).toBe(false);
    expect(isOwned(having("nes"), "nes")).toBe(true);
  });
  it("conquista desbloqueada soma no XP", () => {
    // console 100 + acessório 10 + "Primeira aquisição" 50
    expect(computeProgress(having("nes")).xp).toBe(160);
  });
  it("família de um só modelo não é linhagem completa", () => {
    expect(computeProgress(having("wii")).stats.familiesComplete).toBe(0);
    expect(computeProgress(having("switch", "switchlite", "switcholed", "switch2")).stats.familiesComplete).toBe(1);
  });
});

it("lê valores em reais", () => {
  expect(["10", "149,90", " 0 ", "12.5"].map(parseMoney)).toEqual([10, 149.9, 0, 12.5]);
  expect(["", "abc", "-1", "1.234,56", "1,234", "1e3"].map(parseMoney)).toEqual(Array(6).fill(null));
});

describe("ficha antiga", () => {
  const [md] = LEGACY;
  const acc = (id: string) => DB.find((c) => c.id === id)!.acc;
  it("traduz a posição dos itens pelo nome", () => {
    expect(translateItem(md, acc("md2"), 0)).toBe(0);
    expect(acc("md2")[translateItem(md, acc("md2"), 2)!]).toBe("Controle 6 botões (x2)");
    expect(translateItem(md, acc("md2"), 6)).toBeNull();
  });
  it("aparece enquanto houver registro nela", () => {
    expect(pendingLegacy(emptyState)).toEqual([]);
    expect(pendingLegacy(having("megadrive")).map((l) => l.id)).toEqual(["megadrive"]);
  });
});

describe("backup do navegador", () => {
  const read = (data: Record<string, string>) => readLocalBackup({ getItem: (k) => data[k] ?? null });
  it("ignora o tema e aproveita dados com partes quebradas", () => {
    expect(backupSize(read({ cgc_theme: "light", cgc_imported: "done" }))).toBe(0);
    const b = read({
      cgc_lots_nes: "{quebrado",
      cgc_lots_megadrive: JSON.stringify([{ items: ["0", 99], price: "30" }, null]),
      cgc_quote_snes: "120.5",
      "cgc_frame_frame-gbp": "true",
    });
    expect(b.purchases).toEqual([{ console_id: "megadrive", items: [0], price: 30, note: "" }]);
    expect(b.quotes).toEqual([{ console_id: "snes", quote: 120.5, notes: "" }]);
    expect(parseBackup({ ...b })).toEqual(b);
  });
});

describe("acesso", () => {
  const call = (path: string, method = "GET", cookie = "") =>
    middleware(new NextRequest(`http://localhost${path}`, { method, headers: cookie ? { cookie } : {} }));

  it("em produção sem senha, deixa ver mas não gravar", async () => {
    vi.stubEnv("SITE_PASSWORD", "");
    vi.stubEnv("VERCEL_ENV", "production");
    expect((await call("/api/state")).status).toBe(200);
    expect((await call("/api/purchases", "POST")).status).toBe(503);
  });
  it("com senha, exige sessão válida", async () => {
    vi.stubEnv("SITE_PASSWORD", "abc");
    expect((await call("/api/state")).status).toBe(401);
    expect((await call("/")).headers.get("location")).toBe("http://localhost/login");
    expect((await call("/api/state", "GET", `cgc_auth=${await createSession("abc")}`)).status).toBe(200);
  });
  it("sessão vence, e cai quando a senha muda ou o cookie é alterado", async () => {
    const t = await createSession("abc", 0);
    expect(await validSession(t, "abc", 1000)).toBe(true);
    expect(await validSession(t, "outra", 1000)).toBe(false);
    expect(await validSession(t, "abc")).toBe(false);
    expect(await validSession(`9${t}`, "abc")).toBe(false);
    expect(await validSession(undefined, "abc")).toBe(false);
  });
});
