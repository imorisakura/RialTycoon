import { ledgerAction } from "@/lib/server/handler";
import { convertPoints } from "@/lib/server/ledger";

/** Converts Tycoon Points into whole Tycoon. Body: { tycoon }. */
export function POST(req: Request) {
  return ledgerAction(req, (playerId, body) => convertPoints(playerId, Number(body.tycoon)));
}
