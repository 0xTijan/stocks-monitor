import { t, tError } from "@/lib/language";
import { Response } from "@/types/types";

type Job = { script: string; resolve: (r: Response) => void; reject: (e: Error) => void };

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
    if (data.error) job.reject(new Error(tError(data.error)));
    else job.resolve(data.result);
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
  for (const [id, job] of jobs) worker.postMessage({ id, script: job.script });
}

/** Runs a script and returns its charts and matching items */
export function evaluate(script: string): Promise<Response> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    jobs.set(id, { script, resolve, reject });
    worker ??= start();
    worker.postMessage({ id, script });
  });
}

/** Forget downloaded prices, for example after new ones arrived */
export function clearPriceCache() {
  restart();
}
