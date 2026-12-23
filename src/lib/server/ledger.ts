/**
 * The server ledger: the source of truth for Live Market balances, check-ins, task claims,
 * Tycoon Points and Vault Tile ownership. Every write runs in one transaction with the
 * player's row locked, so two requests from the same player cannot double-spend, and tile
 * claims use SKIP LOCKED so two players never receive the same token.
 */
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { RARITY_BY_ID, TP_PER_TYCOON, serial, type Rarity } from "@/lib/game/collection";
import {
  ACTIVITY_CAP,
  DAY,
  LIVE_MIN_ORDER,
  POINTS,
  TASKS,
  TASK_BY_ID,
  checkInPoints,
  checkInReward,
  dayKey,
  weekKey,
} from "@/lib/game/rules";
import { LIVE_BY_ID, tradesAroundTheClock, type MarketPayload } from "@/lib/market/universe";
import { EXCHANGE_GAP_MS, ORDERS_PER_MINUTE } from "./constants";
import { ready, sql } from "./db";

type Tx = postgres.TransactionSql;

export interface Result {
  ok: boolean;
  message: string;
}

export interface LedgerState {
  playerId: string;
  live: {
    cash: number;
    holdings: Record<string, { qty: number; cost: number }>;
    trades: { id: string; at: number; text: string }[];
  };
  tasks: { day: string; week: string; progress: Record<string, number>; claimed: string[]; lastCheckIn: string | null; streak: number };
  points: {
    balance: number;
    lifetime: number;
    tycoon: number;
    day: string;
    activityToday: number;
    log: { id: string; at: number; label: string; amount: number; unit: "TP" | "TYC" }[];
    tiles: { tokenId: number; reference: string; at: number }[];
  };
  minted: number[];
}

class LedgerError extends Error {}
const fail = (message: string): never => {
  throw new LedgerError(message);
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const qtyFmt = (q: number) => (q >= 1 ? q.toLocaleString("en-US", { maximumFractionDigits: 4 }) : q.toPrecision(4));
const dayStart = (now: number) => new Date(Date.parse(`${dayKey(now)}T00:00:00Z`));
const weekStart = (now: number) => new Date(Date.parse(`${weekKey(now)}T00:00:00Z`));

/** Runs fn in a transaction with the player's row created if needed and locked. Ledger errors become { ok: false }. */
async function withPlayer<T extends Result>(playerId: string, fn: (t: Tx, p: PlayerRow) => Promise<T>): Promise<T | Result> {
  await ready();
  try {
    return await sql().begin(async (t) => {
      await t`insert into players (id) values (${playerId}) on conflict (id) do nothing`;
      const [p] = await t<PlayerRow[]>`
        select id, cash::float8 as cash, last_check_in::text as last_check_in, streak, tp_balance, tp_lifetime, tycoon_balance
        from players where id = ${playerId} for update`;
      return fn(t, p);
    });
  } catch (err) {
    if (err instanceof LedgerError) return { ok: false, message: err.message };
    throw err;
  }
}

interface PlayerRow {
  id: string;
  cash: number;
  last_check_in: string | null;
  streak: number;
  tp_balance: number;
  tp_lifetime: number;
  tycoon_balance: number;
}

async function addPoints(t: Tx, playerId: string, amount: number, kind: string, label: string) {
  if (amount === 0) return;
  await t`insert into points_ledger (player_id, amount, kind, label) values (${playerId}, ${amount}, ${kind}, ${label})`;
  await t`update players set tp_balance = tp_balance + ${amount}, tp_lifetime = tp_lifetime + ${Math.max(0, amount)} where id = ${playerId}`;
}

async function addTycoon(t: Tx, playerId: string, amount: number, kind: string, label: string) {
  if (amount === 0) return;
  await t`insert into tycoon_ledger (player_id, amount, kind, label) values (${playerId}, ${amount}, ${kind}, ${label})`;
  await t`update players set tycoon_balance = tycoon_balance + ${amount} where id = ${playerId}`;
}

async function activityToday(t: Tx | postgres.Sql, playerId: string, now: number) {
  const [row] = await t<{ total: number }[]>`
    select coalesce(sum(amount), 0)::int as total from points_ledger
    where player_id = ${playerId} and kind = 'activity' and at >= ${dayStart(now)}`;
  return row.total;
}

/** Task progress the server can verify from its own records. */
async function serverProgress(t: Tx | postgres.Sql, playerId: string, now: number) {
  const d0 = dayStart(now);
  const w0 = weekStart(now);
  const [c] = await t<{ day_trades: number; day_stock_buys: number; day_sells: number; week_trades: number; week_checkins: number }[]>`
    select
      (select count(*) from live_trades where player_id = ${playerId} and at >= ${d0})::int as day_trades,
      (select count(*) from live_trades where player_id = ${playerId} and at >= ${d0} and side = 'buy' and category = 'stock')::int as day_stock_buys,
      (select count(*) from live_trades where player_id = ${playerId} and at >= ${d0} and side = 'sell')::int as day_sells,
      (select count(*) from live_trades where player_id = ${playerId} and at >= ${w0})::int as week_trades,
      (select count(*) from check_ins where player_id = ${playerId} and day >= ${weekKey(now)}::date)::int as week_checkins`;
  const raw: Record<string, number> = {
    "live-trades": c.day_trades,
    "live-stock": c.day_stock_buys,
    "live-sell": c.day_sells,
    "week-live-trades": c.week_trades,
    "week-checkins": c.week_checkins,
  };
  const progress: Record<string, number> = {};
  for (const task of TASKS) if (task.server) progress[task.id] = Math.min(task.goal, raw[task.id] ?? 0);
  return progress;
}

const periodOf = (taskId: string, now: number) => (TASK_BY_ID[taskId].period === "daily" ? dayKey(now) : weekKey(now));

export async function getState(playerId: string, now = Date.now()): Promise<LedgerState> {
  await ready();
  const db = sql();
  await db`insert into players (id) values (${playerId}) on conflict (id) do nothing`;
  const [[p], holdings, trades, claims, log, tiles, minted, progress, activity] = await Promise.all([
    db<PlayerRow[]>`select id, cash::float8 as cash, last_check_in::text as last_check_in, streak, tp_balance, tp_lifetime, tycoon_balance from players where id = ${playerId}`,
    db<{ asset_id: string; qty: number; cost: number }[]>`select asset_id, qty, cost::float8 as cost from live_holdings where player_id = ${playerId}`,
    db<{ id: string; at: Date; text: string }[]>`select id::text, at, text from live_trades where player_id = ${playerId} order by at desc limit 50`,
    db<{ task_id: string; period: string }[]>`select task_id, period from task_claims where player_id = ${playerId} and period in (${dayKey(now)}, ${weekKey(now)})`,
    db<{ id: string; at: Date; label: string; amount: number; unit: "TP" | "TYC" }[]>`
      select * from (
        select 'p' || id::text as id, at, label, amount, 'TP' as unit, id as n from points_ledger where player_id = ${playerId}
        union all
        select 't' || id::text as id, at, label, amount, 'TYC' as unit, id as n from tycoon_ledger where player_id = ${playerId}
      ) l order by at desc, unit desc, n desc limit 40`,
    db<{ token_id: number; reference: string; claimed_at: Date }[]>`select token_id, reference, claimed_at from tiles where owner = ${playerId} order by claimed_at desc`,
    db<{ token_id: number }[]>`select token_id from tiles where owner is not null`,
    serverProgress(db, playerId, now),
    activityToday(db, playerId, now),
  ]);
  return {
    playerId,
    live: {
      cash: p.cash,
      holdings: Object.fromEntries(holdings.map((h) => [h.asset_id, { qty: h.qty, cost: h.cost }])),
      trades: trades.map((t) => ({ id: t.id, at: t.at.getTime(), text: t.text })),
    },
    tasks: {
      day: dayKey(now),
      week: weekKey(now),
      progress,
      claimed: claims.filter((c) => TASK_BY_ID[c.task_id] && c.period === periodOf(c.task_id, now)).map((c) => c.task_id),
      lastCheckIn: p.last_check_in,
      streak: p.streak,
    },
    points: {
      balance: p.tp_balance,
      lifetime: p.tp_lifetime,
      tycoon: p.tycoon_balance,
      day: dayKey(now),
      activityToday: activity,
      log: log.map((l) => ({ id: l.id, at: l.at.getTime(), label: l.label, amount: l.amount, unit: l.unit })),
      tiles: tiles.map((t) => ({ tokenId: t.token_id, reference: t.reference, at: t.claimed_at.getTime() })),
    },
    minted: minted.map((m) => m.token_id),
  };
}

export interface OrderInput {
  assetId: string;
  side: "buy" | "sell";
  amount: number;
}

/** A Live Market order filled at the server's own quote, never a price sent by the browser. */
export function placeOrder(playerId: string, input: OrderInput, market: MarketPayload, now = Date.now()) {
  return withPlayer(playerId, async (t, p) => {
    const asset = LIVE_BY_ID[input.assetId] ?? fail("Unknown asset.");
    if (input.side !== "buy" && input.side !== "sell") fail("Unknown order side.");
    const amount = r2(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) fail("Enter an amount above zero.");
    const quote = market.quotes[asset.id];
    if (!quote || !(quote.price > 0)) fail("Waiting for a price…");
    if (!tradesAroundTheClock(asset) && !market.usMarketOpen) fail("The US market is closed. Stocks and ETFs trade 9:30 to 16:00 New York time.");
    const [recent] = await t<{ n: number }[]>`select count(*)::int as n from live_trades where player_id = ${playerId} and at > ${new Date(now - 60_000)}`;
    if (recent.n >= ORDERS_PER_MINUTE) fail("Too many orders in a minute. Wait a moment and try again.");

    const price = quote.price;
    const priceText = fmt(price, price < 1 ? 4 : 2);
    let qty: number;
    let value: number;
    let text: string;
    if (input.side === "buy") {
      if (amount > p.cash + 1e-9) fail("Not enough cash for this order.");
      qty = amount / price;
      value = amount;
      await t`
        insert into live_holdings (player_id, asset_id, qty, cost) values (${playerId}, ${asset.id}, ${qty}, ${amount})
        on conflict (player_id, asset_id) do update set qty = live_holdings.qty + excluded.qty, cost = live_holdings.cost + excluded.cost`;
      await t`update players set cash = cash - ${amount} where id = ${playerId}`;
      text = `Bought ${qtyFmt(qty)} ${asset.ticker} at ${priceText} for ${fmt(amount)} $RIALO`;
    } else {
      const [h] = await t<{ qty: number; cost: number }[]>`
        select qty, cost::float8 as cost from live_holdings where player_id = ${playerId} and asset_id = ${asset.id} for update`;
      if (!h) fail(`You do not hold any ${asset.ticker}.`);
      const held = h.qty * price;
      const sellAll = amount >= held - 0.005;
      qty = sellAll ? h.qty : amount / price;
      value = r2(qty * price);
      if (sellAll) await t`delete from live_holdings where player_id = ${playerId} and asset_id = ${asset.id}`;
      else await t`update live_holdings set qty = ${h.qty - qty}, cost = ${r2(h.cost * ((h.qty - qty) / h.qty))} where player_id = ${playerId} and asset_id = ${asset.id}`;
      await t`update players set cash = cash + ${value} where id = ${playerId}`;
      text = `Sold ${qtyFmt(qty)} ${asset.ticker} at ${priceText} for ${fmt(value)} $RIALO`;
    }
    await t`
      insert into live_trades (player_id, asset_id, category, side, qty, price, amount, text)
      values (${playerId}, ${asset.id}, ${asset.category}, ${input.side}, ${qty}, ${price}, ${value}, ${text})`;

    if (value >= LIVE_MIN_ORDER) {
      const grant = Math.min(POINTS.trade, ACTIVITY_CAP - (await activityToday(t, playerId, now)));
      if (grant > 0) await addPoints(t, playerId, grant, "activity", `${input.side === "buy" ? "Buy" : "Sell"} order, Live Market`);
    }
    return { ok: true, message: text };
  });
}

export function checkIn(playerId: string, now = Date.now()) {
  return withPlayer(playerId, async (t, p) => {
    const today = dayKey(now);
    if (p.last_check_in === today) fail("You already checked in today.");
    const streak = p.last_check_in === dayKey(now - DAY) ? p.streak + 1 : 1;
    const reward = checkInReward(streak);
    const tp = checkInPoints(streak);
    await t`update players set cash = cash + ${reward}, last_check_in = ${today}::date, streak = ${streak} where id = ${playerId}`;
    await t`insert into check_ins (player_id, day, streak) values (${playerId}, ${today}::date, ${streak})`;
    await addPoints(t, playerId, tp, "checkin", `Day ${streak} check-in`);
    return { ok: true, message: `Checked in. Day ${streak} streak, +${fmt(reward, 0)} $RIALO and +${tp} TP.` };
  });
}

export function claimTask(playerId: string, taskId: string, now = Date.now()) {
  return withPlayer(playerId, async (t) => {
    const task = TASK_BY_ID[taskId];
    if (!task?.server) fail("This task is not tracked by the server.");
    const progress = (await serverProgress(t, playerId, now))[task.id] ?? 0;
    if (progress < task.goal) fail("This task is not finished yet.");
    const inserted = await t`
      insert into task_claims (player_id, task_id, period) values (${playerId}, ${task.id}, ${periodOf(task.id, now)})
      on conflict do nothing returning task_id`;
    if (!inserted.length) fail("This reward was already claimed.");
    const tp = task.period === "daily" ? POINTS.dailyTask : POINTS.weeklyTask;
    await t`update players set cash = cash + ${task.reward} where id = ${playerId}`;
    await addPoints(t, playerId, tp, "task", `Task: ${task.title}`);
    return { ok: true, message: `+${fmt(task.reward, 0)} $RIALO paid into your Live Market account, +${tp} TP.` };
  });
}

export function exchangeTile(playerId: string, rarity: Rarity, now = Date.now()) {
  return withPlayer(playerId, async (t, p) => {
    const tier = RARITY_BY_ID[rarity] ?? fail("Unknown rarity.");
    const [last] = await t<{ at: Date }[]>`select at from tycoon_ledger where player_id = ${playerId} and kind = 'exchange' order by at desc limit 1`;
    if (last && now - last.at.getTime() < EXCHANGE_GAP_MS) fail("One exchange at a time. Try again in a moment.");
    if (p.tycoon_balance < tier.cost) fail(`You need ${tier.cost} Tycoon for ${/^[AEIOU]/.test(tier.name) ? "an" : "a"} ${tier.name} tile.`);
    const [tile] = await t<{ token_id: number }[]>`
      select token_id from tiles where owner is null and rarity = ${tier.id}
      order by random() limit 1 for update skip locked`;
    if (!tile) fail(`${tier.name} tiles are sold out, or the last ones are being claimed right now.`);
    const reference = `ledger-${tile.token_id}-${randomUUID().slice(0, 8)}`;
    await t`update tiles set owner = ${playerId}, claimed_at = now(), reference = ${reference} where token_id = ${tile.token_id}`;
    await addTycoon(t, playerId, -tier.cost, "exchange", `Exchanged for Vault Tile ${serial(tile.token_id)}`);
    return { ok: true, message: `Vault Tile ${serial(tile.token_id)} is yours.`, tile: { tokenId: tile.token_id, reference, at: now } };
  });
}

/** Converts TP into whole Tycoon at TP_PER_TYCOON, one way. */
export function convertPoints(playerId: string, tycoon: number) {
  return withPlayer(playerId, async (t, p) => {
    if (!Number.isInteger(tycoon) || tycoon < 1 || tycoon > 100_000) fail("Convert at least 1 Tycoon.");
    const cost = tycoon * TP_PER_TYCOON;
    if (p.tp_balance < cost) fail(`You need ${cost.toLocaleString("en-US")} TP for ${tycoon} Tycoon.`);
    await addPoints(t, playerId, -cost, "convert", `Converted into ${tycoon} Tycoon`);
    await addTycoon(t, playerId, tycoon, "convert", `Bought with ${cost.toLocaleString("en-US")} TP`);
    return { ok: true, message: `Converted ${cost.toLocaleString("en-US")} TP into ${tycoon} Tycoon.` };
  });
}

/** Every minted token number, for the public supply page. */
export async function mintedTokens() {
  await ready();
  const rows = await sql()<{ token_id: number }[]>`select token_id from tiles where owner is not null order by token_id`;
  return rows.map((r) => r.token_id);
}
