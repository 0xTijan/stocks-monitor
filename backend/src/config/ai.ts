import dotenv from 'dotenv';
dotenv.config();

const text = (name: string) => (process.env[name] ?? '').trim();
const address = text('AI_URL') || 'http://127.0.0.1:11434';
const context = Number(text('AI_CONTEXT'));

/** Name of an Ollama model. Without one, the website has no AI at all. */
export const AI_MODEL = text('AI_MODEL') || null;
/** Where Ollama runs */
export const AI_URL = (/^https?:\/\//.test(address) ? address : `http://${address}`).replace(/\/+$/, '');
/** Let the model think before it answers: slower, and often better */
export const AI_THINK = /^(true|1|yes|on)$/i.test(text('AI_THINK'));
/** How much the model can read at once, in tokens (about 3 letters each). More needs more memory. */
export const AI_CONTEXT = Number.isInteger(context) && context >= 8192 ? context : 16384;
