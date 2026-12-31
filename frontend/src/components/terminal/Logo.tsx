"use client";

import { isMetal, Metal } from "@/lib/metals";
import { createContext, useContext, useState } from "react";

/** Address of the logo of each symbol that has one */
export const Logos = createContext<Map<string, string>>(new Map());

const COINS: Record<Metal, { sign: string; colors: string }> = {
  GOLD: { sign: "Au", colors: "bg-linear-135 from-[#f9e29a] via-[#e2b33c] to-[#b98216] text-[#4a3204] ring-[#a87614]" },
  SILVER: { sign: "Ag", colors: "bg-linear-135 from-[#f6f7f9] via-[#c3c8cf] to-[#8f97a1] text-[#23282e] ring-[#808893]" },
};

/** Company logo, or the symbol itself when there is none */
export default function Logo({ symbol, size = 28 }: { symbol: string; size?: number }) {
  const url = useContext(Logos).get(symbol);
  const [broken, setBroken] = useState<string | null>(null);
  const box = { width: size, height: size };
  if (url && url !== broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" draggable={false} style={{ ...box, padding: Math.round(size * 0.14) }} onError={() => setBroken(url)}
        className="shrink-0 rounded-full bg-white object-contain ring-1 ring-line" />
    );
  }
  if (isMetal(symbol)) return (
    <span aria-hidden style={{ ...box, fontSize: size * 0.44 }} className={`flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ${COINS[symbol].colors}`}>{COINS[symbol].sign}</span>
  );
  const letters = size < 24 ? symbol.slice(0, 2) : symbol.slice(0, 4);
  return (
    <span aria-hidden style={{ ...box, fontSize: size * (letters.length > 3 ? 0.29 : 0.36) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-panel font-semibold text-muted ring-1 ring-line">
      {letters}
    </span>
  );
}
