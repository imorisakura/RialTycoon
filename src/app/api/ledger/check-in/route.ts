import { ledgerAction } from "@/lib/server/handler";
import { checkIn } from "@/lib/server/ledger";

/** Daily check-in, dated by the server's UTC clock. */
export function POST(req: Request) {
  return ledgerAction(req, (playerId) => checkIn(playerId));
}
