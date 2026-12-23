/**
 * Vault Tiles: a collection of 555 split-flap tiles from the RialTycoon board.
 * Players earn Tycoon Points (TP) by playing, convert TP into Tycoon (TYC), and
 * exchange Tycoon for a tile of a chosen rarity; the token number inside that
 * rarity is drawn from the tiles still unminted.
 */
import { LIVE_ASSETS } from "@/lib/market/universe";
import { ASSETS } from "./data";

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";

export interface RarityTier {
  id: Rarity;
  name: string;
  /** Token numbers first..last (inclusive) belong to this rarity. */
  first: number;
  last: number;
  /** Price in Tycoon (TYC). */
  cost: number;
  finish: string;
}

export const COLLECTION_NAME = "Vault Tiles";
export const COLLECTION_SUPPLY = 555;

/** Tycoon is bought with TP at a fixed rate, one way: Tycoon never turns back into TP. */
export const TP_PER_TYCOON = 100;
export const TYCOON_TICKER = "TYC";

/** Ordered from most common to rarest. Supplies: 300, 150, 70, 27, 7, 1. Prices in Tycoon. */
export const RARITIES: RarityTier[] = [
  { id: "common", name: "Common", first: 256, last: 555, cost: 2, finish: "Graphite flap" },
  { id: "uncommon", name: "Uncommon", first: 106, last: 255, cost: 5, finish: "Steel flap" },
  { id: "rare", name: "Rare", first: 36, last: 105, cost: 12, finish: "Ink flap" },
  { id: "epic", name: "Epic", first: 9, last: 35, cost: 30, finish: "Graphite, vault-trim" },
  { id: "legendary", name: "Legendary", first: 2, last: 8, cost: 75, finish: "Vault-gold letter" },
  { id: "mythic", name: "Mythic", first: 1, last: 1, cost: 150, finish: "Solid vault gold" },
];

export const RARITY_BY_ID = Object.fromEntries(RARITIES.map((r) => [r.id, r])) as Record<Rarity, RarityTier>;
export const supplyOf = (r: RarityTier) => r.last - r.first + 1;

export function rarityOf(tokenId: number): RarityTier {
  return RARITIES.find((r) => tokenId >= r.first && tokenId <= r.last) ?? RARITIES[0];
}

const TICKERS = [...new Set([...ASSETS.map((a) => a.ticker), ...LIVE_ASSETS.map((a) => a.ticker)])];
const LEGENDARY_WORD = "TYCOONS";

/** What the tile shows: the mythic shows the R, the seven legendaries spell TYCOONS, the rest show a market ticker. */
export function glyphOf(tokenId: number): { text: string; ticker: boolean } {
  const r = rarityOf(tokenId);
  if (r.id === "mythic") return { text: "R", ticker: false };
  if (r.id === "legendary") return { text: LEGENDARY_WORD[tokenId - r.first], ticker: false };
  const h = Math.imul(tokenId, 2654435761) >>> 0;
  return { text: TICKERS[h % TICKERS.length], ticker: true };
}

export const serial = (tokenId: number) => `#${String(tokenId).padStart(3, "0")}`;

export const tyc = (n: number) => n.toLocaleString("en-US");
