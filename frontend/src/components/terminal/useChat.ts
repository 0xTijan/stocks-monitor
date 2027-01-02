import { useCallback, useEffect, useRef, useState } from "react";
import { AiStep, ask, recent, rules, question } from "@/lib/ai";
import { ChatInfo, ChatMessage, ChatPlace, deleteChat, loadChat, loadChats, saveChat } from "@/lib/api";
import { check } from "@/lib/evaluator";
import { t } from "@/lib/language";
import { Known } from "@/lib/suggest";

/** The conversation with the AI. It goes on while another part of the page is shown. */
export function useChat({ place, known, script, problem }: {
  place: ChatPlace; known: Known; /** In the editor */ script: string; /** What the last run of it said, in English */ problem?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [id, setId] = useState<number | null>(null);
  /** The answer that is being written */
  const [draft, setDraft] = useState("");
  const [step, setStep] = useState<AiStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatInfo[]>([]);
  const running = useRef<AbortController | null>(null);

  const refresh = useCallback(() => loadChats(place).then(setChats, () => {}), [place]);
  const stop = useCallback(() => { running.current?.abort(); }, []);
  useEffect(() => () => stop(), [stop]);

  const answer = async (history: ChatMessage[]) => {
    const control = new AbortController();
    running.current = control;
    setMessages(history);
    setDraft("");
    setError(null);
    setStep("waiting");
    let written = "";
    let done = history;
    try {
      const symbols = known.instruments.map((i) => i.symbol);
      const mistake = script.trim() ? problem ?? (await check(script, symbols)).error?.english : undefined;
      const sent = recent(history);
      const { text } = await ask({
        messages: [
          { role: "system", content: rules(known) },
          ...sent.map((m, i) => ({ role: m.role, content: i === sent.length - 1 ? question(m.text, script, mistake) : m.text })),
        ],
        symbols, signal: control.signal, onStep: setStep,
        onText: (text) => { written = text; setDraft(text); },
      });
      done = [...history, { role: "assistant", text }];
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
    messages, draft, step, error, chats, id, refresh, stop, reset,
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
