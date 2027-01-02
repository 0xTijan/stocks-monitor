import { t, tError } from "@/lib/language";
import { BrokerFees, Note, Response } from "@/types/types";
import { ownIn, ownIndicators } from "./own";
import { Position } from "./portfolio";

/** A message about one place in a script */
export class ScriptMistake extends Error {
  /** The line with the mistake, cut at the wrong part */
  readonly parts: [string, string, string] | null = null;
  /** The message as the engine wrote it, for the AI */
  readonly english: string;
  constructor(message: string, readonly script: string, readonly start?: number, readonly end?: number, line?: number) {
    super(line !== undefined && script.trim().includes("\n") ? `${t("Line {n}", { n: line })}: ${tError(message)}` : tError(message));
    this.english = message;
    if (start === undefined || end === undefined || start >= end) return;
    const from = script.lastIndexOf("\n", start - 1) + 1;
    const next = script.indexOf("\n", start);
    const to = next < 0 ? script.length : next;
    this.parts = [script.slice(from, start), script.slice(start, Math.min(end, to)), script.slice(Math.min(end, to), to)];
  }
}

interface Job {
  request: { script: string; context?: { portfolio?: Position[]; fees?: BrokerFees; today?: string; saved: string[] } } | { upgrade: string[] }
    | { check: string; saved: string[]; symbols: string[] } | { complete: string; saved: string[] };
  resolve: (result: never) => void;
  reject: (e: Error) => void;
}

let worker: Worker | null = null;
let nextId = 1;
const jobs = new Map<number, Job>();

function start(): Worker {
  const w = new Worker("/evaluator-worker.js", { type: "module" });
  w.onmessage = ({ data }) => {
    const job = jobs.get(data.id);
    jobs.delete(data.id);
    // After a crash the instance is unusable; run what is left in a new one
    if (data.crashed) restart();
    if (!job) return;
    if (data.error) job.reject(new ScriptMistake(data.error, "script" in job.request ? job.request.script : "", data.start, data.end, data.line));
    else job.resolve(data.result as never);
  };
  w.onerror = () => {
    for (const job of jobs.values()) job.reject(new Error(t("The script engine could not start")));
    jobs.clear();
    w.terminate();
    worker = null;
  };
  return w;
}

function restart() {
  worker?.terminate();
  worker = null;
  if (jobs.size === 0) return;
  worker = start();
  for (const [id, job] of jobs) worker.postMessage({ id, ...job.request });
}

function send<T>(request: Job["request"]): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    jobs.set(id, { request, resolve: resolve as Job["resolve"], reject });
    worker ??= start();
    worker.postMessage({ id, ...request });
  });
}

/** Runs a script and returns its charts and matching items. `portfolio` is what the user owns, `fees` are for strategy tests, and `today` is the day to pretend it is. */
export const evaluate = (script: string, portfolio?: Position[], fees?: BrokerFees, today?: string) => send<Response>({ script, context: { ...(portfolio && { portfolio }), ...(fees && { fees }), ...(today && { today }), saved: ownIn(script).map((x) => x.code) } });

/** A name with its meaning, as it stands in a script */
export interface Definition { name: string; code: string; params: { name: string; value?: number }[]; drawable: boolean }

export interface ScriptCheck { script: string; error: ScriptMistake | null; notes: ScriptMistake[]; definitions: Definition[] }

/** Looks for mistakes without running a script. `symbols` are all that exist. `shown` is the part that the user wrote, and `before` what the app put in front of it. */
export async function check(script: string, symbols: string[], shown = script, before = ""): Promise<ScriptCheck> {
  const { error, notes, definitions } = await send<{ error?: Note; notes: Note[]; definitions: Definition[] }>({ check: script, saved: saved(), symbols });
  const moved = (at: number | undefined) => (at === undefined ? undefined : Math.min(shown.length, Math.max(0, at - before.length)));
  const mistake = (n: Note) => new ScriptMistake(n.message, shown, moved(n.start), moved(n.end), n.line);
  return { script: shown, error: error ? mistake(error) : null, notes: notes.map(mistake), definitions };
}

/** The script with the user's own indicators that it needs, for somebody who doesn't have them */
export const complete = (script: string) => send<string>({ complete: script, saved: saved() });

const saved = () => ownIndicators().map((x) => x.code);

/** Adds the brackets that scripts from before version 2 need to keep their meaning. See upgrade.ts. */
export const addBrackets = (scripts: string[]) => send<string[]>({ upgrade: scripts });

/** Forget downloaded prices, for example after new ones arrived */
export function clearPriceCache() {
  restart();
}
