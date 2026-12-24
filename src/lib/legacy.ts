/**
 * Fichas que existiam no catálogo antigo e depois foram divididas por modelo.
 *
 * Compras gravadas com estes ids continuam no banco, mas não têm mais ficha.
 * O site as mostra em um aviso e pede para escolher o modelo certo; `acc` é a
 * lista antiga, usada para traduzir os itens da compra para a lista nova.
 */
export interface LegacyConsole {
  id: string;
  name: string;
  /** Modelos do catálogo atual que podem receber as compras. */
  models: string[];
  acc: string[];
}

export const LEGACY: LegacyConsole[] = [
  {
    id: "megadrive",
    name: "Sega Mega Drive / Genesis",
    models: ["md1", "md2", "md3"],
    acc: [
      "Console (Model 1 tem melhor áudio)",
      "Controle 3 botões (x2)",
      "Controle 6 botões (x2)",
      "Fonte original (por modelo)",
      "Cabo AV/RF",
      "Arcade Power Stick",
      "Sega Mouse",
      "Menacer (bazuca light gun)",
      "Team Player (multitap)",
      "Caixa e manual",
    ],
  },
  {
    id: "mastersystem",
    name: "Sega Master System",
    models: ["ms1", "ms2", "ms3"],
    acc: [
      "Console (MS I com slot de cartão)",
      "Controles (x2)",
      "Light Phaser (pistola)",
      "Óculos 3D SegaScope + adaptador de cartão",
      "Fonte original",
      "Cabo RF/AV",
      "Sega Cards (jogos em cartão)",
      "Caixa e manual Tectoy (BR valoriza)",
    ],
  },
];

export const legacyById = (id: string) => LEGACY.find((l) => l.id === id);

/** Nome sem o detalhe entre parênteses: "Fonte original (9 V)" → "fonte original". */
const base = (s: string) => s.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();

/**
 * Traduz um item da lista antiga para a posição dele na ficha nova. O item 0 é
 * sempre o próprio aparelho. Devolve null quando a ficha nova não tem o item.
 */
export function translateItem(legacy: LegacyConsole, acc: string[], item: number): number | null {
  if (item === 0) return 0;
  const name = legacy.acc[item];
  if (!name) return null;
  const exact = acc.indexOf(name);
  if (exact >= 0) return exact;
  const same = acc.findIndex((a) => base(a) === base(name));
  return same >= 0 ? same : null;
}
