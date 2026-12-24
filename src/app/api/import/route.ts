import { withDb } from "@/lib/db";
import { importBackup } from "@/lib/store";
import { parseBackup, readBody } from "@/lib/validate";

// Importa dados vindos do localStorage (chaves cgc_*) do tracker HTML original.
export async function POST(req: Request) {
  return withDb(async () => parseBackup(await readBody(req)), importBackup);
}
