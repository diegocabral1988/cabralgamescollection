import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CollectionState } from "@/data/consoles";
import { FAKE_URL, installFakeNeon } from "./neon-fake";
import { DELETE, POST } from "@/app/api/purchases/route";
import { PUT as putAccessory } from "@/app/api/accessories/route";
import { PUT as putFrame } from "@/app/api/frames/route";
import { PUT as putQuote } from "@/app/api/quotes/route";
import { POST as postImport } from "@/app/api/import/route";
import { POST as postRemap } from "@/app/api/remap/route";
import { POST as postLogin } from "@/app/api/login/route";
import { GET as getState } from "@/app/api/state/route";
import { GET as getHealth } from "@/app/api/health/route";

let pg: PGlite;

const req = (body: unknown) =>
  new Request("http://localhost/api", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const state = async () => (await (await getState()).json()) as CollectionState;
const owned = (s: CollectionState, id: string) =>
  s.accessories.filter((a) => a.console_id === id).map((a) => a.accessory_index).sort();
const buy = (console_id: string, items: number[], price: number, note = "") =>
  POST(req({ console_id, items, price, note }));

beforeAll(async () => {
  pg = await installFakeNeon();
  vi.stubEnv("DATABASE_URL", FAKE_URL);
  expect((await getState()).status).toBe(200);
});
beforeEach(async () => {
  await pg.exec("TRUNCATE quotes, purchases, accessory_status, frame_status, login_failures");
});

describe("compras", () => {
  it("grava a compra e marca os itens", async () => {
    expect((await buy("nes", [1, 0, 1], 76.64, " OLX ")).status).toBe(200);
    const s = await state();
    expect(s.purchases).toMatchObject([{ console_id: "nes", items: [0, 1], price: 76.64, note: "OLX" }]);
    expect(owned(s, "nes")).toEqual([0, 1]);
  });

  it("aceita presente a R$ 0", async () => {
    expect((await buy("nes", [0], 0)).status).toBe(200);
  });

  it("ao apagar, desmarca só o que nenhuma outra compra cobre", async () => {
    await buy("nes", [0, 1], 50);
    await buy("nes", [1, 2], 20);
    await buy("snes", [0], 90);
    const [first] = (await state()).purchases;
    await DELETE(new Request(`http://localhost/api/purchases?id=${first.id}`));
    const s = await state();
    expect(s.purchases).toHaveLength(2);
    expect(owned(s, "nes")).toEqual([1, 2]);
    expect(owned(s, "snes")).toEqual([0]);
  });

  it("não deixa metade gravada quando uma parte falha", async () => {
    await pg.exec("ALTER TABLE accessory_status ADD CONSTRAINT falha CHECK (accessory_index <> 3)");
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await buy("nes", [3], 10);
    await pg.exec("ALTER TABLE accessory_status DROP CONSTRAINT falha");
    quiet.mockRestore();
    expect(res.status).toBe(500);
    expect((await res.json()).error).not.toContain("falha");
    expect((await state()).purchases).toHaveLength(0);
  });

  it.each([
    ["console fora do catálogo", { console_id: "xpto", items: [0], price: 1 }],
    ["ficha antiga", { console_id: "megadrive", items: [0], price: 1 }],
    ["sem itens", { console_id: "nes", items: [], price: 1 }],
    ["item inexistente", { console_id: "nes", items: [99], price: 1 }],
    ["preço negativo", { console_id: "nes", items: [0], price: -1 }],
    ["preço em texto", { console_id: "nes", items: [0], price: "abc" }],
    ["JSON quebrado", "{"],
    ["corpo nulo", "null"],
  ])("recusa com 400: %s", async (_, body) => {
    expect((await POST(req(body))).status).toBe(400);
    expect((await state()).purchases).toHaveLength(0);
  });

  it("recusa apagar com id inválido", async () => {
    for (const id of ["", "0", "1.5", "abc"]) {
      expect((await DELETE(new Request(`http://localhost/api/purchases?id=${id}`))).status).toBe(400);
    }
  });
});

it("grava cotação, acessório e quadro, e atualiza em vez de duplicar", async () => {
  await putQuote(req({ console_id: "n64", quote: 300, notes: "a" }));
  await putQuote(req({ console_id: "n64", quote: 280.5, notes: "b" }));
  await putAccessory(req({ console_id: "n64", accessory_index: 2, owned: true }));
  await putAccessory(req({ console_id: "n64", accessory_index: 2, owned: false }));
  await putFrame(req({ frame_id: "frame-gbp", owned: true }));
  const s = await state();
  expect(s.quotes).toEqual([{ console_id: "n64", quote: 280.5, notes: "b" }]);
  expect(s.accessories).toEqual([]);
  expect(s.frames).toEqual(["frame-gbp"]);
});

describe("importação do navegador", () => {
  const lot = { console_id: "nes", items: [0], price: 76.64, note: "" };

  it("repetida não duplica, e o que está no banco vence", async () => {
    await buy("nes", [0], 76.64);
    await putQuote(req({ console_id: "nes", quote: 90, notes: "nova" }));
    const backup = {
      quotes: [{ console_id: "nes", quote: 10, notes: "velha" }],
      purchases: [lot, lot, { ...lot, console_id: "megadrive", price: 30 }],
      accessories: [{ console_id: "nes", accessory_index: 4, owned: true }],
      frames: ["frame-gbp"],
    };
    for (let i = 0; i < 3; i++) expect((await postImport(req(backup))).status).toBe(200);
    const s = await state();
    expect(s.purchases.filter((p) => p.console_id === "nes")).toHaveLength(2);
    expect(s.purchases.filter((p) => p.console_id === "megadrive")).toHaveLength(1);
    expect(s.quotes).toEqual([{ console_id: "nes", quote: 90, notes: "nova" }]);
    expect(owned(s, "nes")).toEqual([0, 4]);
    expect(s.frames).toEqual(["frame-gbp"]);
  });

  it("recusa tudo se um registro for inválido", async () => {
    expect((await postImport(req({ purchases: [lot, { ...lot, items: [99] }] }))).status).toBe(400);
    expect((await state()).purchases).toHaveLength(0);
  });
});

describe("ficha antiga", () => {
  it("passa compras, marcas e cotação para o modelo escolhido", async () => {
    // itens antigos: 0 console, 3 fonte, 6 Sega Mouse (não existe na ficha nova)
    await postImport(
      req({
        purchases: [
          { console_id: "megadrive", items: [0], price: 30, note: "" },
          { console_id: "megadrive", items: [3, 6], price: 45, note: "feira" },
        ],
        quotes: [{ console_id: "megadrive", quote: 200, notes: "antiga" }],
      })
    );
    await putQuote(req({ console_id: "md1", quote: 0, notes: "já tinha" }));
    expect((await postRemap(req({ from: "megadrive", to: "md1" }))).status).toBe(200);
    const s = await state();
    expect(s.purchases).toMatchObject([
      { console_id: "md1", items: [0], price: 30, note: "" },
      { console_id: "md1", items: [3], price: 45, note: "feira · Também veio: Sega Mouse" },
    ]);
    expect(owned(s, "md1")).toEqual([0, 3]);
    expect(s.quotes).toEqual([{ console_id: "md1", quote: 200, notes: "já tinha\nantiga" }]);
  });

  it("guarda nas notas o item marcado sem compra que o modelo novo não tem", async () => {
    await postImport(
      req({ accessories: [0, 6, 7].map((i) => ({ console_id: "megadrive", accessory_index: i, owned: true })) })
    );
    await postRemap(req({ from: "megadrive", to: "md1" }));
    const s = await state();
    expect(owned(s, "md1")).toEqual([0]);
    expect(s.quotes).toEqual([
      { console_id: "md1", quote: 0, notes: "Também tem: Sega Mouse, Menacer (bazuca light gun)" },
    ]);
  });

  it("só aceita modelos da mesma família", async () => {
    expect((await postRemap(req({ from: "megadrive", to: "nes" }))).status).toBe(400);
    expect((await postRemap(req({ from: "nes", to: "md1" }))).status).toBe(400);
  });
});

describe("login", () => {
  const enter = (password: string, ip = "1.1.1.1") => {
    const body = new FormData();
    body.set("password", password);
    return postLogin(
      new Request("http://localhost/api/login", { method: "POST", body, headers: { "x-forwarded-for": ip } })
    );
  };

  it("bloqueia o endereço depois de 10 erros, sem afetar os outros", async () => {
    vi.stubEnv("SITE_PASSWORD", "senha-de-teste");
    for (let i = 0; i < 10; i++) {
      expect((await enter("errada")).headers.get("location")).toContain("erro=1");
    }
    expect((await enter("senha-de-teste")).headers.get("location")).toContain("erro=limite");
    const ok = await enter("senha-de-teste", "2.2.2.2");
    expect(ok.headers.get("location")).toBe("http://localhost/");
    expect(ok.headers.get("set-cookie")).toMatch(/cgc_auth=\d+\.[0-9a-f]{64}.*HttpOnly/i);
  });
});

it("login continua funcionando com o banco fora do ar", async () => {
  vi.stubEnv("SITE_PASSWORD", "senha-de-teste");
  await pg.exec("ALTER TABLE login_failures RENAME TO fora");
  try {
    const body = new FormData();
    body.set("password", "senha-de-teste");
    const res = await postLogin(new Request("http://localhost/api/login", { method: "POST", body }));
    expect(res.headers.get("location")).toBe("http://localhost/");
  } finally {
    await pg.exec("ALTER TABLE fora RENAME TO login_failures");
  }
});

it("diagnóstico público não mostra dados da coleção", async () => {
  await buy("nes", [0], 10);
  expect(Object.keys(await (await getHealth()).json()).sort()).toEqual(["database_url", "db", "site_password"]);
});
