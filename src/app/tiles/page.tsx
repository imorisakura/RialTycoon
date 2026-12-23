import type { Metadata } from "next";
import { TilesMarket } from "@/components/tiles/TilesMarket";

export const metadata: Metadata = {
  title: "Vault Tiles | RialTycoon",
  description: "Supply of the 555 Vault Tiles: rarity, minted and available counts, and prices in Tycoon.",
};

export default function TilesPage() {
  return <TilesMarket />;
}
