import { REPORT_WORDS } from "@/lib/reportWords";
import { ReactNode } from "react";

const PARTS: [string, RegExp][] = [
  ["comment", /#.*/y],
  ["string", /"[^"]*"/y],
  ["command", /\b(?:FILTER|SORT|GROUP|CHART|BACKTEST)\b/y],
  ["joint", /&|\b(?:AND|OR|NOT)\b/y],
  ["function", /(?<![\p{L}\p{N}_])[\p{L}_][\p{L}\p{N}_]*(?=\()/uy],
  ["argument", /\b[a-z]+(?==[["\w(-])/y],
  ["word", new RegExp(`\\b(?:stocks|indexes|all|asc|desc|prev|portfolio|today|price|open|high|low|close|volume|turnover|change|market_cap|${REPORT_WORDS.map((w) => w.word).join("|")}|quantity|country|sector|symbol|name|owned|average_price|gain|share|days_held)\\b`, "y")],
  // a name gets its meaning: trend = ...
  ["name", /(?<![\p{L}\p{N}_])[\p{L}_][\p{L}\p{N}_]*(?=\s+=\s)/uy],
  ["number", /\b\d{4}-\d\d-\d\d\b|-?\b\d+(?:\.\d+)?[dwmy]?\b/y],
  ["rest", /\w+|\s+|[^\w\s]/y],
];

/** The script in colors. Names that `isSymbol` knows are marked, so that they can be found on the screen. */
export function highlight(code: string, isSymbol?: (text: string) => boolean): ReactNode[] {
  const parts: ReactNode[] = [];
  for (let at = 0; at < code.length;) {
    for (const [kind, pattern] of PARTS) {
      pattern.lastIndex = at;
      const text = pattern.exec(code)?.[0];
      if (!text) continue;
      parts.push(kind === "rest" ? (isSymbol?.(text) ? <span key={at} data-symbol={text}>{text}</span> : text) : <span key={at} className={`dsl-${kind}`}>{text}</span>);
      at += text.length;
      break;
    }
  }
  return parts;
}
