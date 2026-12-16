import { ledgerAction } from "@/lib/server/handler";
import { claimTask } from "@/lib/server/ledger";

/** Claims a finished task the server can verify. Body: { taskId }. */
export function POST(req: Request) {
  return ledgerAction(req, (playerId, body) => claimTask(playerId, String(body.taskId ?? "")));
}
