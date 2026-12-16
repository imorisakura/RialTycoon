"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/ui/Icons";
import { useToast } from "@/components/ui/Toasts";
import { fmt, useGame } from "@/lib/game/store";
import { useLive } from "@/lib/game/live-store";
import {
  STREAK_CAP,
  checkInReward,
  dayKey,
  isCheckedInToday,
  isClaimable,
  nextDailyReset,
  nextWeeklyReset,
  progressOf,
  tasksFor,
  useTasks,
  type TaskDef,
  type TaskMode,
} from "@/lib/game/tasks-store";
import { POINTS, checkInPoints, usePoints } from "@/lib/game/points-store";
import { ledger, useLedger } from "@/lib/ledger/client";
import { Panel } from "./bits";

const taskPoints = (t: TaskDef) => (t.period === "daily" ? POINTS.dailyTask : POINTS.weeklyTask);

const ACCOUNT: Record<TaskMode, string> = { live: "Live Market", season: "Simulation Season" };

function until(t: number, now: number) {
  const mins = Math.max(0, Math.ceil((t - now) / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Pays a reward into the account of the given mode. */
function pay(mode: TaskMode, amount: number, label: string) {
  const line = `Task reward: +${fmt(amount, 0)} $RIALO for ${label}`;
  if (mode === "live") useLive.getState().bonus(amount, line);
  else useGame.getState().bonus(amount, line);
}

export function TasksTab({ mode }: { mode: TaskMode }) {
  const toast = useToast();
  const rollover = useTasks((s) => s.rollover);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    rollover();
    const id = setInterval(() => {
      setNow(Date.now());
      rollover();
    }, 30_000);
    return () => clearInterval(id);
  }, [rollover]);

  const tasks = tasksFor(mode);
  const daily = tasks.filter((t) => t.period === "daily");
  const weekly = tasks.filter((t) => t.period === "weekly");

  const server = useLedger((s) => s.mode === "server");

  const claim = async (t: TaskDef) => {
    if (server && t.server) {
      const r = await ledger.claim(t.id);
      return toast(r.message, r.ok ? "ok" : "error");
    }
    const reward = useTasks.getState().claim(t.id);
    if (reward == null) return;
    const to: TaskMode = t.mode === "any" ? mode : t.mode;
    pay(to, reward, t.title.toLowerCase());
    // In server mode only tasks the server can verify pay Tycoon Points.
    if (server) return toast(`+${fmt(reward, 0)} $RIALO paid into your ${ACCOUNT[to]} account.`, "ok");
    usePoints.getState().award(taskPoints(t), `Task: ${t.title}`);
    toast(`+${fmt(reward, 0)} $RIALO paid into your ${ACCOUNT[to]} account, +${taskPoints(t)} TP.`, "ok");
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[360px_minmax(0,1fr)]">
      <CheckInPanel mode={mode} now={now} />
      <div className="space-y-3">
        <Panel title="Daily tasks" right={<span className="text-xs text-muted">Resets in {until(nextDailyReset(now), now)}</span>}>
          <TaskList tasks={daily} onClaim={claim} server={server} />
        </Panel>
        <Panel title="Weekly tasks" right={<span className="text-xs text-muted">Resets in {until(nextWeeklyReset(now), now)}</span>}>
          <TaskList tasks={weekly} onClaim={claim} server={server} />
        </Panel>
        <p className="px-1 text-xs text-muted">
          Rewards are play money (1 $RIALO = 1 USD) paid into your {ACCOUNT[mode]} account. Days reset at 00:00 UTC, weeks on Monday.
          Switch modes to see the {mode === "live" ? "Simulation Season" : "Live Market"} tasks.
          {server &&
            " Check-ins and Live Market tasks are recorded on the server, and check-in rewards go to your Live Market account. Simulation Season runs in your browser, so its tasks pay $RIALO but no TP."}
        </p>
      </div>
    </div>
  );
}

function CheckInPanel({ mode, now }: { mode: TaskMode; now: number }) {
  const toast = useToast();
  const lastCheckIn = useTasks((s) => s.lastCheckIn);
  const storedStreak = useTasks((s) => s.streak);
  const done = isCheckedInToday({ lastCheckIn });
  // A streak survives only if the last check-in was today or yesterday.
  const alive = lastCheckIn === dayKey(now) || lastCheckIn === dayKey(now - 86_400_000);
  const streak = alive ? storedStreak : 0;
  const reward = checkInReward(streak + 1);
  const server = useLedger((s) => s.mode === "server");
  const busy = useLedger((s) => s.busy);

  const checkIn = async () => {
    if (server) {
      const res = await ledger.checkIn();
      return toast(res.message, res.ok ? "ok" : "error");
    }
    const r = useTasks.getState().checkIn();
    if (!r) return;
    pay(mode, r.reward, `day ${r.streak} check-in`);
    usePoints.getState().award(checkInPoints(r.streak), `Day ${r.streak} check-in`);
    toast(`Checked in. Day ${r.streak} streak, +${fmt(r.reward, 0)} $RIALO and +${checkInPoints(r.streak)} TP.`, "ok");
  };

  // Position in the 7-day strip; the strip repeats past the cap.
  const filled = done ? Math.min(streak, STREAK_CAP) : Math.min(streak, STREAK_CAP - 1);

  return (
    <Panel title="Daily check-in" right={<span className="text-xs text-muted">Resets in {until(nextDailyReset(now), now)}</span>}>
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-muted">Streak</p>
        <p className="tabular text-2xl font-semibold">
          {streak} <span className="text-sm font-normal text-muted">{streak === 1 ? "day" : "days"}</span>
        </p>
      </div>
      <ol className="mt-3 grid grid-cols-7 gap-1" aria-label="Check-in rewards by streak day">
        {Array.from({ length: STREAK_CAP }, (_, i) => {
          const isDone = i < filled;
          const isNext = !done && i === filled;
          return (
            <li
              key={i}
              className={`rounded-control border px-1 py-2 text-center ${isDone ? "border-ink bg-ink text-bg" : isNext ? "border-gold/60" : "border-line bg-panel-2 text-muted"}`}
            >
              <p className="text-xs">Day {i + 1}</p>
              <p className="tabular mt-0.5 text-xs font-semibold">{checkInReward(i + 1)}</p>
            </li>
          );
        })}
      </ol>
      <button
        onClick={checkIn}
        disabled={done || busy}
        className="tx mt-4 w-full rounded-control bg-gold px-4 py-2.5 font-semibold text-black disabled:bg-panel-2 disabled:text-muted"
      >
        {done ? "Checked in today" : `Check in for ${fmt(reward, 0)} $RIALO + ${checkInPoints(streak + 1)} TP`}
      </button>
      <p className="mt-3 text-xs text-muted">
        The reward grows by 25 each day you return, up to {fmt(checkInReward(STREAK_CAP), 0)} $RIALO. Miss a day and the streak starts over.
      </p>
    </Panel>
  );
}

function TaskList({ tasks, onClaim, server }: { tasks: TaskDef[]; onClaim: (t: TaskDef) => void; server: boolean }) {
  const busy = useLedger((s) => s.busy);
  const progress = useTasks((s) => s.progress);
  const claimed = useTasks((s) => s.claimed);
  const s = { progress, claimed };
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => {
        const p = progressOf(s, t);
        const isClaimed = claimed.includes(t.id);
        const ready = isClaimable(s, t);
        return (
          <li key={t.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className={`text-sm font-medium ${isClaimed ? "text-muted" : ""}`}>{t.title}</p>
                <p className="tabular shrink-0 text-xs text-muted">
                  {p} / {t.goal}
                </p>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-[width] duration-[600ms] ease-[var(--ease-board)] ${isClaimed ? "bg-faint" : "bg-ink"}`}
                  style={{ width: `${(p / t.goal) * 100}%` }}
                />
              </div>
            </div>
            <div className="w-28 shrink-0 text-right sm:w-36">
              {isClaimed ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <CheckIcon className="h-4 w-4" /> Claimed
                </span>
              ) : ready ? (
                <button onClick={() => onClaim(t)} disabled={busy} className="tx rounded-control bg-gold px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-60">
                  Claim +{fmt(t.reward, 0)}
                </button>
              ) : (
                <span className="tabular text-sm text-gold">+{fmt(t.reward, 0)} $RIALO</span>
              )}
              {!isClaimed && (!server || t.server) && <p className="tabular mt-1 text-xs text-muted">+{taskPoints(t)} TP</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
