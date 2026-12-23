/**
 * Server-only Postgres connection for the game ledger.
 * DATABASE_URL (or POSTGRES_URL, as the Vercel Postgres / Neon integration names it) is read
 * here and never sent to the browser. Without it the game keeps running as a local simulation.
 */
import postgres from "postgres";
import { RARITIES } from "@/lib/game/collection";
import { LIVE_GRANT_AMOUNT } from "./constants";

const URL_ = process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "";

export const dbConfigured = URL_.length > 0;

let client: postgres.Sql | null = null;
let migration: Promise<void> | null = null;

/** The shared client. prepare:false keeps it compatible with pooled (PgBouncer) connection strings. */
export function sql() {
  if (!dbConfigured) throw new Error("DATABASE_URL is not set");
  client ??= postgres(URL_, { max: 5, idle_timeout: 20, connect_timeout: 10, prepare: false, onnotice: () => {} });
  return client;
}

/** Creates the tables once per server instance. Safe to run from several instances at once. */
export function ready() {
  migration ??= migrate().catch((err) => {
    migration = null;
    throw err;
  });
  return migration;
}

async function migrate() {
  const db = sql();
  await db.begin(async (t) => {
    // One instance migrates at a time.
    await t`select pg_advisory_xact_lock(5550555)`;
    await t.unsafe(`
      create table if not exists players (
        id text primary key,
        created_at timestamptz not null default now(),
        cash numeric(18,2) not null default ${LIVE_GRANT_AMOUNT},
        last_check_in date,
        streak int not null default 0,
        tp_balance int not null default 0 check (tp_balance >= 0),
        tp_lifetime int not null default 0
      );
      create table if not exists live_holdings (
        player_id text not null references players(id),
        asset_id text not null,
        qty double precision not null,
        cost numeric(18,2) not null,
        primary key (player_id, asset_id)
      );
      create table if not exists live_trades (
        id bigserial primary key,
        player_id text not null references players(id),
        at timestamptz not null default now(),
        asset_id text not null,
        category text not null,
        side text not null check (side in ('buy', 'sell')),
        qty double precision not null,
        price double precision not null,
        amount numeric(18,2) not null,
        text text not null
      );
      create index if not exists live_trades_player_at on live_trades (player_id, at desc);
      create table if not exists check_ins (
        player_id text not null references players(id),
        day date not null,
        streak int not null,
        primary key (player_id, day)
      );
      create table if not exists task_claims (
        player_id text not null references players(id),
        task_id text not null,
        period text not null,
        at timestamptz not null default now(),
        primary key (player_id, task_id, period)
      );
      create table if not exists points_ledger (
        id bigserial primary key,
        player_id text not null references players(id),
        at timestamptz not null default now(),
        amount int not null,
        kind text not null,
        label text not null
      );
      create index if not exists points_ledger_player_at on points_ledger (player_id, at desc);
      create table if not exists tiles (
        token_id int primary key check (token_id between 1 and 555),
        rarity text not null,
        owner text references players(id),
        claimed_at timestamptz,
        reference text
      );
      create index if not exists tiles_open on tiles (rarity) where owner is null;
      alter table players add column if not exists tycoon_balance int not null default 0 check (tycoon_balance >= 0);
      create table if not exists tycoon_ledger (
        id bigserial primary key,
        player_id text not null references players(id),
        at timestamptz not null default now(),
        amount int not null,
        kind text not null,
        label text not null
      );
      create index if not exists tycoon_ledger_player_at on tycoon_ledger (player_id, at desc);
    `);
    const rows = RARITIES.flatMap((r) => Array.from({ length: r.last - r.first + 1 }, (_, i) => ({ token_id: r.first + i, rarity: r.id })));
    await t`insert into tiles ${t(rows, "token_id", "rarity")} on conflict (token_id) do nothing`;
    // Keep each token's rarity in step with RARITIES when the ranges change (token #008 moved from Epic to Legendary).
    for (const r of RARITIES) await t`update tiles set rarity = ${r.id} where token_id between ${r.first} and ${r.last} and rarity <> ${r.id}`;
  });
}
