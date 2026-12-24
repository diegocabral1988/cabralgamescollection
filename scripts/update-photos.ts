// Atualiza src/data/photos.json com as fotos dos consoles no Wikimedia Commons.
//
// Uso: npm run photos
//
// O site mostra a foto direto do Wikimedia; aqui só ficam o endereço, o autor e
// a licença. Entram apenas arquivos em domínio público, CC0, CC BY ou CC BY-SA.
// Se algum arquivo falhar, nada é gravado e a lista de problemas aparece no fim.
//
// Requer acesso de rede a commons.wikimedia.org.

import { writeFile } from "node:fs/promises";

/**
 * Arquivo do Commons escolhido para cada console. Sem foto livre do modelo
 * certo no Commons: `msevolution` e `md3`, que seguem com o desenho.
 */
const SOURCES: Record<string, string> = {
  odyssey: "Magnavox-Odyssey-Console-Set.jpg",
  pong: "AtariPong.JPG",
  channelf: "Fairchild-Channel-F.jpg",
  atari2600: "Atari-2600-Wood-4Sw-Set.jpg",
  odyssey2: "Magnavox-Odyssey-2-Console-Set.jpg",
  intellivision: "Intellivision-Console-Set.jpg",
  "game-watch": "Game&watch-donkey-kong-2.jpg",
  colecovision: "ColecoVision-wController-L.jpg",
  vectrex: "Vectrex-Console-Set.jpg",
  atari5200: "Atari-5200-4-Port-wController-L.jpg",
  sg1000: "Sega-SG-1000-Console-Set.jpg",
  famicom: "Nintendo-Famicom-Console-Set-FL.jpg",
  nes: "NES-Console-Set.jpg",
  fds: "Nintendo-Famicom-Disk-System.jpg",
  nestop: "NES-101-Console-Set.jpg",
  ms1: "Sega-Master-System-Set.jpg",
  ms2: "Sega-Master-System-MkII-wController.jpg",
  atari7800: "Atari-7800-Console-Set.jpg",
  turbografx: "TurboGrafx16-Console-Set.jpg",
  md1: "Sega-Mega-Drive-JP-Mk1-Console-Set.jpg",
  md2: "Sega-Genesis-Mod2-Set.jpg",
  gameboy: "Game-Boy-FL.jpg",
  lynx: "Atari-Lynx-I-Handheld.jpg",
  snes: "SNES-Mod1-Console-Set.jpg",
  gamegear: "Sega-Game-Gear-FR.jpg",
  neogeo: "Neo-Geo-AES-Console-Set.jpg",
  nomad: "Sega-Nomad-Handheld.jpg",
  segacd: "Sega-CD-Model1-Set.jpg",
  cdi: "CD-i-910-Console-Set.jpg",
  "3do": "3DO-FZ1-Console-Set.jpg",
  jaguar: "Atari-Jaguar-Console-Set.jpg",
  cd32: "Amiga-CD32-wController-L.jpg",
  "32x": "Sega-Genesis-32X-01.jpg",
  saturn: "Sega-Saturn-Console-Set-Mk1.jpg",
  neogeocd: "Neo-Geo-CD-TopLoader-wController-FL.jpg",
  ps1: "PSX-Console-wController.jpg",
  psone: "PSone-Console-Set-NoLCD.jpg",
  virtualboy: "Virtual-Boy-Set.jpg",
  n64: "N64-Console-Set.jpg",
  n64dd: "64DD-Attached.jpg",
  jaguarcd: "Atari-Jaguar-CD-wController.jpg",
  gbpocket: "Game-Boy-Pocket-FL.jpg",
  pippin: "Pippin-Atmark-Console-Set.jpg",
  gbcolor: "Nintendo-Game-Boy-Color-FL.jpg",
  gblight: "Game-Boy-Light-FL.jpg",
  dreamcast: "Dreamcast-Console-Set.jpg",
  ngpc: "Neo-Geo-Pocket-Color-Blue-Left.jpg",
  wonderswan: "WonderSwan-Color-Blue-Left.jpg",
  ps2: "PS2-Fat-Console-Set.jpg",
  ps2slim: "PS2-Slim-Console-Set.jpg",
  gba: "Nintendo-Game-Boy-Advance-Purple-FL.jpg",
  gamecube: "GameCube-Set.jpg",
  xbox: "Xbox-Console-Set.png",
  gbasp: "Game-Boy-Advance-SP-Mk1-Blue.jpg",
  ngage: "Nokia-NGage-LL.jpg",
  ds: "Nintendo-DS-Fat-Blue.jpg",
  psp: "Psp-1000.jpg",
  gbmicro: "Game-Boy-Micro.jpg",
  x360: "Xbox-360-Pro-wController.jpg",
  wii: "Wii-Console.png",
  dslite: "Nintendo-DS-Lite-Black-Open.jpg",
  ps3: "Sony-PlayStation-3-CECHA01-wController-L.jpg",
  dsi: "Nintendo-DSi-Bl-Open.jpg",
  pspgo: "PSP-Go-FL-Open.jpg",
  ps3slim: "Sony-PlayStation-3-2001A-wController-L.jpg",
  zeebo: "Zeebo-Real Console.jpg",
  x360slim: "Xbox-360S-Console-Set.jpg",
  n3ds: "Nintendo-3DS-AquaOpen.jpg",
  psvita: "PlayStation-Vita-1101-FL.jpg",
  wiiu: "Wii U Console and Gamepad.png",
  ps3superslim: "Sony-PlayStation-3-4001B-wController-L.jpg",
  ps4: "PS4-Console-wDS4.jpg",
  n2ds: "Nintendo-2DS-angle.jpg",
  xboxone: "Microsoft-Xbox-One-Console-Set-wKinect.jpg",
  new3ds: "New Nintendo 3DS.png",
  ps4slim: "PlayStation 4 Slim 8504.jpg",
  ps4pro: "Sony-PlayStation4-Pro-Console-FL.jpg",
  xboxones: "Microsoft-Xbox-One-S-Console-wController-L.jpg",
  switch: "Nintendo-Switch-Console-Docked-wJoyConRB.jpg",
  xboxonex: "Microsoft-Xbox-One-X-Console-Set.jpg",
  switchlite: "Nintendo Switch Lite representation.png",
  ps5: "Black and white Playstation 5 base edition with controller.png",
  ps5digital: "PS5DigitalEdition.png",
  xbseriesx: "Xbox Series X mit Controller.jpg",
  xbseriess: "Xbox Series S with controller.jpg",
  switcholed: "Nintendo-Switch-OLED-Docked.jpg",
  ms3: "Sms3compacttransparent.png",
  switch2: "Nintendo Switch 2 in Docking Console.jpg",
};

const API = "https://commons.wikimedia.org/w/api.php";
const FREE = /^(public domain|cc0|cc by(-sa)? [\d.]+)/i;

type Info = {
  thumburl: string;
  extmetadata: Record<string, { value: string } | undefined>;
};

/** Dados de cada arquivo, já com a miniatura na largura pedida. */
async function lookup(files: string[], width: number) {
  const found = new Map<string, Info>();
  for (let i = 0; i < files.length; i += 40) {
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      origin: "*",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: String(width),
      titles: files
        .slice(i, i + 40)
        .map((f) => `File:${f}`)
        .join("|"),
    });
    const res = await fetch(`${API}?${params}`);
    if (!res.ok) throw new Error(`Commons respondeu HTTP ${res.status}`);
    const json = (await res.json()) as { query: { pages: { title: string; imageinfo?: Info[] }[] } };
    for (const p of json.query.pages) {
      if (p.imageinfo) found.set(p.title.replace(/^File:/, ""), p.imageinfo[0]);
    }
  }
  return found;
}

/** O Commons devolve o autor em HTML, às vezes só como link para o perfil. */
function authorName(html: string) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/^https?:\S*User:/, "")
    .replace(/\s*\(talk\)/, "")
    .replace(/\s*\(edited by:\s*([^)]+)\)/, ", $1")
    .trim();
}

const clean = (url: string) => url.split("?")[0];

const files = Object.values(SOURCES);
const small = await lookup(files, 500);
const large = await lookup(files, 960);

const out: Record<string, object> = {};
const problems: string[] = [];
for (const [id, name] of Object.entries(SOURCES)) {
  // O Commons normaliza "_" para espaço no título.
  const title = name.replace(/_/g, " ");
  const a = small.get(title);
  const b = large.get(title);
  if (!a || !b) {
    problems.push(`${id}: arquivo não encontrado (${name})`);
    continue;
  }
  const license = a.extmetadata.LicenseShortName?.value ?? "";
  const author = authorName(a.extmetadata.Artist?.value ?? "");
  if (!FREE.test(license) || !author) {
    problems.push(`${id}: licença ou autor não aceitos (${license || "sem licença"}, ${author || "sem autor"})`);
    continue;
  }
  out[id] = {
    file: name,
    photo: clean(a.thumburl),
    photoLarge: clean(b.thumburl),
    author,
    license: /^public domain/i.test(license) ? "domínio público" : license,
  };
}

if (problems.length) {
  console.error(`Nada foi gravado. ${problems.length} problema(s):`);
  problems.forEach((p) => console.error(`  - ${p}`));
  process.exitCode = 1;
} else {
  await writeFile("src/data/photos.json", JSON.stringify(out, null, 2) + "\n");
  console.log(`${Object.keys(out).length} fotos registradas em src/data/photos.json.`);
}
