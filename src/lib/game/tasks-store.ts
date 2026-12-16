"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Daily and weekly task progress for the local simulation (see rules.ts for the rules). */

import { DAY, TASKS, TASK_BY_ID, checkInReward, dayKey, weekKey, type TaskDef, type TaskEvent, type TaskMode, type TaskPeriod } from "./rules";

export * from "./rules";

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
