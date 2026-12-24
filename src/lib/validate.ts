import { DB, GameConsole } from "@/data/consoles";
import { FRAMES } from "@/data/projects";
import { legacyById } from "./legacy";

/** Erro do pedido (400): a mensagem vai para a tela de quem enviou. */
export class BadRequest extends Error {}

const MAX_MONEY = 10_000_000;
const MAX_TEXT = 5000;
const MAX_ROWS = 5000;

type Body = Record<string, unknown>;

/** Lê o JSON do pedido; corpo vazio, quebrado ou que não é objeto vira 400. */
export async function readBody(req: Request): Promise<Body> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new BadRequest("O pedido não é um JSON válido.");
  }
  return asObject(body);
}

function asObject(v: unknown): Body {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    throw new BadRequest("O pedido precisa ser um objeto JSON.");
  }
  return v as Body;
}

export function consoleOf(v: unknown): GameConsole {
  const c = typeof v === "string" ? DB.find((x) => x.id === v) : undefined;
  if (!c) throw new BadRequest("Console não encontrado no catálogo.");
  return c;
}

/** Id e tamanho da lista de acessórios, aceitando também as fichas antigas. */
function importTarget(v: unknown) {
  const legacy = typeof v === "string" ? legacyById(v) : undefined;
  const c = legacy ?? consoleOf(v);
  return { id: c.id, size: c.acc.length };
}

function money(v: unknown, field: string): number {
  const n = typeof v === "number" ? v : NaN;
  if (!Number.isFinite(n) || n < 0 || n > MAX_MONEY) {
    throw new BadRequest(`${field}: informe um número entre 0 e ${MAX_MONEY.toLocaleString("pt-BR")}.`);
  }
  return Math.round(n * 100) / 100;
}

function text(v: unknown, field: string): string {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") throw new BadRequest(`${field}: texto inválido.`);
  if (v.length > MAX_TEXT) throw new BadRequest(`${field}: limite de ${MAX_TEXT} caracteres.`);
  return v.trim();
}

function itemIndex(v: unknown, size: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= size) {
    throw new BadRequest("Item fora da lista de acessórios deste console.");
  }
  return v;
}

function itemList(v: unknown, size: number): number[] {
  if (!Array.isArray(v) || !v.length) throw new BadRequest("Selecione ao menos um item.");
  return [...new Set(v.map((x) => itemIndex(x, size)))].sort((a, b) => a - b);
}

function bool(v: unknown, field: string): boolean {
  if (typeof v !== "boolean") throw new BadRequest(`${field}: use verdadeiro ou falso.`);
  return v;
}

function list(v: unknown, field: string): Body[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BadRequest(`${field}: lista inválida.`);
  if (v.length > MAX_ROWS) throw new BadRequest(`${field}: registros demais em um só envio.`);
  return v.map(asObject);
}

export interface QuoteInput {
  console_id: string;
  quote: number;
  notes: string;
}
export interface PurchaseInput {
  console_id: string;
  items: number[];
  price: number;
  note: string;
}
export interface AccessoryInput {
  console_id: string;
  accessory_index: number;
  owned: boolean;
}
export interface BackupInput {
  quotes: QuoteInput[];
  purchases: PurchaseInput[];
  accessories: AccessoryInput[];
  frames: string[];
}

export function parseQuote(b: Body): QuoteInput {
  return {
    console_id: consoleOf(b.console_id).id,
    quote: money(b.quote, "Cotação"),
    notes: text(b.notes, "Notas"),
  };
}

export function parsePurchase(b: Body): PurchaseInput {
  const c = consoleOf(b.console_id);
  return {
    console_id: c.id,
    items: itemList(b.items, c.acc.length),
    price: money(b.price, "Valor pago"),
    note: text(b.note, "Nota da compra"),
  };
}

export function parseAccessory(b: Body): AccessoryInput {
  const c = consoleOf(b.console_id);
  return {
    console_id: c.id,
    accessory_index: itemIndex(b.accessory_index, c.acc.length),
    owned: bool(b.owned, "Situação"),
  };
}

function frameId(v: unknown): string {
  const f = FRAMES.find((x) => x.id === v);
  if (!f) throw new BadRequest("Quadro não encontrado.");
  return f.id;
}

export function parseFrame(b: Body) {
  return { frame_id: frameId(b.frame_id), owned: bool(b.owned, "Situação") };
}

export function parseRemap(b: Body) {
  const legacy = typeof b.from === "string" ? legacyById(b.from) : undefined;
  if (!legacy) throw new BadRequest("Ficha antiga desconhecida.");
  const to = consoleOf(b.to);
  if (!legacy.models.includes(to.id)) {
    throw new BadRequest(`${to.name} não é um modelo de ${legacy.name}.`);
  }
  return { legacy, to };
}

export function parsePurchaseId(v: string | null): number {
  const id = v && /^\d{1,9}$/.test(v) ? Number(v) : 0;
  if (id < 1) throw new BadRequest("Compra inválida.");
  return id;
}

/** Backup do navegador: um registro inválido recusa o envio inteiro. */
export function parseBackup(b: Body): BackupInput {
  return {
    quotes: list(b.quotes, "Cotações").map((q) => ({
      console_id: importTarget(q.console_id).id,
      quote: money(q.quote, "Cotação"),
      notes: text(q.notes, "Notas"),
    })),
    purchases: list(b.purchases, "Compras").map((p) => {
      const t = importTarget(p.console_id);
      return {
        console_id: t.id,
        items: itemList(p.items, t.size),
        price: money(p.price, "Valor pago"),
        note: text(p.note, "Nota da compra"),
      };
    }),
    accessories: list(b.accessories, "Acessórios").map((a) => {
      const t = importTarget(a.console_id);
      return {
        console_id: t.id,
        accessory_index: itemIndex(a.accessory_index, t.size),
        owned: bool(a.owned, "Situação"),
      };
    }),
    frames: Array.isArray(b.frames) ? [...new Set(b.frames.map(frameId))] : [],
  };
}
