"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { rialo } from "@/lib/rialo/adapter";
import { RARITY_BY_ID, TP_PER_TYCOON, serial, type Rarity } from "./collection";
import { ACTIVITY_CAP, LIVE_MIN_ORDER, POINTS, type TaskEvent } from "./rules";

export { ACTIVITY_CAP, LIVE_MIN_ORDER, POINTS, checkInPoints } from "./rules";

/**
 * Tycoon Points (TP): earned by playing, converted into Tycoon (TYC) at TP_PER_TYCOON.
 * Tycoon is spent on Vault Tiles. Neither is $RIALO, and neither changes net worth,
 * so the leaderboard stays a measure of trading.
 */

export interface PointsEntry {
  id: string;
  at: number;
  label: string;
  amount: number;
  /** Which balance moved. Missing means TP (older entries). */
  unit?: "TP" | "TYC";
}

export interface OwnedTile {
  tokenId: number;
  reference: string;
  at: number;
}

interface PointsState {
  ownerId: string | null;
  /** "server" = a mirror of the server ledger; nothing is earned or spent locally. */
  source: "local" | "server";
  balance: number;
  lifetime: number;
  /** Tycoon (TYC), bought with TP and spent on tiles. */
  tycoon: number;
  day: string;
  activityToday: number;
  log: PointsEntry[];
  tiles: OwnedTile[];
  busy: boolean;
  ensureOwner: (ownerId: string) => void;
  onEvent: (e: TaskEvent) => void;
  award: (amount: number, label: string) => void;
  convert: (tycoon: number) => { ok: boolean; message: string };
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
      source: "local",
      balance: 0,
      lifetime: 0,
      tycoon: 0,
      day: today(),
      activityToday: 0,
      log: [],
      tiles: [],
      busy: false,

      ensureOwner(ownerId) {
        if (get().ownerId === ownerId) return;
        set({ ownerId, source: "local", balance: 0, lifetime: 0, tycoon: 0, day: today(), activityToday: 0, log: [], tiles: [] });
      },

      onEvent(e) {
        const s = get();
        if (!s.ownerId || s.source === "server") return;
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
        if (!s.ownerId || s.source === "server" || amount <= 0) return;
        set({
          balance: s.balance + amount,
          lifetime: s.lifetime + amount,
          log: [{ id: uid(), at: Date.now(), label, amount }, ...s.log].slice(0, 40),
        });
      },

      convert(tycoon) {
        const s = get();
        if (!s.ownerId) return { ok: false, message: "Sign in first." };
        if (s.source === "server") return { ok: false, message: "Conversions run on the server." };
        if (!Number.isInteger(tycoon) || tycoon < 1) return { ok: false, message: "Convert at least 1 Tycoon." };
        const cost = tycoon * TP_PER_TYCOON;
        if (s.balance < cost) return { ok: false, message: `You need ${cost.toLocaleString("en-US")} TP for ${tycoon} Tycoon.` };
        const at = Date.now();
        set({
          balance: s.balance - cost,
          tycoon: s.tycoon + tycoon,
          log: [
            { id: uid(), at, label: `Bought with ${cost.toLocaleString("en-US")} TP`, amount: tycoon, unit: "TYC" as const },
            { id: uid(), at, label: `Converted into ${tycoon} Tycoon`, amount: -cost, unit: "TP" as const },
            ...s.log,
          ].slice(0, 40),
        });
        return { ok: true, message: `Converted ${cost.toLocaleString("en-US")} TP into ${tycoon} Tycoon.` };
      },

      async exchange(rarity, address) {
        const s = get();
        const tier = RARITY_BY_ID[rarity];
        if (!s.ownerId) return { ok: false, message: "Sign in first." };
        if (s.source === "server") return { ok: false, message: "Exchanges run on the server." };
        if (s.busy) return { ok: false, message: "An exchange is already in progress." };
        if (s.tycoon < tier.cost) return { ok: false, message: `You need ${tier.cost} Tycoon for ${/^[AEIOU]/.test(tier.name) ? "an" : "a"} ${tier.name} tile.` };
        set({ busy: true });
        try {
          const minted = await rialo.mintTile(address, rarity);
          if (!minted) return { ok: false, message: `${tier.name} tiles are sold out.` };
          const tile: OwnedTile = { tokenId: minted.tokenId, reference: minted.reference, at: Date.now() };
          const cur = get();
          set({
            tycoon: cur.tycoon - tier.cost,
            tiles: [tile, ...cur.tiles],
            log: [{ id: uid(), at: Date.now(), label: `Exchanged for Vault Tile ${serial(tile.tokenId)}`, amount: -tier.cost, unit: "TYC" as const }, ...cur.log].slice(0, 40),
          });
          return { ok: true, message: `Vault Tile ${serial(tile.tokenId)} minted.`, tile };
        } finally {
          set({ busy: false });
        }
      },
    }),
    {
      name: "rialtycoon-points",
      version: 3,
      migrate: (persisted) => ({ tycoon: 0, ...(persisted as object), source: "local" }) as never,
      partialize: ({ busy: _busy, ...rest }) => rest,
    },
  ),
);
