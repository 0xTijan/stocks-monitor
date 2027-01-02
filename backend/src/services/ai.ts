import axios from 'axios';
import { Response } from 'express';
import { AI_CONTEXT, AI_MODEL, AI_THINK, AI_URL } from '../config/ai';
import { pool } from '../config/db';

// Ollama is never asked for through the proxy of the computer
const ollama = axios.create({ baseURL: AI_URL, proxy: false });

export interface AiStatus {
    model: string | null;
    /** off: no model is set. missing: Ollama runs, but doesn't have the model. */
    state: 'off' | 'ready' | 'missing' | 'unreachable';
    think: boolean;
    /** The model runs on the servers of Ollama instead of this computer */
    cloud: boolean;
}

export const aiStatus = async (): Promise<AiStatus> => {
    const status = { model: AI_MODEL, think: AI_THINK, cloud: false };
    if (!AI_MODEL) return { ...status, state: 'off' };
    try {
        const { data } = await ollama.post('/api/show', { model: AI_MODEL }, { timeout: 5000 });
        return { ...status, state: 'ready', cloud: !!data.remote_host };
    } catch (err) {
        return { ...status, state: axios.isAxiosError(err) && err.response?.status === 404 ? 'missing' : 'unreachable' };
    }
};

/** Names of the installed models that can chat, without those in the cloud */
export const aiModels = async (): Promise<string[]> => {
    const { data } = await ollama.get('/api/tags', { timeout: 5000 });
    return data.models.filter((m: any) => !m.remote_host && !/embed|bge-|minilm/i.test(m.name)).map((m: any) => m.name).sort();
};

export interface AiMessage { role: 'system' | 'user' | 'assistant'; content: string }

const readAll = async (stream: NodeJS.ReadableStream) => {
    let text = '';
    for await (const part of stream) text += part;
    return text;
};

/**
 * Sends the answer of the model while it is being written, one JSON object in each line:
 * { thinking: true }, { text }, and at the end { done: true, reason } or { error }.
 */
export const streamChat = async (res: Response, messages: AiMessage[], model: string, think: boolean) => {
    const stop = new AbortController();
    res.on('close', () => stop.abort()); // the reader left, so the model can stop too
    // no-transform: compression would hold the words back
    res.set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform' });
    const send = (part: object) => { res.write(`${JSON.stringify(part)}\n`); };
    // loading a model can take longer than a silent connection stays open
    const alive = setInterval(() => res.write('\n'), 5000);
    res.write('\n');
    try {
        const { data } = await ollama.post('/api/chat', {
            model, messages, think, stream: true, keep_alive: '30m',
            options: { num_ctx: AI_CONTEXT, num_predict: think ? 8192 : 2048, temperature: 0.2 },
        }, { responseType: 'stream', signal: stop.signal });
        let rest = '';
        let thinking = false;
        data.setEncoding('utf8');
        for await (const part of data) {
            const lines = (rest + part).split('\n');
            rest = lines.pop()!;
            for (const line of lines.filter(l => l.trim())) {
                const { message, error, done, done_reason } = JSON.parse(line);
                if (error) throw new Error(error);
                if (message?.thinking && !thinking) { thinking = true; send({ thinking }); }
                if (message?.content) send({ text: message.content });
                if (done) send({ done, reason: done_reason });
            }
        }
    } catch (err) {
        if (stop.signal.aborted) return;
        let message = err instanceof Error ? err.message : String(err);
        if (axios.isAxiosError(err)) {
            const body = err.response && await readAll(err.response.data).catch(() => '');
            try { message = JSON.parse(body!).error; } catch { /* then the message of the connection is all there is */ }
            if (!err.response) message = 'Ollama is not running';
        }
        console.error('AI:', message);
        send({ error: message });
    } finally {
        clearInterval(alive);
        res.end();
    }
};

// ---- saved conversations

export const listChats = async (place: string) =>
    (await pool.query('SELECT id, title, updated_at AS updated FROM ai_chats WHERE place = $1 ORDER BY updated_at DESC LIMIT 200', [place])).rows;

export const getChat = async (id: number) =>
    (await pool.query('SELECT id, title, messages FROM ai_chats WHERE id = $1', [id])).rows[0];

/** Without an id it is a new one */
export const saveChat = async (id: number | null, place: string, title: string, messages: unknown[]) => {
    const values = [place, title, JSON.stringify(messages)];
    const { rows } = id === null
        ? await pool.query('INSERT INTO ai_chats (place, title, messages) VALUES ($1, $2, $3) RETURNING id', values)
        : await pool.query('UPDATE ai_chats SET title = $2, messages = $3, updated_at = now() WHERE place = $1 AND id = $4 RETURNING id', [...values, id]);
    return rows[0] as { id: number } | undefined;
};

export const deleteChat = (id: number) => pool.query('DELETE FROM ai_chats WHERE id = $1', [id]);
