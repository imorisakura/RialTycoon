"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Daily and weekly tasks. Rewards are play money (1 $RIALO = 1 USD) paid into the
 * account of the mode the task belongs to. Days reset at 00:00 UTC, weeks on Monday 00:00 UTC.
 */

export type TaskMode = "live" | "season";
export type TaskPeriod = "daily" | "weekly";
export type TaskEvent =
  | { type: "trade"; mode: TaskMode; side: "buy" | "sell"; category?: string; amount?: number }
  | { type: "cycle" }
  | { type: "bid" };

export interface TaskDef {
  id: string;
  period: TaskPeriod;
  /** Which account pays the reward and in which mode the task is listed. "any" pays into the mode it is claimed from. */
  mode: TaskMode | "any";
  title: string;
  goal: number;
  reward: number;
  count: (e: TaskEvent) => boolean;
}

export const TASKS: TaskDef[] = [
  { id: "live-trades", period: "daily", mode: "live", title: "Make 3 trades", goal: 3, reward: 100, count: (e) => e.type === "trade" && e.mode === "live" },
  { id: "live-stock", period: "daily", mode: "live", title: "Buy a US stock", goal: 1, reward: 75, count: (e) => e.type === "trade" && e.mode === "live" && e.side === "buy" && e.category === "stock" },
  { id: "live-sell", period: "daily", mode: "live", title: "Sell a position", goal: 1, reward: 50, count: (e) => e.type === "trade" && e.mode === "live" && e.side === "sell" },
  { id: "season-trades", period: "daily", mode: "season", title: "Make 2 trades", goal: 2, reward: 75, count: (e) => e.type === "trade" && e.mode === "season" },
  { id: "season-cycles", period: "daily", mode: "season", title: "Advance 3 cycles", goal: 3, reward: 100, count: (e) => e.type === "cycle" },
  { id: "season-bid", period: "daily", mode: "season", title: "Place a sealed bid", goal: 1, reward: 75, count: (e) => e.type === "bid" },
  { id: "week-checkins", period: "weekly", mode: "any", title: "Check in on 5 days", goal: 5, reward: 300, count: () => false },
  { id: "week-live-trades", period: "weekly", mode: "live", title: "Make 15 Live Market trades", goal: 15, reward: 400, count: (e) => e.type === "trade" && e.mode === "live" },
  { id: "week-cycles", period: "weekly", mode: "season", title: "Advance 15 cycles", goal: 15, reward: 400, count: (e) => e.type === "cycle" },
];

export const TASK_BY_ID = Object.fromEntries(TASKS.map((t) => [t.id, t])) as Record<string, TaskDef>;

/** Check-in reward grows with the streak: 50 on day 1, +25 a day, capped at 200 from day 7. */
export const STREAK_CAP = 7;
export const checkInReward = (streakDay: number) => 50 + 25 * (Math.min(Math.max(streakDay, 1), STREAK_CAP) - 1);

const DAY = 86_400_000;
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
/** Monday (UTC) of the week containing t. */
export const weekKey = (t = Date.now()) => {
  const d = new Date(t);
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return dayKey(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - sinceMonday * DAY);
};
export const nextDailyReset = (t = Date.now()) => Date.parse(`${dayKey(t)}T00:00:00Z`) + DAY;
export const nextWeeklyReset = (t = Date.now()) => Date.parse(`${weekKey(t)}T00:00:00Z`) + 7 * DAY;

interface TasksState {
  ownerId: string | null;
  day: string;
  week: string;
  progress: Record<string, number>;
  claimed: string[];
  lastCheckIn: string | null;
  streak: number;
  ensureOwner: (ownerId: string) => void;
  rollover: () => void;
  record: (e: TaskEvent) => void;
  /** Marks the check-in done and returns its reward, or null if already checked in today. */
  checkIn: () => { reward: number; streak: number } | null;
  /** Marks a finished task claimed and returns its reward, or null if it cannot be claimed. */
  claim: (id: string) => number | null;
}

const fresh = () => ({ day: dayKey(), week: weekKey(), progress: {} as Record<string, number>, claimed: [] as string[] });

export const isCheckedInToday = (s: Pick<TasksState, "lastCheckIn">) => s.lastCheckIn === dayKey();
export const progressOf = (s: Pick<TasksState, "progress">, t: TaskDef) => Math.min(t.goal, s.progress[t.id] ?? 0);
export const isClaimable = (s: Pick<TasksState, "progress" | "claimed">, t: TaskDef) =>
  !s.claimed.includes(t.id) && (s.progress[t.id] ?? 0) >= t.goal;

/** Tasks shown in a mode, check-in excluded. */
export const tasksFor = (mode: TaskMode) => TASKS.filter((t) => t.mode === mode || t.mode === "any");

export const useTasks = create<TasksState>()(
  persist(
    (set, get) => ({
      ownerId: null,
      ...fresh(),
      lastCheckIn: null,
      streak: 0,

      ensureOwner(ownerId) {
        if (get().ownerId === ownerId) return get().rollover();
        set({ ownerId, ...fresh(), lastCheckIn: null, streak: 0 });
      },

      rollover() {
        const s = get();
        const day = dayKey();
        const week = weekKey();
        if (s.day === day && s.week === week) return;
        const keep = (p: TaskPeriod) => (s.day === day || p === "weekly") && s.week === week;
        const progress: Record<string, number> = {};
        for (const [id, n] of Object.entries(s.progress)) if (TASK_BY_ID[id] && keep(TASK_BY_ID[id].period)) progress[id] = n;
        const claimed = s.claimed.filter((id) => TASK_BY_ID[id] && keep(TASK_BY_ID[id].period));
        set({ day, week, progress, claimed });
      },

      record(e) {
        if (!get().ownerId) return;
        get().rollover();
        const s = get();
        const progress = { ...s.progress };
        let changed = false;
        for (const t of TASKS) {
          if (!t.count(e) || s.claimed.includes(t.id)) continue;
          progress[t.id] = Math.min(t.goal, (progress[t.id] ?? 0) + 1);
          changed = true;
        }
        if (changed) set({ progress });
      },

      checkIn() {
        get().rollover();
        const s = get();
        const today = dayKey();
        if (!s.ownerId || s.lastCheckIn === today) return null;
        const streak = s.lastCheckIn === dayKey(Date.now() - DAY) ? s.streak + 1 : 1;
        const weekly = TASK_BY_ID["week-checkins"];
        const progress = s.claimed.includes(weekly.id)
          ? s.progress
          : { ...s.progress, [weekly.id]: Math.min(weekly.goal, (s.progress[weekly.id] ?? 0) + 1) };
        set({ lastCheckIn: today, streak, progress });
        return { reward: checkInReward(streak), streak };
      },

      claim(id) {
        get().rollover();
        const s = get();
        const t = TASK_BY_ID[id];
        if (!s.ownerId || !t || !isClaimable(s, t)) return null;
        set({ claimed: [...s.claimed, id] });
        return t.reward;
      },
    }),
    { name: "rialtycoon-tasks", version: 1 },
  ),
);

/** Number of rewards waiting in a mode, check-in included. */
export const claimableCount = (s: Pick<TasksState, "progress" | "claimed" | "lastCheckIn" | "ownerId">, mode: TaskMode) =>
  (s.ownerId && !isCheckedInToday(s) ? 1 : 0) + tasksFor(mode).filter((t) => isClaimable(s, t)).length;
