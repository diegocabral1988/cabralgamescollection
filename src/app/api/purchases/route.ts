import { withDb } from "@/lib/db";
import { addPurchase, deletePurchase } from "@/lib/store";
import { parsePurchase, parsePurchaseId, readBody } from "@/lib/validate";

export async function POST(req: Request) {
  return withDb(async () => parsePurchase(await readBody(req)), addPurchase);
}

export async function DELETE(req: Request) {
  return withDb(() => parsePurchaseId(new URL(req.url).searchParams.get("id")), deletePurchase);
}
