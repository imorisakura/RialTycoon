/** Shared wrapper for the ledger API: checks configuration, verifies the player, runs one action, returns the fresh state. */
import { playerFromRequest, PRIVY_APP_ID } from "./auth";
import { dbConfigured } from "./db";
import { getState, type Result } from "./ledger";

export const ledgerEnabled = dbConfigured && PRIVY_APP_ID.length > 0;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function ledgerAction(req: Request, action: (playerId: string, body: Record<string, unknown>) => Promise<Result>) {
  if (!ledgerEnabled) return json({ ok: false, message: "The server ledger is not configured." }, 503);
  const playerId = await playerFromRequest(req);
  if (!playerId) return json({ ok: false, message: "Your session expired. Sign in again." }, 401);
  let body: Record<string, unknown> = {};
  if (req.method !== "GET") {
    const text = await req.text();
    if (text.length > 2_000) return json({ ok: false, message: "Request too large." }, 413);
    try {
      const parsed: unknown = text ? JSON.parse(text) : {};
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
    } catch {
      return json({ ok: false, message: "Invalid request." }, 400);
    }
  }
  try {
    const result = await action(playerId, body);
    return json({ ...result, state: await getState(playerId) });
  } catch (err) {
    console.error("ledger error", err);
    return json({ ok: false, message: "The server could not complete that. Try again." }, 500);
  }
}
