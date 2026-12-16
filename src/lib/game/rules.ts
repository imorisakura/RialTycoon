/**
 * Game rules shared by the browser and the server ledger. No state, no browser APIs.
 * Daily and weekly tasks: rewards are play money (1 $RIALO = 1 USD). Days reset at 00:00 UTC,
 * weeks on Monday 00:00 UTC. Tycoon Points (TP) are earned by playing and spent on Vault Tiles;
 * TP is not $RIALO and never changes net worth.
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
  /** The server can verify this task from its own records, so it also pays Tycoon Points in server mode. */
  server?: boolean;
}

export const TASKS: TaskDef[] = [
  { id: "live-trades", server: true, period: "daily", mode: "live", title: "Make 3 trades", goal: 3, reward: 100, count: (e) => e.type === "trade" && e.mode === "live" },
  { id: "live-stock", server: true, period: "daily", mode: "live", title: "Buy a US stock", goal: 1, reward: 75, count: (e) => e.type === "trade" && e.mode === "live" && e.side === "buy" && e.category === "stock" },
  { id: "live-sell", server: true, period: "daily", mode: "live", title: "Sell a position", goal: 1, reward: 50, count: (e) => e.type === "trade" && e.mode === "live" && e.side === "sell" },
  { id: "season-trades", period: "daily", mode: "season", title: "Make 2 trades", goal: 2, reward: 75, count: (e) => e.type === "trade" && e.mode === "season" },
  { id: "season-cycles", period: "daily", mode: "season", title: "Advance 3 cycles", goal: 3, reward: 100, count: (e) => e.type === "cycle" },
  { id: "season-bid", period: "daily", mode: "season", title: "Place a sealed bid", goal: 1, reward: 75, count: (e) => e.type === "bid" },
  { id: "week-checkins", server: true, period: "weekly", mode: "any", title: "Check in on 5 days", goal: 5, reward: 300, count: () => false },
  { id: "week-live-trades", server: true, period: "weekly", mode: "live", title: "Make 15 Live Market trades", goal: 15, reward: 400, count: (e) => e.type === "trade" && e.mode === "live" },
  { id: "week-cycles", period: "weekly", mode: "season", title: "Advance 15 cycles", goal: 15, reward: 400, count: (e) => e.type === "cycle" },
];

export const TASK_BY_ID = Object.fromEntries(TASKS.map((t) => [t.id, t])) as Record<string, TaskDef>;

/** Check-in reward grows with the streak: 50 on day 1, +25 a day, capped at 200 from day 7. */
export const STREAK_CAP = 7;
export const checkInReward = (streakDay: number) => 50 + 25 * (Math.min(Math.max(streakDay, 1), STREAK_CAP) - 1);

export const DAY = 86_400_000;
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
/** Monday (UTC) of the week containing t. */
export const weekKey = (t = Date.now()) => {
  const d = new Date(t);
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return dayKey(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - sinceMonday * DAY);
};
export const nextDailyReset = (t = Date.now()) => Date.parse(`${dayKey(t)}T00:00:00Z`) + DAY;
export const nextWeeklyReset = (t = Date.now()) => Date.parse(`${weekKey(t)}T00:00:00Z`) + 7 * DAY;


export const POINTS = { trade: 5, cycle: 2, bid: 10, dailyTask: 25, weeklyTask: 100 } as const;
/** Trades, cycles and bids together earn at most this much a day (00:00 UTC). */
export const ACTIVITY_CAP = 300;
/** Live Market orders below this size earn no TP, so tiny orders cannot farm points. */
export const LIVE_MIN_ORDER = 25;
export const checkInPoints = (streakDay: number) => 10 + 5 * Math.min(Math.max(streakDay, 1), 7);

