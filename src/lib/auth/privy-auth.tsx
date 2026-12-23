"use client";

import {
  PrivyProvider,
  useCreateWallet,
  useExportWallet,
  useLoginWithOAuth,
  useMfa,
  useMfaEnrollment,
  usePrivy,
  useWallets,
} from "@privy-io/react-auth";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AuthContext, markLoginIntent, type AuthApi, type MfaMethod } from "./context";

/**
 * Real Google sign-in through Privy.
 * - loginMethods: ["google"] only. No external wallets anywhere.
 * - Embedded EVM wallet is created by Privy AFTER the first login
 *   (createOnLogin "users-without-wallets"). If it has not appeared a few seconds
 *   after sign-in, we call createWallet once ourselves (EVM only, never Solana)
 *   and report a readable error with a retry instead of waiting forever.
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
/** How long Privy's own create-on-login gets before we create the wallet ourselves. */
const WALLET_GRACE_MS = 4_000;

function walletMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (/already has/i.test(raw)) return "";
  if (/not (allowed|enabled)|disabled/i.test(raw)) return "Embedded wallets are turned off for this app. Turn on EVM wallets under Embedded wallets in the Privy dashboard.";
  if (/origin|domain/i.test(raw)) return "This site is not on the allowed domains of the Privy app, so the wallet could not be created.";
  if (/iframe|timeout|timed out|network|fetch/i.test(raw)) return "The wallet service did not respond. A blocker or strict privacy setting may be stopping auth.privy.io. Allow it, then try again.";
  return raw ? `The wallet could not be created: ${raw}` : "The wallet could not be created. Please try again.";
}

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
  const { createWallet } = useCreateWallet();
  // Kept in a ref: the hook may return a new function each render, which must not restart the timer.
  const createRef = useRef(createWallet);
  useEffect(() => {
    createRef.current = createWallet;
  }, [createWallet]);

  // Wallet watchdog: give Privy's create-on-login a moment, then create the EVM wallet ourselves.
  const embeddedAddress = wallets.find((w) => w.walletClientType === "privy")?.address ?? user?.wallet?.address ?? null;
  const [walletError, setWalletError] = useState<string | null>(null);
  const walletStatus = embeddedAddress ? "ready" : walletError ? "error" : "creating";
  const [attempt, setAttempt] = useState(0);
  const running = useRef(false);
  useEffect(() => {
    if (!privyReady || !authenticated || embeddedAddress) return;
    const t = setTimeout(async () => {
      if (running.current) return;
      running.current = true;
      try {
        await createRef.current();
      } catch (err) {
        const msg = walletMessage(err);
        console.warn("RialTycoon: embedded wallet creation failed", err);
        if (msg) setWalletError(msg);
      } finally {
        running.current = false;
      }
    }, attempt === 0 ? WALLET_GRACE_MS : 0);
    return () => clearTimeout(t);
  }, [privyReady, authenticated, embeddedAddress, attempt]);
  const retryWallet = useCallback(() => {
    setWalletError(null);
    setAttempt((a) => a + 1);
  }, []);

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
      wallet: { status: walletStatus, error: walletError, retry: retryWallet },
    };
  }, [ready, privyReady, authenticated, user, wallets, initOAuth, logout, getAccessToken, promptMfa, showMfaEnrollmentModal, exportWallet, walletStatus, walletError, retryWallet]);

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}
