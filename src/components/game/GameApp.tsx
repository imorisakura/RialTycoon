"use client";

import { RialoMark } from "@/components/ui/RialoMark";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GoogleButton } from "@/components/ui/GoogleButton";
import { Modal } from "@/components/ui/Modal";
import { truncate, useAuth, type SessionCheck } from "@/lib/auth/context";
import { useMfaGate } from "@/lib/mfa/gate";
import { KeyIcon, ShieldIcon, CheckIcon } from "@/components/ui/Icons";
import { CoinMark } from "@/components/landing/Landing";
import { netWorthOf, useGame } from "@/lib/game/store";
import { RialoInfoModal, SimBadge, TargetBar } from "./bits";
import { useLive } from "@/lib/game/live-store";
import { useLiveMarket } from "@/lib/market/useLiveMarket";
import { LiveDashboard, LivePortfolio, LiveStatus } from "./LiveTerminal";
import { Dashboard } from "./Dashboard";
import { AuctionTab, LeaderboardTab, PortfolioTab } from "./Tabs";
import { TasksTab } from "./TasksTab";
import { CollectionTab } from "./CollectionTab";
import { usePoints } from "@/lib/game/points-store";
import { ledger } from "@/lib/ledger/client";
import { claimableCount, useTasks } from "@/lib/game/tasks-store";

type Mode = "live" | "season";
/** Live Market is the game; Simulation Season opens from its own tab and keeps its own sub-tabs. */
const TABS = ["Markets", "Portfolio", "Tasks", "Collection", "Season"] as const;
type Tab = (typeof TABS)[number];
const SEASON_TABS = ["Dashboard", "Portfolio", "Auction", "Leaderboard", "Tasks"] as const;
type SeasonTab = (typeof SEASON_TABS)[number];
const MODE_KEY = "rt-mode";

export function GameApp() {
  const auth = useAuth();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);

  if (!hydrated || !auth.ready) {
    return <div className="grid min-h-dvh place-items-center text-muted">Loading RialTycoon…</div>;
  }
  if (!auth.authenticated || !auth.user) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="max-w-sm text-center">
          <h1 className="text-2xl font-semibold">Sign in to play RialTycoon</h1>
          <p className="mt-2 text-muted">Your Google account is your key. An embedded wallet is created for you.</p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <GoogleButton size="lg" />
            <Link href="/" className="text-sm text-muted hover:text-ink">
              ← Back to the intro
            </Link>
          </div>
        </div>
      </div>
    );
  }
  return <Terminal />;
}

function Terminal() {
  const auth = useAuth();
  const user = auth.user!;
  const ownerId = useGame((s) => s.ownerId);
  const ready = ownerId === user.id;
  const [tab, setTabState] = useState<Tab>("Markets");
  const [seasonTab, setSeasonTab] = useState<SeasonTab>("Dashboard");
  const mode: Mode = tab === "Season" ? "season" : "live";
  const [infoOpen, setInfoOpen] = useState(false);
  const netWorth = useGame(netWorthOf);
  const ensureLive = useLive((s) => s.ensureAccount);
  const liveData = useLiveMarket(mode === "live");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === "season") setTabState("Season");
    } catch {}
  }, []);
  useEffect(() => ensureLive(user.id), [ensureLive, user.id]);
  const ensureTasks = useTasks((s) => s.ensureOwner);
  useEffect(() => ensureTasks(user.id), [ensureTasks, user.id]);
  const ensurePoints = usePoints((s) => s.ensureOwner);
  useEffect(() => ensurePoints(user.id), [ensurePoints, user.id]);
  const points = usePoints((s) => s.balance);
  // Server ledger when it is configured and sign-in is real; otherwise the browser simulation.
  useEffect(() => {
    void ledger.init(auth.mode, user.id, auth.getToken);
  }, [auth.mode, user.id, auth.getToken]);
  const liveWaiting = useTasks((s) => claimableCount(s, "live"));
  const seasonWaiting = useTasks((s) => claimableCount(s, "season"));

  const setTab = (t: Tab) => {
    setTabState(t);
    try {
      localStorage.setItem(MODE_KEY, t === "Season" ? "season" : "live");
    } catch {}
  };

  return (
    <div className="min-h-dvh">
      <Onboarding />
      <NewDeviceCheck />

      <header className="sticky top-0 z-40 border-b border-line bg-bg/90">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 md:px-5">
          <Link href="/" className="order-1 flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            <CoinMark />
            RialTycoon
          </Link>
          <nav className="order-last flex w-full gap-1 [--slide-pad:12px] max-md:slide-x md:order-2 md:ml-4 md:w-auto" aria-label="Game tabs">
            {TABS.map((t) => {
              const waiting = t === "Tasks" ? liveWaiting : t === "Season" ? seasonWaiting : 0;
              return (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  aria-current={tab === t}
                  className={`tx inline-flex items-center justify-center gap-1.5 rounded-control px-3 py-1.5 text-sm ${tab === t ? "bg-panel-2 text-ink" : "text-muted hover:text-ink"}`}
                >
                  {t}
                  {waiting > 0 && (
                    <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1.5 text-xs font-semibold text-black" aria-label={`${waiting} rewards to claim`}>
                      {waiting}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="order-2 ml-auto flex items-center gap-2 md:order-3">
            <button
              onClick={() => setTab("Collection")}
              className="tx rounded-control border border-line px-3 py-1.5 text-xs text-muted hover:text-ink"
              aria-label={`${points} Tycoon Points, open the collection`}
            >
              <span className="tabular font-semibold text-ink">{points.toLocaleString("en-US")}</span> TP
            </button>
            <button
              onClick={() => setInfoOpen(true)}
              className="tx hidden items-center gap-1.5 rounded-control border border-line px-3 py-1.5 text-xs text-muted hover:text-ink sm:inline-flex"
            >
              <RialoMark className="h-3.5 w-auto text-ink" /> Why Rialo?
            </button>
            <Link
              href="/security"
              aria-label="Security"
              className="inline-flex items-center gap-1.5 rounded-control border border-line px-2.5 py-1.5 text-xs text-muted hover:text-ink sm:px-3"
            >
              <ShieldIcon className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Security</span>
            </Link>
            <ProfileChip />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-3 px-3 py-3 md:px-5">
        <MfaNudge />
        {ready && mode === "live" ? (
          <>
            <LiveStatus data={liveData} />
            {tab === "Markets" && <LiveDashboard data={liveData} />}
            {tab === "Portfolio" && <LivePortfolio data={liveData} onBrowse={() => setTab("Markets")} />}
            {tab === "Tasks" && <TasksTab mode="live" />}
            {tab === "Collection" && <CollectionTab />}
          </>
        ) : ready ? (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <nav className="flex gap-1 [--slide-pad:12px] max-sm:w-full max-sm:slide-x" aria-label="Season tabs">
                {SEASON_TABS.map((t) => (
                  <button
                    key={t}
                    onClick={() => setSeasonTab(t)}
                    aria-current={seasonTab === t}
                    className={`tx rounded-control border px-3 py-1.5 text-sm ${seasonTab === t ? "border-line-strong bg-panel-2 text-ink" : "border-transparent text-muted hover:text-ink"}`}
                  >
                    {t}
                  </button>
                ))}
              </nav>
              <span className="flex items-center gap-2 text-xs text-muted sm:ml-auto">
                <SimBadge /> Prices move with world events, not markets
              </span>
            </div>
            <TargetBar netWorth={netWorth} />
            {seasonTab === "Dashboard" && <Dashboard onOpenInfo={() => setInfoOpen(true)} />}
            {seasonTab === "Portfolio" && <PortfolioTab />}
            {seasonTab === "Auction" && <AuctionTab />}
            {seasonTab === "Leaderboard" && <LeaderboardTab />}
            {seasonTab === "Tasks" && <TasksTab mode="season" />}
          </>
        ) : (
          <p className="py-20 text-center text-muted">Setting up your account…</p>
        )}
      </main>
      <RialoInfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
    </div>
  );
}

function ProfileChip() {
  const auth = useAuth();
  const user = auth.user!;
  return (
    <div className="flex items-center gap-2 rounded-control border border-line bg-panel py-1 pl-1 pr-1">
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatarUrl} alt="" className="h-7 w-7 rounded-full" />
      ) : (
        <span className="grid h-7 w-7 place-items-center rounded-full bg-panel-2 text-xs font-medium text-ink outline outline-1 -outline-offset-1 outline-white/10" aria-hidden="true">
          {user.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="hidden leading-tight 2xl:block">
        <p className="max-w-[140px] truncate text-xs font-medium">{user.name}</p>
        <p className="font-mono text-xs text-muted" title={user.address ?? undefined}>
          {truncate(user.address)}
        </p>
      </div>
      <button onClick={() => auth.logout()} className="tx ml-1 rounded-control px-2 py-1 text-xs text-muted hover:bg-panel-2 hover:text-ink">
        Sign out
      </button>
    </div>
  );
}

function MfaNudge() {
  const auth = useAuth();
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem("rt-mfa-nudge") === "1");
    } catch {
      setDismissed(false);
    }
  }, []);
  if (auth.mfa.enrolled.length || dismissed) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-panel px-4 py-3 text-sm">
      <p>
        <KeyIcon className="mr-1.5 inline h-4 w-4 -translate-y-px text-gold" />Protect large sells, bids, withdrawals and wallet export with a <strong>passkey</strong>. It is optional, and small trades stay instant.
      </p>
      <div className="flex gap-2">
        <Link href="/security" className="rounded-control bg-gold px-3 py-1.5 font-semibold text-black">
          Set up 2FA
        </Link>
        <button
          onClick={() => {
            setDismissed(true);
            try {
              sessionStorage.setItem("rt-mfa-nudge", "1");
            } catch {}
          }}
          className="rounded-control px-3 py-1.5 text-muted hover:text-ink"
        >
          Later
        </button>
      </div>
    </div>
  );
}

type StepState = "pending" | "done" | "info" | "error";

/** Post-login onboarding: shows the sign-in pipeline and claims the faucet grant once per player. */
function Onboarding() {
  const auth = useAuth();
  const user = auth.user!;
  const ownerId = useGame((s) => s.ownerId);
  const initPlayer = useGame((s) => s.initPlayer);
  const isNew = ownerId !== user.id;
  const [open, setOpen] = useState(isNew);
  const [session, setSession] = useState<SessionCheck | null>(null);
  const [claimed, setClaimed] = useState(!isNew);

  useEffect(() => {
    if (!isNew) return;
    setOpen(true);
    auth.verifySession().then(setSession, () => setSession({ verified: false, detail: "Verification request failed" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);

  useEffect(() => {
    if (!isNew || !user.address) return;
    initPlayer(user.id, user.address).then(() => setClaimed(true));
  }, [isNew, user.id, user.address, initPlayer]);

  // Keep the stored address in sync if the wallet appears later.
  useEffect(() => {
    if (!isNew && user.address) void initPlayer(user.id, user.address);
  }, [isNew, user.id, user.address, initPlayer]);

  const sim = auth.mode === "simulated";
  const steps: { label: string; state: StepState; note: string }[] = [
    { label: "Google account verified", state: sim ? "info" : "done", note: sim ? "Simulated sign-in, no OAuth" : "Google OAuth / OpenID Connect via Privy" },
    {
      label: "Identity bound to Google sub",
      state: session ? (session.verified ? "done" : "info") : "pending",
      note: session ? `${session.detail}` : "Verifying session…",
    },
    {
      label: "Embedded wallet created",
      state: user.address ? "done" : auth.wallet.status === "error" ? "error" : "pending",
      note: user.address ? truncate(user.address) : auth.wallet.error ?? "Creating your wallet…",
    },
    { label: "Session key active", state: user.address ? "info" : "pending", note: "Limited session key (simulated)" },
    { label: "Devnet faucet: 10,000 $RIALO", state: claimed ? "info" : "pending", note: "Simulated grant via the mock Rialo adapter" },
  ];
  const done = claimed && !!user.address;
  const walletFailed = !user.address && auth.wallet.status === "error";

  return (
    <Modal open={open} onClose={() => done && setOpen(false)} title="Welcome to RialTycoon">
      <ol className="space-y-2.5">
        {steps.map((s) => (
          <li key={s.label} className="flex items-start gap-3">
            <span
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${s.state === "done" ? "bg-up text-black" : s.state === "info" ? "bg-gold text-black" : s.state === "error" ? "bg-down text-black" : "border border-line text-muted"}`}
            >
              {s.state === "pending" ? <span className="text-xs">…</span> : s.state === "error" ? <span className="text-xs font-semibold">!</span> : <CheckIcon className="h-3.5 w-3.5" />}
            </span>
            <div>
              <p className="text-sm font-medium">{s.label}</p>
              <p className={`text-xs ${s.state === "error" ? "text-down" : "text-muted"}`}>{s.note}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">
        Gold ticks mark simulated steps. Your Google sub, not a wallet you manage, is your player identity.
      </p>
      {walletFailed ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={() => auth.wallet.retry()} className="rounded-control bg-gold px-4 py-3 font-semibold text-black">
            Try again
          </button>
          <button onClick={() => auth.logout()} className="rounded-control border border-line px-4 py-3 text-muted hover:text-ink">
            Sign out
          </button>
        </div>
      ) : (
        <button
          disabled={!done}
          onClick={() => setOpen(false)}
          className="mt-4 w-full rounded-control bg-gold px-4 py-3 font-semibold text-black disabled:opacity-50"
        >
          {done ? "Enter the terminal" : user.address ? "Setting up…" : "Creating your wallet…"}
        </button>
      )}
    </Modal>
  );
}

/** Sign-in on a new device asks for MFA, but only if the player has enrolled MFA. Device trust lives in this browser. */
function NewDeviceCheck() {
  const auth = useAuth();
  const gate = useMfaGate();
  const user = auth.user!;
  const enrolled = auth.mfa.enrolled.length > 0;
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (checked) return;
    setChecked(true);
    const deviceId = getDeviceId();
    const key = `rt-trusted-${user.id}`;
    let trusted: string[] = [];
    try {
      trusted = JSON.parse(localStorage.getItem(key) ?? "[]");
    } catch {}
    if (trusted.includes(deviceId)) return;
    const trust = () => {
      try {
        localStorage.setItem(key, JSON.stringify([...trusted, deviceId]));
      } catch {}
    };
    if (!enrolled) return trust(); // Never block onboarding.
    gate.require("new-device").then((ok) => (ok ? trust() : auth.logout()));
  }, [checked, enrolled, user.id, gate, auth]);
  return null;
}

export function getDeviceId() {
  try {
    let id = localStorage.getItem("rt-device-id");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("rt-device-id", id);
    }
    return id;
  } catch {
    return "unknown-device";
  }
}


