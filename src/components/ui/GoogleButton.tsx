"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toasts";
import { useRouter } from "next/navigation";
import { consumeLoginIntent, useAuth } from "@/lib/auth/context";

/** Official Google "G" mark (multicolor). */
export function GoogleG({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function GoogleButton({ size = "md", className = "" }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const { ready, authenticated, login } = useAuth();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const start = async () => {
    setPending(true);
    try {
      await login();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Google sign-in failed. Please try again.", "error");
    } finally {
      // A successful Google flow leaves the page; if we are still here, allow another try.
      setTimeout(() => setPending(false), 1500);
    }
  };
  const pad = size === "lg" ? "h-12 px-5 text-[15px]" : size === "sm" ? "h-9 px-3.5 text-sm" : "h-11 px-4 text-sm";
  const base = `tx inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-[var(--radius-control)] font-medium active:scale-[0.98] ${pad} ${className}`;

  if (ready && authenticated) {
    return (
      <Link href="/play" className={`${base} bg-gold text-black hover:bg-gold-bright`}>
        Enter the game
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={start}
      disabled={!ready || pending}
      aria-busy={pending}
      className={`${base} bg-white text-[#1f1f1f] hover:bg-[#e8eaed] disabled:opacity-70`}
    >
      <GoogleG />
      {pending ? "Opening Google" : "Sign in with Google"}
    </button>
  );
}

/** After the Google flow returns to the landing page, send the player straight into the game. */
export function LoginRedirect() {
  const { authenticated } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (authenticated && consumeLoginIntent()) router.push("/play");
  }, [authenticated, router]);
  return null;
}
