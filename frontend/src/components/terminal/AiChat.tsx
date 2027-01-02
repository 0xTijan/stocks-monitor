"use client";

import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AiStep, isScript, parts } from "@/lib/ai";
import { AiStatus, ChatPlace } from "@/lib/api";
import { t, Text } from "@/lib/language";
import { Known } from "@/lib/suggest";
import { PortfolioData } from "@/lib/portfolio";
import { EntryStart } from "@/components/portfolio/EntryDialog";
import AiEntries from "./AiEntries";
import AiFacts from "./AiFacts";
import AiText, { local } from "./AiText";
import { useCheck } from "./CodeField";
import { highlight } from "./highlight";
import { CopyButton } from "./OwnDialogs";
import { Button, Icon, IconButton, Menu, MenuItem } from "./ui";
import type { Chat } from "./useChat";

const STEPS: Record<AiStep, Text> = {
  waiting: "Reading your question…", looking: "Looking it up…", thinking: "Thinking…", writing: "Writing…", checking: "Checking the script…", fixing: "Correcting a mistake…",
};

/** A script in an answer. It is checked each time it is shown, because the user's own indicators can change. */
function Script({ code, known, inEditor, running, onInsert, onRun }: { code: string; known: Known; inEditor: boolean; running: boolean; onInsert: () => void; onRun: () => void }) {
  const checked = useCheck(code, known);
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-panel">
      <pre className="overflow-x-auto whitespace-pre-wrap p-2.5 font-mono text-xs leading-relaxed [overflow-wrap:anywhere]">{highlight(code)}</pre>
      {checked?.error && <p role="alert" className="border-t border-line px-2.5 py-1.5 text-xs text-down">{t("This script still has a mistake: {message}", { message: checked.error.message })}</p>}
      <div className="flex flex-wrap items-center gap-1 border-t border-line p-1">
        <Button disabled={inEditor} onClick={onInsert}><Icon name={inEditor ? "check" : "pencil"} size={16} />{inEditor ? t("In the editor") : t("Insert")}</Button>
        <Button disabled={!checked || !!checked.error || running} onClick={onRun}><Icon name="play" size={14} filled />{t("Run")}</Button>
        <CopyButton code={code} compact />
        {checked && !checked.error && <span className="ml-auto flex items-center gap-1 pr-1.5 text-xs text-muted" title={t("The app found no mistakes. Read it anyway: it may not be what you meant.")}><Icon name="check" size={14} />{t("Checked")}</span>}
      </div>
    </div>
  );
}

const Code = ({ code }: { code: string }) => <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-line bg-panel p-2.5 font-mono text-xs leading-relaxed [overflow-wrap:anywhere]">{highlight(code)}</pre>;

export default function AiChat({ ai, chat, known, script, hasMistake, place = "script", company, topic, hasResults, running, data, portfolio, onEntry, onInsert, onRun, onRetryConnection, onClose }: {
  ai: AiStatus; chat: Chat; known: Known; /** In the editor */ script: string; hasMistake: boolean; /** Name of what the chart shows, if it is one thing */ topic: string; /** Of a script, on the page */ hasResults: boolean; running: boolean;
  place?: ChatPlace; /** In its window */ company?: { name: string; paysDividend: boolean }; data: PortfolioData | null; /** Where a new entry goes */ portfolio: number | undefined; onEntry: (start: Omit<EntryStart, "portfolio">) => void;
  onInsert: (code: string) => void; onRun: (code: string) => void; onRetryConnection: () => void; onClose?: () => void;
}) {
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const { messages, draft, looked, step, error, refresh } = chat;
  useEffect(() => { if (ai.state === "ready") refresh(); }, [ai.state, refresh]);

  // stays at the newest words, unless the user scrolled up to read
  useLayoutEffect(() => { if (atEnd.current && messages.length > 0) box.current?.scrollTo(0, box.current.scrollHeight); }, [messages, draft, looked, step, error]);
  useLayoutEffect(() => {
    const field = area.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(140, field.scrollHeight + 2)}px`;
  }, [text]);

  const send = (question: string) => { atEnd.current = true; chat.send(question); };
  const submit = () => { if (step || !text.trim()) return; send(text); setText(""); };
  const scriptCard = (code: string) => <Script code={code} known={known} inEditor={code.trim() === script.trim()} running={running} onInsert={() => onInsert(code)} onRun={() => onRun(code)} />;
  const answer = (content: string, done: boolean, said = ""): ReactNode => parts(content).map((p) => (
    p.code === null ? <AiText key={p.from} text={p.text} />
      : p.kind === "entry" ? done ? <AiEntries key={p.from} code={p.code} said={said} instruments={known.instruments} data={data} portfolio={portfolio} onEntry={onEntry} /> : <Code key={p.from} code={p.code} />
      : done && isScript(p.code) ? <div key={p.from}>{scriptCard(p.code)}</div>
        : <Code key={p.from} code={p.code} />
  ));
  const isPortfolio = place === "portfolio";
  const ideas: string[] = company ? [
    t("Is it expensive?"), t("How safe is it?"), t("Where are its sales and profit going?"), ...(company.paysDividend ? [t("Can it keep paying its dividend?")] : []), t("What do P/E, P/B and ROE tell me here?"), t("Find companies with similar numbers"),
  ] : isPortfolio ? [t("What are the risks in my portfolio?"), t("How am I doing against the index?"), t("Which investment helped me the most, and which the least?")] : [
    ...(hasResults ? [t("What do these results tell me?")] : []),
    ...(script.trim() ? [t(hasMistake ? "Fix the mistake in my script" : "Explain my script")] : []),
    ...(topic ? [t("What speaks for and what against {name}?", { name: topic })] : []), t("What happened on the market on the last trading day?"), t("How is my portfolio doing?"),
    ...(["Companies with a good dividend in an uptrend", "Compare the five largest companies with the index", "Test owning the strongest companies every month"] as Text[]).map((x) => t(x)),
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col text-sm">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line pl-3 pr-1">
        <h2 className={company ? "truncate font-semibold" : isPortfolio ? "font-display text-lg font-semibold" : "font-semibold"}>{company ? t("Ask about {name}", { name: company.name }) : t(isPortfolio ? "Ask about your portfolio" : "AI chat")}</h2>
        {ai.model && <span className="min-w-0 truncate text-xs text-muted" title={ai.model}>{ai.model}</span>}
        <div className="ml-auto flex items-center">
          {(messages.length > 0 || step) && <IconButton icon="plus" label={t("New conversation")} onClick={() => { chat.reset(); area.current?.focus(); }} />}
          {chat.chats.length > 0 && (
            <Menu label={t("Older conversations")} align="right" button={<Icon name="history" />}>
              {(close) => chat.chats.map((c) => (
                <div key={c.id} className="flex items-center pr-1">
                  <div className="min-w-0 flex-1"><MenuItem active={c.id === chat.id} onClick={() => { close(); atEnd.current = true; chat.open(c.id); }}><span className="max-w-64 truncate">{c.title}</span></MenuItem></div>
                  <IconButton icon="trash" size={15} label={t("Delete {name}", { name: c.title })} onClick={() => chat.remove(c.id)} />
                </div>
              ))}
            </Menu>
          )}
          {onClose && <IconButton icon="close" label={t("Close the chat")} onClick={onClose} className="max-md:hidden" />}
        </div>
      </div>

      <div ref={box} onScroll={(e) => { const b = e.currentTarget; atEnd.current = b.scrollHeight - b.scrollTop - b.clientHeight < 40; }} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {ai.state !== "ready" ? (
          <div role="status" className="space-y-2">
            {ai.state === "missing"
              ? <><p>{t("Ollama is running, but it doesn’t have the model {model}. Write this in a terminal:", { model: ai.model ?? "" })}</p><Code code={`ollama pull ${ai.model}`} /></>
              : <p>{t("Ollama is not running, so there is no AI now. Start the Ollama program on your computer.")}</p>}
            <Button className="border border-line" onClick={onRetryConnection}><Icon name="refresh" size={16} />{t("Try again")}</Button>
          </div>
        ) : messages.length === 0 && (
          <>
            <p className="text-muted">{company ? t("The AI gets the numbers of this window. It can look up prices, other companies and your portfolio too. It explains, but it doesn’t know the future.") : isPortfolio ? t("You can also write what you bought, sold or received, such as “yesterday I bought 10 Krka at 250 €”. The form is filled in for you, and you save it.") : t("Ask about companies, your portfolio or the results, or describe what you want to find, test or draw. The app looks up the facts and checks the scripts.")}</p>
            {ai.cloud && <p role="note" className="rounded-lg border border-line bg-raised p-2 text-xs">{t("This model runs on the servers of Ollama. What you write, the script in the editor, and what the AI looks up, also in your portfolio, leave your computer.")}</p>}
            <div className={`flex items-start gap-1.5 ${isPortfolio || company ? "flex-wrap" : "flex-col"}`}>
              {ideas.map((idea) => <button key={idea} type="button" onClick={() => send(idea)} className="rounded-2xl border border-line px-3 py-1.5 text-left hover:bg-ink/8 max-md:py-2">{idea}</button>)}
            </div>
          </>
        )}
        {messages.map((m, i) => m.role === "user"
          ? <p key={i} className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-selected px-3 py-1.5 [overflow-wrap:anywhere]">{m.text}</p>
          : <div key={i} className="space-y-2">
            {answer(m.text, true, messages.slice(0, i).filter((x) => x.role === "user").map((x) => x.text).join("\n"))}
            {m.strange && <p role="note" className="rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs">{t("These numbers are not in the data that was looked up: {numbers}. The AI calculated or invented them, so check them.", { numbers: local(m.strange.join("; ")) })}</p>}
            {m.looked && <AiFacts looked={m.looked} script={scriptCard} />}
          </div>)}
        {step && looked.length > 0 && <AiFacts looked={looked} />}
        {step && draft && <div className="space-y-2">{answer(draft, false)}</div>}
        {step && <p role="status" className="flex items-center gap-2 text-xs text-muted"><span aria-hidden className="size-2 animate-pulse rounded-full bg-accent" />{t(STEPS[step])}</p>}
        {error && <div role="alert" className="rounded border border-down/50 bg-down/10 px-3 py-2">{error}</div>}
        {chat.retry && ai.state === "ready" && <Button className="border border-line" onClick={chat.retry}><Icon name="refresh" size={16} />{t("Ask again")}</Button>}
      </div>

      {ai.state === "ready" && (
        <div className="flex shrink-0 items-end gap-1.5 border-t border-line p-2">
          <textarea ref={area} rows={1} value={text} aria-label={t("Your message")} placeholder={t("What do you want to know?")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
            className="min-h-9 min-w-0 flex-1 resize-none rounded-lg border border-line bg-panel px-2.5 py-1.5 text-base leading-6 placeholder:text-muted focus:border-accent focus:outline-none md:text-sm md:leading-6" />
          {step
            ? <IconButton icon="stop" label={t("Stop")} filled className="border border-line" onClick={chat.stop} />
            : <Button aria-label={t("Send")} title={t("Send")} disabled={!text.trim()} onClick={submit} className="bg-accent! text-page"><Icon name="up" /></Button>}
        </div>
      )}
    </div>
  );
}
