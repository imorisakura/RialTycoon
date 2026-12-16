import { getMarket } from "@/lib/market/providers";
import { ledgerAction } from "@/lib/server/handler";
import { placeOrder } from "@/lib/server/ledger";

/** Live Market order, filled at the server's quote. Body: { assetId, side: "buy" | "sell", amount }. */
export function POST(req: Request) {
  return ledgerAction(req, async (playerId, body) =>
    placeOrder(
      playerId,
      { assetId: String(body.assetId ?? ""), side: body.side === "sell" ? "sell" : body.side === "buy" ? "buy" : ("" as "buy"), amount: Number(body.amount) },
      await getMarket(),
    ),
  );
}
