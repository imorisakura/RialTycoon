import { playerFromRequest, PRIVY_APP_ID } from "@/lib/server/auth";

/**
 * Verifies the Privy access token server-side.
 * Privy itself verifies the Google id_token during OAuth; this route checks
 * that the session token Privy issued is genuine (signature, issuer, audience)
 * using Privy's public JWKS for this app, so no app secret is required.
 */
export async function POST(req: Request) {
  if (!PRIVY_APP_ID) return Response.json({ ok: false, error: "No Privy app ID configured" }, { status: 400 });
  if (!req.headers.get("authorization")) return Response.json({ ok: false, error: "Missing token" }, { status: 401 });
  const userId = await playerFromRequest(req);
  if (!userId) return Response.json({ ok: false, error: "Invalid or expired session token" }, { status: 401 });
  return Response.json({ ok: true, userId });
}
