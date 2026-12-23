# RialTycoon

A GameFi tycoon game about trading tokenized real-world assets (RWA), built for the Rialo builders program.
Live demo: **https://rial-tycoon.vercel.app** (deployed on Vercel from `main`)

> Balances are always **play money**. Prices are real in **Live Market** mode (third-party APIs, each quote labeled with its source) and simulated in **Simulation Season**. Nothing talks to a Rialo RPC yet. See [Live Market](#live-market-real-prices) and [Rialo status](#rialo-status).

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: add NEXT_PUBLIC_PRIVY_APP_ID
npm run dev                  # http://localhost:3000
```

- **No app ID** → the app runs a clearly-labeled **simulated sign-in** ("UI review only · no Google OAuth"). Use it to review the UI. It never pretends to be real OAuth.
- **With an app ID** → real Google sign-in through Privy.

Production check: `npm run build && npm start`.

## Live Market (real prices)

The game has two modes. Live Market is the main terminal (tabs Markets, Portfolio, Tasks, Collection); Simulation Season opens from the **Season** tab and has its own sub-tabs:

- **Live Market** — 129 assets with real prices: 51 crypto assets, 50 US stocks and index ETFs, 14 commodities and 14 income and FX assets. Commodities, bonds and currencies are tracked through US-listed ETFs (for example GLD, PPLT, USO, BNO, WEAT, CANE, TLT, LQD, HYG, FXE, FXY, UUP), and each asset names its proxy. Every asset shows its logo, a flag for Treasuries and currencies, or the code traders use (Au, Pt, CL, ZW, IG, HY, DXY) where a basket has no logo. Balances are play money: a separate 10,000 $RIALO live account.
- **Simulation Season** — the original game: 8 assets, world events, cycles, yield, auction, and leaderboard, all simulated.

| Data | Source | Freshness | Key |
|---|---|---|---|
| Crypto ticks | Coinbase Exchange public WebSocket | real time, 24/7 (pairs listed on Coinbase) | none |
| Crypto prices + 24h change | CoinGecko Demo API, or the keyless public endpoint when no key is set | refreshed about every 10 min | `COINGECKO_API_KEY` (optional) |
| US stocks & ETFs | Finnhub `/quote` (78 symbols, paced in batches of 8) | refreshed about every 2 min, US market hours only | `FINNHUB_API_KEY` |
| Market news feed | Finnhub `/news` | about every 5 min | `FINNHUB_API_KEY` |

Notes:
- Stocks and ETFs only move during the US session (09:30–16:00 New York time, Mon–Fri; holidays are not modelled). Outside it, the game blocks stock/ETF trades. Only crypto trades 24/7.
- Any asset without data shows **Sim · no data** and uses a clearly-labeled fallback price.
- Free plans: CoinGecko Demo is about 10k calls/month, and Finnhub free is about 60 calls/min for personal use only. Check both providers' pricing pages before any commercial use.

### Add the keys on Vercel
1. Create a free CoinGecko Demo key (CoinGecko → Developer Dashboard) and a free Finnhub key (finnhub.io → Dashboard).
2. In Vercel: Project → Settings → Environment Variables. Add `COINGECKO_API_KEY` and `FINNHUB_API_KEY` for Production (and Preview if you like). **Do not** prefix them with `NEXT_PUBLIC_`.
3. Redeploy (Deployments → ⋯ → Redeploy). Open the Live Market: the status strip should say "CoinGecko: on" and "Finnhub … on".

For local development, put the same two lines in `.env.local` (never commit it).

## Asset logos

The crypto, stock and flag logos in `public/logos/` are the brands' own marks, bundled as SVG (no runtime requests). `public/logos/SOURCES.json` lists the source of each file:

- Crypto: [Web3 Icons](https://github.com/0xa3k5/web3icons) (MIT), and Ondo from [madenix/Crypto-logo-cdn](https://github.com/madenix/Crypto-logo-cdn) (MIT).
- Stocks: [Simple Icons](https://github.com/simple-icons/simple-icons) (CC0), with each brand's official colour. Microsoft comes from [gilbarbara/logos](https://github.com/gilbarbara/logos) (CC0). Amazon comes from [Font Awesome Free](https://fontawesome.com/license/free) brand icons (CC BY 4.0, credited in the site footer).
- Flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT; the flags are public domain) for country and currency assets: the US flag on IEF and US 10Y Bonds, the EU flag on FXE and EUR/USD, and the Indonesian flag on SCBD Property (Jakarta).
- Commodities and indexes have no logo of their own, so their badge shows the identifier traders use, set in the app's own type: element symbols (Au gold, Ag silver, Cu copper), futures codes (CL crude oil, NG natural gas, KC coffee) and index codes (SPX for SPY, NDX for QQQ). The DBA agriculture basket shows a wheat mark, and VNQ real estate shows a building mark.
- The ETF issuers' own logos (SPDR, Invesco, iShares, USCF, Vanguard) are not used. They are not available under an open licence, and aggregator sites do not grant reuse rights.

All logos are trademarks of their owners and are used only to identify the asset. Simple Icons asks users to read its [legal disclaimer](https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md).

## Privy dashboard setup (for real Google sign-in)

1. Create an app at the Privy dashboard and copy its **App ID** into `.env.local` as `NEXT_PUBLIC_PRIVY_APP_ID`.
2. Login methods: enable **Google only**. Leave every wallet / external wallet option off.
3. Embedded wallets: Ethereum, create on login for users without wallets (the code also sets this).
4. MFA: enable **Passkey** and **Authenticator app (TOTP)**. Keep **SMS disabled**.
5. Add your dev and production origins (for example `http://localhost:3000` and `https://rial-tycoon.vercel.app`) to the allowed domains.
6. Never commit `.env.local`. The app needs no secret; `NEXT_PUBLIC_PRIVY_APP_ID` is public.

## Design

The visual system follows the thesis in [`DESIGN.md`](./DESIGN.md): an exchange quote board, built for legibility over a Discord screen share. Tokens live in `src/app/globals.css`.

## How it is built

| Area | Where | Notes |
|---|---|---|
| Welcome opening | `src/components/opening/Opening.tsx`, `vault-scene.ts` | "The Vault Mechanism": a procedural Three.js gold vault coin (no external 3D assets). One pinned section (400vh, `scrub: 1`, snap per chapter) drives a camera journey: coin with giant wrapped typography → exploded mechanism with asset-class labels → dive into a particle price-world ("Why Rialo") → coin reassembles beside the Google sign-in. Preloader, grain, adaptive resolution for slow GPUs. Progress bar, `01 / 04` HUD, dot nav, Skip intro; inactive chapters are `inert`. `prefers-reduced-motion` renders a stacked static layout; no WebGL falls back to a CSS coin. |
| Landing page | `src/components/landing/Landing.tsx` | Navbar, hero, demo market panel, ticker, stats, featured assets, How to play, Why Rialo mapping, CTA, footer. Sticky "Sign in with Google" button on the whole page. |
| Auth | `src/lib/auth/*` | One `AuthApi` interface: `privy-auth.tsx` (real) and `sim-auth.tsx` (labeled simulation). `loginMethods: ["google"]`, no wallet UI. |
| Session check | `src/app/api/session/route.ts` | Verifies the Privy access token server-side against Privy's public JWKS (issuer `privy.io`, audience = app ID). Privy verifies the Google id_token during OAuth; the player identity is the Google `sub` (`user.google.subject`). |
| MFA policy | `src/lib/mfa/*` | 2FA only for: large sell (above threshold, default 100), auction bid, withdraw, export wallet, new device. Verification cached 15 minutes. Never forced at onboarding; a nudge + Security Center instead. |
| Game | `src/lib/game/*`, `src/components/game/*` | Zustand store (persisted locally), 8 assets in 4 classes, 14 world events, cycles, yield, rivals, sealed-bid auction, season leaderboard by return on capital, Tycoon tiers to 25,000 $RIALO. |
| Rialo adapter | `src/lib/rialo/adapter.ts` | Interface + mock implementation. The only place game code touches "the chain". |

### Wallet ordering

Privy creates the embedded wallet **after** the first login, not during it. The app never calls `createWallet` and never creates a Solana wallet, so it cannot block the EVM wallet slot. The onboarding screen waits for the wallet to appear before claiming the (simulated) faucet grant.

## Rialo status

- Rialo is its own SVM-compatible Layer 1 by Subzero Labs. It is not Solana.
- Documented devnet RPC: `https://api.devnet.rialo.xyz` (in the official CDK examples). **Not verified as live** (a live check timed out on 26 Nov 2026), so the app does not use it.
- The live adapter comes after the Rialo team or Discord Builder Hub confirms devnet access. The future on-chain path is a Rust program with `rialo-cdk` (Venus DSL), tested locally with `TestContext` first.

| Mechanic | Rialo feature that would power it |
|---|---|
| Live prices | Native HTTPS calls (no third-party oracle) |
| World events | Reactivity (ON / EVERY triggers, no keeper bots) |
| Auction & loot fairness | TEE randomness + confidential execution |
| Yield & cycle timing | Scheduled transactions |
| Google identity | Rialo Identity |

## Tasks, Tycoon Points and Vault Tiles

- **Tasks** tab (both modes): a daily check-in whose reward grows with the streak (50 to 200 $RIALO), three daily tasks per mode and weekly tasks. Days reset at 00:00 UTC, weeks on Monday. $RIALO rewards are play money paid into the account of that mode.
- **Tycoon Points (TP)** are earned by playing: +5 per order (Live Market orders from 25 $RIALO), +2 per cycle, +10 per sealed bid, up to 300 TP a day from those; plus +15 to +45 per check-in, +25 per daily task and +100 per weekly task. TP is separate from $RIALO, so it never changes net worth or the leaderboard.
- **Tycoon (TYC)**: TP converts into Tycoon at 100 TP = 1 TYC, one way, in the Collection tab. Tycoon is what tiles cost. Neither TP nor Tycoon is $RIALO, and neither can be bought.
- **Vault Tiles** (Collection tab, public supply page at `/tiles`): a collection of 555 split-flap tiles exchanged for Tycoon by rarity. The higher the rarity, the smaller the supply.

| Rarity | Supply | Token numbers | Price | Same in TP |
|---|---|---|---|---|
| Common | 300 | #256 to #555 | 2 TYC | 200 TP |
| Uncommon | 150 | #106 to #255 | 5 TYC | 500 TP |
| Rare | 70 | #036 to #105 | 12 TYC | 1,200 TP |
| Epic | 27 | #009 to #035 | 30 TYC | 3,000 TP |
| Legendary | 7 | #002 to #008 (spell TYCOONS) | 75 TYC | 7,500 TP |
| Mythic | 1 | #001 | 150 TYC | 15,000 TP |

An active player earns roughly 400 to 500 TP a day (4 to 5 TYC): a Common tile in about half a day, an Epic in about a week, the Mythic in about a month.

The token inside a rarity is drawn at random from the unminted ones. Tiles are not on-chain NFTs yet: minting on Rialo is a later phase.

## Server ledger (Phase 1)

When a Postgres database is connected and real Google sign-in (Privy) is on, the server becomes the source of truth. Without a database the game runs exactly as before, fully in the browser.

| Recorded on the server | Still in the browser |
|---|---|
| Live Market cash, holdings and orders (filled at the server quote, stocks refused while the US market is closed, 20 orders a minute) | Simulation Season (prices, cycles, auctions) and its tasks, which pay $RIALO but no TP |
| Daily check-in and streak (server UTC day) | MFA policy for large sells, which is still checked in the client |
| Live Market tasks and weekly tasks, claimed once per period | Device trust and Security Center |
| Tycoon Points and Tycoon balances, daily cap and both ledgers | |
| Vault Tiles: the 555 tokens and their owners, one shared supply for every player | |

How it works:

- Every `/api/ledger/*` call carries the Privy access token. The server verifies it against Privy's JWKS and uses the `sub` (Privy user id) as the player id. The client never sends a balance or a price.
- Each action runs in one transaction that locks the player row. A tile is picked with `for update skip locked`, so two players can never get the same token and the 555 supply cannot be exceeded.
- TP and tiles earned in the browser before the database was connected are not migrated: every player starts from zero on the server.

Setup on Vercel:

1. Project, **Storage**, add a Postgres database from the Marketplace (for example Neon) and connect it to the project. It sets `DATABASE_URL` or `POSTGRES_URL` (both are read, server only, never `NEXT_PUBLIC_`).
2. Redeploy. Tables are created and the 555 tiles seeded on the first request.
3. `GET /api/ledger/status` returns `{"enabled":true}` once the database and the Privy app ID are both present.

For local work set `DATABASE_URL` in `.env.local` to any Postgres 14+ database.

## What is still simulated or unverified

- All prices, balances, yield, rivals, the faucet grant and the auction reveal (mock adapter).
- Without a database: task progress, Tycoon Points and Vault Tile mints are stored in the browser (`localStorage`), per Google account. With a database, see Server ledger above.
- The session key step and withdrawals (withdraw runs the 2FA gate, then explains it is disabled until devnet is verified).
- Device trust is kept in the browser (`localStorage`); Security Center "revoke" resets that list.
- TOTP limits (5-minute code, 4 wrong attempts) are enforced by the simulated flow. With a real app ID the code entry happens in Privy's own MFA modal, so confirm those limits in Privy's settings.
- The JWKS URL in `/api/session` follows Privy's documented pattern; confirm it once a real app ID exists.

## For the Rialo Discord presentation

Demo script (about 4 minutes):

1. **Opening scroll.** Open the site and scroll slowly: the gold vault coin turns and explodes into its mechanism (each layer an asset class), the camera dives through the rings into a world of price lines ("Why Rialo"), then the coin reassembles next to "Sign in with Google". Point out the `01 / 04` HUD, the dots and Skip intro. Use a laptop with a real GPU for the demo.
2. **Google sign-in.** Click "Sign in with Google". Show the onboarding steps: Google verified → identity bound to the Google sub → embedded wallet created → session key → 10,000 $RIALO faucet grant. Note that the player never sees a seed phrase or wallet pop-up.
3. **One event moving prices.** In the terminal buy some Oil, press **Next cycle** until a geopolitics event like "Shipping lanes disrupted in a key oil strait" appears in World Events, and show Oil jumping in Market Live. Explain that on Rialo this would be reactivity plus native HTTPS calls.
4. **One MFA-gated action.** Sell a small amount (no prompt), then a sell above 100 $RIALO or an auction bid: the 2FA gate appears (Passkey or authenticator app). Show the Security Center: SMS is disabled, 2FA is optional and never forced at onboarding.
5. Close on the "Why Rialo?" panel and the honest status: simulation today, live adapter after devnet access is confirmed.
