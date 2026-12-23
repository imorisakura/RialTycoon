"use client";

import { RialoMark } from "@/components/ui/RialoMark";
import { useEffect, useMemo, useRef, useState } from "react";
import { GoogleButton } from "@/components/ui/GoogleButton";
import { AssetLogo } from "@/components/ui/Icons";
import { Change, Rolling, usd } from "@/components/ui/Rolling";
import { useSharedMarket } from "@/lib/market/LiveMarketContext";
import { CATEGORY_LABEL, LIVE_ASSETS, LIVE_BY_ID, type LiveCategory, type LiveQuote, type QuoteSource } from "@/lib/market/universe";


/** Mechanic → the Rialo feature that would run it → what that feature removes. Used here and in the game's info panel. */
export const RIALO_MAPPING = [
  { mechanic: "Live prices", feature: "Native HTTPS calls", detail: "Contracts read price APIs directly, with no third-party oracle in between." },
  { mechanic: "World events", feature: "Reactivity", detail: "ON and EVERY triggers react to events, so no keeper bots poll for them." },
  { mechanic: "Sealed-bid auctions", feature: "TEE randomness", detail: "Bids stay confidential and ties are broken by verifiable randomness." },
  { mechanic: "Yield and cycles", feature: "Scheduled transactions", detail: "On-chain timers pay yield and advance cycles without a cron server." },
  { mechanic: "Google sign-in", feature: "Rialo Identity", detail: "A Google account maps to an on-chain identity instead of a seed phrase." },
];

const BOARD = ["BTC", "ETH", "SOL", "PAXG", "NVDA", "AAPL", "USO", "SPY"];
const NAV = [
  { href: "#markets", label: "Markets" },
  { href: "#how", label: "How it works" },
  { href: "#rialo", label: "Why Rialo" },
  { href: "/tiles", label: "Vault Tiles" },
];

export const SOURCE_NAME: Record<QuoteSource, string> = {
  coinbase: "Coinbase",
  coingecko: "CoinGecko",
  finnhub: "Finnhub",
  sim: "Sim, no data",
};

export function Landing() {
  const { quotes, stream, market } = useSharedMarket();
  const ref = useRef<HTMLDivElement>(null);
  // Only one sign-in button on screen: the hero's, and the header's once the hero's has scrolled away.
  const heroCta = useRef<HTMLDivElement>(null);
  const [heroCtaPassed, setHeroCtaPassed] = useState(false);
  useEffect(() => {
    const el = heroCta.current;
    if (!el) return;
    // "Passed" means scrolled above the viewport, not merely out of view below it (the opening sits above).
    const io = new IntersectionObserver(([e]) => setHeroCtaPassed(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const liveCount = Object.values(quotes).filter((q) => q.source !== "sim").length;

  return (
    <div id="landing" ref={ref} className="relative bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-5 md:px-8">
          <a href="#landing" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            <CoinMark />
            RialTycoon
          </a>
          <nav className="hidden gap-7 text-sm text-muted md:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="tx hover:text-ink">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="hidden min-w-px sm:block">{heroCtaPassed && <GoogleButton size="sm" />}</div>
        </div>
      </header>

      <Tape quotes={quotes} />

      {/* Hero: the board is the product, read from the live feed. */}
      <div className="ruled">
      <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-14 md:px-8 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:pb-28 lg:pt-20">
        <div className="flex flex-col justify-center" data-reveal>
          <h1 className="text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[68px]">Trade the real world.</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
            Bitcoin, Nvidia, gold and oil at live market prices, traded with play money. Sign in with Google and you start with{" "}
            <span className="text-ink">10,000 $RIALO</span>.
          </p>
          <div ref={heroCta} className="mt-9 flex flex-wrap items-center gap-4">
            <GoogleButton size="lg" />
          </div>
          <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6 text-sm">
            <div>
              <dt className="text-muted">Markets</dt>
              <dd className="tabular mt-2 text-2xl font-semibold">
                <span className="flap">{LIVE_ASSETS.length}</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted">Live now</dt>
              <dd className="tabular mt-2 text-2xl font-semibold">
                <span className="flap">{market ? liveCount : "…"}</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted">US session</dt>
              <dd className="mt-2 text-2xl font-semibold">
                <span className="flap">{market ? (market.usMarketOpen ? "Open" : "Closed") : "…"}</span>
              </dd>
            </div>
          </dl>
        </div>
        <Board quotes={quotes} stream={stream} />
      </section>
      </div>

      <Markets quotes={quotes} />

      {/* How it works */}
      <section id="how" className="scroll-mt-16 border-t border-line">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 md:px-8 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-28">
          <h2 data-reveal className="self-start text-4xl font-semibold tracking-[-0.03em] md:text-5xl lg:sticky lg:top-24">
            How a game works
          </h2>
          <ol className="text-[17px] leading-relaxed text-muted max-md:slide-x max-md:gap-3 max-md:pb-1 md:space-y-8">
            <li data-reveal className="max-md:card max-md:w-[82%] max-md:p-5">
              <p className="font-medium text-ink">Sign in with Google.</p>
              Privy creates an embedded wallet after your first login. There is no seed phrase to write down and no extension to install.
            </li>
            <li data-reveal className="max-md:card max-md:w-[82%] max-md:p-5">
              <p className="font-medium text-ink">Trade the Live Market.</p>
              You get 10,000 $RIALO of play money, worth 1 USD each. Crypto trades around the clock; US stocks and the ETFs that track gold, oil and
              copper trade during the New York session.
            </li>
            <li data-reveal className="max-md:card max-md:w-[82%] max-md:p-5">
              <p className="font-medium text-ink">Or play the Simulation Season.</p>
              Eight assets, fourteen world events that move them, yield every cycle, a sealed-bid auction and a leaderboard ranked by return on
              capital. Reach 25,000 $RIALO to become a Tycoon.
            </li>
            <li data-reveal className="max-md:card max-md:w-[82%] max-md:p-5">
              <p className="font-medium text-ink">Protect the big moves.</p>
              Sells above 100 $RIALO, auction bids, withdrawals and wallet export ask for a passkey or an authenticator code. Small trades never
              do.
            </li>
          </ol>
        </div>
      </section>

      {/* Why Rialo */}
      <section id="rialo" className="scroll-mt-16 border-t border-line bg-bg-2">
        <div className="mx-auto max-w-7xl px-5 py-20 md:px-8 lg:py-28">
          <div className="grid gap-6 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <h2 data-reveal className="flex items-center gap-4 text-4xl font-semibold tracking-[-0.03em] md:text-5xl">
              <RialoMark className="h-[0.9em] w-auto shrink-0" />
              Built for Rialo
            </h2>
            <p data-reveal className="max-w-xl text-[17px] leading-relaxed text-muted">
              Rialo is a Layer 1 from Subzero Labs, compatible with the Solana VM but not the Solana network. Each part of the game maps to a
              Rialo feature that would run it on-chain. Today the game uses a mock adapter and calls no Rialo RPC.
            </p>
          </div>
          <div className="mt-12" data-reveal>
            <table className="block w-full text-left md:table">
              <thead className="hidden text-sm text-muted md:table-header-group">
                <tr className="border-b border-line">
                  <th className="py-3 pr-6 font-medium">In the game</th>
                  <th className="py-3 pr-6 font-medium">On Rialo</th>
                  <th className="py-3 font-medium">What it replaces</th>
                </tr>
              </thead>
              <tbody className="block border-t border-line md:table-row-group md:border-t-0">
                {RIALO_MAPPING.map((m) => (
                  <tr key={m.mechanic} className="row block border-b border-line py-4 md:table-row md:py-0">
                    <td className="block text-lg font-medium md:table-cell md:py-5 md:pr-6">{m.mechanic}</td>
                    <td className="block text-ink md:table-cell md:py-5 md:pr-6 md:text-lg">{m.feature}</td>
                    <td className="mt-1 block text-muted md:mt-0 md:table-cell md:py-5">{m.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <footer className="border-t border-line pb-10 pt-10 text-sm text-muted">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-5 md:flex-row md:px-8">
          <div className="flex shrink-0 items-center gap-5 whitespace-nowrap">
            <p className="flex items-center gap-2.5 text-ink">
              <CoinMark /> RialTycoon
            </p>
            <a href="#rialo" className="tx flex items-center gap-2 hover:text-ink">
              Built for <RialoMark className="h-4 w-auto text-ink" /> <span className="text-ink">Rialo</span>
            </a>
          </div>
          <p>
            Prices from Coinbase, Finnhub and{" "}
            <a href="https://www.coingecko.com" className="tx underline underline-offset-2 hover:text-ink" target="_blank" rel="noopener noreferrer">
              CoinGecko
            </a>
            . Logos are trademarks of their owners; Amazon icon by Font Awesome (CC BY 4.0). Balances are play money. Not financial advice.
          </p>
        </div>
      </footer>
    </div>
  );
}

/** Brand mark: one split-flap tile from the quote board, showing an R cut by the flap hinge. */
export function CoinMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M1.5 11.6V6.5a5 5 0 0 1 5-5h11a5 5 0 0 1 5 5v5.1z" fill="#20242b" />
      <path d="M1.5 12.4v5.1a5 5 0 0 0 5 5h11a5 5 0 0 0 5-5v-5.1z" fill="#16181d" />
      <path d="M8.75 17.5v-11h4.25a3.1 3.1 0 0 1 0 6.2H8.75m4.1 0 3.4 4.8" fill="none" stroke="var(--color-gold)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M1.5 12h21" stroke="var(--color-bg)" strokeWidth="0.8" />
    </svg>
  );
}

function Tape({ quotes }: { quotes: Record<string, LiveQuote> }) {
  const items = LIVE_ASSETS.filter((a) => quotes[a.id]);
  if (!items.length) return <div className="h-11 border-b border-line" />;
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-b border-line bg-panel" aria-label="Live ticker tape">
      <div className="tape flex w-max items-center">
        {row.map((a, i) => {
          const q = quotes[a.id];
          return (
            <span key={i} className="flex h-11 items-center gap-2.5 border-r border-line px-5 text-sm" aria-hidden={i >= items.length}>
              <AssetLogo id={a.id} category={a.category} size={18} />
              <span className="font-mono text-xs text-muted">{a.ticker}</span>
              <span className="tabular font-medium">{usd(q.price)}</span>
              <Change value={q.change} className="text-xs" />
            </span>
          );
        })}
      </div>
    </div>
  );
}

function StreamState({ stream }: { stream: string }) {
  const live = stream === "live";
  return (
    <span className="flex items-center gap-2 text-sm text-muted">
      <span className={`h-2 w-2 rounded-full ${live ? "bg-up" : "bg-faint"}`} />
      {live ? "Streaming from Coinbase" : stream === "connecting" ? "Connecting to the stream" : "Stream offline, using snapshots"}
    </span>
  );
}

function Board({ quotes, stream }: { quotes: Record<string, LiveQuote>; stream: string }) {
  return (
    <div data-reveal className="card overflow-hidden">
      <div className="card-head flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <span className="font-medium">Live board</span>
        <StreamState stream={stream} />
      </div>
      <ul>
        {BOARD.map((id) => {
          const a = LIVE_BY_ID[id];
          const q = quotes[id];
          return (
            <li key={id} className="row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-line px-5 py-3.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto_96px]">
              <div className="flex min-w-0 items-center gap-3">
                <AssetLogo id={id} category={a.category} size={32} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.category === "commodity" ? `${a.name} (${a.ticker})` : a.name}</p>
                  <p className="text-xs text-faint">
                    <span className="font-mono">{a.ticker}</span>
                    {q && <>, {SOURCE_NAME[q.source]}</>}
                  </p>
                </div>
              </div>
              <div className="text-right text-[26px] font-semibold leading-none tracking-[-0.02em] sm:text-[30px]">
                {q ? <Rolling value={q.price} format={usd} /> : <span className="text-base text-faint">Loading</span>}
              </div>
              <div className="col-start-2 text-right text-sm sm:col-start-3">{q && <Change value={q.change} />}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const TABS: LiveCategory[] = ["crypto", "stock", "commodity", "income"];

function Markets({ quotes }: { quotes: Record<string, LiveQuote> }) {
  const [tab, setTab] = useState<LiveCategory>("crypto");
  const rows = useMemo(() => LIVE_ASSETS.filter((a) => a.category === tab), [tab]);
  return (
    <section id="markets" className="scroll-mt-16 border-t border-line bg-bg-2">
      <div className="mx-auto max-w-7xl px-5 py-20 md:px-8 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div data-reveal>
            <h2 className="text-4xl font-semibold tracking-[-0.03em] md:text-5xl">Every market in the game</h2>
            <p className="mt-3 max-w-xl text-muted">
              Gold, oil, copper and the other commodities are priced through the US-listed ETFs that track them. Each row names its source.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Market category"
            className="flex gap-1 rounded-control border border-line bg-bg p-1 max-md:w-full max-md:snap-x max-md:overflow-x-auto max-md:[scrollbar-width:none]"
          >
            {TABS.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`tx shrink-0 snap-start rounded-control px-3.5 py-1.5 text-sm ${tab === t ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}
              >
                {CATEGORY_LABEL[t]}
                <span className="tabular ml-1.5 opacity-60">{LIVE_ASSETS.filter((a) => a.category === t).length}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="mt-10">
          <table className="w-full table-fixed text-left md:table-auto">
            <thead className="text-sm text-muted">
              <tr className="border-b border-line">
                <th className="py-3 pr-4 font-medium">Asset</th>
                <th className="w-32 py-3 text-right font-medium sm:w-auto sm:pr-4">Price (USD)</th>
                <th className="hidden py-3 pr-4 text-right font-medium sm:table-cell">Change</th>
                <th className="hidden py-3 pr-4 font-medium md:table-cell">Trades</th>
                <th className="hidden py-3 font-medium sm:table-cell">Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a, i) => {
                const q = quotes[a.id];
                return (
                  <tr key={a.id} data-reveal style={{ "--i": i } as React.CSSProperties} className="row border-b border-line">
                    <td className="py-3.5 pr-3 sm:pr-4">
                      <span className="flex min-w-0 items-center gap-3">
                        <AssetLogo id={a.id} category={a.category} size={28} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium sm:inline">{a.name}</span>
                          <span className="font-mono text-xs text-faint sm:ml-2">{a.ticker}</span>
                          <span className={`text-xs sm:hidden ${q?.source === "sim" ? "text-gold" : "text-faint"}`}>{q ? `, ${SOURCE_NAME[q.source]}` : ""}</span>
                        </span>
                      </span>
                    </td>
                    <td className="py-3.5 text-right text-lg font-semibold sm:pr-4">
                      {q ? <Rolling value={q.price} format={usd} /> : <span className="text-sm text-faint">Loading</span>}
                      <span className="block text-sm font-normal sm:hidden">{q && <Change value={q.change} />}</span>
                    </td>
                    <td className="hidden py-3.5 pr-4 text-right text-sm sm:table-cell">{q && <Change value={q.change} />}</td>
                    <td className="hidden py-3.5 pr-4 text-sm text-muted md:table-cell">{a.category === "crypto" ? "24/7" : "US market hours"}</td>
                    <td className={`hidden py-3.5 text-sm sm:table-cell ${q?.source === "sim" ? "text-gold" : "text-muted"}`}>{q ? SOURCE_NAME[q.source] : "…"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

