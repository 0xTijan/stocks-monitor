"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { formatDigits } from "@/lib/format";
import { lineName, loadLineNames, Part, Scale, statement, YearNumbers } from "@/lib/fundamentals";
import { t, Text } from "@/lib/language";
import { Button } from "../terminal/ui";

const TITLES: Record<Part, Text> = { income: "Income statement", balance: "Statement of financial position", cash: "Statement of cash flows" };

/** Every line of the reports, as the company published it */
export default function Statement({ years: all, parts, scale }: { years: YearNumbers[]; parts: Part[]; scale: Scale }) {
  const years = useMemo(() => all.filter((y) => y.lines.length > 0), [all]);
  const [open, setOpen] = useState(false);
  const [named, setNamed] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    // without them, the lines have the names from the report
    loadLineNames().catch(() => {}).then(() => active && setNamed(true));
    return () => { active = false; };
  }, [open]);
  const rows = useMemo(() => (open ? parts.map((part) => ({ part, rows: statement(years, part) })).filter((s) => s.rows.length > 0) : []), [open, parts, years]);
  if (years.length === 0) return null;
  return (
    <div className="mt-5">
      <Button className="border border-line" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t("Hide the whole statement") : t("Show the whole statement")}</Button>
      {open && named && (
        <>
          <p className="mt-2 text-xs text-muted">{t("Every line as the company published it. Companies divide their statements differently, and can rename or move a line between two years.")}</p>
          <div className="mt-2 overflow-x-auto max-md:-mx-3">
            <table className="w-full whitespace-nowrap text-right tabular-nums">
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className="sticky left-0 z-10 bg-(--solid-panel) py-2 pl-3 pr-3 text-left font-normal">{t(scale.name)}</th>
                  {years.map((y) => <th key={y.year} scope="col" className="px-3 py-2 font-normal">{y.year}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ part, rows }) => (
                  <Fragment key={part}>
                    <tr><th scope="colgroup" colSpan={years.length + 1} className="pb-1 pl-3 pt-4 text-left font-display font-semibold"><span className="sticky left-3">{t(TITLES[part])}</span></th></tr>
                    {rows.map(({ key, line, values }) => (
                      <tr key={key} className="border-t border-line/60">
                        <th scope="row" style={{ paddingLeft: `${0.75 + Math.min(line.depth, 5) * 0.75}rem` }}
                          className={`sticky left-0 z-10 w-[55cqw] min-w-48 max-w-[min(55cqw,32rem)] whitespace-normal bg-(--solid-panel) py-1.5 pr-3 text-left leading-snug ${line.depth === 0 ? "font-medium" : "font-normal"}`}>{lineName(line)}</th>
                        {years.map((y) => {
                          const value = values.get(y.year);
                          const text = value === undefined ? "–" : /PerShare$/.test(key) ? formatDigits(value, 2) : formatDigits(value / scale.of, scale.digits);
                          return <td key={y.year} className={`px-3 align-top leading-snug py-1.5 ${value === undefined ? "text-muted" : text.startsWith("−") ? "text-down" : ""}`}>{text}</td>;
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
