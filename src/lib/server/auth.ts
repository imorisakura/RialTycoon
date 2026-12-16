/**
 * Verifies the Privy access token sent as "Authorization: Bearer <token>".
 * Uses Privy's public JWKS for this app, so no app secret is needed. Returns the player id (Privy DID) or null.
 */
import { createRemoteJWKSet, jwtVerify } from "jose";

export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "";
const jwks = PRIVY_APP_ID ? createRemoteJWKSet(new URL(`https://auth.privy.io/api/v1/apps/${PRIVY_APP_ID}/jwks.json`)) : null;

export async function playerFromRequest(req: Request): Promise<string | null> {
  if (!jwks) return null;
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: "privy.io", audience: PRIVY_APP_ID });
    return typeof payload.sub === "string" && payload.sub.length > 0 && payload.sub.length <= 200 ? payload.sub : null;
  } catch {
    return null;
  }
}
