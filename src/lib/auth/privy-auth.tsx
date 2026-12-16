"use client";

import {
  PrivyProvider,
  useExportWallet,
  useLoginWithOAuth,
  useMfa,
  useMfaEnrollment,
  usePrivy,
  useWallets,
} from "@privy-io/react-auth";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthContext, markLoginIntent, type AuthApi, type MfaMethod } from "./context";

/**
 * Real Google sign-in through Privy.
 * - loginMethods: ["google"] only. No external wallets anywhere.
 * - Embedded EVM wallet is created by Privy AFTER the first login
 *   (createOnLogin "users-without-wallets"). We never call createWallet
 *   ourselves and never create a Solana wallet, so no wallet slot gets blocked.
 * - MFA methods (Passkey, TOTP; SMS disabled) are enabled in the Privy dashboard.
 */
export function PrivyAuthProvider({ appId, children }: { appId: string; children: ReactNode }) {
  return (
    <PrivyProvider
      appId={appId}
      config={{
        loginMethods: ["google"],
        appearance: {
          theme: "dark",
          accentColor: "#E8B84A",
          landingHeader: "Sign in to RialTycoon",
          showWalletLoginFirst: false,
        },
        embeddedWallets: {
          ethereum: { createOnLogin: "users-without-wallets" },
          showWalletUIs: false,
        },
        mfa: { noPromptOnMfaRequired: false },
      }}
    >
      <PrivyBridge>{children}</PrivyBridge>
    </PrivyProvider>
  );
}

/** Turns a Privy sign-in error into a sentence a player can act on. */
function signInMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (/not (allowed|enabled)|disallowed|login method/i.test(raw)) {
    return "Google sign-in is not enabled for this app yet. Turn on Google under Login methods in the Privy dashboard.";
  }
  if (/origin|domain/i.test(raw)) return "This site is not on the allowed domains of the Privy app.";
  if (/popup|closed|cancel/i.test(raw)) return "Sign-in was cancelled.";
  return raw ? `Google sign-in failed: ${raw}` : "Google sign-in failed. Please try again.";
}

const STALL_MS = 10_000;

function PrivyBridge({ children }: { children: ReactNode }) {
  const { ready: privyReady, authenticated, user, logout, getAccessToken } = usePrivy();
  // If Privy cannot load its app config (offline, blocked by an extension, wrong app ID), it never
  // becomes ready. After a while we enable the button anyway, so a click explains what is wrong.
  const [stalled, setStalled] = useState(false);
  useEffect(() => {
    if (privyReady) return;
    const t = setTimeout(() => setStalled(true), STALL_MS);
    return () => clearTimeout(t);
  }, [privyReady]);
  const ready = privyReady || stalled;
  const { wallets } = useWallets();
  const { initOAuth } = useLoginWithOAuth();
  const { promptMfa } = useMfa();
  const { showMfaEnrollmentModal } = useMfaEnrollment();
  const { exportWallet } = useExportWallet();

  const api = useMemo<AuthApi>(() => {
    const embedded = wallets.find((w) => w.walletClientType === "privy");
    const google = user?.google;
    const enrolled = (user?.mfaMethods ?? []).filter((m): m is MfaMethod => m === "passkey" || m === "totp");
    return {
      mode: "privy",
      ready,
      authenticated,
      user: user
        ? {
            id: user.id,
            googleSub: google?.subject ?? "",
            name: google?.name ?? google?.email ?? "Player",
            email: google?.email ?? "",
            address: embedded?.address ?? user.wallet?.address ?? null,
          }
        : null,
      async login() {
        if (!privyReady) throw new Error("The sign-in service did not load. Check your connection or ad blocker, then reload the page.");
        markLoginIntent();
        try {
          await initOAuth({ provider: "google" });
        } catch (err) {
          throw new Error(signInMessage(err));
        }
      },
      logout: () => logout(),
      getToken: () => getAccessToken(),
      async verifySession() {
        const token = await getAccessToken();
        if (!token) return { verified: false, detail: "No Privy access token" };
        const res = await fetch("/api/session", { method: "POST", headers: { authorization: `Bearer ${token}` } });
        const body = (await res.json()) as { ok: boolean; error?: string };
        return body.ok
          ? { verified: true, detail: "Privy session token verified on the server (Google id_token verified by Privy)" }
          : { verified: false, detail: body.error ?? "Verification failed" };
      },
      mfa: {
        enrolled,
        enroll: () => showMfaEnrollmentModal(),
        async verify() {
          try {
            await promptMfa();
            return true;
          } catch {
            return false;
          }
        },
      },
      exportWallet: () => exportWallet(embedded ? { address: embedded.address } : undefined),
    };
  }, [ready, privyReady, authenticated, user, wallets, initOAuth, logout, getAccessToken, promptMfa, showMfaEnrollmentModal, exportWallet]);

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}
