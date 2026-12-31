"use client";

import { createContext, useContext, useState } from "react";

/** Address of the logo of each symbol that has one */
export const Logos = createContext<Map<string, string>>(new Map());

/** Company logo, or the first letter of the symbol when there is none */
export default function Logo({ symbol, size = 28 }: { symbol: string; size?: number }) {
  const url = useContext(Logos).get(symbol);
  const [broken, setBroken] = useState<string | null>(null);
  const box = { width: size, height: size };
  if (url && url !== broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" style={box} onError={() => setBroken(url)}
        className="shrink-0 rounded-md bg-white object-contain p-0.5" />
    );
  }
  return (
    <span aria-hidden style={{ ...box, fontSize: size * 0.45 }}
      className="flex shrink-0 items-center justify-center rounded-md bg-line font-semibold text-muted">
      {symbol[0]}
    </span>
  );
}
