"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Rolling } from "@/components/ui/Rolling";
import { useToast } from "@/components/ui/Toasts";
import { useAuth } from "@/lib/auth/context";
import { COLLECTION_NAME, COLLECTION_SUPPLY, RARITIES, TP_PER_TYCOON, TYCOON_TICKER, rarityOf, serial, supplyOf, tyc, type Rarity } from "@/lib/game/collection";
import { ACTIVITY_CAP, LIVE_MIN_ORDER, POINTS, checkInPoints, usePoints, type OwnedTile } from "@/lib/game/points-store";
import { useGame } from "@/lib/game/store";
import { rialo } from "@/lib/rialo/adapter";
import { ledger, useLedger } from "@/lib/ledger/client";
import { Panel } from "./bits";
import { TileArt } from "./TileArt";

const tp = (n: number) => n.toLocaleString("en-US");
const SPLIT = RARITIES.map((r, i) => `${i === RARITIES.length - 1 ? "and " : ""}${supplyOf(r)} ${r.name}`).join(", ");

/** "local" rows only count while everything runs in the browser; the server cannot verify Season actions yet. */
const EARN: { label: string; note?: string; points: string; localOnly?: boolean }[] = [
  { label: "Buy or sell order", note: `Live Market orders from ${LIVE_MIN_ORDER} $RIALO`, points: `+${POINTS.trade}` },
  { label: "Advance a cycle", note: "Simulation Season", points: `+${POINTS.cycle}`, localOnly: true },
  { label: "Place a sealed bid", note: "Simulation Season auction", points: `+${POINTS.bid}`, localOnly: true },
  { label: "Daily check-in", note: "Grows with your streak", points: `+${checkInPoints(1)} to +${checkInPoints(7)}` },
  { label: "Claim a daily task", points: `+${POINTS.dailyTask}` },
  { label: "Claim a weekly task", points: `+${POINTS.weeklyTask}` },
];

/** Minted token numbers: from the server ledger in server mode, else from the simulated adapter in this browser. */
function useMinted(version: number, server: boolean) {
  const [local, setLocal] = useState<number[] | null>(null);
  const fromServer = useLedger((s) => s.minted);
  useEffect(() => {
    if (server) {
      void ledger.refresh();
      return;
    }
    let live = true;
    rialo.mintedTiles().then((m) => live && setLocal(m));
    return () => {
      live = false;
    };
  }, [version, server]);
  return server ? fromServer : local;
}

export function CollectionTab() {
  const toast = useToast();
  const { user } = useAuth();
  const gameAddress = useGame((s) => s.address);
  const balance = usePoints((s) => s.balance);
  const tycoon = usePoints((s) => s.tycoon);
  const [amount, setAmount] = useState(1);
  const lifetime = usePoints((s) => s.lifetime);
  const day = usePoints((s) => s.day);
  const activityToday = usePoints((s) => s.activityToday);
  const log = usePoints((s) => s.log);
  const tiles = usePoints((s) => s.tiles);
  const server = useLedger((s) => s.mode === "server");
  const localBusy = usePoints((s) => s.busy);
  const serverBusy = useLedger((s) => s.busy);
  const busy = server ? serverBusy : localBusy;
  const minted = useMinted(tiles.length, server);
  const [revealed, setRevealed] = useState<OwnedTile | null>(null);

  const usedToday = day === new Date().toISOString().slice(0, 10) ? activityToday : 0;
  const mintedIn = (r: (typeof RARITIES)[number]) => (minted ?? []).filter((id) => id >= r.first && id <= r.last).length;
  const totalLeft = COLLECTION_SUPPLY - (minted?.length ?? 0);

  const affordable = Math.floor(balance / TP_PER_TYCOON);
  const convert = async () => {
    const n = Math.max(1, Math.floor(amount));
    if (server) {
      const r = await ledger.convert(n);
      return toast(r.message, r.ok ? "ok" : "error");
    }
    const r = usePoints.getState().convert(n);
    toast(r.message, r.ok ? "ok" : "error");
  };

  const exchange = async (rarity: Rarity) => {
    if (server) {
      const r = await ledger.exchange(rarity);
      if (!r.ok || !r.tile) return toast(r.message, "error");
      return setRevealed(r.tile);
    }
    const address = user?.address ?? gameAddress;
    if (!address) return toast("Your embedded wallet is still being created. Try again in a moment.", "error");
    const r = await usePoints.getState().exchange(rarity, address);
    if (!r.ok || !r.tile) return toast(r.message, "error");
    setRevealed(r.tile);
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[360px_minmax(0,1fr)]">
      <div className="space-y-3">
        <Panel title="Your balances">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-sm text-muted">Tycoon Points</p>
              <p className="text-3xl font-semibold tracking-tight">
                <Rolling value={balance} format={tp} className="tabular" tint={false} /> <span className="text-base font-normal text-muted">TP</span>
              </p>
            </div>
            <div>
              <p className="text-sm text-muted">Tycoon</p>
              <p className="text-3xl font-semibold tracking-tight">
                <Rolling value={tycoon} format={tyc} className="tabular" tint={false} /> <span className="font-mono text-base font-normal text-muted">{TYCOON_TICKER}</span>
              </p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-y-1.5 text-sm">
            <dt className="text-muted">Earned in total</dt>
            <dd className="tabular text-right">{tp(lifetime)} TP</dd>
            <dt className="text-muted">From play today</dt>
            <dd className="tabular text-right">
              {tp(usedToday)} / {tp(ACTIVITY_CAP)} TP
            </dd>
          </dl>
          <div className="mt-2 h-1.5 rounded-full bg-white/10">
            <div className="h-full rounded-full bg-ink transition-[width] duration-[600ms] ease-[var(--ease-board)]" style={{ width: `${(usedToday / ACTIVITY_CAP) * 100}%` }} />
          </div>
          <p className="mt-3 text-xs text-muted">
            {server ? "Live Market orders" : "Orders, cycles and bids"} earn up to {ACTIVITY_CAP} TP a day. Check-ins and tasks are not capped. TP and Tycoon are not $RIALO and do not count toward net worth.
          </p>
        </Panel>

        <Panel title="Convert TP to Tycoon" right={<span className="tabular text-xs text-muted">{TP_PER_TYCOON} TP = 1 {TYCOON_TICKER}</span>}>
          <div className="flex items-stretch gap-2">
            <label className="sr-only" htmlFor="convert-amount">
              Tycoon to receive
            </label>
            <input
              id="convert-amount"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
              className="tabular w-full min-w-0 rounded-control border border-line bg-panel-2 px-3 py-2 text-ink outline-none focus:border-muted"
            />
            <button
              onClick={() => setAmount(Math.max(1, affordable))}
              className="tx shrink-0 rounded-control border border-line px-3 text-sm text-muted hover:border-muted hover:text-ink"
            >
              Max
            </button>
          </div>
          <p className="tabular mt-2 text-sm text-muted">
            Costs {tp(amount * TP_PER_TYCOON)} TP. You can convert up to {tp(affordable)} Tycoon now.
          </p>
          <button
            onClick={convert}
            disabled={busy || affordable < amount}
            className="tx mt-3 w-full rounded-control border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:border-muted disabled:font-medium disabled:text-muted"
          >
            {affordable < amount ? `Need ${tp(amount * TP_PER_TYCOON - balance)} more TP` : `Convert to ${tyc(amount)} Tycoon`}
          </button>
          <p className="mt-3 text-xs text-muted">Conversion is one way: Tycoon cannot be turned back into TP.</p>
        </Panel>

        <Panel title="How to earn TP">
          <ul className="divide-y divide-line text-sm">
            {EARN.filter((e) => !server || !e.localOnly).map((e) => (
              <li key={e.label} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div>
                  <p>{e.label}</p>
                  {e.note && <p className="text-xs text-muted">{e.note}</p>}
                </div>
                <p className="tabular shrink-0 font-medium">{e.points} TP</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Recent activity">
          {log.length === 0 ? (
            <p className="text-sm text-muted">Trade, check in or claim a task to earn your first TP.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {log.slice(0, 8).map((l) => (
                <li key={l.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate text-muted">{l.label}</span>
                  <span className={`tabular shrink-0 ${l.amount < 0 ? "text-down" : "text-up"}`}>
                    {l.amount > 0 ? "+" : ""}
                    {tp(l.amount)} {l.unit === "TYC" ? TYCOON_TICKER : "TP"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="space-y-3">
        <Panel
          title={`Exchange Tycoon for ${COLLECTION_NAME}`}
          right={
            <span className="flex items-center gap-3 text-xs text-muted">
              <span className="tabular">{minted ? `${tp(totalLeft)} of ${COLLECTION_SUPPLY} left` : "Loading supply…"}</span>
              <Link href="/tiles" className="text-ink underline-offset-4 hover:underline">
                Supply market
              </Link>
            </span>
          }
        >
          <ul className="divide-y divide-line">
            {RARITIES.map((r) => {
              const supply = supplyOf(r);
              const left = supply - mintedIn(r);
              const soldOut = minted != null && left <= 0;
              const short = tycoon < r.cost;
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                  <TileArt tokenId={r.first} className="w-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-muted">{r.finish}</p>
                  </div>
                  <div className="w-20 text-right sm:w-28">
                    <p className="tabular text-sm">{minted ? `${tp(left)} / ${tp(supply)}` : "…"}</p>
                    <p className="text-xs text-muted">left</p>
                  </div>
                  <div className="w-16 text-right sm:w-24">
                    <p className="tabular text-sm font-medium">{tyc(r.cost)}</p>
                    <p className="font-mono text-xs text-muted">{TYCOON_TICKER}</p>
                  </div>
                  <button
                    onClick={() => exchange(r.id)}
                    disabled={busy || soldOut || short || minted == null}
                    className="tx w-full rounded-control bg-gold px-4 py-2 text-sm font-semibold text-black disabled:bg-panel-2 disabled:font-medium disabled:text-muted sm:w-32"
                  >
                    {soldOut ? "Sold out" : short ? `Need ${tyc(r.cost - tycoon)} ${TYCOON_TICKER}` : "Exchange"}
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Your Vault Tiles" right={<span className="tabular text-xs text-muted">{tiles.length} owned</span>}>
          {tiles.length === 0 ? (
            <p className="text-sm text-muted">
              No tiles yet. A Common tile costs {tyc(RARITIES[0].cost)} Tycoon, which is {tp(RARITIES[0].cost * TP_PER_TYCOON)} TP.
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
              {tiles.map((t) => (
                <li key={t.tokenId}>
                  <button onClick={() => setRevealed(t)} className="tx w-full rounded-panel border border-line bg-panel-2 p-2 text-left hover:border-muted">
                    <TileArt tokenId={t.tokenId} />
                    <p className="tabular mt-1.5 text-sm font-medium">{serial(t.tokenId)}</p>
                    <p className="text-xs text-muted">{rarityOf(t.tokenId).name}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <p className="px-1 text-xs text-muted">
          {COLLECTION_NAME} is a collection of {COLLECTION_SUPPLY} tiles: {SPLIT}.{" "}
          {server
            ? "Points and ownership are recorded on the RialTycoon server and every player draws from the same supply. Tiles are not on-chain NFTs yet: minting on Rialo comes in a later phase."
            : "Mints run on the simulated Rialo adapter and supply is tracked in this browser, so these are not on-chain NFTs yet."}
        </p>
      </div>

      <Modal open={!!revealed} onClose={() => setRevealed(null)} title={revealed ? `Vault Tile ${serial(revealed.tokenId)}` : "Vault Tile"}>
        {revealed && (
          <div>
            <TileArt tokenId={revealed.tokenId} className="mx-auto w-44" />
            <dl className="mt-5 grid grid-cols-2 gap-y-1.5 text-sm">
              <dt className="text-muted">Rarity</dt>
              <dd className="text-right font-medium">{rarityOf(revealed.tokenId).name}</dd>
              <dt className="text-muted">Edition</dt>
              <dd className="tabular text-right">
                {serial(revealed.tokenId)} of {COLLECTION_SUPPLY}
              </dd>
              <dt className="text-muted">Minted</dt>
              <dd className="tabular text-right">{new Date(revealed.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</dd>
            </dl>
            <p className="mt-3 break-all font-mono text-xs text-muted">{revealed.reference}</p>
            <p className="mt-3 text-xs text-muted">
              {server
                ? "Ownership recorded on the RialTycoon server. It is not an on-chain NFT yet."
                : "Simulated mint on the mock Rialo adapter. It is not an on-chain NFT yet."}
            </p>
            <button onClick={() => setRevealed(null)} className="tx mt-5 w-full rounded-control border border-line px-4 py-2.5 font-medium hover:border-muted">
              Done
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
