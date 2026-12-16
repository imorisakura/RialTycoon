import type { Rarity } from "@/lib/game/collection";
import { ledgerAction } from "@/lib/server/handler";
import { exchangeTile } from "@/lib/server/ledger";

/** Spends Tycoon Points on a Vault Tile of one rarity. Body: { rarity }. */
export function POST(req: Request) {
  return ledgerAction(req, (playerId, body) => exchangeTile(playerId, String(body.rarity ?? "") as Rarity));
}
