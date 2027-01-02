"use client";

import { useEffect, useRef, useState } from "react";
import { writeSummary } from "@/lib/ai";
import { Instrument } from "@/lib/api";
import { business, type Facts, factsText, Looked, strangeNumbers } from "@/lib/facts";
import { Numbers } from "@/lib/fundamentals";
import { t } from "@/lib/language";
import { Known } from "@/lib/suggest";
import { SummaryText } from "../terminal/DaySummary";
import { Button, Icon } from "../terminal/ui";

export interface ExplainAi { known: Known; isReady: boolean; /** It answers in a chat now */ isBusy: boolean; onWriting: (now: boolean) => void }

/** The AI tells what the numbers of the company mean, when it is asked to */
export default function Explain({ instrument, numbers, ai: { known, isReady, isBusy, onWriting } }: { instrument: Instrument; numbers: Numbers; ai: ExplainAi }) {
  const [current, setCurrent] = useState<{ text: string; looked: Looked[]; strange?: string[] } | null>(null);
  const [draft, setDraft] = useState("");
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const control = useRef<AbortController>(null);
  useEffect(() => () => control.current?.abort(), []);

  const write = async () => {
    const { signal } = control.current = new AbortController();
    setDraft("");
    setError(null);
    setWriting(true);
    onWriting(true);
    try {
      const price: Facts = { title: `${instrument.name} (${instrument.symbol})`, rows: [[{ text: "Price" }, instrument.price === null ? null : { n: instrument.price, as: "money" }], [{ text: "Sector" }, instrument.sector ?? null]] };
      const looked: Looked[] = [{ ask: `company ${instrument.symbol}`, facts: [{ ...price, rows: price.rows.filter((r) => r[1] !== null) }, ...business(instrument, numbers)] }];
      const text = await writeSummary({ about: "company", known, looked, signal, onText: setDraft });
      const strange = strangeNumbers(text, factsText(looked[0]), true);
      if (!signal.aborted) setCurrent({ text, looked, ...(strange.length > 0 && { strange }) });
    } catch (e) {
      if (!signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      setWriting(false);
      onWriting(false);
    }
  };

  return (
    <section>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {writing ? <Button className="border border-line" onClick={() => control.current?.abort()}><Icon name="close" size={16} />{t("Stop")}</Button>
          : <Button className="border border-line" disabled={!isReady || isBusy} onClick={write}><Icon name="chat" size={16} />{t(current ? "Explain it again" : "Explain it")}</Button>}
        {!current && !writing && !error && <span className="min-w-0 flex-1 text-xs text-muted">{t(!isReady ? "The AI is not ready. Open its chat to see why." : isBusy ? "The AI is answering in the chat now." : "The AI on your computer says in plain words what these numbers mean.")}</span>}
      </div>
      {(current || writing || error) && (
        <div className="mt-3"><SummaryText summary={{ current, draft, writing, error, isOld: false, write: undefined }} failed="The explanation could not be written." waiting="The AI is reading the numbers…" /></div>
      )}
    </section>
  );
}
