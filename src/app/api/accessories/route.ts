import { withDb } from "@/lib/db";
import { setAccessory } from "@/lib/store";
import { parseAccessory, readBody } from "@/lib/validate";

export async function PUT(req: Request) {
  return withDb(async () => parseAccessory(await readBody(req)), setAccessory);
}
