import { Instrument } from "@/lib/api";
import { EntryDraft, isSaved, readEntries } from "@/lib/entryText";
import { formatDate, formatMoney, formatOwned, formatPrice } from "@/lib/format";
import { t, Text } from "@/lib/language";
import { PortfolioData } from "@/lib/portfolio";
import { EntryStart, today, TYPE_NAMES } from "@/components/portfolio/EntryDialog";
import { Button, Icon } from "./ui";

const UNSURE: Record<EntryDraft["unsure"][number], Text> = { date: "Date", shares: "Shares", price: "Price", amount: "Amount", fees: "Fees" };

/** Entries that the AI read out of a message. The button opens the usual form, filled in. */
export default function AiEntries({ code, said, instruments, data, portfolio, onEntry }: {
  code: string; /** All that the user wrote */ said: string; instruments: Instrument[]; data: PortfolioData | null; /** Where a new entry goes */ portfolio: number | undefined;
  onEntry: (start: Omit<EntryStart, "portfolio">) => void;
}) {
  if (!data || data.portfolios.length === 0) return <p className="rounded-lg border border-line bg-panel p-2.5">{t("Create a portfolio first. Then the entry can be added.")}</p>;
  const nameOf = (symbol: string) => instruments.find((i) => i.symbol === symbol)?.name ?? data.companies.find((c) => c.symbol === symbol)?.name ?? symbol;
  return (
    <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
      {readEntries(code, said, instruments, data, portfolio, today()).map((d, i) => {
        if (!d.type) return <li key={i} className="px-2.5 py-2 text-muted">{t("This entry could not be read: {line}", { line: d.line })}</li>;
        const { type, symbol, date, shares, price, amount, fees, unit } = d;
        const facts = [
          shares !== undefined && symbol ? `${formatOwned(symbol, shares, unit)}${price !== undefined ? ` × ${formatPrice(price)}\u00a0€${unit ? `/${unit}` : ""}` : ""}` : price !== undefined && `${formatPrice(price)}\u00a0€`,
          amount !== undefined && formatMoney(amount), date && formatDate(date), !!fees && `${t("Fees")} ${formatMoney(fees)}`,
        ].filter(Boolean).join(" · ");
        const missing = [...(shares === undefined && (type === "buy" || type === "sell") ? [t("Shares")] : []), ...(price === undefined && (type === "buy" || type === "sell") ? [t("Price")] : []), ...(amount === undefined && type !== "buy" && type !== "sell" ? [t("Amount")] : []), ...(!date ? [t("Date")] : [])];
        const unsure = d.unsure.map((u) => t(UNSURE[u])).filter((u) => !missing.includes(u));
        return (
          <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2.5 py-2">
            <div className="min-w-0 flex-1 basis-48">
              <p className="font-semibold">{t(TYPE_NAMES[type])}{symbol && ` · ${nameOf(symbol)}`}</p>
              <p className="tabular-nums">{facts}</p>
              {missing.length > 0 && <p className="text-xs text-muted">{t("Missing: {names}", { names: missing.join(", ") })}</p>}
              {unsure.length > 0 && <p className="text-xs text-down">{t("Not in your message, so check it: {names}", { names: unsure.join(", ") })}</p>}
            </div>
            {isSaved(d, data, today())
              ? <span className="flex items-center gap-1 text-xs text-muted"><Icon name="check" size={14} />{t("In the portfolio")}</span>
              : <Button className="border border-line" onClick={() => onEntry({ type, symbol, date, shares, price, amount, fees, unit })}><Icon name="pencil" size={16} />{t("Check and save")}</Button>}
          </li>
        );
      })}
    </ul>
  );
}
