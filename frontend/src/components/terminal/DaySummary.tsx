import { Section } from "@/components/portfolio/Insights";
import { formatDate } from "@/lib/format";
import { t, Text } from "@/lib/language";
import AiFacts from "./AiFacts";
import AiText, { local } from "./AiText";
import { DaySummaryState, Summary } from "./useSummary";
import { Button, Icon, IconButton } from "./ui";

/** What the AI wrote about the last trading day */
export default function DaySummary({ summary: { current, draft, writing, error, isOld, write }, several }: { summary: Omit<DaySummaryState, "isDue">; /** More than one portfolio */ several: boolean }) {
  if (!current && !writing && !error) return null;
  return (
    <Section title={t("The day in short")} about={[current && !writing && formatDate(current.date), several && t("All portfolios together")].filter(Boolean).join(" · ") || undefined}
      actions={current && !writing && <IconButton icon="refresh" label={t("Write it again")} disabled={!write} onClick={write ?? (() => {})} />}>
      <SummaryText summary={{ current, draft, writing, error, isOld, write }} />
    </Section>
  );
}

/** The text itself, with warnings and the facts it was made from */
export function SummaryText({ summary: { current, draft, writing, error, isOld, write }, wide, failed = "The summary could not be written.", waiting = "The AI is writing the summary of the day…" }: {
  summary: Omit<DaySummaryState, "isDue" | "current"> & { current: Pick<Summary, "text" | "looked" | "strange"> | null }; /** Short and wide, above a chart */ wide?: boolean; failed?: Text; waiting?: Text;
}) {
  const text = writing ? draft : current?.text;
  return (
    <div className={`space-y-3 text-sm ${wide ? "max-w-[110ch]" : "max-w-3xl"}`} aria-live="polite" aria-busy={writing}>
      {error && !writing && (
        <div role="alert" className="flex flex-wrap items-center gap-3"><p className="text-down">{t(failed)} {error}</p>
          {write && <Button className="border border-line" onClick={write}><Icon name="refresh" size={16} />{t("Try again")}</Button>}</div>
      )}
      {text ? <AiText text={text} /> : writing && <p className="animate-pulse text-muted">{t(waiting)}</p>}
      {current && !writing && (
        <>
          {isOld && <p role="note" className="text-xs text-muted">{t("Prices or entries have changed since this was written.")}</p>}
          {current.strange && <p role="note" className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs">{t("These numbers are not in the data that was looked up: {numbers}. The AI calculated or invented them, so check them.", { numbers: local(current.strange.join("; ")) })}</p>}
          <AiFacts looked={current.looked} />
        </>
      )}
    </div>
  );
}
