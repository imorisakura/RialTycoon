import { ledgerAction } from "@/lib/server/handler";

/** The signed-in player's ledger state. */
export function GET(req: Request) {
  return ledgerAction(req, async () => ({ ok: true, message: "" }));
}
