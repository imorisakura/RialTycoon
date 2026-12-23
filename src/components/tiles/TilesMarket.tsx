"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CoinMark } from "@/components/landing/Landing";
import { TileArt } from "@/components/game/TileArt";
import {
  COLLECTION_NAME,
  COLLECTION_SUPPLY,
  RARITIES,
  TP_PER_TYCOON,
  TYCOON_TICKER,
  rarityOf,
  serial,
  supplyOf,
  tyc,
  type Rarity,
} from "@/lib/game/collection";
import { ACTIVITY_CAP } from "@/lib/game/rules";
import { rialo } from "@/lib/rialo/adapter";

type Supply = { source: "server" | "local" | "error"; minted: number[] } | null;

/** Minted token numbers: the shared server ledger when it is on, otherwise this browser's simulated record. */
function useSupply() {
  const [supply, setSupply] = useState<Supply>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch("/api/tiles/supply", { cache: "no-store" });
        const body = (await res.json()) as { source: "server" | "local" | "error"; minted?: number[] };
        if (body.source === "server" && body.minted) return live && setSupply({ source: "server", minted: body.minted });
        const local = await rialo.mintedTiles();
        if (live) setSupply({ source: body.source === "error" ? "error" : "local", minted: local });
      } catch {
        const local = await rialo.mintedTiles();
        if (live) setSupply({ source: "error", minted: local });
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  return supply;
}

const n = (v: number) => v.toLocaleString("en-US");
const PAGE = 120;
const ALL_TOKENS = Array.from({ length: COLLECTION_SUPPLY }, (_, i) => i + 1);

export function TilesMarket() {
  const supply = useSupply();
  const minted = useMemo(() => new Set(supply?.minted ?? []), [supply]);
  const [filter, setFilter] = useState<Rarity | "all">("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const mintedIn = (first: number, last: number) => (supply ? supply.minted.filter((id) => id >= first && id <= last).length : 0);
  const totalMinted = supply?.minted.length ?? 0;
  const shown = ALL_TOKENS.filter((id) => (filter === "all" || rarityOf(id).id === filter) && (!availableOnly || !minted.has(id)));
  const loading = supply == null;

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-5 md:px-8">
          <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            <CoinMark />
            RialTycoon
          </Link>
          <nav className="flex items-center gap-5 text-sm text-muted">
            <Link href="/" className="tx hidden hover:text-ink sm:inline">
              Home
            </Link>
            <Link href="/play" className="tx rounded-control bg-gold px-3.5 py-1.5 font-semibold text-black">
              Play
            </Link>
          </nav>
        </div>
      </header>

      <main className="pb-20">
        <div className="ruled">
        <section className="mx-auto grid max-w-7xl gap-10 px-5 pb-16 pt-12 md:px-8 md:pt-16 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-6xl">{COLLECTION_NAME}</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              {n(COLLECTION_SUPPLY)} split-flap tiles from the RialTycoon board. Earn Tycoon Points by playing, convert them into Tycoon, and exchange Tycoon for a tile of the
              rarity you choose.
            </p>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-6">
              <div>
                <dt className="text-sm text-muted">Supply</dt>
                <dd className="tabular mt-2 text-2xl font-semibold">
                  <span className="flap">{n(COLLECTION_SUPPLY)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Minted</dt>
                <dd className="tabular mt-2 text-2xl font-semibold">
                  <span className="flap">{loading ? "…" : n(totalMinted)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Available</dt>
                <dd className="tabular mt-2 text-2xl font-semibold">
                  <span className="flap">{loading ? "…" : n(COLLECTION_SUPPLY - totalMinted)}</span>
                </dd>
              </div>
            </dl>
          </div>

          <div className="self-start max-md:slide-x max-md:gap-3 md:card md:grid md:grid-cols-3 md:overflow-hidden">
            {[
              { title: "Earn TP", body: `Orders, check-ins and tasks pay Tycoon Points. Play earns up to ${ACTIVITY_CAP} TP a day, tasks and check-ins add more.` },
              { title: "Convert", body: `${TP_PER_TYCOON} TP buys 1 Tycoon (${TYCOON_TICKER}) in the Collection tab. Conversion is one way.` },
              { title: "Exchange", body: "Pick a rarity and pay its price in Tycoon. The token number is drawn at random from the tiles of that rarity still available." },
            ].map((s) => (
              <div key={s.title} data-reveal className="p-5 max-md:card max-md:w-[78%] md:border-l md:border-line md:first:border-l-0">
                <h2 className="font-semibold">{s.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </section>
        </div>

        <section className="border-t border-line bg-bg-2">
        <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
          <div data-reveal className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Supply by rarity</h2>
            <p className="text-sm text-muted">Higher rarity, smaller supply.</p>
          </div>
          <table className="mt-5 w-full table-fixed text-left md:table-auto">
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                <th className="py-3 font-normal">Rarity</th>
                <th className="hidden py-3 text-right font-normal sm:table-cell">Supply</th>
                <th className="hidden py-3 text-right font-normal md:table-cell">Minted</th>
                <th className="w-28 py-3 text-right font-normal sm:w-auto">Available</th>
                <th className="w-24 py-3 text-right font-normal sm:w-auto">Price</th>
              </tr>
            </thead>
            <tbody>
              {RARITIES.map((r, i) => {
                const total = supplyOf(r);
                const used = mintedIn(r.first, r.last);
                const left = total - used;
                return (
                  <tr key={r.id} data-reveal style={{ "--i": i } as React.CSSProperties} className="row border-b border-line">
                    <td className="py-4 pr-3">
                      <div className="flex items-center gap-3">
                        <TileArt tokenId={r.first} className="w-10 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium">{r.name}</p>
                          <p className="hidden text-sm text-muted sm:block">
                            {r.first === r.last ? serial(r.first) : `${serial(r.first)} to ${serial(r.last)}`}
                            <span className="hidden md:inline">, {r.finish}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="tabular hidden py-4 text-right sm:table-cell">{n(total)}</td>
                    <td className="tabular hidden py-4 text-right md:table-cell">{loading ? "…" : n(used)}</td>
                    <td className="py-4 text-right">
                      <p className="tabular">{loading ? "…" : `${n(left)} / ${n(total)}`}</p>
                      <div className="ml-auto mt-1.5 h-1 w-20 rounded-full bg-white/10 sm:w-28">
                        <div className="h-full rounded-full bg-ink" style={{ width: `${loading ? 0 : (left / total) * 100}%` }} />
                      </div>
                    </td>
                    <td className="py-4 text-right">
                      <p className="tabular font-medium">
                        {tyc(r.cost)} <span className="font-mono text-sm font-normal text-muted">{TYCOON_TICKER}</span>
                      </p>
                      <p className="tabular text-sm text-muted">{n(r.cost * TP_PER_TYCOON)} TP</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </section>

        <section className="mx-auto max-w-7xl border-t border-line px-5 pt-16 md:px-8">
          <div data-reveal className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">All {n(COLLECTION_SUPPLY)} tiles</h2>
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="accent-[var(--color-ink)]" />
              Available only
            </label>
          </div>
          <div className="mt-4 flex gap-1.5 max-md:slide-x md:flex-wrap" role="group" aria-label="Filter by rarity">
            {(["all", ...RARITIES.map((r) => r.id)] as const).map((id) => {
              const on = filter === id;
              const label = id === "all" ? "All" : RARITIES.find((r) => r.id === id)!.name;
              const count = id === "all" ? COLLECTION_SUPPLY : supplyOf(RARITIES.find((r) => r.id === id)!);
              return (
                <button
                  key={id}
                  onClick={() => {
                    setFilter(id);
                    setLimit(PAGE);
                  }}
                  aria-pressed={on}
                  className={`tx rounded-control px-3 py-1.5 text-sm ${on ? "bg-ink font-medium text-black" : "text-muted hover:text-ink"}`}
                >
                  {label} <span className={`tabular ${on ? "text-black/60" : "text-faint"}`}>{count}</span>
                </button>
              );
            })}
          </div>

          {shown.length === 0 ? (
            <p className="mt-8 text-muted">Every tile in this rarity has been minted.</p>
          ) : (
            <ul className="mt-6 grid grid-cols-5 gap-2 sm:grid-cols-6 sm:gap-2.5 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12">
              {shown.slice(0, limit).map((id, i) => {
                const taken = minted.has(id);
                return (
                  <li key={id} data-reveal style={{ "--i": i % 12 } as React.CSSProperties} className={taken ? "opacity-40" : ""}>
                    <TileArt tokenId={id} />
                    <p className="tabular mt-1 text-xs">{serial(id)}</p>
                    <p className="text-xs text-muted">{loading ? "…" : taken ? "Minted" : "Available"}</p>
                  </li>
                );
              })}
            </ul>
          )}
          {shown.length > limit && (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button onClick={() => setLimit((l) => l + PAGE)} className="tx rounded-control border border-line px-4 py-2 text-sm font-medium hover:border-muted">
                Show more tiles
              </button>
              <p className="tabular text-sm text-muted">
                Showing {n(limit)} of {n(shown.length)}
              </p>
            </div>
          )}
        </section>

        <p className="mx-auto mt-14 max-w-7xl px-5 text-sm text-muted md:px-8">
          {supply?.source === "server"
            ? "Supply comes from the RialTycoon server ledger, shared by every player. "
            : "Simulation: the server ledger is not connected, so minted counts come from tiles exchanged in this browser. "}
          Tiles are not on-chain NFTs yet: minting on Rialo comes in a later phase. TP and Tycoon are not $RIALO and cannot be bought.
        </p>
      </main>
    </div>
  );
}
