"use client";

import { t, Text } from "@/lib/language";
import { Icon, IconButton, IconName } from "./ui";

/** What the page is about: prices and their charts, or the business of the companies */
export type Focus = "technical" | "fundamentals";
export const FOCUSES: { value: Focus; name: Text; about: Text; icon: IconName }[] = [
  { value: "technical", name: "Technical", about: "Prices first: the chart, indicators and drawings", icon: "candles" },
  { value: "fundamentals", name: "Fundamentals", about: "The business first: a table with profits, debts and dividends", icon: "ledger" },
];

/** Both names where there is room, and one button that changes to the other on a phone */
export default function FocusSwitch({ focus, onFocus, className = "" }: { focus: Focus; onFocus: (f: Focus) => void; /** Of the button on a phone */ className?: string }) {
  const other = FOCUSES.find((f) => f.value !== focus)!;
  return (
    <>
      <div role="group" aria-label={t("Focus")} className="flex shrink-0 rounded-full border border-line p-0.5 max-md:hidden">
        {FOCUSES.map((f) => (
          <button key={f.value} type="button" aria-pressed={f.value === focus} title={t(f.about)} onClick={() => onFocus(f.value)}
            className={`flex h-7.5 items-center gap-1.5 rounded-full px-2.5 text-sm transition-colors ${f.value === focus ? "bg-selected font-medium" : "text-muted hover:text-ink"}`}>
            <Icon name={f.icon} size={16} /><span className="hidden xl:block">{t(f.name)}</span>
          </button>
        ))}
      </div>
      <IconButton icon={other.icon} label={t("Change the focus to: {name}", { name: t(other.name) })} className={`md:hidden ${className}`} onClick={() => onFocus(other.value)} />
    </>
  );
}
