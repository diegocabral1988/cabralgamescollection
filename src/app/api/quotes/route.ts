import { withDb } from "@/lib/db";
import { saveQuote } from "@/lib/store";
import { parseQuote, readBody } from "@/lib/validate";

export async function PUT(req: Request) {
  return withDb(async () => parseQuote(await readBody(req)), saveQuote);
}
