import { addBrackets } from "./evaluator";
import { itemId } from "./script";

/** Version of the script language. Until 2, scripts were calculated from left to right. */
export const SCRIPT_VERSION = 2;

/** The parts of a saved workspace or layout that hold scripts */
interface Saved { script?: string | null; config?: { symbol?: string } }

/**
 * Adds brackets to the scripts in the user's saved data, so that they keep giving the same results.
 * Returns only what changed, by key. Scripts that already have brackets stay as they are.
 */
export async function upgradeSaved(saved: Record<string, unknown>): Promise<Record<string, unknown>> {
  const data = structuredClone(saved);
  const jobs: { old: string; before: string; after: string; put: (next: string) => void }[] = [];
  const formulas: [string, string][] = [];

  const workspace = (w: Saved | undefined) => {
    if (typeof w?.script === "string") jobs.push({ old: w.script, before: "", after: "", put: (next) => { w.script = next; } });
    const symbol = w?.config?.symbol;
    if (typeof symbol === "string" && /[-+*/]/.test(symbol)) {
      jobs.push({ old: symbol, before: "CHART(items=[", after: "])", put: (next) => { w!.config!.symbol = next; formulas.push([symbol, next]); } });
    }
  };
  for (const key of Object.keys(data)) if (/^workspace(:|$)/.test(key)) workspace(data[key] as Saved);
  for (const layout of (data.layouts as { workspace?: Saved }[] | undefined) ?? []) workspace(layout.workspace);
  const panels = data.panels as { lens?: string } | undefined;
  if (panels?.lens?.startsWith("= ")) {
    jobs.push({ old: panels.lens.slice(2), before: "SORT(property=", after: ")", put: (next) => { panels.lens = `= ${next}`; } });
  }

  const results = jobs.length > 0 ? await addBrackets(jobs.map((j) => j.before + j.old + j.after)) : [];
  jobs.forEach((job, i) => job.put(results[i].slice(job.before.length, results[i].length - job.after.length)));
  // drawings are saved with the name of the formula they belong to
  for (const [old, next] of formulas) {
    const [from, to] = [`drawings:${old.replace(/[\s()]/g, "")}`, `drawings:${itemId(next)}`];
    if (from !== to && from in data && !(to in data)) data[to] = data[from];
  }
  return Object.fromEntries(Object.entries(data).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(saved[key])));
}
