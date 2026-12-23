import { connection } from "next/server";
import { ledgerEnabled } from "@/lib/server/handler";
import { mintedTokens } from "@/lib/server/ledger";

/**
 * Public supply of Vault Tiles: which token numbers are minted. No player data.
 * Without the server ledger the browser falls back to its own simulated record.
 */
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  if (!ledgerEnabled) return Response.json({ source: "local" }, { headers });
  try {
    return Response.json({ source: "server", minted: await mintedTokens() }, { headers });
  } catch (err) {
    console.error("supply error", err);
    return Response.json({ source: "error" }, { status: 503, headers });
  }
}
