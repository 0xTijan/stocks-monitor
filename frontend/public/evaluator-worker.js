// Runs the scripting language (WASM) outside the page, so a slow script never freezes the UI
// and a crashed one can be thrown away. See src/lib/evaluator.ts.
import init, { evaluate_script_wasm } from "./wasm/evaluator_core.js";

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map(); // url -> { time, text }

// Remember prices for a while: adding an indicator should not load them again
const originalFetch = self.fetch.bind(self);
self.fetch = async (request, options) => {
  const url = request.url ?? String(request);
  if (!url.includes("/api/")) return originalFetch(request, options);

  const hit = cache.get(url);
  if (hit && Date.now() - hit.time < CACHE_MS) return new Response(hit.text);

  const response = await originalFetch(request, options);
  if (!response.ok) return response;
  const text = await response.text();
  cache.set(url, { time: Date.now(), text });
  return new Response(text);
};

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
      const result = await evaluate_script_wasm(data.script);
      self.postMessage({ id: data.id, result });
    } catch (error) {
      self.postMessage({ id: data.id, error: error?.message ?? String(error) });
    }
  });
};
