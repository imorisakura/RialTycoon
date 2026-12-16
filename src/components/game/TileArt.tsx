"use client";

import { useId } from "react";
import { glyphOf, rarityOf, serial, type Rarity } from "@/lib/game/collection";

/** Each rarity is a material of the same split-flap tile. Gold appears only on the vault-grade tiers. */
const FINISH: Record<Rarity, { top: string; bottom: string; glyph: string; edge?: string; edgeWidth?: number }> = {
  common: { top: "#20242b", bottom: "#16181d", glyph: "#f2f3f5" },
  uncommon: { top: "#333943", bottom: "#272c34", glyph: "#f2f3f5", edge: "#4a515c", edgeWidth: 1.5 },
  rare: { top: "#f2f3f5", bottom: "#d3d6dc", glyph: "#0a0b0d" },
  epic: { top: "#20242b", bottom: "#16181d", glyph: "#f2f3f5", edge: "#8f6d24", edgeWidth: 3 },
  legendary: { top: "#20242b", bottom: "#16181d", glyph: "#d4a84b", edge: "#d4a84b", edgeWidth: 3 },
  mythic: { top: "#e6be66", bottom: "#d4a84b", glyph: "#2a1f08", edge: "#8f6d24", edgeWidth: 3 },
};

const SIZE = [0, 70, 50, 34, 26, 21, 18];

export function TileArt({ tokenId, className = "w-full" }: { tokenId: number; className?: string }) {
  const clip = useId();
  const r = rarityOf(tokenId);
  const f = FINISH[r.id];
  const g = glyphOf(tokenId);
  return (
    <svg viewBox="0 0 100 120" className={className} role="img" aria-label={`Vault Tile ${serial(tokenId)}, ${r.name}, showing ${g.text}`}>
      <defs>
        <clipPath id={clip}>
          <rect x="0" y="0" width="100" height="60" />
        </clipPath>
      </defs>
      <rect x="4" y="4" width="92" height="112" rx="10" fill={f.bottom} />
      <rect x="4" y="4" width="92" height="112" rx="10" fill={f.top} clipPath={`url(#${clip})`} />
      <text
        x="50"
        y="61"
        textAnchor="middle"
        dominantBaseline="central"
        fill={f.glyph}
        fontSize={SIZE[Math.min(g.text.length, SIZE.length - 1)]}
        fontWeight={g.ticker ? 500 : 600}
        style={{ fontFamily: g.ticker ? "var(--font-geist-mono), monospace" : "var(--font-geist-sans), sans-serif" }}
      >
        {g.text}
      </text>
      <path d="M4 60h92" stroke="#0a0b0d" strokeWidth="1.6" />
      <rect x="4" y="55" width="3" height="10" rx="1" fill={f.edge ?? "#3a404a"} />
      <rect x="93" y="55" width="3" height="10" rx="1" fill={f.edge ?? "#3a404a"} />
      {f.edge && <rect x="4" y="4" width="92" height="112" rx="10" fill="none" stroke={f.edge} strokeWidth={f.edgeWidth} />}
    </svg>
  );
}
