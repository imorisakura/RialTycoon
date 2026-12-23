"use client";

import { create } from "zustand";
import type { Rarity } from "@/lib/game/collection";
import { useLive } from "@/lib/game/live-store";
import { usePoints, type OwnedTile } from "@/lib/game/points-store";
import { TASK_BY_ID } from "@/lib/game/rules";
import { useTasks } from "@/lib/game/tasks-store";
import type { LedgerState } from "@/lib/server/ledger";

/**
 * Where balances, points and tiles live.
 *   "server": a database ledger on the RialTycoon server (needs DATABASE_URL and real Privy sign-in).
 *   "local":  the browser simulation, as before.
 * In server mode the Zustand stores are only a mirror of what the server returned.
 */
export type LedgerMode = "checking" | "server" | "local";

interface LedgerStore {
  mode: LedgerMode;
  busy: boolean;
  /** Token numbers minted by anyone, from the server. */
  minted: number[] | null;
}

export const useLedger = create<LedgerStore>(() => ({ mode: "checking", busy: false, minted: null }));

type TokenFn = () => Promise<string | null>;
let getToken: TokenFn = async () => null;
let playerKey: string | null = null;

interface Reply {
  ok: boolean;
  message: string;
  state?: LedgerState;
  tile?: OwnedTile;
}

async function call(path: string, body?: unknown): Promise<Reply> {
  const token = await getToken();
  if (!token) return { ok: false, message: "Your session expired. Sign in again." };
  try {
    const res = await fetch(`/api/ledger/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const reply = (await res.json()) as Reply;
    if (reply.state) apply(reply.state);
    return reply;
  } catch {
    return { ok: false, message: "Could not reach the server. Check your connection and try again." };
  }
}

/** Copies the server's state into the local stores the UI reads. */
function apply(s: LedgerState) {
  const owner = playerKey ?? s.playerId;
  useLive.setState({ ownerId: owner, cash: s.live.cash, holdings: s.live.holdings, trades: s.live.trades });
  usePoints.setState({
    ownerId: owner,
    source: "server",
    balance: s.points.balance,
    lifetime: s.points.lifetime,
    tycoon: s.points.tycoon,
    day: s.points.day,
    activityToday: s.points.activityToday,
    log: s.points.log,
    tiles: s.points.tiles,
  });
  // Server-verified tasks come from the server; Simulation Season tasks stay in this browser.
  const local = useTasks.getState();
  const keepLocal = (id: string) => !TASK_BY_ID[id]?.server;
  const progress: Record<string, number> = {};
  for (const [id, n] of Object.entries(local.progress)) if (keepLocal(id)) progress[id] = n;
  useTasks.setState({
    ownerId: owner,
    day: s.tasks.day,
    week: s.tasks.week,
    progress: { ...progress, ...s.tasks.progress },
    claimed: [...local.claimed.filter(keepLocal), ...s.tasks.claimed],
    lastCheckIn: s.tasks.lastCheckIn,
    streak: s.tasks.streak,
  });
  useLedger.setState({ minted: s.minted });
}

async function run(path: string, body: unknown): Promise<Reply> {
  if (useLedger.getState().busy) return { ok: false, message: "Still working on your last request." };
  useLedger.setState({ busy: true });
  try {
    return await call(path, body);
  } finally {
    useLedger.setState({ busy: false });
  }
}

export const ledger = {
  /** Decides the mode once per sign-in. Server mode needs real Privy sign-in and a configured server. */
  async init(authMode: "privy" | "simulated", userId: string, tokenFn: TokenFn) {
    getToken = tokenFn;
    playerKey = userId;
    const local = () => {
      // A mirror of server data is not local progress: start the simulation clean.
      if (usePoints.getState().source === "server") usePoints.setState({ source: "local", balance: 0, lifetime: 0, tycoon: 0, activityToday: 0, log: [], tiles: [] });
      useLedger.setState({ mode: "local" });
    };
    if (authMode !== "privy") return local();
    try {
      const res = await fetch("/api/ledger/status", { cache: "no-store" });
      const { enabled } = (await res.json()) as { enabled: boolean };
      if (!enabled) return local();
      const reply = await call("me");
      if (reply.state) useLedger.setState({ mode: "server" });
      else local();
    } catch {
      local();
    }
  },
  refresh: () => call("me"),
  order: (assetId: string, side: "buy" | "sell", amount: number) => run("order", { assetId, side, amount }),
  checkIn: () => run("check-in", {}),
  claim: (taskId: string) => run("claim", { taskId }),
  exchange: (rarity: Rarity) => run("exchange", { rarity }),
  convert: (tycoon: number) => run("convert", { tycoon }),
};

export const isServerMode = () => useLedger.getState().mode === "server";
