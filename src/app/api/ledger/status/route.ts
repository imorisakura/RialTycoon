import { connection } from "next/server";
import { ledgerEnabled } from "@/lib/server/handler";

/** Tells the browser whether balances, points and tiles live on the server. */
export async function GET() {
  await connection();
  return Response.json({ enabled: ledgerEnabled }, { headers: { "Cache-Control": "no-store" } });
}
