import { withDb } from "@/lib/db";
import { remapLegacy } from "@/lib/store";
import { parseRemap, readBody } from "@/lib/validate";

// Passa as compras de uma ficha antiga (ex.: "megadrive") para um modelo atual.
export async function POST(req: Request) {
  return withDb(async () => parseRemap(await readBody(req)), remapLegacy);
}
