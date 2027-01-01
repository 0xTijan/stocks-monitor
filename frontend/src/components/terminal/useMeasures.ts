import { useEffect, useMemo, useRef, useState } from "react";
import { Instrument } from "@/lib/api";
import { evaluate } from "@/lib/evaluator";
import { Lens, lensScript, lensValues, Stat } from "@/lib/market";
import { symbolOf } from "@/lib/news";
import { OwnIndicator, OwnScript } from "@/lib/own";
import { Position } from "@/lib/portfolio";
import { usesPortfolio } from "@/lib/script";
import { Item } from "@/types/types";

const keyOf = (lens: Lens) => `${lens.id}\n${lens.script}`;
const NOTHING = new Map<string, number>();
const asError = (e: unknown) => (e instanceof Error ? e : new Error(String(e)));

/** Values of every item for several lenses, by the id of the lens. Missing while they are calculated. */
export function useLensValues({ ready, lenses, instruments, stats, portfolio, own, refresh, onError }: {
  ready: boolean; lenses: Lens[]; instruments: Instrument[]; stats: Map<string, Stat>; portfolio: Position[] | undefined; own: OwnIndicator[]; refresh: number;
  onError: (lens: Lens, e: Error) => void;
}): Map<string, Map<string, number>> {
  const [calculated, setCalculated] = useState<Record<string, Map<string, number>>>({});
  const tell = useRef(onError);
  useEffect(() => { tell.current = onError; });

  const scripts = lenses.filter((l) => l.script);
  const key = scripts.map(keyOf).join("\n\n");
  const others = instruments.filter((i) => i.kind !== "stock").map((i) => i.symbol).join();
  const mine = scripts.some((l) => usesPortfolio(l.script!)) ? portfolio : undefined;
  useEffect(() => {
    if (!ready) return;
    let active = true;
    for (const lens of scripts) {
      const put = (values: Map<string, number>) => active && setCalculated((old) => ({ ...old, [keyOf(lens)]: values }));
      evaluate(lensScript(lens.script!, others ? others.split(",") : []), usesPortfolio(lens.script!) ? mine : undefined)
        .then((response) => put(lensValues(response.matching_items ?? [])))
        .catch((e) => { if (active) { put(NOTHING); tell.current(lens, asError(e)); } });
    }
    return () => { active = false; };
    // `key` stands for the scripts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, others, mine, own, refresh]);

  return useMemo(() => new Map(lenses.flatMap((lens) => {
    if (lens.script) return calculated[keyOf(lens)] ? [[lens.id, calculated[keyOf(lens)]] as const] : [];
    return [[lens.id, new Map(instruments.flatMap((i) => {
      const v = lens.value!(i, stats.get(i.symbol));
      return v === null || v === undefined ? [] : [[i.symbol, v] as const];
    }))] as const];
  })), [lenses, calculated, instruments, stats]);
}

export interface Found { key: string; items: Item[]; symbols: string[]; error: Error | null }

/** Runs a saved script, and again after every change of the prices, of the portfolio or of an indicator. Null until the first answer. */
export function useScript(script: OwnScript | undefined, { ready, portfolio, own, refresh }: { ready: boolean; /** Undefined while it is loading */ portfolio: Position[] | undefined; own: OwnIndicator[]; refresh: number }): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  const code = script?.code;
  const key = script ? `${script.id}\n${script.code}` : "";
  const mine = code && usesPortfolio(code) ? portfolio : undefined;
  const waiting = !!code && usesPortfolio(code) && !portfolio;
  useEffect(() => {
    if (!ready || !code || waiting) return;
    let active = true;
    evaluate(code, mine)
      .then(({ matching_items: items = [] }) => active && setFound({ key, items, symbols: [...new Set(items.map(symbolOf))], error: null }))
      .catch((e) => active && setFound({ key, items: [], symbols: [], error: asError(e) }));
    return () => { active = false; };
  }, [ready, code, key, waiting, mine, own, refresh]);
  return found?.key === key ? found : null;
}
