"use client";

import { ReactNode, useEffect, useState } from "react";
import { loadLogos } from "@/lib/api";
import { evaluate } from "@/lib/evaluator";
import { hasChart, usesPortfolio } from "@/lib/script";
import { Language, t } from "@/lib/language";
import { Icon } from "@/components/terminal/ui";
import { Logos } from "@/components/terminal/Logo";
import Mistake from "@/components/terminal/Mistake";
import ResultsTable from "@/components/terminal/ResultsTable";
import { Item } from "@/types/types";

const PARTS: [string, RegExp][] = [
  ["comment", /#.*/y],
  ["string", /"[^"]*"/y],
  ["command", /\b(?:FILTER|SORT|GROUP|CHART)\b/y],
  ["joint", /&|\b(?:AND|OR|NOT)\b/y],
  ["function", /\b[A-Z_]+(?=\()/y],
  ["argument", /\b[a-z]+(?==)(?=.[["\w])/y],
  ["word", /\b(?:stocks|indexes|all|prev|portfolio|today|price|open|high|low|close|volume|turnover|change|market_cap|quantity|country|sector|symbol|name|owned|average_price|gain|share|days_held)\b/y],
  // a name gets its meaning: trend = ...
  ["name", /\b[^\W\d]\w*(?=\s+=\s)/y],
  ["number", /\b\d{4}-\d\d-\d\d\b|-?\b\d+(?:\.\d+)?[dwmy]?\b/y],
  ["rest", /\w+|\s+|[^\w\s]/y],
];

/** The script in colors */
export function highlight(code: string): ReactNode[] {
  const parts: ReactNode[] = [];
  for (let at = 0; at < code.length;) {
    for (const [kind, pattern] of PARTS) {
      pattern.lastIndex = at;
      const text = pattern.exec(code)?.[0];
      if (!text) continue;
      parts.push(kind === "rest" ? text : <span key={at} className={`dsl-${kind}`}>{text}</span>);
      at += text.length;
      break;
    }
  }
  return parts;
}

const action = "flex h-8 items-center gap-1.5 rounded-full px-2 text-sm sm:px-3 font-medium hover:bg-ink/8 disabled:opacity-60";

/** A script from the documentation. A screen shows its results right here, a chart opens in the app. */
export default function Example({ code, language }: { code: string; language: Language }) {
  const say = (text: Parameters<typeof t>[0]) => t(text, undefined, language);
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [logos, setLogos] = useState(new Map<string, string>());
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  // the companies of `portfolio` are only known in the app
  const here = !hasChart(code) && !usesPortfolio(code);
  const link = `/?script=${encodeURIComponent(code)}`;

  const run = async () => {
    setRunning(true);
    setError(null);
    try {
      const found = (await evaluate(code)).matching_items ?? [];
      setItems(found);
      const available = new Set((await loadLogos().catch(() => ({ isins: [] as string[] }))).isins);
      setLogos(new Map(found.flatMap(({ item }) => {
        const info = "Stock" in item ? item.Stock : "Index" in item ? item.Index : null;
        return info && available.has(info.isin) ? [[info.symbol, `/api/logos/${info.isin}`] as const] : [];
      })));
    } catch (e) {
      setItems(null);
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setRunning(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // browsers only allow the clipboard on safe addresses, which the one for the phone is not
      const field = Object.assign(document.createElement("textarea"), { value: code });
      document.body.append(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(true);
  };

  return (
    <div className="example mt-4 overflow-hidden rounded-xl border border-line">
      <pre tabIndex={0}><code>{highlight(code)}</code></pre>
      <div className="flex flex-wrap items-center gap-1 border-t border-line bg-panel px-1.5 py-1">
        {here && <button type="button" disabled={running} aria-expanded={items !== null} onClick={() => (items ? setItems(null) : run())} className={`${action} text-accent`}>
          <Icon name={items ? "up" : "play"} size={14} filled={!items} />{running ? say("Running…") : items ? say("Hide the results") : say("Run here")}
        </button>}
        <a href={link} target="_blank" className={`${action} ${here ? "" : "text-accent"}`}><Icon name={hasChart(code) ? "chart" : "expand"} size={14} />{say("Open in the app")}</a>
        <button type="button" onClick={copy} className={`${action} ml-auto text-muted`}>{copied && <Icon name="check" size={14} />}{copied ? say("Copied") : say("Copy")}</button>
      </div>
      {error && <div role="alert" className="border-t border-line bg-down/10 px-4 py-2 text-sm"><Mistake error={error} /></div>}
      {items && (
        <div className="flex max-h-80 flex-col border-t border-line bg-panel">
          <Logos.Provider value={logos}><ResultsTable items={items} current="" onPick={(symbol) => window.open(`/?symbol=${encodeURIComponent(symbol)}`, "_blank")} /></Logos.Provider>
        </div>
      )}
    </div>
  );
}
