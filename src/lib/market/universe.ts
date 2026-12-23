/**
 * Live Market universe (129 assets: 51 crypto, 50 US stocks and index ETFs, 14 commodities, 14 income and FX).
 * Commodities and income assets are tracked through US-listed ETFs, so their
 * moves are real market moves available on free data plans. Each one says so.
 */

export type LiveCategory = "crypto" | "stock" | "commodity" | "income";

export interface LiveAsset {
  id: string;
  name: string;
  ticker: string;
  category: LiveCategory;
  /** CoinGecko coin id (crypto). */
  coingeckoId?: string;
  /** Coinbase Exchange product id for real-time ticks (crypto, when listed). */
  coinbase?: string;
  /** Finnhub symbol (stocks and ETFs). */
  finnhub?: string;
  /** What the price actually tracks, when it is a proxy. */
  proxy?: string;
  /** Baseline used only for the clearly-labeled SIM fallback. */
  simPrice: number;
}

const c = (id: string, name: string, coingeckoId: string, simPrice: number, coinbase?: string): LiveAsset => ({
  id,
  name,
  ticker: id,
  category: "crypto",
  coingeckoId,
  coinbase,
  simPrice,
});
const s = (id: string, name: string, simPrice: number, category: LiveCategory = "stock", proxy?: string): LiveAsset => ({
  id,
  name,
  ticker: id,
  category,
  finnhub: id,
  proxy,
  simPrice,
});

export const LIVE_ASSETS: LiveAsset[] = [
  // Crypto — trades 24/7
  c("BTC", "Bitcoin", "bitcoin", 95000, "BTC-USD"),
  c("ETH", "Ethereum", "ethereum", 3500, "ETH-USD"),
  c("SOL", "Solana", "solana", 180, "SOL-USD"),
  c("BNB", "BNB", "binancecoin", 650),
  c("XRP", "XRP", "ripple", 2.2, "XRP-USD"),
  c("ADA", "Cardano", "cardano", 0.7, "ADA-USD"),
  c("DOGE", "Dogecoin", "dogecoin", 0.2, "DOGE-USD"),
  c("TRX", "TRON", "tron", 0.25),
  c("AVAX", "Avalanche", "avalanche-2", 30, "AVAX-USD"),
  c("LINK", "Chainlink", "chainlink", 18, "LINK-USD"),
  c("DOT", "Polkadot", "polkadot", 5, "DOT-USD"),
  c("TON", "Toncoin", "the-open-network", 4),
  c("SUI", "Sui", "sui", 3.5, "SUI-USD"),
  c("LTC", "Litecoin", "litecoin", 95, "LTC-USD"),
  c("NEAR", "NEAR Protocol", "near", 4, "NEAR-USD"),
  c("UNI", "Uniswap", "uniswap", 9, "UNI-USD"),
  c("ATOM", "Cosmos", "cosmos", 6, "ATOM-USD"),
  c("APT", "Aptos", "aptos", 7, "APT-USD"),
  c("PAXG", "PAX Gold (tokenized gold)", "pax-gold", 2600, "PAXG-USD"),
  c("ONDO", "Ondo (RWA)", "ondo-finance", 1.1, "ONDO-USD"),
  c("BCH", "Bitcoin Cash", "bitcoin-cash", 180, "BCH-USD"),
  c("XLM", "Stellar", "stellar", 0.11, "XLM-USD"),
  c("HBAR", "Hedera", "hedera-hashgraph", 0.045, "HBAR-USD"),
  c("SHIB", "Shiba Inu", "shiba-inu", 0.0000032, "SHIB-USD"),
  c("PEPE", "Pepe", "pepe", 0.0000039, "PEPE-USD"),
  c("ETC", "Ethereum Classic", "ethereum-classic", 4.9, "ETC-USD"),
  c("ICP", "Internet Computer", "internet-computer", 1.4, "ICP-USD"),
  c("ALGO", "Algorand", "algorand", 0.11, "ALGO-USD"),
  c("FIL", "Filecoin", "filecoin", 0.44, "FIL-USD"),
  c("ARB", "Arbitrum", "arbitrum", 0.11, "ARB-USD"),
  c("OP", "Optimism", "optimism", 0.064, "OP-USD"),
  c("AAVE", "Aave", "aave", 92, "AAVE-USD"),
  c("RENDER", "Render", "render-token", 1, "RENDER-USD"),
  c("TAO", "Bittensor", "bittensor", 168, "TAO-USD"),
  c("SEI", "Sei", "sei-network", 0.03, "SEI-USD"),
  c("XMR", "Monero", "monero", 370),
  c("ZEC", "Zcash", "zcash", 720, "ZEC-USD"),
  c("CRO", "Cronos", "crypto-com-chain", 0.032, "CRO-USD"),
  c("MNT", "Mantle", "mantle", 0.19),
  c("TIA", "Celestia", "celestia", 0.24, "TIA-USD"),
  c("JUP", "Jupiter", "jupiter-exchange-solana", 0.19),
  c("KAS", "Kaspa", "kaspa", 0.023),
  c("IMX", "Immutable", "immutable-x", 0.068, "IMX-USD"),
  c("GRT", "The Graph", "the-graph", 0.014, "GRT-USD"),
  c("STX", "Stacks", "blockstack", 0.18, "STX-USD"),
  c("LDO", "Lido DAO", "lido-dao", 0.21, "LDO-USD"),
  c("CRV", "Curve DAO", "curve-dao-token", 0.13, "CRV-USD"),
  c("FET", "Fetch.ai (ASI)", "fetch-ai", 0.08, "FET-USD"),
  c("POL", "Polygon", "polygon-ecosystem-token", 0.056, "POL-USD"),
  c("ENS", "Ethereum Name Service", "ethereum-name-service", 2.9, "ENS-USD"),
  c("PYTH", "Pyth Network", "pyth-network", 0.041, "PYTH-USD"),
  // US stocks & index ETFs — US market hours
  s("AAPL", "Apple", 230),
  s("MSFT", "Microsoft", 430),
  s("NVDA", "NVIDIA", 140),
  s("GOOGL", "Alphabet", 175),
  s("AMZN", "Amazon", 200),
  s("META", "Meta Platforms", 580),
  s("TSLA", "Tesla", 300),
  s("JPM", "JPMorgan Chase", 230),
  s("V", "Visa", 300),
  s("NFLX", "Netflix", 800),
  s("AMD", "AMD", 140),
  s("COIN", "Coinbase", 250),
  s("AVGO", "Broadcom", 330),
  s("INTC", "Intel", 22),
  s("QCOM", "Qualcomm", 160),
  s("ARM", "Arm Holdings", 140),
  s("PLTR", "Palantir", 120),
  s("SNOW", "Snowflake", 170),
  s("SHOP", "Shopify", 110),
  s("UBER", "Uber", 80),
  s("ABNB", "Airbnb", 130),
  s("SPOT", "Spotify", 600),
  s("MA", "Mastercard", 550),
  s("PYPL", "PayPal", 70),
  s("BAC", "Bank of America", 45),
  s("HOOD", "Robinhood", 70),
  s("MSTR", "Strategy (MicroStrategy)", 300),
  s("KO", "Coca-Cola", 68),
  s("MCD", "McDonald's", 300),
  s("SBUX", "Starbucks", 90),
  s("CSCO", "Cisco", 65),
  s("DELL", "Dell Technologies", 120),
  s("NET", "Cloudflare", 180),
  s("PANW", "Palo Alto Networks", 190),
  s("RBLX", "Roblox", 90),
  s("RDDT", "Reddit", 180),
  s("DASH", "DoorDash", 230),
  s("AXP", "American Express", 330),
  s("GS", "Goldman Sachs", 700),
  s("WFC", "Wells Fargo", 80),
  s("VZ", "Verizon", 42),
  s("NKE", "Nike", 65),
  s("F", "Ford", 11),
  s("GM", "General Motors", 55),
  s("BA", "Boeing", 210),
  s("CAT", "Caterpillar", 420),
  s("SPY", "S&P 500 (SPY ETF)", 590, "stock", "S&P 500 index via the SPY ETF"),
  s("QQQ", "Nasdaq-100 (QQQ ETF)", 510, "stock", "Nasdaq-100 index via the QQQ ETF"),
  s("DIA", "Dow Jones (DIA ETF)", 440, "stock", "Dow Jones Industrial Average via the DIA ETF"),
  s("IWM", "Russell 2000 (IWM ETF)", 225, "stock", "Russell 2000 small caps via the IWM ETF"),
  // Commodities via ETFs
  s("GLD", "Gold", 245, "commodity", "Gold via the GLD ETF"),
  s("SLV", "Silver", 28, "commodity", "Silver via the SLV ETF"),
  s("USO", "Crude oil", 75, "commodity", "WTI crude via the USO ETF"),
  s("UNG", "Natural gas", 15, "commodity", "US natural gas via the UNG ETF"),
  s("CPER", "Copper", 27, "commodity", "Copper via the CPER ETF"),
  s("DBA", "Agriculture", 26, "commodity", "Agriculture basket (incl. coffee) via the DBA ETF"),
  s("PPLT", "Platinum", 95, "commodity", "Platinum via the PPLT ETF"),
  s("PALL", "Palladium", 90, "commodity", "Palladium via the PALL ETF"),
  s("BNO", "Brent crude", 30, "commodity", "Brent crude via the BNO ETF"),
  s("UGA", "Gasoline", 62, "commodity", "US gasoline via the UGA ETF"),
  s("WEAT", "Wheat", 5, "commodity", "Wheat futures via the WEAT ETF"),
  s("CORN", "Corn", 18, "commodity", "Corn futures via the CORN ETF"),
  s("SOYB", "Soybeans", 22, "commodity", "Soybean futures via the SOYB ETF"),
  s("CANE", "Sugar", 11, "commodity", "Sugar futures via the CANE ETF"),
  // Income & FX via ETFs
  s("IEF", "US 7–10Y Treasuries", 95, "income", "US 7–10 year Treasuries via the IEF ETF"),
  s("VNQ", "US Real Estate", 90, "income", "US real estate (REITs) via the VNQ ETF"),
  s("TLT", "US 20Y+ Treasuries", 88, "income", "US Treasuries over 20 years via the TLT ETF"),
  s("SHY", "US 1–3Y Treasuries", 82, "income", "US 1–3 year Treasuries via the SHY ETF"),
  s("TIP", "US inflation-linked (TIPS)", 109, "income", "US inflation-protected Treasuries via the TIP ETF"),
  s("LQD", "Investment-grade bonds", 108, "income", "US investment-grade corporate bonds via the LQD ETF"),
  s("HYG", "High-yield bonds", 79, "income", "US high-yield corporate bonds via the HYG ETF"),
  s("FXE", "Euro (EUR/USD)", 100, "income", "EUR/USD via the FXE ETF"),
  s("FXB", "British pound (GBP/USD)", 124, "income", "GBP/USD via the FXB ETF"),
  s("FXY", "Japanese yen (JPY/USD)", 62, "income", "JPY/USD via the FXY ETF"),
  s("FXF", "Swiss franc (CHF/USD)", 110, "income", "CHF/USD via the FXF ETF"),
  s("FXA", "Australian dollar (AUD/USD)", 64, "income", "AUD/USD via the FXA ETF"),
  s("FXC", "Canadian dollar (CAD/USD)", 70, "income", "CAD/USD via the FXC ETF"),
  s("UUP", "US Dollar Index", 28, "income", "US dollar against a basket of currencies via the UUP ETF"),
];

export const LIVE_BY_ID = Object.fromEntries(LIVE_ASSETS.map((a) => [a.id, a])) as Record<string, LiveAsset>;

export const CATEGORY_LABEL: Record<LiveCategory, string> = {
  crypto: "Crypto",
  stock: "Stocks",
  commodity: "Commodities",
  income: "Income & FX",
};

export type QuoteSource = "coingecko" | "coinbase" | "finnhub" | "sim";

export interface LiveQuote {
  id: string;
  price: number;
  /** Change vs previous close (stocks/ETFs) or over 24h (crypto), as a fraction. */
  change: number;
  source: QuoteSource;
  /** Epoch ms of the quote. */
  asOf: number;
}

export interface MarketPayload {
  quotes: Record<string, LiveQuote>;
  usMarketOpen: boolean;
  /** CoinGecko runs with the Demo key ("key") or on the keyless public endpoint ("public"). */
  providers: { coingecko: "key" | "public"; finnhub: boolean };
  updatedAt: number;
}

export interface NewsItem {
  id: number;
  headline: string;
  source: string;
  url: string;
  datetime: number;
  category: string;
}

/** Regular US session: Mon–Fri 09:30–16:00 America/New_York (exchange holidays not modelled). */
export function isUsMarketOpen(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = get("weekday");
  const minutes = (Number(get("hour")) % 24) * 60 + Number(get("minute"));
  return !["Sat", "Sun"].includes(day) && minutes >= 9 * 60 + 30 && minutes < 16 * 60;
}

export const tradesAroundTheClock = (a: LiveAsset) => a.category === "crypto";
