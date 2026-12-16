"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { rialo } from "@/lib/rialo/adapter";
import { RARITY_BY_ID, serial, type Rarity } from "./collection";
import type { TaskEvent } from "./tasks-store";

/**
 * Tycoon Points (TP): earned by playing, spent on Vault Tiles. TP is not $RIALO and
 * never changes net worth, so the leaderboard stays a measure of trading.
 */

export const POINTS = { trade: 5, cycle: 2, bid: 10, dailyTask: 25, weeklyTask: 100 } as const;
/** Trades, cycles and bids together earn at most this much a day (00:00 UTC). */
export const ACTIVITY_CAP = 300;
/** Live Market orders below this size earn no TP, so tiny orders cannot farm points. */
export const LIVE_MIN_ORDER = 25;
export const checkInPoints = (streakDay: number) => 10 + 5 * Math.min(Math.max(streakDay, 1), 7);

export interface PointsEntry {
  id: string;
  at: number;
  label: string;
  amount: number;
}

export interface OwnedTile {
  tokenId: number;
  reference: string;
  at: number;
}

interface PointsState {
  ownerId: string | null;
  balance: number;
  lifetime: number;
  day: string;
  activityToday: number;
  log: PointsEntry[];
  tiles: OwnedTile[];
  busy: boolean;
  ensureOwner: (ownerId: string) => void;
  onEvent: (e: TaskEvent) => void;
  award: (amount: number, label: string) => void;
  exchange: (rarity: Rarity, address: string) => Promise<{ ok: boolean; message: string; tile?: OwnedTile }>;
}

const today = () => new Date().toISOString().slice(0, 10);
let n = 0;
const uid = () => `${Date.now().toString(36)}-${(n++).toString(36)}`;

function eventPoints(e: TaskEvent): { amount: number; label: string } {
  if (e.type === "cycle") return { amount: POINTS.cycle, label: "Advanced a cycle" };
  if (e.type === "bid") return { amount: POINTS.bid, label: "Placed a sealed bid" };
  if (e.mode === "live" && (e.amount ?? 0) < LIVE_MIN_ORDER) return { amount: 0, label: "" };
  const where = e.mode === "live" ? "Live Market" : "Simulation Season";
  return { amount: POINTS.trade, label: `${e.side === "buy" ? "Buy" : "Sell"} order, ${where}` };
}

export const usePoints = create<PointsState>()(
  persist(
    (set, get) => ({
      ownerId: null,
      balance: 0,
      lifetime: 0,
      day: today(),
      activityToday: 0,
      log: [],
      tiles: [],
      busy: false,

      ensureOwner(ownerId) {
        if (get().ownerId === ownerId) return;
        set({ ownerId, balance: 0, lifetime: 0, day: today(), activityToday: 0, log: [], tiles: [] });
      },

      onEvent(e) {
        const s = get();
        if (!s.ownerId) return;
        const { amount, label } = eventPoints(e);
        if (amount <= 0) return;
        const day = today();
        const used = s.day === day ? s.activityToday : 0;
        const granted = Math.min(amount, ACTIVITY_CAP - used);
        if (granted <= 0) return set({ day, activityToday: used });
        set({
          day,
          activityToday: used + granted,
          balance: s.balance + granted,
          lifetime: s.lifetime + granted,
          log: [{ id: uid(), at: Date.now(), label, amount: granted }, ...s.log].slice(0, 40),
        });
      },

      award(amount, label) {
        const s = get();
        if (!s.ownerId || amount <= 0) return;
        set({
          balance: s.balance + amount,
          lifetime: s.lifetime + amount,
          log: [{ id: uid(), at: Date.now(), label, amount }, ...s.log].slice(0, 40),
        });
      },

      async exchange(rarity, address) {
        const s = get();
        const tier = RARITY_BY_ID[rarity];
        if (!s.ownerId) return { ok: false, message: "Sign in first." };
        if (s.busy) return { ok: false, message: "An exchange is already in progress." };
        if (s.balance < tier.cost) return { ok: false, message: `You need ${tier.cost.toLocaleString("en-US")} TP for a ${tier.name} tile.` };
        set({ busy: true });
        try {
          const minted = await rialo.mintTile(address, rarity);
          if (!minted) return { ok: false, message: `${tier.name} tiles are sold out.` };
          const tile: OwnedTile = { tokenId: minted.tokenId, reference: minted.reference, at: Date.now() };
          const cur = get();
          set({
            balance: cur.balance - tier.cost,
            tiles: [tile, ...cur.tiles],
            log: [{ id: uid(), at: Date.now(), label: `Exchanged for Vault Tile ${serial(tile.tokenId)}`, amount: -tier.cost }, ...cur.log].slice(0, 40),
          });
          return { ok: true, message: `Vault Tile ${serial(tile.tokenId)} minted.`, tile };
        } finally {
          set({ busy: false });
        }
      },
    }),
    {
      name: "rialtycoon-points",
      version: 1,
      partialize: ({ busy: _busy, ...rest }) => rest,
    },
  ),
);
