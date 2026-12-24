import { withDb } from "@/lib/db";
import { setFrame } from "@/lib/store";
import { parseFrame, readBody } from "@/lib/validate";

export async function PUT(req: Request) {
  return withDb(async () => parseFrame(await readBody(req)), setFrame);
}
