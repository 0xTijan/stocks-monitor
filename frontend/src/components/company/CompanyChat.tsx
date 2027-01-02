"use client";

import { useEffect, useMemo } from "react";
import { CompanyOwners, Instrument } from "@/lib/api";
import { lookAtCompany } from "@/lib/facts";
import { Numbers } from "@/lib/fundamentals";
import { PortfolioData } from "@/lib/portfolio";
import AiChat from "../terminal/AiChat";
import { useChat } from "../terminal/useChat";
import type { CompanyAi, CompanyTab } from "./CompanyWindow";

/** Questions about one company. Each has its own conversations, and the model gets the numbers of the window right away. */
export default function CompanyChat({ instrument, numbers, owners, tab, data, ai, onAnswering }: {
  instrument: Instrument; numbers: Numbers | null; owners: CompanyOwners | null; /** That is open */ tab: CompanyTab; data: PortfolioData | null; ai: CompanyAi; onAnswering: (now: boolean) => void;
}) {
  const facts = useMemo(() => (numbers && (numbers.all.length > 0 || owners) ? lookAtCompany(instrument, numbers, owners) : undefined), [instrument, numbers, owners]);
  const place = `company:${instrument.isin}` as const;
  const chat = useChat({
    place, known: ai.known, script: "", sources: ai.sources, facts,
    page: `The user is in the window with the business of ${instrument.name} (${instrument.symbol}), on its page ${tab}. Words such as it, this company or its shares mean ${instrument.symbol}.`,
  });
  const isAnswering = chat.step !== null;
  useEffect(() => { onAnswering(isAnswering); }, [isAnswering, onAnswering]);
  return (
    <AiChat ai={ai.status} chat={chat} known={ai.known} place={place} company={{ name: instrument.name, paysDividend: !!numbers?.now.dividends }} topic="" hasResults={false} script="" hasMistake={false} running={ai.running}
      data={data} portfolio={ai.portfolio} onEntry={ai.onEntry} onInsert={ai.onInsert} onRun={ai.onRun} onRetryConnection={ai.onRetryConnection} />
  );
}
