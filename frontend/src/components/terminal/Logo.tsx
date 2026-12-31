"use client";

import { createContext, useContext, useState } from "react";

/** Address of the logo of each symbol that has one */
export const Logos = createContext<Map<string, string>>(new Map());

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
  const letters = size < 24 ? symbol.slice(0, 2) : symbol.slice(0, 4);
  return (
    <span aria-hidden style={{ ...box, fontSize: size * (letters.length > 3 ? 0.29 : 0.36) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-panel font-semibold text-muted ring-1 ring-line">
      {letters}
    </span>
  );
}
