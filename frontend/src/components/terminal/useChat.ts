import { useCallback, useEffect, useRef, useState } from "react";
import { AiStep, ask, asMessages, isScript, parts, recent, rules, question, withFacts } from "@/lib/ai";
import { ChatInfo, ChatMessage, ChatPlace, deleteChat, loadChat, loadChats, loadTradingDays, saveChat } from "@/lib/api";
import { check } from "@/lib/evaluator";
import { factsText, look, Looked, Sources, strangeNumbers } from "@/lib/facts";
import { t } from "@/lib/language";
import { Known } from "@/lib/suggest";

/** The conversation with the AI. It goes on while another part of the page is shown. */
export function useChat({ place, known, script, problem, page, sources, facts }: {
  place: ChatPlace; known: Known; /** In the editor */ script: string; /** What the last run of it said, in English */ problem?: string;
  /** What else is on the page, in English */ page: string; sources: Sources;
  /** What the page shows, and every conversation starts with */ facts?: Looked;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [id, setId] = useState<number | null>(null);
  /** The answer that is being written */
  const [draft, setDraft] = useState("");
  const [looked, setLooked] = useState<Looked[]>([]);
  const [step, setStep] = useState<AiStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatInfo[]>([]);
  const running = useRef<AbortController | null>(null);

  /** The script in the editor at the last question */
  const told = useRef<string | null>(null);
  const now = useRef(sources);
  useEffect(() => { now.current = sources; });

  const refresh = useCallback(() => loadChats(place).then(setChats, () => {}), [place]);
  const stop = useCallback(() => { running.current?.abort(); }, []);
  useEffect(() => () => stop(), [stop]);

  const answer = async (history: ChatMessage[]) => {
    const control = new AbortController();
    running.current = control;
    setMessages(history);
    setDraft("");
    setLooked([]);
    setError(null);
    setStep("waiting");
    let written = "";
    let done = history;
    try {
      const symbols = known.instruments.map((i) => i.symbol);
      const mistake = script.trim() ? problem ?? (await check(script, symbols)).error?.english : undefined;
      const sent = recent(history);
      // "Only those with a P/E under 10" is about the script of the last answer. Small models change the one in the editor instead, if they see it again.
      const goesOn = script === told.current && !/editor|urejeval/i.test(history.at(-1)!.text) && parts(history.at(-2)?.text ?? "").some((p) => p.code !== null && isScript(p.code));
      told.current = script;
      // once in a conversation, as long as it is remembered
      const given = facts && !sent.some((m) => m.looked?.some((l) => l.ask === facts.ask)) ? [facts] : [];
      const day = (await loadTradingDays().catch(() => null))?.days[0];
      const time = day ? ` The newest prices are of ${day}.${day.slice(0, 4) !== String(new Date().getFullYear()) ? ` So "this year" means ${day.slice(0, 4)} for prices.` : ""}` : "";
      const { text, looked: found } = await ask({
        messages: [
          { role: "system", content: rules(known) },
          ...sent.flatMap((m, i) => asMessages(i === sent.length - 1 ? { role: m.role, text: withFacts(given, question(m.text, goesOn ? "" : script, mistake, page + time)) } : m)),
        ],
        symbols, signal: control.signal, onStep: setStep,
        question: history.at(-1)!.text, given, look: (ask, isScript) => look(ask, now.current, isScript), onLooked: (found) => setLooked([...given, ...found]),
        onText: (text) => { written = text; setDraft(text); },
      });
      const looked = [...given, ...found];
      const strange = strangeNumbers(text, [...looked.map(factsText), script, ...sent.map((m) => m.text)].join("\n"), looked.length > 0);
      done = [...history, { role: "assistant", text, ...(looked.length > 0 && { looked }), ...(strange.length > 0 && { strange }) }];
    } catch (e) {
      // what was written before the user stopped it stays
      if (control.signal.aborted) { if (written.trim()) done = [...history, { role: "assistant", text: written }]; }
      else setError(e instanceof Error ? e.message : String(e));
    }
    if (running.current !== control) return; // another conversation was opened meanwhile
    running.current = null;
    setMessages(done);
    setDraft("");
    setStep(null);
    if (done === history) return;
    try {
      const saved = await saveChat(id, place, history[0].text.replace(/\s+/g, " ").slice(0, 80), done);
      // not if a new conversation was started while it was saved
      setMessages((now) => { if (now === done) setId(saved.id); return now; });
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const leave = () => {
    const control = running.current;
    running.current = null;
    control?.abort();
    setDraft("");
    setStep(null);
    setError(null);
  };
  const reset = () => { leave(); setMessages([]); setId(null); };
  return {
    messages, draft, looked, step, error, chats, id, refresh, stop, reset,
    send: (text: string) => { if (!step && text.trim()) answer([...messages, { role: "user", text: text.trim() }]); },
    /** After a mistake of the connection, the last question is still without an answer */
    retry: messages.at(-1)?.role === "user" && !step ? () => answer(messages) : undefined,
    open: async (next: number) => {
      leave();
      try {
        const chat = await loadChat(next);
        setMessages(chat.messages);
        setId(chat.id);
      } catch {
        setError(t("Could not reach the backend. Is the app still running?"));
      }
    },
    remove: async (old: number) => {
      await deleteChat(old).catch(() => {});
      if (old === id) reset();
      refresh();
    },
  };
}
export type Chat = ReturnType<typeof useChat>;
