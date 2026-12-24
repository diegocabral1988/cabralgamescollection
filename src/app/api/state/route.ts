import { withDb } from "@/lib/db";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return withDb(() => null, readState);
}
