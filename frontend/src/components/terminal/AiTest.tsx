"use client";

import { useEffect, useRef, useState } from "react";
import { Answer, QUESTION_COUNT, testModel } from "@/lib/aiTest";
import { AiStatus, loadAiModels } from "@/lib/api";
import { formatOne } from "@/lib/format";
import { t } from "@/lib/language";
import { Known } from "@/lib/suggest";
import { highlight } from "./highlight";
import { Button, Dialog, Icon, PrimaryButton } from "./ui";

interface Run { model: string; think: boolean; answers: Answer[]; done: boolean }

/** Lets the installed models answer the same requests, to see which one writes the best scripts */
export default function AiTest({ ai, known, onClose }: { ai: AiStatus; known: Known; onClose: () => void }) {
  const [models, setModels] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [think, setThink] = useState(ai.think);
  const [runs, setRuns] = useState<Run[]>([]);
  const control = useRef<AbortController | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    loadAiModels().then((all) => {
      setModels(all);
      const now = all.find((m) => m === ai.model || m === `${ai.model}:latest`);
      setChosen(now ? [now] : []);
    }, () => setFailed(true));
    return () => control.current?.abort();
  }, [ai.model]);

  const start = async () => {
    const stop = new AbortController();
    control.current = stop;
    setRunning(true);
    setRuns([]);
    for (const model of chosen) {
      if (stop.signal.aborted) break;
      setRuns((all) => [...all, { model, think, answers: [], done: false }]);
      const change = (to: (r: Run) => Run) => setRuns((all) => all.map((r) => (r.model === model ? to(r) : r)));
      await testModel({ model, think, instruments: known.instruments, only: known.only, signal: stop.signal, onAnswer: (a) => change((r) => ({ ...r, answers: [...r.answers, a] })) });
      change((r) => ({ ...r, done: true }));
    }
    setRunning(false);
  };

  return (
    <Dialog title={t("Compare AI models")} onClose={onClose} size="max-w-2xl">
      <div className="space-y-4 overflow-y-auto p-4 text-sm">
        <p className="text-muted">{t("Every model answers the same {n} requests, half of them in Slovenian. The app runs its scripts and compares what they find with what they should. For questions about facts, it checks if the model looks up the right thing.", { n: QUESTION_COUNT })}</p>
        {failed && <p role="alert">{t("Ollama is not running, so there is no AI now. Start the Ollama program on your computer.")}</p>}
        {models && (
          <fieldset disabled={running} className="space-y-1">
            <legend className="mb-1 font-semibold">{t("Your models")}</legend>
            {models.map((m) => (
              <label key={m} className="flex min-h-8 cursor-pointer items-center gap-2">
                <input type="checkbox" className="size-4 accent-accent" checked={chosen.includes(m)} onChange={(e) => setChosen(e.target.checked ? [...chosen, m] : chosen.filter((x) => x !== m))} />{m}
              </label>
            ))}
            <label className="mt-2 flex min-h-8 cursor-pointer items-center gap-2 border-t border-line pt-2">
              <input type="checkbox" className="size-4 accent-accent" checked={think} onChange={(e) => setThink(e.target.checked)} />{t("Let them think first. Slower, and not every model can.")}
            </label>
          </fieldset>
        )}
        {models && (running
          ? <Button className="border border-line" onClick={() => control.current?.abort()}><Icon name="stop" size={14} filled />{t("Stop")}</Button>
          : <PrimaryButton disabled={chosen.length === 0} onClick={start}><Icon name="play" size={14} filled />{t("Start the test")}</PrimaryButton>)}
        {runs.map(({ model, think, answers, done }) => {
          const right = answers.filter((a) => a.right).length;
          const problem = answers.find((a) => a.error);
          return (
            <section key={model} className="rounded-xl border border-line p-3">
              <h3 className="font-semibold">{model}{think && <span className="font-normal text-muted"> · {t("with thinking")}</span>}</h3>
              <p aria-live="polite" className="mt-1">
                <strong className="text-lg tabular-nums">{t("{right} of {n} right", { right, n: answers.length })}</strong>
                {answers.length > 0 && <span className="text-muted"> · {t("{seconds} s for an answer", { seconds: formatOne(answers.reduce((sum, a) => sum + a.seconds, 0) / answers.length) })}</span>}
                {!done && running && <span className="text-muted"> · {t("{done} of {n} done", { done: answers.length, n: QUESTION_COUNT })}</span>}
              </p>
              {problem && <p role="alert" className="mt-1 text-down">{problem.error}</p>}
              <ul className="mt-2 divide-y divide-line">
                {answers.map((a) => (
                  <li key={a.request}>
                    <details>
                      <summary className="flex cursor-pointer items-start gap-2 py-1.5">
                        <span className={`w-28 shrink-0 text-xs leading-5 ${a.right ? "text-up" : "text-down"}`}>{a.right ? t("Right") : a.works ? t(a.isLookup ? "Looks up something else" : "Finds something else") : t("Doesn’t work")}</span>
                        <span className="min-w-0">{a.request}</span>
                      </summary>
                      <pre className="mb-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-ink/5 p-2 font-mono text-xs">{a.code ? highlight(a.code) : t("It wrote no script and looked nothing up.")}</pre>
                      {a.fixes > 0 && <p className="mb-2 text-xs text-muted">{t("Corrections needed: {n}", { n: a.fixes })}</p>}
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!running && runs.length > 0 && <p className="text-muted">{t("To use another model, write its name after AI_MODEL= in backend/.env and start the app again.")}</p>}
      </div>
    </Dialog>
  );
}
