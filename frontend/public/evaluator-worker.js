// Runs the scripting language (WASM) outside the page, so a slow script never freezes the UI
// and a crashed one can be thrown away. See src/lib/evaluator.ts.
import init, { check_script_wasm, complete_script_wasm, evaluate_script_wasm, upgrade_script_wasm } from "./wasm/evaluator_core.js";

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map(); // url -> { time, text }

// Remember prices for a while: adding an indicator should not load them again
const originalFetch = self.fetch.bind(self);
self.fetch = async (request, options) => {
  const url = request.url ?? String(request);
  if (!url.includes("/api/")) return originalFetch(request, options);

  const hit = cache.get(url);
  if (hit && Date.now() - hit.time < CACHE_MS) return answer(hit.text);
  // prices of another day have another address, so the old ones would stay forever
  for (const [old, { time }] of cache) if (Date.now() - time >= CACHE_MS) cache.delete(old);

  const response = await originalFetch(request, options);
  if (!response.ok) return response;
  const text = await response.text();
  cache.set(url, { time: Date.now(), text });
  return answer(text);
};
/** Gives the engine the saved text itself. A real body would be a new copy of all prices for every script, which the browser clears away too late. */
function answer(text) {
  const response = new Response(null);
  response.text = () => Promise.resolve(text);
  return response;
}

let current = null;
self.onEvaluatorPanic = (message) => {
  self.postMessage({ id: current, error: message, crashed: true });
};

const ready = init();
let queue = Promise.resolve();

self.onmessage = ({ data }) => {
  queue = queue.then(async () => {
    current = data.id;
    try {
      await ready;
      const result = data.upgrade ? data.upgrade.map(upgrade_script_wasm)
        : data.check !== undefined ? check_script_wasm(data.check, data.saved, data.symbols)
        : data.complete !== undefined ? complete_script_wasm(data.complete, data.saved)
        : await evaluate_script_wasm(data.script, data.context);
      self.postMessage({ id: data.id, result });
    } catch (error) {
      // a mistake in the script also has its place: start, end and line
      self.postMessage({ id: data.id, error: error?.message ?? String(error), start: error?.start, end: error?.end, line: error?.line });
    }
  });
};
