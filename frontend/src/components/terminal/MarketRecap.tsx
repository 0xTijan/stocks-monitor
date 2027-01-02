import { formatDate } from "@/lib/format";
import { t } from "@/lib/language";
import { SummaryText } from "./DaySummary";
import { DaySummaryState } from "./useSummary";
import { Icon, IconButton } from "./ui";

/** What the AI wrote about the last trading day of the whole market. Folded, it is one line. */
export default function MarketRecap({ summary, open, onOpen, className }: { summary: DaySummaryState; open: boolean; onOpen: (open: boolean) => void; className: string }) {
  const { current, draft, writing, error, write } = summary;
  if (!current && !writing && !error) return null;
  const text = (writing ? draft : current?.text) || (writing ? t("The AI is writing the summary of the day…") : t("The summary could not be written."));
  return (
    <section aria-label={t("The market in short")} className={`surface recap shrink-0 flex-col border-b border-line bg-panel ${className}`}>
      <div className="flex min-h-10 items-center gap-1 pl-3 pr-1 text-sm md:pl-5">
        <button type="button" aria-expanded={open} onClick={() => onOpen(!open)} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left">
          <Icon name="chat" size={16} />
          <span className="shrink-0 font-display font-semibold">{t("The market in short")}</span>
          {open ? current && !writing && <span className="text-xs text-muted">{formatDate(current.date)}</span>
            : <span className="min-w-0 truncate text-muted">{text.replace(/\s+/g, " ")}</span>}
        </button>
        {open && current && !writing && <IconButton icon="refresh" size={16} label={t("Write it again")} disabled={!write} onClick={write ?? (() => {})} />}
        <IconButton icon={open ? "up" : "down"} size={16} label={open ? t("Fold the summary") : t("Show the summary")} onClick={() => onOpen(!open)} />
      </div>
      {open && <div className="max-h-[40dvh] overflow-y-auto px-3 pb-3 md:px-5"><SummaryText summary={summary} wide /></div>}
    </section>
  );
}
