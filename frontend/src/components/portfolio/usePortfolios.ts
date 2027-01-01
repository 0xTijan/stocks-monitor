"use client";

import { t } from "@/lib/language";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadPortfolios } from "@/lib/api";
import { formatOwned } from "@/lib/format";
import { PortfolioData, positions, Track, track } from "@/lib/portfolio";

/** A trade or dividend to show on the chart */
export interface Mark { date: string; kind: "buy" | "sell" | "dividend"; text: string }

/** The saved portfolios, and all of them added together */
export function usePortfolios(refresh: number) {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(
    () => loadPortfolios().then((d) => { setData(d); setError(null); }).catch(() => setError(t("Could not load the portfolio. Is the backend running?"))),
    []
  );
  useEffect(() => { reload(); }, [reload, refresh]);

  const total = useMemo((): Track | null => (data ? track(data, data.portfolios.map((p) => p.id)) : null), [data]);
  const holdings = useMemo(() => total?.holdings.filter((h) => h.shares > 0) ?? [], [total]);
  const owned = useMemo(() => (total ? positions(total) : data ? [] : undefined), [data, total]);
  const marksOf = useCallback((symbol: string): Mark[] => (data?.entries ?? []).flatMap((e) =>
    e.symbol === symbol && (e.type === "buy" || e.type === "sell" || e.type === "dividend")
      ? [{ date: e.date, kind: e.type, text: e.type === "dividend" ? "Dividend" : `${e.type === "buy" ? "+" : "−"}${formatOwned(e.symbol, e.shares!)}` }] : []), [data]);
  return { data, error, reload, holdings, owned, marksOf };
}
