import { Cell, Facts, Looked } from "@/lib/facts";
import { changeColor, formatCompact, formatDate, formatMoney, formatPercent, formatPrice, formatTwo, withEuro, withPercent } from "@/lib/format";
import { capital, t } from "@/lib/language";
import { ReactNode } from "react";
import { highlight } from "./highlight";
import { Icon } from "./ui";

const dated = (text: string | number) => (typeof text === "number" ? (Number.isInteger(text) ? String(text) : formatTwo(text)) : /^\d{4}-\d\d-\d\d$/.test(String(text)) ? formatDate(String(text)) : String(text));

function show(cell: Cell | undefined): ReactNode {
  if (cell === null || cell === undefined) return "–";
  if (typeof cell === "string") return dated(cell);
  if ("text" in cell) return t(cell.text, cell.values && Object.fromEntries(Object.entries(cell.values).map(([k, v]) => [k, dated(v)])));
  const { n, as } = cell;
  switch (as) {
    case "money": return formatMoney(n);
    case "gain": return <span className={changeColor(n)}>{formatMoney(n, true)}</span>;
    case "percent": return <span className={changeColor(n)}>{formatPercent(n)}</span>;
    case "part": return withPercent(formatTwo(n));
    case "big": return withEuro(formatCompact(n));
    case "number": return Number.isInteger(n) ? formatTwo(n).replace(/[.,]00$/, "") : formatPrice(n);
    default: return formatPrice(n);
  }
}
const isNumber = (cell: Cell | undefined) => cell !== null && typeof cell === "object" && "n" in cell;

function Table({ facts: { title, head, rows, note } }: { facts: Facts }) {
  const right = (column: number) => rows.some((r) => isNumber(r[column]));
  return (
    <section>
      <h4 className="mb-1 font-semibold">{show(title)}</h4>
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full tabular-nums">
            {head && <thead className="text-muted"><tr>{head.map((c, i) => <th key={i} className={`whitespace-nowrap py-1 pr-3 font-normal ${right(i) ? "text-right" : "text-left"}`}>{c === null ? "" : show(c)}</th>)}</tr></thead>}
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-t border-line/60">
                  {row.map((c, j) => <td key={j} className={`py-1 pr-3 align-top ${right(j) ? "whitespace-nowrap text-right" : ""} ${j === 0 && !head ? "text-muted" : ""}`}>{j === 0 && !head && c !== null && typeof c === "object" && "text" in c ? capital(String(show(c))) : show(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {note && <p className="mt-1 text-muted">{show(note)}</p>}
    </section>
  );
}

/** What the app looked up for an answer, so that it can be compared with it */
export default function AiFacts({ looked, script }: { looked: Looked[]; /** Shows a script, with its buttons */ script?: (code: string) => ReactNode }) {
  return (
    <details className="group rounded-lg border border-line text-xs">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2.5 py-1.5 text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        <Icon name="search" size={14} /><span className="min-w-0 flex-1 truncate">{t("Where this comes from")}</span><span className="group-open:rotate-180"><Icon name="down" size={14} /></span>
      </summary>
      <div className="space-y-4 border-t border-line p-2.5">
        {looked.map((l, i) => l.problem
          ? <p key={i} className="text-muted">{t("Nothing was found")}: <code className="font-mono">{highlight(l.ask)}</code></p>
          : <div key={i} className="space-y-3">{l.facts.map((f, j) => <div key={j} className="space-y-2">{f.code && script?.(f.code)}<Table facts={f} /></div>)}</div>)}
      </div>
    </details>
  );
}
