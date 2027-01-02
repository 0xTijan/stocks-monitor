"use client";

import { Instrument } from "@/lib/api";
import { changeColor, formatPercent, formatPrice, perUnit } from "@/lib/format";
import { t } from "@/lib/language";
import type { Theme } from "@/lib/theme";
import Logo from "../terminal/Logo";
import { ReactNode } from "react";
import CompanyPage from "./CompanyPage";
import PriceLine from "./PriceLine";

/** Gold, silver and the indexes have no business, only a price */
export default function PricePage({ instrument, theme, refresh, card, onBack }: { instrument: Instrument; theme: Theme; refresh: number; /** What else is known about it */ card: ReactNode; onBack: () => void }) {
  const { symbol, name, price, change, kind } = instrument;
  const heading = (
    <div className="flex min-w-0 items-center gap-3">
      <Logo symbol={symbol} size={36} />
      <div className="min-w-0">
        <h2 className="truncate font-display text-lg font-semibold leading-tight">{name}</h2>
        <p className="text-sm tabular-nums leading-tight">
          {price === null ? <span className="text-muted">{t("No price yet")}</span> : <>{formatPrice(price)}{kind === "metal" ? perUnit(symbol) : ""} {change !== null && <span className={changeColor(change)}>{formatPercent(change)}</span>}</>}
        </p>
      </div>
    </div>
  );
  return (
    <CompanyPage name={name} heading={heading} onBack={onBack}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5 text-sm max-md:p-3">
        <PriceLine symbol={symbol} theme={theme} refresh={refresh} tall />
        <div className="mt-3 max-w-xl">{card}</div>
      </div>
    </CompanyPage>
  );
}
